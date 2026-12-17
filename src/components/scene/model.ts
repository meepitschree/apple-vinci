import {
  BufferAttribute,
  DoubleSide,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import type { PartMesh } from '../../lib/fragments';
import type { TriMesh } from '../../lib/meshSlice';
import { parsePart } from '../../lib/parts';
import { weldNormals } from '../../lib/weldNormals';
import { addStriations, type Striations } from './skinShader';

/**
 * Loading the Blender apple: reads the GLB's parts (see "Model contract" in the README)
 * into plain meshes ready for slicing, and makes the materials every piece shares.
 */

export const APPLE_URL = `${import.meta.env.BASE_URL}models/apple_smooth.glb`;

export type Role =
  | 'skin'
  | 'fleshSides'
  | 'fleshCut'
  | 'core'
  | 'coreCut'
  | 'seed'
  | 'seedCut'
  | 'stem'
  | 'stemCut'
  | 'leaf'
  | 'leafCut';

/**
 * Parts overlap inside the apple (the core sits in the wedges, the seeds partly in the
 * core, the stem base in the flesh), so after a cut their flat cut faces lie in exactly
 * the same plane and would flicker (z-fighting). Each part's cut faces are pulled towards
 * the camera by a small depth bias, inner parts more, so they always draw on top.
 */
const CUT_FACE_LAYER = { fleshCut: 0, coreCut: 1, stemCut: 1, leafCut: 1, seedCut: 2 } as const;

/** One named part of the model (a wedge, the core, a seed...), ready to be sliced. */
export interface Part {
  name: string;
  slice: PartMesh;
  materials: MeshStandardMaterial[];
  origin: Vector3;
  isWedge: boolean;
}

export interface Model {
  parts: Part[];
  materials: Record<Role, MeshStandardMaterial>;
  striations: Striations;
}

const modelCache = new WeakMap<Object3D, Model>();

/**
 * Reads the GLB once: welds the skin seams, makes the shared materials, and turns each
 * part into a TriMesh in its own space. Cached by scene so StrictMode and hot reloads
 * don't repeat the work.
 */
export function extractModel(scene: Object3D): Model {
  const cached = modelCache.get(scene);
  if (cached) return cached;

  scene.updateMatrixWorld(true);
  const root = scene.getObjectByName('Apple') ?? scene;
  const meshesOf = (object: Object3D) => {
    const meshes: Mesh[] = [];
    object.traverse((o) => {
      if (o instanceof Mesh) meshes.push(o);
    });
    return meshes;
  };
  const allMeshes = meshesOf(root);
  const byMaterial = (name: string) =>
    allMeshes.find((m) => (m.material as MeshStandardMaterial).name === name)?.material as
      MeshStandardMaterial | undefined;

  weldSkinSeams(
    scene,
    allMeshes.filter((m) => (m.material as MeshStandardMaterial).name === 'Skin'),
  );

  const make = (
    name: string,
    fallback: number,
    options: { leaf?: boolean; cutLayer?: number } = {},
  ) => {
    const source = byMaterial(name);
    const material = source
      ? source.clone()
      : new MeshStandardMaterial({ color: fallback, roughness: 0.6 });
    material.flatShading = false;
    material.side = options.leaf ? DoubleSide : material.side;
    if (options.cutLayer) {
      material.polygonOffset = true;
      material.polygonOffsetFactor = -options.cutLayer;
      material.polygonOffsetUnits = -4 * options.cutLayer;
    }
    return material;
  };
  const materials: Record<Role, MeshStandardMaterial> = {
    skin: make('Skin', 0xb5352a),
    fleshSides: make('Flesh', 0xeedcb3),
    fleshCut: make('Flesh', 0xeedcb3),
    core: make('Core', 0xe0c68a),
    coreCut: make('Core', 0xe0c68a, { cutLayer: CUT_FACE_LAYER.coreCut }),
    seed: make('Seed', 0x4a2c17),
    seedCut: make('Seed', 0x4a2c17, { cutLayer: CUT_FACE_LAYER.seedCut }),
    stem: make('Stem', 0x6b4423),
    stemCut: make('Stem', 0x6b4423, { cutLayer: CUT_FACE_LAYER.stemCut }),
    leaf: make('Leaf', 0x4a8f3a, { leaf: true }),
    leafCut: make('Leaf', 0x4a8f3a, { leaf: true, cutLayer: CUT_FACE_LAYER.leafCut }),
  };

  const toApple = new Matrix4().copy(root.matrixWorld).invert();
  const parts: Part[] = [];
  for (const object of root.children) {
    const parsed = parsePart(object.name);
    if (!parsed) continue;
    const isWedge = parsed.kind === 'wedge';
    // Slot 0: surface. Wedges also have slot 1 (the flat sides where wedges touch) and
    // slot 2 (cut faces); other parts have slot 1 for cut faces.
    const partMaterials =
      parsed.kind === 'wedge'
        ? [materials.skin, materials.fleshSides, materials.fleshCut]
        : [materials[parsed.kind], materials[`${parsed.kind}Cut`]];
    const slotOf = (materialName: string) => (isWedge && materialName === 'Flesh' ? 1 : 0);

    // Geometry is stored relative to the part's origin but in the apple's axes, with the
    // part's own rotation and scale baked in. (The leaf in the GLB carries an unapplied
    // 1.6x scale; keeping only the position made it too small to reach the stem.) Cuts
    // can then be shifted into part space by translation alone.
    const origin = object.getWorldPosition(new Vector3()).applyMatrix4(toApple);
    const toPart = new Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z).multiply(toApple);
    const tri: TriMesh = { positions: [], normals: [], index: [], slots: [] };
    for (const mesh of meshesOf(object)) {
      const local = new Matrix4().multiplyMatrices(toPart, mesh.matrixWorld);
      const normalMatrix = new Matrix3().getNormalMatrix(local);
      const pos = mesh.geometry.getAttribute('position');
      const nor = mesh.geometry.getAttribute('normal');
      const first = tri.positions.length / 3;
      const p = new Vector3();
      for (let i = 0; i < pos.count; i++) {
        tri.positions.push(...p.fromBufferAttribute(pos, i).applyMatrix4(local).toArray());
        tri.normals.push(
          ...p.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize().toArray(),
        );
      }
      const index = mesh.geometry.index;
      const count = index ? index.count : pos.count;
      const slot = slotOf((mesh.material as MeshStandardMaterial).name);
      for (let i = 0; i < count; i++) tri.index.push(first + (index ? index.getX(i) : i));
      for (let t = 0; t < count / 3; t++) tri.slots.push(slot);
    }

    parts.push({
      name: object.name,
      slice: { name: object.name, mesh: tri, origin: origin.toArray(), capSlot: isWedge ? 2 : 1 },
      materials: partMaterials,
      origin,
      isWedge,
    });
  }

  const model = { parts, materials, striations: addStriations(materials.skin) };
  modelCache.set(scene, model);
  return model;
}

/**
 * Each wedge is its own mesh, so their smooth normals disagree along the seams.
 * Move every skin vertex into the model's space, average normals that share a
 * position, then write them back in each mesh's local space.
 */
function weldSkinSeams(scene: Object3D, skins: Mesh[]) {
  const toModel = scene.matrixWorld.clone().invert();
  const p = new Vector3();
  const n = new Vector3();

  const sources = skins.map((mesh) => {
    const local = mesh.matrixWorld.clone().premultiply(toModel);
    const normalToModel = new Matrix3().getNormalMatrix(local);
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    const positions = new Float32Array(pos.count * 3);
    const normals = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i)
        .applyMatrix4(local)
        .toArray(positions, i * 3);
      n.fromBufferAttribute(nor, i)
        .applyMatrix3(normalToModel)
        .normalize()
        .toArray(normals, i * 3);
    }
    return { mesh, positions, normals, normalToLocal: normalToModel.clone().invert() };
  });

  const welded = weldNormals(sources);
  sources.forEach(({ mesh, normalToLocal }, i) => {
    const out = welded[i];
    for (let j = 0; j < out.length; j += 3) {
      n.fromArray(out, j).applyMatrix3(normalToLocal).normalize().toArray(out, j);
    }
    mesh.geometry.setAttribute('normal', new BufferAttribute(out, 3));
  });
}

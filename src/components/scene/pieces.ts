import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from 'three';
import { explodePlan } from '../../lib/explode';
import { cutParts } from '../../lib/fragments';
import type { TriMesh } from '../../lib/meshSlice';
import { boundingSize, CM_PER_UNIT, volume } from '../../lib/meshMetrics';
import { partTitle } from '../../lib/parts';
import type { Cut } from '../../state/appleState';
import type { Model, Part } from './model';
import type { PieceDetails } from './PieceInfo';

/**
 * Turning the apple plus its cuts into meshes: every part is sliced by every cut
 * (lib/fragments), and each fragment becomes a three.js mesh with what the scene needs to
 * animate it, highlight it and describe it.
 */

/** A rendered fragment of a part. Fragments with the same `cell` form one piece. */
export interface Fragment {
  mesh: Mesh;
  part: Part;
  cell: string;
  /**
   * Where this fragment goes when exploded. Planned from the fragment's own centre, not
   * its whole part's, so a piece of a cut wedge moves away from the cut rather than
   * across it into its neighbour.
   */
  explodeOffset: Vector3;
  explodeDelay: number;
  /** What the selection card shows for this fragment. */
  details: PieceDetails;
  /** Top centre of the fragment in its own space, where the card is anchored. */
  top: Vector3;
  /** Skin triangles only, for drawing the knife guide. */
  skinIndex: Uint32Array | null;
}

export interface Pieces {
  group: Group;
  fragments: Fragment[];
  cuts: Cut[];
}

/** Slices every part by the cuts and turns the fragments into meshes. */
export function buildPieces(model: Model, cuts: Cut[]): Pieces {
  const byName = new Map(model.parts.map((p) => [p.name, p]));
  const group = new Group();
  const raw = cutParts(
    model.parts.map((p) => p.slice),
    cuts,
  );
  // Number the pieces (cells) for the selection card: "Piece 3 of 6".
  const cells = [...new Set(raw.map((f) => f.cell))].sort();
  const fragments: Fragment[] = raw.map(({ part: name, cell, mesh: tri }) => {
    const part = byName.get(name)!;
    const { geometry, skinIndex } = toGeometry(tri, part.isWedge, part.origin);
    const mesh = new Mesh(geometry, part.materials);
    mesh.name = `${name}${cell}`;
    mesh.position.copy(part.origin);
    group.add(mesh);
    const centre = meshCentre(tri).add(part.origin);
    const plan = explodePlan(name, centre.toArray());
    const size = boundingSize(tri);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    return {
      mesh,
      part,
      cell,
      details: {
        title: partTitle(name),
        piece: cuts.length > 0 ? `${cells.indexOf(cell) + 1} of ${cells.length}` : null,
        volumeCm3: volume(tri) * CM_PER_UNIT ** 3,
        sizeCm: size.map((v) => v * CM_PER_UNIT) as [number, number, number],
        triangles: tri.index.length / 3,
      },
      top: new Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2),
      explodeOffset: new Vector3().fromArray(plan.offset),
      explodeDelay: plan.delay,
      skinIndex,
    };
  });
  return { group, fragments, cuts };
}

/** Average of a mesh's vertices: close enough to its centre for planning the explode. */
function meshCentre(tri: TriMesh): Vector3 {
  const centre = new Vector3();
  const count = tri.positions.length / 3;
  for (let i = 0; i < count; i++) {
    centre.x += tri.positions[i * 3];
    centre.y += tri.positions[i * 3 + 1];
    centre.z += tri.positions[i * 3 + 2];
  }
  return centre.divideScalar(Math.max(count, 1));
}

/**
 * TriMesh -> BufferGeometry, with one draw group per material slot. Also stores each
 * vertex's position on the whole, assembled apple (`applePosition`), so the skin shader's
 * pattern stays put when pieces move.
 */
function toGeometry(tri: TriMesh, isWedge: boolean, origin: Vector3) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(tri.positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(tri.normals), 3));
  const applePosition = new Float32Array(tri.positions);
  for (let i = 0; i < applePosition.length; i += 3) {
    applePosition[i] += origin.x;
    applePosition[i + 1] += origin.y;
    applePosition[i + 2] += origin.z;
  }
  geometry.setAttribute('applePosition', new BufferAttribute(applePosition, 3));

  const bySlot = new Map<number, number[]>();
  tri.slots.forEach((slot, t) => {
    const list = bySlot.get(slot) ?? [];
    list.push(tri.index[t * 3], tri.index[t * 3 + 1], tri.index[t * 3 + 2]);
    bySlot.set(slot, list);
  });
  const index: number[] = [];
  for (const slot of [...bySlot.keys()].sort()) {
    const list = bySlot.get(slot)!;
    geometry.addGroup(index.length, list.length, slot);
    index.push(...list);
  }
  geometry.setIndex(index);
  geometry.computeBoundingSphere();

  // On a wedge, slot 0 is the skin: the only surface the knife guide is drawn on.
  const skin = isWedge ? bySlot.get(0) : undefined;
  return { geometry, skinIndex: skin ? new Uint32Array(skin) : null };
}

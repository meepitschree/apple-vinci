import { Box3, BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from 'three';
import { explodePlan } from '../../lib/explode';
import { cutParts } from '../../lib/fragments';
import type { TriMesh } from '../../lib/meshSlice';
import { boundingSize, CM_PER_UNIT, volume } from '../../lib/meshMetrics';
import { describeContents, parsePart, partTitle, type PartKind } from '../../lib/parts';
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
  /** What kind of part this is a fragment of (wedge, core, seed, stem, leaf). */
  kind: PartKind;
  /** What the selection card shows for this fragment on its own (exploded view). */
  details: PieceDetails;
  /** Top centre of the fragment in its own space, where the card is anchored. */
  top: Vector3;
  /** Skin triangles only, for drawing the knife guide. */
  skinIndex: Uint32Array | null;
}

/**
 * A whole cut piece: every fragment that shares a cell (a wedge's slice plus the bits
 * of core and seeds inside it). This is what select picks while the apple is assembled.
 */
export interface Piece {
  details: PieceDetails;
  /** Centre of the whole piece, in apple space (the outline grows from here). */
  centre: Vector3;
  /** The fragment the card is pinned to (the biggest), and where on it. */
  anchor: Fragment;
  top: Vector3;
}

export interface Pieces {
  group: Group;
  fragments: Fragment[];
  /** Keyed by cell. */
  pieces: Map<string, Piece>;
  cuts: Cut[];
}

/** Core and seeds sit inside the wedges' flesh, so they don't add to a piece's volume. */
const INNER_PARTS: PartKind[] = ['core', 'seed'];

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
      kind: parsePart(name)!.kind,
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
  return { group, fragments, pieces: summarisePieces(fragments, cells), cuts };
}

/** Combines each cell's fragments into one piece for the selection card. */
function summarisePieces(fragments: Fragment[], cells: string[]): Map<string, Piece> {
  const pieces = new Map<string, Piece>();
  for (const cell of cells) {
    const members = fragments.filter((f) => f.cell === cell);
    // Bounds in apple space (fragment geometry is relative to its part's origin).
    const box = new Box3();
    for (const f of members) {
      box.union(f.mesh.geometry.boundingBox!.clone().translate(f.part.origin));
    }
    const size = box.getSize(new Vector3()).multiplyScalar(CM_PER_UNIT);
    const shell = members.filter((f) => !INNER_PARTS.includes(f.kind));
    const outer = shell.length > 0 ? shell : members;
    const anchor = outer.reduce((a, b) => (b.details.volumeCm3 > a.details.volumeCm3 ? b : a));
    const whole = cells.length === 1;
    pieces.set(cell, {
      details: {
        title: whole ? 'Whole apple' : `Piece ${cells.indexOf(cell) + 1} of ${cells.length}`,
        contents: describeContents(members.map((f) => f.kind)),
        piece: null,
        volumeCm3: outer.reduce((sum, f) => sum + f.details.volumeCm3, 0),
        sizeCm: size.toArray() as [number, number, number],
        triangles: members.reduce((sum, f) => sum + f.details.triangles, 0),
      },
      centre: box.getCenter(new Vector3()),
      anchor,
      // The card sits above the whole piece, expressed in the anchor fragment's space.
      top: new Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).sub(
        anchor.part.origin,
      ),
    });
  }
  return pieces;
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

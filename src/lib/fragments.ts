import type { Vec3 } from './vec3';
import { sliceMesh, triangleCount, type TriMesh } from './meshSlice';
import type { SlicePlane } from './slice';

export interface PartMesh {
  /** Part name from the model contract, e.g. "Wedge_2". */
  name: string;
  /** Geometry in the part's own space. */
  mesh: TriMesh;
  /** Where the part's origin sits in the apple. */
  origin: Vec3;
  /** Material slot for this part's cut faces. */
  capSlot: number;
}

export interface Fragment {
  part: string;
  /**
   * Which side of each cut this fragment is on, one character per cut: "+" for the side
   * the plane keeps, "-" for the other. Fragments with the same cell form one piece.
   */
  cell: string;
  mesh: TriMesh;
}

/**
 * Applies every cut, in order, to every part. A cut slices all the fragments it passes
 * through (like a knife through the whole apple); fragments it misses stay whole.
 * Planes are in apple space and are shifted into each part's own space.
 */
export function cutParts(parts: PartMesh[], cuts: SlicePlane[]): Fragment[] {
  let fragments = parts.map((part) => ({ part, cell: '', mesh: part.mesh }));
  for (const cut of cuts) {
    const next: typeof fragments = [];
    for (const fragment of fragments) {
      const { origin, capSlot } = fragment.part;
      const local: SlicePlane = {
        normal: cut.normal,
        constant: cut.constant + dot(cut.normal, origin),
      };
      const { front, back } = sliceMesh(fragment.mesh, local, capSlot);
      if (triangleCount(front) > 0)
        next.push({ ...fragment, cell: `${fragment.cell}+`, mesh: front });
      if (triangleCount(back) > 0)
        next.push({ ...fragment, cell: `${fragment.cell}-`, mesh: back });
    }
    fragments = next;
  }
  return fragments.map(({ part, cell, mesh }) => ({ part: part.name, cell, mesh }));
}

/**
 * How far a piece moves to pull away from its neighbours: half of `gap` along each cut's
 * normal, towards the side of that cut the piece is on.
 *
 * Two pieces that touch are on opposite sides of exactly one cut, so they separate by
 * exactly `gap` along that cut's normal and can never overlap, whatever the angles
 * between the cuts.
 */
export function cellOffset(cell: string, cuts: SlicePlane[], gap: number): Vec3 {
  const offset: Vec3 = [0, 0, 0];
  for (let i = 0; i < cell.length; i++) {
    const side = cell[i] === '+' ? 0.5 : -0.5;
    for (let k = 0; k < 3; k++) offset[k] += cuts[i].normal[k] * side * gap;
  }
  return offset;
}

/**
 * The gap between neighbouring cut pieces, in model units, for the 0..1 gap setting.
 * The default 0.5 is 0.35 units (the apple is about 2 units tall).
 */
export function gapDistance(gap: number): number {
  return 0.05 + 0.6 * Math.min(1, Math.max(0, gap));
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

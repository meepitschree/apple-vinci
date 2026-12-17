import { ShapeUtils, Vector2 } from 'three';
import { clusterPoints } from './cluster';
import type { Vec3 } from './vec3';
import type { SlicePlane } from './slice';

/** A triangle mesh as plain arrays, so slicing can be tested without a renderer. */
export interface TriMesh {
  positions: number[];
  normals: number[];
  /** Three vertex indices per triangle. */
  index: number[];
  /** Material slot per triangle. */
  slots: number[];
}

export interface SliceResult {
  /** The side the plane keeps: dot(normal, p) + constant >= 0. */
  front: TriMesh;
  back: TriMesh;
}

/** Seam vertices of hand-made meshes can be this far apart and still count as shared. */
const LOOP_TOLERANCE = 1e-5;

export const triangleCount = (mesh: TriMesh) => mesh.index.length / 3;

/**
 * Cuts a closed mesh in two along a plane and closes both halves with a flat cut face
 * in material slot `capSlot`, so each piece is solid again.
 *
 * Triangles crossing the plane are split, with one new vertex per crossed edge (shared
 * by both neighbouring triangles, so no cracks). The new edges form loops around the
 * cut; each loop is triangulated into a cap. Loops are joined by position rather than by
 * vertex id, because a closed part can be made of several sub-meshes (e.g. a wedge's
 * skin and flesh) whose seam vertices are duplicated.
 */
export function sliceMesh(mesh: TriMesh, plane: SlicePlane, capSlot: number): SliceResult {
  const [nx, ny, nz] = plane.normal;
  const positions = mesh.positions.slice();
  const normals = mesh.normals.slice();
  const vertexCount = positions.length / 3;
  const dist = new Float64Array(vertexCount);
  for (let v = 0; v < vertexCount; v++) {
    dist[v] =
      nx * positions[v * 3] +
      ny * positions[v * 3 + 1] +
      nz * positions[v * 3 + 2] +
      plane.constant;
  }

  const crossings = new Map<string, number>();
  const crossing = (a: number, b: number): number => {
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    const known = crossings.get(key);
    if (known !== undefined) return known;
    const t = dist[a] / (dist[a] - dist[b]);
    const id = positions.length / 3;
    const n = [0, 1, 2].map(
      (k) => normals[a * 3 + k] + (normals[b * 3 + k] - normals[a * 3 + k]) * t,
    );
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    for (let k = 0; k < 3; k++) {
      positions.push(positions[a * 3 + k] + (positions[b * 3 + k] - positions[a * 3 + k]) * t);
      normals.push(n[k] / len);
    }
    crossings.set(key, id);
    return id;
  };

  const front = { index: [] as number[], slots: [] as number[] };
  const back = { index: [] as number[], slots: [] as number[] };
  const segments: [number, number][] = [];

  for (let t = 0; t < mesh.index.length / 3; t++) {
    const tri = [mesh.index[t * 3], mesh.index[t * 3 + 1], mesh.index[t * 3 + 2]];
    const slot = mesh.slots[t];
    const keep = tri.map((v) => dist[v] >= 0);
    if (keep[0] === keep[1] && keep[1] === keep[2]) {
      const side = keep[0] ? front : back;
      side.index.push(...tri);
      side.slots.push(slot);
      continue;
    }
    // Rotate so `a` is the vertex alone on its side; the winding order is preserved.
    const k = keep[0] === keep[1] ? 2 : keep[0] === keep[2] ? 1 : 0;
    const a = tri[k];
    const b = tri[(k + 1) % 3];
    const c = tri[(k + 2) % 3];
    const ab = crossing(a, b);
    const ac = crossing(a, c);
    const lone = keep[k] ? front : back;
    const rest = keep[k] ? back : front;
    lone.index.push(a, ab, ac);
    lone.slots.push(slot);
    rest.index.push(ab, b, c, ab, c, ac);
    rest.slots.push(slot, slot);
    segments.push([ab, ac]);
  }

  const frontMesh = compact(positions, normals, front.index, front.slots);
  const backMesh = compact(positions, normals, back.index, back.slots);
  const [px, py, pz] = plane.normal;
  for (const loop of cutLoops(positions, segments)) {
    // The kept side's cut face looks towards the removed side, and vice versa.
    addCap(frontMesh, loop, [-px, -py, -pz], capSlot);
    addCap(backMesh, loop, [px, py, pz], capSlot);
  }
  return { front: frontMesh, back: backMesh };
}

/** Keeps only the vertices a side uses, renumbered from 0. */
function compact(
  positions: number[],
  normals: number[],
  index: number[],
  slots: number[],
): TriMesh {
  const remap = new Map<number, number>();
  const out: TriMesh = { positions: [], normals: [], index: [], slots };
  for (const v of index) {
    let id = remap.get(v);
    if (id === undefined) {
      id = remap.size;
      remap.set(v, id);
      out.positions.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
      out.normals.push(normals[v * 3], normals[v * 3 + 1], normals[v * 3 + 2]);
    }
    out.index.push(id);
  }
  return out;
}

/** Joins cut segments into closed loops of points. Open chains are dropped. */
function cutLoops(positions: number[], segments: [number, number][]): Vec3[][] {
  const ends = segments.flat();
  const xyz = ends.flatMap((v) => [positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]]);
  const group = clusterPoints(xyz, LOOP_TOLERANCE);
  const point = new Map<number, Vec3>();
  const neighbours = new Map<number, number[]>();
  segments.forEach((_, s) => {
    const a = group[s * 2];
    const b = group[s * 2 + 1];
    point.set(a, xyz.slice(s * 6, s * 6 + 3) as Vec3);
    point.set(b, xyz.slice(s * 6 + 3, s * 6 + 6) as Vec3);
    if (a === b) return; // a sliver segment shorter than the tolerance
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
  });

  const used = new Set<string>();
  const edge = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const loops: Vec3[][] = [];
  for (const start of neighbours.keys()) {
    const ids = [start];
    let current = start;
    for (;;) {
      const next = neighbours.get(current)!.find((n) => !used.has(edge(current, n)));
      if (next === undefined) break;
      used.add(edge(current, next));
      if (next === start) {
        loops.push(ids.map((id) => point.get(id)!));
        break;
      }
      ids.push(next);
      current = next;
    }
  }
  return loops.filter((loop) => loop.length >= 3);
}

/** Triangulates a loop in its plane and appends it as a flat face facing `facing`. */
function addCap(mesh: TriMesh, loop: Vec3[], facing: Vec3, slot: number) {
  const [fx, fy, fz] = facing;
  // Any two directions perpendicular to the cut, to flatten the loop into 2D.
  const helper: Vec3 = Math.abs(fy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(facing, helper));
  const v = cross(facing, u);
  const flat = loop.map((p) => new Vector2(dot(p, u), dot(p, v)));
  const triangles = ShapeUtils.triangulateShape(flat, []);

  const first = mesh.positions.length / 3;
  for (const p of loop) {
    mesh.positions.push(...p);
    mesh.normals.push(fx, fy, fz);
  }
  for (const [a, b, c] of triangles) {
    // Wind each triangle so its front faces `facing`.
    const n = cross(sub(loop[b], loop[a]), sub(loop[c], loop[a]));
    const ordered = dot(n, facing) >= 0 ? [a, b, c] : [a, c, b];
    mesh.index.push(...ordered.map((i) => first + i));
    mesh.slots.push(slot);
  }
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Vec3): Vec3 => {
  const len = Math.hypot(...a) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};

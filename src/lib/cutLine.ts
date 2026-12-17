import type { Vec3 } from './vec3';
import type { SlicePlane } from './slice';

/**
 * Where a plane crosses a triangle mesh, as connected polylines. Used to draw the
 * line showing where the knife will go.
 *
 * Each triangle the plane crosses contributes one segment. Segment ends are keyed by
 * the mesh edge they lie on (its two vertex indices), so neighbouring triangles join
 * up exactly, with no rounding. Closed loops end with their first point repeated.
 */
export function cutPolylines(
  positions: ArrayLike<number>,
  index: ArrayLike<number> | null,
  plane: SlicePlane,
): Vec3[][] {
  const [nx, ny, nz] = plane.normal;
  const vertexCount = positions.length / 3;
  const dist = new Float64Array(vertexCount);
  for (let v = 0; v < vertexCount; v++) {
    dist[v] =
      nx * positions[v * 3] +
      ny * positions[v * 3 + 1] +
      nz * positions[v * 3 + 2] +
      plane.constant;
  }

  // Without an index buffer, shared vertices are duplicated, so key them by position.
  const vertexKey = index
    ? (v: number) => String(v)
    : (v: number) =>
        `${positions[v * 3].toFixed(6)},${positions[v * 3 + 1].toFixed(6)},${positions[v * 3 + 2].toFixed(6)}`;

  const points = new Map<string, Vec3>();
  const neighbours = new Map<string, string[]>();
  const link = (a: string, b: string) => {
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
  };

  const crossing = (a: number, b: number): string | null => {
    if (dist[a] >= 0 === dist[b] >= 0) return null;
    const ka = vertexKey(a);
    const kb = vertexKey(b);
    const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    if (!points.has(key)) {
      const t = dist[a] / (dist[a] - dist[b]);
      points.set(key, [
        positions[a * 3] + (positions[b * 3] - positions[a * 3]) * t,
        positions[a * 3 + 1] + (positions[b * 3 + 1] - positions[a * 3 + 1]) * t,
        positions[a * 3 + 2] + (positions[b * 3 + 2] - positions[a * 3 + 2]) * t,
      ]);
    }
    return key;
  };

  const triangleCount = (index ? index.length : vertexCount) / 3;
  for (let t = 0; t < triangleCount; t++) {
    const [a, b, c] = index
      ? [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]]
      : [t * 3, t * 3 + 1, t * 3 + 2];
    const ends = [crossing(a, b), crossing(b, c), crossing(c, a)].filter((k) => k !== null);
    if (ends.length === 2) link(ends[0], ends[1]);
  }

  // Walk the segment graph into polylines, open chains first so they're not split.
  const used = new Set<string>();
  const edgeId = (a: string, b: string) => (a < b ? `${a}#${b}` : `${b}#${a}`);
  const starts = [...neighbours.keys()].sort(
    (a, b) => neighbours.get(a)!.length - neighbours.get(b)!.length,
  );
  const lines: Vec3[][] = [];
  for (const start of starts) {
    const line = [start];
    let current = start;
    for (;;) {
      const next = neighbours.get(current)!.find((n) => !used.has(edgeId(current, n)));
      if (next === undefined) break;
      used.add(edgeId(current, next));
      line.push(next);
      current = next;
    }
    if (line.length > 1) lines.push(line.map((k) => points.get(k)!));
  }
  return lines;
}

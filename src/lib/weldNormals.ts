import { clusterPoints } from './cluster';

export interface NormalSource {
  /** Vertex positions (x, y, z, ...) in a space shared by every source. */
  positions: ArrayLike<number>;
  /** Vertex normals (x, y, z, ...) in that same space. */
  normals: ArrayLike<number>;
}

/**
 * Smooth shading across separate meshes that share a seam.
 *
 * The apple's wedges are separate meshes, so each one's normals only know about its
 * own faces and the shading breaks along the seams. This averages the normals of every
 * vertex within `tolerance` of another vertex, across all sources, and returns new
 * normal arrays in the same order as the input. Matching is by distance (see
 * `clusterPoints`), because hand-edited seams are rarely exact.
 */
export function weldNormals(sources: NormalSource[], tolerance = 1e-3): Float32Array[] {
  const all: number[] = [];
  for (const { positions } of sources) {
    for (let i = 0; i < positions.length; i++) all.push(positions[i]);
  }
  const group = clusterPoints(all, tolerance);

  // Sum normals per group.
  const sums = new Map<number, [number, number, number]>();
  let v = 0;
  for (const { normals } of sources) {
    for (let i = 0; i < normals.length; i += 3, v++) {
      const sum = sums.get(group[v]) ?? [0, 0, 0];
      sum[0] += normals[i];
      sum[1] += normals[i + 1];
      sum[2] += normals[i + 2];
      sums.set(group[v], sum);
    }
  }

  // Write the normalized group average back to every member.
  v = 0;
  return sources.map(({ normals }) => {
    const out = new Float32Array(normals.length);
    for (let i = 0; i < normals.length; i += 3, v++) {
      const [x, y, z] = sums.get(group[v])!;
      const len = Math.hypot(x, y, z);
      if (len === 0) {
        // Opposing normals cancelled out; keep the original rather than produce NaN.
        out.set([normals[i], normals[i + 1], normals[i + 2]], i);
      } else {
        out.set([x / len, y / len, z / len], i);
      }
    }
    return out;
  });
}

/**
 * Groups points that lie within `tolerance` of each other. Returns a group id per point
 * (ids are arbitrary but equal within a group).
 *
 * Points are bucketed into a grid of `tolerance`-sized cells and compared with their
 * neighbouring cells, so two nearly identical points on either side of a cell boundary
 * still match. That matters for hand-edited models, whose "shared" vertices are rarely
 * exactly equal. Groups are joined transitively (union-find).
 */
export function clusterPoints(xyz: ArrayLike<number>, tolerance: number): Int32Array {
  const count = xyz.length / 3;
  const parent = new Int32Array(count).map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };

  const cell = (v: number) => Math.floor(v / tolerance);
  const grid = new Map<string, number[]>();
  const tol2 = tolerance * tolerance;
  for (let i = 0; i < count; i++) {
    const x = xyz[i * 3];
    const y = xyz[i * 3 + 1];
    const z = xyz[i * 3 + 2];
    const cx = cell(x);
    const cy = cell(y);
    const cz = cell(z);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (const j of grid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
            const d2 =
              (x - xyz[j * 3]) ** 2 + (y - xyz[j * 3 + 1]) ** 2 + (z - xyz[j * 3 + 2]) ** 2;
            if (d2 <= tol2) parent[find(i)] = find(j);
          }
        }
      }
    }
    const key = `${cx},${cy},${cz}`;
    const bucket = grid.get(key);
    if (bucket) bucket.push(i);
    else grid.set(key, [i]);
  }

  return parent.map((_, i) => find(i));
}

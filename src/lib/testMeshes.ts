import type { TriMesh } from './meshSlice';

/**
 * A closed axis-aligned box as a TriMesh, wound outward. With `split`, its faces are
 * spread over two sub-meshes that duplicate their shared vertices, like a wedge's skin
 * and flesh in the real model.
 */
export function boxMesh(min = [0, 0, 0], max = [1, 1, 1], split = false): TriMesh {
  const corner = (i: number) => [
    i & 1 ? max[0] : min[0],
    i & 2 ? max[1] : min[1],
    i & 4 ? max[2] : min[2],
  ];
  // Each quad listed counter-clockwise when seen from outside.
  const quads = [
    [0, 2, 3, 1], // z = min
    [4, 5, 7, 6], // z = max
    [0, 1, 5, 4], // y = min
    [2, 6, 7, 3], // y = max
    [0, 4, 6, 2], // x = min
    [1, 3, 7, 5], // x = max
  ];
  const mesh: TriMesh = { positions: [], normals: [], index: [], slots: [] };
  const ids = new Map<string, number>();
  quads.forEach((quad, q) => {
    const slot = split && q >= 3 ? 1 : 0;
    const vertex = (c: number) => {
      const key = `${split ? slot : 0}:${c}`;
      if (!ids.has(key)) {
        ids.set(key, mesh.positions.length / 3);
        mesh.positions.push(...corner(c));
        mesh.normals.push(0, 0, 0);
      }
      return ids.get(key)!;
    };
    const [a, b, c, d] = quad.map(vertex);
    mesh.index.push(a, b, c, a, c, d);
    mesh.slots.push(slot, slot);
  });
  return mesh;
}

/** True when every edge (matched by position) is shared by exactly two triangles. */
export function isClosed(mesh: TriMesh): boolean {
  const key = (i: number) =>
    mesh.positions
      .slice(i * 3, i * 3 + 3)
      .map((v) => v.toFixed(5))
      .join(',');
  const edges = new Map<string, number>();
  for (let t = 0; t < mesh.index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = key(mesh.index[t + e]);
      const b = key(mesh.index[t + ((e + 1) % 3)]);
      if (a === b) continue;
      const k = a < b ? `${a}|${b}` : `${b}|${a}`;
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  }
  return [...edges.values()].every((n) => n === 2);
}

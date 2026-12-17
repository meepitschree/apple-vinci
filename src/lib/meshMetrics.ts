import type { Vec3 } from './vec3';
import type { TriMesh } from './meshSlice';

/** Volume of a closed mesh (positive when its faces wind outward). */
export function volume(mesh: TriMesh): number {
  const p = (i: number) => mesh.positions.slice(i * 3, i * 3 + 3);
  let sum = 0;
  for (let t = 0; t < mesh.index.length; t += 3) {
    const [a, b, c] = [p(mesh.index[t]), p(mesh.index[t + 1]), p(mesh.index[t + 2])];
    sum +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])) /
      6;
  }
  return sum;
}

/** Width, height and depth of a mesh's axis-aligned bounding box. */
export function boundingSize(mesh: TriMesh): Vec3 {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.positions.length; i++) {
    const k = i % 3;
    min[k] = Math.min(min[k], mesh.positions[i]);
    max[k] = Math.max(max[k], mesh.positions[i]);
  }
  return [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
}

/**
 * Real-world centimetres per model unit. The model is about 1.9 units tall and a medium
 * apple is about 8 cm, so this turns model sizes into believable numbers for the card.
 */
export const CM_PER_UNIT = 4.2;

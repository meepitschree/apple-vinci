import { describe, expect, it } from 'vitest';
import { sliceMesh, triangleCount } from './meshSlice';
import { aimPlane } from './slice';
import { boxMesh, isClosed } from './testMeshes';
import { volume } from './meshMetrics';

describe('sliceMesh', () => {
  it('cuts a box into two closed, correctly wound halves', () => {
    const { front, back } = sliceMesh(boxMesh(), aimPlane('across', 0.3), 9);
    expect(isClosed(front)).toBe(true);
    expect(isClosed(back)).toBe(true);
    // "across" keeps what is below the cut.
    expect(volume(front)).toBeCloseTo(0.3);
    expect(volume(back)).toBeCloseTo(0.7);
  });

  it('puts the cut faces in the cap slot, facing away from each piece', () => {
    const { front, back } = sliceMesh(boxMesh(), aimPlane('across', 0.5), 9);
    const capNormals = (mesh: typeof front) =>
      mesh.index
        .filter((_, i) => mesh.slots[Math.floor(i / 3)] === 9)
        .map((v) => mesh.normals[v * 3 + 1]);
    // The bottom piece's cut faces up; the top piece's faces down.
    expect(capNormals(front).length).toBeGreaterThan(0);
    expect(capNormals(front).every((y) => y === 1)).toBe(true);
    expect(capNormals(back).every((y) => y === -1)).toBe(true);
  });

  it('closes parts made of sub-meshes with duplicated seam vertices', () => {
    const { front, back } = sliceMesh(
      boxMesh([0, 0, 0], [1, 1, 1], true),
      aimPlane('across', 0.5),
      2,
    );
    expect(isClosed(front)).toBe(true);
    expect(isClosed(back)).toBe(true);
    expect(volume(front) + volume(back)).toBeCloseTo(1);
  });

  it('leaves one side empty when the plane misses the mesh', () => {
    const { front, back } = sliceMesh(boxMesh(), aimPlane('across', 5), 9);
    expect(triangleCount(front)).toBe(12);
    expect(triangleCount(back)).toBe(0);
  });

  it('keeps material slots of the original faces', () => {
    const { front } = sliceMesh(boxMesh([0, 0, 0], [1, 1, 1], true), aimPlane('across', 0.5), 2);
    expect(new Set(front.slots)).toEqual(new Set([0, 1, 2]));
  });
});

import { describe, expect, it } from 'vitest';
import { cellOffset, cutParts, gapDistance, type PartMesh } from './fragments';
import { aimPlane } from './slice';
import { boxMesh } from './testMeshes';
import { volume } from './meshMetrics';

// A unit box centred on the origin, stored relative to its own origin at (0, 0, 0).
const PART: PartMesh = {
  name: 'Core',
  mesh: boxMesh([-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]),
  origin: [0, 0, 0],
  capSlot: 0,
};

describe('cutParts', () => {
  it('two parallel cuts make three pieces whose volumes add up', () => {
    const cuts = [aimPlane('across', 0.2), aimPlane('across', -0.2)];
    const fragments = cutParts([PART], cuts);
    // Below both cuts "++", between them "+-", above both "--".
    expect(fragments.map((f) => f.cell).sort()).toEqual(['++', '+-', '--']);
    const total = fragments.reduce((sum, f) => sum + volume(f.mesh), 0);
    expect(total).toBeCloseTo(1);
  });

  it('crossing cuts make four pieces', () => {
    const cuts = [aimPlane('across', 0.1), aimPlane('lengthwise', 0.1)];
    expect(cutParts([PART], cuts)).toHaveLength(4);
  });

  it('cuts that miss a part leave it whole', () => {
    expect(cutParts([PART], [aimPlane('across', 3)])).toHaveLength(1);
  });

  it('shifts each cut into the part’s own space', () => {
    // The same box, but with its origin raised by 1: a cut at height 1 halves it.
    const raised: PartMesh = { ...PART, origin: [0, 1, 0] };
    const fragments = cutParts([raised], [aimPlane('across', 1)]);
    expect(fragments.map((f) => volume(f.mesh))).toEqual([
      expect.closeTo(0.5),
      expect.closeTo(0.5),
    ]);
  });
});

describe('gapDistance', () => {
  it('maps the 0..1 setting to a small-to-wide gap, 0.35 by default', () => {
    expect(gapDistance(0)).toBeCloseTo(0.05);
    expect(gapDistance(0.5)).toBeCloseTo(0.35);
    expect(gapDistance(1)).toBeCloseTo(0.65);
    expect(gapDistance(9)).toBeCloseTo(0.65);
  });
});

describe('cellOffset', () => {
  it('moves neighbouring pieces apart by the full gap along their shared cut', () => {
    const cuts = [aimPlane('across', 0.2), aimPlane('lengthwise', 0, 0.7)];
    const a = cellOffset('++', cuts, 0.4);
    const b = cellOffset('+-', cuts, 0.4); // differs only in the second cut
    const [nx, ny, nz] = cuts[1].normal;
    const along = (a[0] - b[0]) * nx + (a[1] - b[1]) * ny + (a[2] - b[2]) * nz;
    expect(along).toBeCloseTo(0.4);
  });

  it('does not move an uncut piece', () => {
    expect(cellOffset('', [], 0.4)).toEqual([0, 0, 0]);
  });
});

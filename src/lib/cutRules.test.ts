import { describe, expect, it } from 'vitest';
import { MIN_CUT_GAP, snapYaw, tooCloseTo } from './cutRules';
import { aimPlane } from './slice';

const lengthwise = (offset: number, yaw: number) => ({
  direction: 'lengthwise' as const,
  yaw,
  ...aimPlane('lengthwise', offset, yaw),
});
const across = (offset: number) => ({
  direction: 'across' as const,
  yaw: 0,
  ...aimPlane('across', offset),
});

describe('snapYaw', () => {
  it('turns a nearly parallel lengthwise knife to exactly parallel', () => {
    expect(snapYaw(0.25, [lengthwise(0, 0.1)])).toBe(0.1);
  });

  it('snaps the other way round too (facing the opposite side)', () => {
    expect(snapYaw(Math.PI + 0.1, [lengthwise(0, 0)])).toBeCloseTo(Math.PI);
  });

  it('leaves clearly different angles alone, and ignores across cuts', () => {
    expect(snapYaw(1.2, [lengthwise(0, 0)])).toBe(1.2);
    expect(snapYaw(0.05, [across(0)])).toBe(0.05);
  });
});

describe('tooCloseTo', () => {
  it('flags a parallel cut that would leave a sliver', () => {
    const cuts = [across(0.1), across(0.5)];
    expect(tooCloseTo(aimPlane('across', 0.5 + MIN_CUT_GAP / 2), cuts)).toBe(1);
  });

  it('allows parallel cuts that are far enough apart', () => {
    expect(tooCloseTo(aimPlane('across', 0.1 + MIN_CUT_GAP * 1.5), [across(0.1)])).toBeNull();
  });

  it('measures correctly when the parallel cut faces the other way', () => {
    const existing = lengthwise(0.3, 0); // the plane right . p = 0.3, facing left
    const flipped = aimPlane('lengthwise', -0.35, Math.PI); // the same place, facing right
    expect(tooCloseTo(flipped, [existing])).toBe(0);
  });

  it('ignores cuts that cross instead of running parallel', () => {
    expect(tooCloseTo(aimPlane('across', 0), [lengthwise(0, 0)])).toBeNull();
  });
});

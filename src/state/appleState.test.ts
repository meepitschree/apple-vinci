import { describe, expect, it } from 'vitest';
import { aimPlane } from '../lib/slice';
import {
  appleReducer,
  initialAppleState,
  isOriginal,
  MAX_CUTS,
  type AppleState,
  type Cut,
} from './appleState';

const across = (offset: number): Cut => ({
  direction: 'across',
  yaw: 0,
  ...aimPlane('across', offset),
});

describe('appleReducer', () => {
  it('toggles the exploded view and back', () => {
    const once = appleReducer(initialAppleState, { type: 'toggleExploded' });
    expect(once.exploded).toBe(true);
    expect(appleReducer(once, { type: 'toggleExploded' }).exploded).toBe(false);
  });

  it('adds cuts in order', () => {
    let state = appleReducer(initialAppleState, { type: 'addCut', cut: across(0.1) });
    state = appleReducer(state, { type: 'addCut', cut: across(0.4) });
    expect(state.cuts.map((c) => c.constant)).toEqual([0.1, 0.4]);
  });

  it(`stops at ${MAX_CUTS} cuts`, () => {
    let state: AppleState = initialAppleState;
    for (let i = 0; i < MAX_CUTS + 2; i++) {
      state = appleReducer(state, { type: 'addCut', cut: across(i / 10) });
    }
    expect(state.cuts).toHaveLength(MAX_CUTS);
  });

  it('returns the same object for no-op actions', () => {
    expect(appleReducer(initialAppleState, { type: 'setGap', gap: initialAppleState.gap })).toBe(
      initialAppleState,
    );
  });

  it('resets everything back to the original apple', () => {
    let state = appleReducer(initialAppleState, { type: 'addCut', cut: across(0.2) });
    state = appleReducer(state, { type: 'toggleExploded' });
    state = appleReducer(state, { type: 'toggleShading' });
    state = appleReducer(state, { type: 'setColor', color: '#e0687a' });
    state = appleReducer(state, { type: 'toggleStriations' });
    state = appleReducer(state, { type: 'setGap', gap: 0.9 });
    expect(isOriginal(state)).toBe(false);
    expect(appleReducer(state, { type: 'reset' })).toEqual(initialAppleState);
  });

  it('does not mutate the previous state', () => {
    const before = structuredClone(initialAppleState);
    appleReducer(initialAppleState, { type: 'toggleShading' });
    appleReducer(initialAppleState, { type: 'addCut', cut: across(0.2) });
    expect(initialAppleState).toEqual(before);
  });
});

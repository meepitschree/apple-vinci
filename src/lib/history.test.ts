import { describe, expect, it } from 'vitest';
import {
  canRedo,
  canUndo,
  currentState,
  goTo,
  MAX_HISTORY,
  record,
  redo,
  startHistory,
  undo,
} from './history';

const build = (...states: number[]) =>
  states.reduce((h, s) => record(h, s, `set ${s}`, 0), startHistory(0, 'Original', 0));

describe('history', () => {
  it('records changes in order and shows the latest', () => {
    const h = build(1, 2, 3);
    expect(h.entries.map((e) => e.label)).toEqual(['Original', 'set 1', 'set 2', 'set 3']);
    expect(currentState(h)).toBe(3);
  });

  it('goes back to an older version without losing later ones', () => {
    const back = goTo(build(1, 2, 3), 1);
    expect(currentState(back)).toBe(1);
    expect(back.entries).toHaveLength(4);
    expect(canRedo(back)).toBe(true);
    expect(currentState(redo(back))).toBe(2);
  });

  it('drops later versions when a new change is made from an older one', () => {
    const branched = record(goTo(build(1, 2, 3), 1), 9, 'set 9', 0);
    expect(branched.entries.map((e) => e.state)).toEqual([0, 1, 9]);
    expect(canRedo(branched)).toBe(false);
  });

  it('undo and redo stop at the ends', () => {
    const start = startHistory(0, 'Original');
    expect(canUndo(start)).toBe(false);
    expect(undo(start)).toBe(start);
    expect(redo(start)).toBe(start);
  });

  it('keeps the original when trimming old steps', () => {
    let h = startHistory(0, 'Original', 0);
    for (let i = 1; i <= MAX_HISTORY + 20; i++) h = record(h, i, `set ${i}`, 0);
    expect(h.entries).toHaveLength(MAX_HISTORY);
    expect(h.entries[0].label).toBe('Original');
    expect(currentState(h)).toBe(MAX_HISTORY + 20);
  });

  it('clamps jumps outside the list', () => {
    expect(goTo(build(1, 2), 99).index).toBe(2);
    expect(goTo(build(1, 2), -5).index).toBe(0);
  });
});

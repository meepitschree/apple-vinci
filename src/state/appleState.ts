import type { SliceDirection, SlicePlane } from '../lib/slice';
import { DEFAULT_COLOR, nextPresetColor, normalizeHex } from '../lib/varieties';

export type Shading = 'smooth' | 'flat';

export const MAX_CUTS = 5;

/**
 * A cut that has been made: which way the knife went, where (as a plane in apple space),
 * and the camera angle it was made from.
 */
export interface Cut extends SlicePlane {
  direction: SliceDirection;
  yaw: number;
}

/** Procedural skin detail. Amounts run 0..1; 0.5 is the default look. */
export interface Striations {
  enabled: boolean;
  /** Strength of the vertical streaks. */
  streaks: number;
  /** How many flecks (lenticels) there are. */
  flecks: number;
  /** Yellowing around the stem. */
  blush: number;
}

export type StriationAmount = Exclude<keyof Striations, 'enabled'>;

/**
 * Everything a user can change about the apple. Kept small and serialisable so the
 * version history can store snapshots of it and any past version can be shown exactly.
 * Tool choice, knife aiming and in-progress slider drags are UI state in the store.
 */
export interface AppleState {
  exploded: boolean;
  /** Cuts in the order they were made; each one slices every piece it passes through. */
  cuts: Cut[];
  shading: Shading;
  /** Skin color, lowercase sRGB hex: a preset or any custom color. */
  color: string;
  striations: Striations;
  /** Space between cut pieces, 0..1 (see `gapDistance`). */
  gap: number;
}

export const initialAppleState: AppleState = {
  exploded: false,
  cuts: [],
  shading: 'smooth',
  color: DEFAULT_COLOR,
  striations: { enabled: true, streaks: 0.5, flecks: 0.5, blush: 0.5 },
  gap: 0.5,
};

export type AppleAction =
  | { type: 'toggleExploded' }
  | { type: 'addCut'; cut: Cut }
  | { type: 'setShading'; shading: Shading }
  | { type: 'toggleShading' }
  | { type: 'setColor'; color: string }
  | { type: 'cycleColor' }
  | { type: 'setStriations'; changes: Partial<Striations> }
  | { type: 'toggleStriations' }
  | { type: 'setGap'; gap: number }
  | { type: 'reset' };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const sameStriations = (a: Striations, b: Striations) =>
  a.enabled === b.enabled &&
  a.streaks === b.streaks &&
  a.flecks === b.flecks &&
  a.blush === b.blush;

/** Whether the apple looks exactly as it did at the start. */
export function isOriginal(state: AppleState): boolean {
  return (
    state.exploded === initialAppleState.exploded &&
    state.cuts.length === 0 &&
    state.shading === initialAppleState.shading &&
    state.color === initialAppleState.color &&
    sameStriations(state.striations, initialAppleState.striations) &&
    state.gap === initialAppleState.gap
  );
}

/**
 * Pure state transition. Returns the same object when nothing changes, so callers
 * (and the history) can cheaply skip no-ops.
 */
export function appleReducer(state: AppleState, action: AppleAction): AppleState {
  switch (action.type) {
    case 'toggleExploded':
      return { ...state, exploded: !state.exploded };
    case 'addCut':
      return state.cuts.length >= MAX_CUTS
        ? state
        : { ...state, cuts: [...state.cuts, action.cut] };
    case 'setShading':
      return state.shading === action.shading ? state : { ...state, shading: action.shading };
    case 'toggleShading':
      return { ...state, shading: state.shading === 'smooth' ? 'flat' : 'smooth' };
    case 'setColor': {
      const color = normalizeHex(action.color);
      return state.color === color ? state : { ...state, color };
    }
    case 'cycleColor':
      return { ...state, color: nextPresetColor(state.color) };
    case 'setStriations': {
      const next: Striations = { ...state.striations };
      for (const [key, value] of Object.entries(action.changes) as [keyof Striations, unknown][]) {
        if (key === 'enabled') next.enabled = Boolean(value);
        else next[key] = clamp01(Number(value));
      }
      return sameStriations(next, state.striations) ? state : { ...state, striations: next };
    }
    case 'toggleStriations':
      return {
        ...state,
        striations: { ...state.striations, enabled: !state.striations.enabled },
      };
    case 'setGap': {
      const gap = clamp01(action.gap);
      return state.gap === gap ? state : { ...state, gap };
    }
    case 'reset':
      return isOriginal(state) ? state : initialAppleState;
  }
}

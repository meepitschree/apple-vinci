import { presetName } from '../lib/varieties';
import { MAX_CUTS, type AppleAction, type AppleState, type StriationAmount } from './appleState';

const AMOUNT_NAMES: Record<StriationAmount, string> = {
  streaks: 'Streaks',
  flecks: 'Flecks',
  blush: 'Blush',
};

const percent = (v: number) => `${Math.round(v * 100)}%`;

/** A short, human-readable label for a recorded change, shown in the history panel. */
export function describeChange(prev: AppleState, next: AppleState, action: AppleAction): string {
  switch (action.type) {
    case 'addCut': {
      const direction = action.cut.direction === 'across' ? 'Horizontal' : 'Vertical';
      return `${direction} cut (${next.cuts.length} of ${MAX_CUTS})`;
    }
    case 'toggleExploded':
      return next.exploded ? 'Exploded' : 'Assembled';
    case 'setShading':
    case 'toggleShading':
      return next.shading === 'flat' ? 'Flat shading' : 'Smooth shading';
    case 'setColor':
    case 'cycleColor':
      return `Color: ${presetName(next.color) ?? next.color.toUpperCase()}`;
    case 'toggleStriations':
      return next.striations.enabled ? 'Texture on' : 'Texture off';
    case 'setStriations': {
      if (prev.striations.enabled !== next.striations.enabled) {
        return next.striations.enabled ? 'Texture on' : 'Texture off';
      }
      const changed = (Object.keys(AMOUNT_NAMES) as StriationAmount[]).filter(
        (k) => prev.striations[k] !== next.striations[k],
      );
      if (changed.length === 1) {
        return `${AMOUNT_NAMES[changed[0]]}: ${percent(next.striations[changed[0]])}`;
      }
      return 'Texture adjusted';
    }
    case 'setGap':
      return `Gap: ${percent(next.gap)}`;
    case 'reset':
      return 'Reset';
  }
}

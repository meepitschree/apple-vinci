import type { Vec3 } from './vec3';
import { parsePart } from './parts';

export interface ExplodePlan {
  /** How far the part moves when fully exploded, in model units. */
  offset: Vec3;
  /** When the part starts moving, as a fraction (0..1) of the whole animation. */
  delay: number;
}

/**
 * Where each part goes in the exploded view, given its resting position (its origin).
 * Stem and leaf lift first (together), then the wedges slide out from the centre, then the seeds
 * drift out of the core. The core stays put.
 */
export function explodePlan(name: string, origin: Vec3): ExplodePlan {
  const [x, , z] = origin;
  const len = Math.hypot(x, z);
  const out: Vec3 = len > 1e-6 ? [x / len, 0, z / len] : [0, 0, 0];

  switch (parsePart(name)?.kind) {
    // The leaf grows from the stem, so they lift off together and stay attached.
    case 'stem':
    case 'leaf':
      return { offset: [0, 0.5, 0], delay: 0 };
    case 'wedge':
      return { offset: [out[0] * 0.9, 0, out[2] * 0.9], delay: 0.15 };
    case 'seed':
      return { offset: [out[0] * 0.45, 0.1, out[2] * 0.45], delay: 0.4 };
    default:
      return { offset: [0, 0, 0], delay: 0 };
  }
}

/** Eased 0..1 progress for one part, given the overall 0..1 progress and its delay. */
export function partProgress(overall: number, delay: number): number {
  const t = Math.min(1, Math.max(0, (overall - delay) / (1 - delay)));
  return t * t * (3 - 2 * t);
}

/** Step `current` toward `target` by at most `maxStep`, without overshooting. */
export function moveTowards(current: number, target: number, maxStep: number): number {
  if (Math.abs(target - current) <= maxStep) return target;
  return current + Math.sign(target - current) * maxStep;
}

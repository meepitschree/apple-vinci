import type { SliceDirection, SlicePlane } from './slice';

/** The narrowest piece a cut may leave between itself and a parallel cut (~0.8 cm). */
export const MIN_CUT_GAP = 0.08;

/** Lengthwise cuts closer than this angle to an existing one snap to be parallel with it. */
export const SNAP_ANGLE = (20 * Math.PI) / 180;

interface CutLike extends SlicePlane {
  direction: SliceDirection;
  yaw: number;
}

/**
 * Two lengthwise cuts at a small angle would cross inside the apple and leave thin,
 * splintery wedges. If the knife is within SNAP_ANGLE of an existing lengthwise cut,
 * turn it to be exactly parallel with that cut instead (either way round).
 */
export function snapYaw(yaw: number, cuts: CutLike[]): number {
  for (const cut of cuts) {
    if (cut.direction !== 'lengthwise') continue;
    const alignment = Math.cos(yaw - cut.yaw);
    if (Math.abs(alignment) >= Math.cos(SNAP_ANGLE)) {
      return alignment > 0 ? cut.yaw : cut.yaw + Math.PI;
    }
  }
  return yaw;
}

/**
 * Why a cut can't be made here, or null if it's fine: it would leave a sliver thinner
 * than MIN_CUT_GAP against a parallel cut. Returns the 0-based index of that cut.
 */
export function tooCloseTo(plane: SlicePlane, cuts: SlicePlane[]): number | null {
  const [nx, ny, nz] = plane.normal;
  for (let i = 0; i < cuts.length; i++) {
    const [cx, cy, cz] = cuts[i].normal;
    const alignment = nx * cx + ny * cy + nz * cz;
    if (Math.abs(alignment) < 0.999) continue; // not parallel: they cross instead
    // Planes n.p = -c and (s n).p = -c' are |c - s c'| apart, where s = +/-1.
    const distance = Math.abs(plane.constant - Math.sign(alignment) * cuts[i].constant);
    if (distance < MIN_CUT_GAP) return i;
  }
  return null;
}

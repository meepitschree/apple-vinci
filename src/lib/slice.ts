import type { Vec3 } from './vec3';

export type SliceDirection = 'across' | 'lengthwise';

export interface SlicePlane {
  /** The plane is dot(normal, p) + constant = 0; the sign says which side a point is on. */
  normal: Vec3;
  constant: number;
}

/**
 * How far the knife can travel, in model units, for each direction: almost to the edge
 * of the apple's body (y -0.76 to 0.97, x and z about ±1.06), so you can take off the top
 * or a thin side slice, but never cut thin air.
 */
export const AIM_RANGE: Record<SliceDirection, [number, number]> = {
  across: [-0.72, 0.92],
  lengthwise: [-1, 1],
};

/** Where the knife starts: across through the middle of the seeds, lengthwise through the core. */
export const DEFAULT_AIM: Record<SliceDirection, number> = { across: 0.12, lengthwise: 0 };

/**
 * The wedges' own cut faces lie exactly on planes through the apple's axis. A knife that
 * lines up with one of them exactly would flicker (z-fighting), so lengthwise cuts are
 * nudged by a hair.
 */
const SEAM_NUDGE = 0.003;

export function clampAim(direction: SliceDirection, offset: number): number {
  const [min, max] = AIM_RANGE[direction];
  return Math.min(max, Math.max(min, offset));
}

/**
 * The knife as a plane.
 * - across: a horizontal cut at height `offset`.
 * - lengthwise: a vertical cut facing the viewer, `offset` along the camera's right
 *   vector (whose angle around the vertical axis is `yaw`).
 */
export function aimPlane(direction: SliceDirection, offset: number, yaw = 0): SlicePlane {
  if (direction === 'across') return { normal: [0, -1, 0], constant: offset };
  return { normal: [-Math.cos(yaw), 0, -Math.sin(yaw)], constant: offset + SEAM_NUDGE };
}

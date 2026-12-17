import { createLucideIcon } from 'lucide-react';

/**
 * Lucide has no "texture" icon, so this draws the usual hatched-square texture symbol in
 * the same style (24px grid, round strokes) as the rest of the icons.
 */
export const TextureIcon = createLucideIcon('Texture', [
  ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '3', key: 'frame' }],
  ['path', { d: 'M3 13 13 3', key: 'h1' }],
  ['path', { d: 'M3.5 20.5 20.5 3.5', key: 'h2' }],
  ['path', { d: 'M11 21 21 11', key: 'h3' }],
]);

/** A circle with a grid inside, for flat (faceted) shading; a plain circle is smooth. */
export const GridCircleIcon = createLucideIcon('GridCircle', [
  ['circle', { cx: '12', cy: '12', r: '9', key: 'ball' }],
  ['path', { d: 'M3 12h18', key: 'h0' }],
  ['path', { d: 'M4.2 7.5h15.6', key: 'h1' }],
  ['path', { d: 'M4.2 16.5h15.6', key: 'h2' }],
  ['path', { d: 'M12 3v18', key: 'v0' }],
  ['path', { d: 'M7.5 4.2v15.6', key: 'v1' }],
  ['path', { d: 'M16.5 4.2v15.6', key: 'v2' }],
]);

/** An apple outline with the knife's path through it: across (horizontal). */
export const CutAcrossIcon = createLucideIcon('CutAcross', [
  ['circle', { cx: '12', cy: '12', r: '7', key: 'apple' }],
  ['path', { d: 'M2 12h20', key: 'knife' }],
]);

/** An apple outline with the knife's path through it: lengthwise (vertical). */
export const CutLengthwiseIcon = createLucideIcon('CutLengthwise', [
  ['circle', { cx: '12', cy: '12', r: '7', key: 'apple' }],
  ['path', { d: 'M12 2v20', key: 'knife' }],
]);

/** Two apple halves pulled apart, for the gap between pieces. */
export const GapIcon = createLucideIcon('Gap', [
  ['path', { d: 'M10 5a7 7 0 0 0 0 14z', key: 'left' }],
  ['path', { d: 'M14 5a7 7 0 0 1 0 14z', key: 'right' }],
]);

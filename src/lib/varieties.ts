export interface ColorPreset {
  name: string;
  /** Skin color as a lowercase sRGB hex string. */
  hex: string;
}

/** Preset apple colors. Only the color changes, so the surface detail is kept. */
export const COLOR_PRESETS: ColorPreset[] = [
  { name: 'Red Delicious', hex: '#b5352a' },
  { name: 'Granny Smith', hex: '#7cad3f' },
  { name: 'Golden Delicious', hex: '#dcae3a' },
  { name: 'Pink Lady', hex: '#e0687a' },
];

export const DEFAULT_COLOR = COLOR_PRESETS[0].hex;

/** Normalises a CSS hex color ("#ABC", "#AABBCC") to lowercase "#aabbcc". */
export function normalizeHex(hex: string): string {
  const h = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(h)) return `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`;
  return h;
}

/** The preset's name for a color, or null for a custom color. */
export function presetName(hex: string): string | null {
  return COLOR_PRESETS.find((p) => p.hex === normalizeHex(hex))?.name ?? null;
}

/** The next preset after this color (for the C shortcut); custom colors go to the first. */
export function nextPresetColor(hex: string): string {
  const i = COLOR_PRESETS.findIndex((p) => p.hex === normalizeHex(hex));
  return COLOR_PRESETS[(i + 1) % COLOR_PRESETS.length].hex;
}

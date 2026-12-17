export type PartKind = 'wedge' | 'core' | 'seed' | 'stem' | 'leaf';

export interface ParsedPart {
  kind: PartKind;
  /** 1-based index for numbered parts (Wedge_2 -> 2). */
  index?: number;
}

/**
 * Reads a part name from the model contract (see README). Returns null for anything
 * else, such as the GLB's per-material sub-meshes ("Wedge_1_1").
 */
export function parsePart(name: string): ParsedPart | null {
  const numbered = /^(Wedge|Seed)_(\d+)$/.exec(name);
  if (numbered) {
    return { kind: numbered[1] === 'Wedge' ? 'wedge' : 'seed', index: Number(numbered[2]) };
  }
  if (name === 'Core') return { kind: 'core' };
  if (name === 'Stem') return { kind: 'stem' };
  if (name === 'Leaf') return { kind: 'leaf' };
  return null;
}

export const WEDGE_COUNT = 4;
export const SEED_COUNT = 5;

/** Display name for the selection card, e.g. "Wedge 2 of 4". */
export function partTitle(name: string): string {
  const part = parsePart(name);
  switch (part?.kind) {
    case 'wedge':
      return `Wedge ${part.index} of ${WEDGE_COUNT}`;
    case 'seed':
      return `Seed ${part.index} of ${SEED_COUNT}`;
    case 'core':
      return 'Core';
    case 'stem':
      return 'Stem';
    case 'leaf':
      return 'Leaf';
    default:
      return name;
  }
}

/**
 * What a cut piece is made of, for the selection card, e.g. "flesh, core, 2 seeds".
 * Listed outside-in. The wedges are how the model is built, not something a person sees,
 * so any number of wedge fragments reads as "flesh"; seeds are counted.
 */
export function describeContents(kinds: PartKind[]): string {
  const has = (kind: PartKind) => kinds.includes(kind);
  const seeds = kinds.filter((k) => k === 'seed').length;
  return [
    has('wedge') && 'flesh',
    has('stem') && 'stem',
    has('leaf') && 'leaf',
    has('core') && 'core',
    seeds > 0 && (seeds === 1 ? '1 seed' : `${seeds} seeds`),
  ]
    .filter(Boolean)
    .join(', ');
}

import { describe, expect, it } from 'vitest';
import { describeContents } from './parts';

describe('describeContents', () => {
  it('lists parts outside-in, wedges as flesh, and counts seeds', () => {
    expect(describeContents(['seed', 'wedge', 'core', 'seed', 'wedge'])).toBe(
      'flesh, core, 2 seeds',
    );
  });

  it('says "1 seed" for a single seed', () => {
    expect(describeContents(['wedge', 'seed'])).toBe('flesh, 1 seed');
  });
});

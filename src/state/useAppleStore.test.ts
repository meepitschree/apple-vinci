import { describe, expect, it } from 'vitest';
import { useAppleStore } from './useAppleStore';

describe('useAppleStore preview', () => {
  it('clears a leftover preview when a real change is dispatched', () => {
    const store = useAppleStore.getState();
    store.setPreview({ color: '#8e44ad' });
    store.dispatch({ type: 'setColor', color: '#7cad3f' });
    expect(useAppleStore.getState().preview).toBeNull();
    expect(useAppleStore.getState().state.color).toBe('#7cad3f');
  });
});

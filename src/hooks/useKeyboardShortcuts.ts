import { useEffect } from 'react';
import { MAX_CUTS } from '../state/appleState';
import { useAppleStore } from '../state/useAppleStore';

const AIM_STEP = 0.05;

/**
 * H navigate, V select, S slice tool, Enter cut, arrows aim the knife, E explode, F smooth/flat,
 * C next preset color, T striations on/off,
 * R reset, Esc leave slicing or clear the selection, Cmd/Ctrl+Z undo, Shift+Cmd/Ctrl+Z redo.
 */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;

      // Version history: Cmd/Ctrl+Z undo, Shift+Cmd/Ctrl+Z or Ctrl+Y redo.
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'z' || k === 'y') {
          e.preventDefault();
          const { undo, redo } = useAppleStore.getState();
          if (k === 'y' || e.shiftKey) redo();
          else undo();
        }
        return;
      }
      if (e.altKey) return;
      const store = useAppleStore.getState();
      const slicing = store.tool === 'slice';
      const canAim = slicing && store.state.cuts.length < MAX_CUTS;

      // Let focused buttons handle Enter and Space themselves, except that Enter always
      // cuts while aiming (the Slice button usually still has focus at that point).
      const onButton = Boolean(target?.closest('button'));
      if (onButton && (e.key === ' ' || (e.key === 'Enter' && !canAim))) return;
      const across = store.aim.direction === 'across';
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      if (e.repeat && !key.startsWith('Arrow')) return;
      switch (key) {
        case 'h':
          store.setTool('navigate');
          break;
        case 'v':
          store.setTool('select');
          break;
        case 's':
          store.setTool(slicing ? 'navigate' : 'slice');
          break;
        case 'Enter':
          if (!canAim) return;
          // Show the knife line first, so a cut never happens where you can't see it.
          if (store.aimShown) store.requestCut();
          else store.setAimShown(true);
          break;
        case 'ArrowUp':
        case 'ArrowDown':
          if (!canAim || !across) return;
          store.nudgeAim(key === 'ArrowUp' ? AIM_STEP : -AIM_STEP);
          break;
        case 'ArrowLeft':
        case 'ArrowRight':
          if (!canAim || across) return;
          store.nudgeAim(key === 'ArrowRight' ? AIM_STEP : -AIM_STEP);
          break;
        case 'e':
          if (slicing) return;
          store.dispatch({ type: 'toggleExploded' });
          break;
        case 'f':
          store.dispatch({ type: 'toggleShading' });
          break;
        case 'c':
          store.dispatch({ type: 'cycleColor' });
          break;
        case 't':
          store.dispatch({ type: 'toggleStriations' });
          break;
        case 'r':
          store.dispatch({ type: 'reset' });
          break;
        case 'Escape':
          if (slicing) store.setTool('navigate');
          else if (store.selected) store.setSelected(null);
          else return;
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

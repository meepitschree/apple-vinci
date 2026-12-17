/**
 * A linear version history: every recorded change is a snapshot plus a label.
 *
 * `index` points at the version being shown. Going back only moves the index, so later
 * versions stay available (redo). Recording a new change while looking at an earlier
 * version drops the later ones, like undo in most apps.
 *
 * Snapshots are whole state objects. The apple's state is tiny (a few flags and at most
 * five planes), and the reducer never mutates it, so unchanged parts are shared between
 * snapshots anyway.
 */
export interface HistoryEntry<T> {
  state: T;
  label: string;
  /** When the change was made (ms since epoch). */
  at: number;
}

export interface History<T> {
  entries: HistoryEntry<T>[];
  index: number;
}

/** Oldest steps are dropped beyond this; the very first ("Original") is always kept. */
export const MAX_HISTORY = 100;

export function startHistory<T>(state: T, label: string, at = Date.now()): History<T> {
  return { entries: [{ state, label, at }], index: 0 };
}

export function record<T>(
  history: History<T>,
  state: T,
  label: string,
  at = Date.now(),
): History<T> {
  let entries = [...history.entries.slice(0, history.index + 1), { state, label, at }];
  if (entries.length > MAX_HISTORY) {
    entries = [entries[0], ...entries.slice(entries.length - (MAX_HISTORY - 1))];
  }
  return { entries, index: entries.length - 1 };
}

/** Show version `index` (clamped). Returns the same object when nothing changes. */
export function goTo<T>(history: History<T>, index: number): History<T> {
  const clamped = Math.min(history.entries.length - 1, Math.max(0, index));
  return clamped === history.index ? history : { ...history, index: clamped };
}

export const undo = <T>(history: History<T>) => goTo(history, history.index - 1);
export const redo = <T>(history: History<T>) => goTo(history, history.index + 1);
export const canUndo = <T>(history: History<T>) => history.index > 0;
export const canRedo = <T>(history: History<T>) => history.index < history.entries.length - 1;
export const currentState = <T>(history: History<T>) => history.entries[history.index].state;

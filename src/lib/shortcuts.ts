const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Undo/redo keys as shown to the user, and in aria-keyshortcuts form. */
export const UNDO_KEYS = isMac ? '⌘Z' : 'Ctrl+Z';
export const REDO_KEYS = isMac ? '⇧⌘Z' : 'Ctrl+Y';
export const UNDO_ARIA = isMac ? 'Meta+Z' : 'Control+Z';

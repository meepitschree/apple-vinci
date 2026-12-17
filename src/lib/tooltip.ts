/** Tooltip text used across both toolbars: "Name (Key)", or just the name. */
export const tooltip = (label: string, shortcut?: string) =>
  shortcut ? `${label} (${shortcut})` : label;

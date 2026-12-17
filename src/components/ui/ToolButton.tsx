import type { LucideIcon } from 'lucide-react';
import { tooltip } from '../../lib/tooltip';

interface ToolButtonProps {
  icon: LucideIcon;
  label: string;
  /** Keyboard shortcut, shown in the tooltip as "Label (K)". */
  shortcut?: string;
  /** The shortcut in aria-keyshortcuts form, when it differs (e.g. "Meta+Z" for ⌘Z). */
  ariaShortcut?: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/** An icon-only tool button; its name and shortcut show in a tooltip on hover or focus. */
export function ToolButton({
  icon: Icon,
  label,
  shortcut,
  ariaShortcut,
  pressed,
  disabled,
  onClick,
}: ToolButtonProps) {
  return (
    <button
      type="button"
      className="tool"
      aria-pressed={pressed}
      aria-label={label}
      aria-keyshortcuts={ariaShortcut ?? shortcut}
      disabled={disabled}
      data-tooltip={tooltip(label, shortcut)}
      onClick={onClick}
    >
      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

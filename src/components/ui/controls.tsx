import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Live while dragging, recorded once on release.
 *
 * Range and color inputs fire `input` continuously while dragging and `change` once when
 * the user lets go (or closes the picker). `onPreview` gets every intermediate value so
 * the 3D view can follow along; `onCommit` gets the final one, which is what goes into
 * the version history, so a drag is one step rather than hundreds.
 */
function useCommitOnChange<T extends HTMLInputElement>(onCommit: (value: string) => void) {
  const ref = useRef<T>(null);
  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });
  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    // A value previewed but not yet committed: if the control goes away first (its
    // popover closed before the picker sent `change`), commit it then instead of losing it.
    let pending = false;
    const onInput = () => {
      pending = true;
    };
    const onChange = () => {
      pending = false;
      commit.current(input.value);
    };
    input.addEventListener('input', onInput);
    input.addEventListener('change', onChange);
    return () => {
      input.removeEventListener('input', onInput);
      input.removeEventListener('change', onChange);
      if (pending) commit.current(input.value);
    };
  }, []);
  return ref;
}

interface AmountSliderProps {
  label: string;
  /** Shown instead of the label text (which stays as the accessible name and tooltip). */
  icon?: LucideIcon;
  /** 0..1 */
  value: number;
  disabled?: boolean;
  onPreview: (value: number) => void;
  onCommit: (value: number) => void;
}

export function AmountSlider({
  label,
  icon: Icon,
  value,
  disabled,
  onPreview,
  onCommit,
}: AmountSliderProps) {
  const [draft, setDraft] = useState<number | null>(null);
  const ref = useCommitOnChange<HTMLInputElement>((v) => {
    setDraft(null);
    onCommit(Number(v));
  });
  const shown = draft ?? value;
  const percent = `${Math.round(shown * 100)}%`;
  return (
    <label className="slider-row" data-tooltip={Icon ? label : undefined}>
      {Icon ? (
        <Icon size={16} strokeWidth={1.75} aria-hidden="true" className="slider-icon" />
      ) : (
        <span>{label}</span>
      )}
      <input
        ref={ref}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={shown}
        disabled={disabled}
        aria-label={Icon ? label : undefined}
        aria-valuetext={percent}
        onChange={(e) => {
          const v = Number(e.target.value);
          setDraft(v);
          onPreview(v);
        }}
      />
      <output>{percent}</output>
    </label>
  );
}

interface ColorInputProps {
  value: string;
  onPreview: (value: string) => void;
  onCommit: (value: string) => void;
  children: ReactNode;
}

export function ColorInput({ value, onPreview, onCommit, children }: ColorInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const ref = useCommitOnChange<HTMLInputElement>((v) => {
    setDraft(null);
    onCommit(v);
  });
  return (
    <label className="color-input">
      <input
        ref={ref}
        type="color"
        aria-label="Custom color"
        className="visually-hidden-input"
        value={draft ?? value}
        onChange={(e) => {
          setDraft(e.target.value);
          onPreview(e.target.value);
        }}
      />
      {children}
    </label>
  );
}

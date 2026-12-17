import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';

interface PopoverProps {
  open: boolean;
  onClose: () => void;
  label: string;
  trigger: (props: {
    'aria-haspopup': 'dialog';
    'aria-expanded': boolean;
    ref: RefObject<HTMLButtonElement | null>;
  }) => ReactNode;
  children: ReactNode;
  /** 'end' lines the panel up with the button's right edge (for buttons near the edge). */
  align?: 'center' | 'end';
}

/**
 * A small panel that opens above its button. Closes on Escape (focus goes back to the
 * button) or a click anywhere outside it; moves focus into itself when it opens.
 */
export function Popover({
  open,
  onClose,
  label,
  trigger,
  children,
  align = 'center',
}: PopoverProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Focus the first control, or the panel itself so Escape still works.
    (panel.current?.querySelector<HTMLElement>('button, input') ?? panel.current)?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, onClose]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onClose();
    button.current?.focus();
  };

  return (
    <div className="popover-anchor" ref={wrapper}>
      {trigger({ 'aria-haspopup': 'dialog', 'aria-expanded': open, ref: button })}
      {open && (
        <div
          className={align === 'end' ? 'popover popover-end' : 'popover'}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          ref={panel}
          onKeyDown={onKeyDown}
        >
          {children}
        </div>
      )}
    </div>
  );
}

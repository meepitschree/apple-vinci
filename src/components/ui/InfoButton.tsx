import { Info } from 'lucide-react';
import { useState } from 'react';
import { REDO_KEYS, UNDO_KEYS } from '../../lib/shortcuts';
import { tooltip } from '../../lib/tooltip';
import { Popover } from './Popover';

type Control = [keys: string[], action: string];

/** Grouped by where each control lives on screen. */
const SECTIONS: { title: string; controls: Control[] }[] = [
  {
    title: 'Camera',
    controls: [
      [['Drag'], 'Orbit'],
      [['Scroll'], 'Zoom'],
      [['Axes'], 'Snap the view (bottom left)'],
    ],
  },
  {
    title: 'Tools (left bar)',
    controls: [
      [['H'], 'Navigate'],
      [['V'], 'Select a piece'],
      [['S'], 'Slice: click the apple to cut'],
      [['Arrows', 'Enter'], 'Aim and cut with keys'],
      [[UNDO_KEYS], 'Undo'],
      [[REDO_KEYS], 'Redo'],
      [['R'], 'Reset'],
      [['Esc'], 'Done / close'],
    ],
  },
  {
    title: 'View (bottom bar)',
    controls: [
      [['E'], 'Explode'],
      [['C'], 'Next color'],
      [['T'], 'Texture on/off'],
      [['F'], 'Smooth/flat'],
    ],
  },
];

/** The "i" in the bottom-right corner: what this is, and every control. */
export function InfoButton() {
  const [open, setOpen] = useState(false);
  return (
    <div className="info">
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        label="About"
        align="end"
        trigger={(props) => (
          <button
            {...props}
            type="button"
            className="tool info-button"
            aria-label="About and controls"
            data-tooltip={tooltip('About')}
            onClick={() => setOpen((o) => !o)}
          >
            <Info size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      >
        <h2 className="info-title">It's an apple!</h2>
        <p className="info-text">
          Play around with slicing and exploring all the different pieces :)
        </p>
        {SECTIONS.map(({ title, controls }) => (
          <section key={title} className="info-section">
            <h3 className="info-heading">{title}</h3>
            <dl className="info-controls">
              {controls.map(([keys, action]) => (
                <div key={action}>
                  <dt>
                    {keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </Popover>
    </div>
  );
}

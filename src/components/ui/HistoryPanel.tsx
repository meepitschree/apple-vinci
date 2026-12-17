import { ChevronDown, ChevronUp, Redo, Undo } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { canRedo, canUndo } from '../../lib/history';
import { REDO_KEYS, UNDO_KEYS } from '../../lib/shortcuts';
import { useAppleStore } from '../../state/useAppleStore';

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

/**
 * Version history, top right. Every recorded change is listed; clicking one shows that
 * version. Later versions stay (dimmed) until a new change is made from an older one.
 */
export function HistoryPanel() {
  const history = useAppleStore((s) => s.history);
  const goToVersion = useAppleStore((s) => s.goToVersion);
  const undo = useAppleStore((s) => s.undo);
  const redo = useAppleStore((s) => s.redo);
  const [open, setOpen] = useState(true);
  const currentRef = useRef<HTMLButtonElement>(null);

  // Keep the version being shown in view as the list grows or you step through it.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' });
  }, [history.index, history.entries.length, open]);

  const viewingOlder = canRedo(history);

  return (
    <aside className="history" aria-label="Version history">
      <header className="history-header">
        <h2 id="history-heading">History</h2>
        <div className="history-actions">
          <button
            type="button"
            className="icon-button"
            aria-label={`Undo (${UNDO_KEYS})`}
            title={`Undo (${UNDO_KEYS})`}
            disabled={!canUndo(history)}
            onClick={undo}
          >
            <Undo size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={`Redo (${REDO_KEYS})`}
            title={`Redo (${REDO_KEYS})`}
            disabled={!canRedo(history)}
            onClick={redo}
          >
            <Redo size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-expanded={open}
            aria-controls="history-list"
            aria-label={open ? 'Collapse history' : 'Expand history'}
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <ChevronUp size={16} aria-hidden="true" />
            ) : (
              <ChevronDown size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {open && (
        <>
          <ol id="history-list" className="history-list" aria-labelledby="history-heading">
            {history.entries.map((entry, i) => {
              const current = i === history.index;
              return (
                <li key={`${i}-${entry.at}`}>
                  <button
                    type="button"
                    ref={current ? currentRef : undefined}
                    className={`history-entry${i > history.index ? ' is-later' : ''}`}
                    aria-current={current ? 'step' : undefined}
                    onClick={() => goToVersion(i)}
                  >
                    <span className="history-step">{i}</span>
                    <span className="history-label">{entry.label}</span>
                    <time dateTime={new Date(entry.at).toISOString()}>
                      {timeFormat.format(entry.at)}
                    </time>
                  </button>
                </li>
              );
            })}
          </ol>
          {viewingOlder && (
            <p className="history-note" role="status">
              Viewing an earlier version. A new change here replaces the later steps.
            </p>
          )}
        </>
      )}
    </aside>
  );
}

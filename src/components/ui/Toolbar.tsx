import { canUndo } from '../../lib/history';
import { UNDO_ARIA, UNDO_KEYS } from '../../lib/shortcuts';
import { MousePointer2, RotateCcw, Rotate3d, Slice, Undo2, type LucideIcon } from 'lucide-react';
import type { SliceDirection } from '../../lib/slice';
import { isOriginal, MAX_CUTS } from '../../state/appleState';
import { AmountSlider } from './controls';
import { ToolButton } from './ToolButton';
import { CutAcrossIcon, CutLengthwiseIcon, GapIcon } from './icons';
import { useAppleStore } from '../../state/useAppleStore';

const DIRECTIONS: { value: SliceDirection; label: string; icon: LucideIcon }[] = [
  { value: 'across', label: 'Horizontal', icon: CutAcrossIcon },
  { value: 'lengthwise', label: 'Vertical', icon: CutLengthwiseIcon },
];

/**
 * Tools (what the pointer does) in a column on the left of the 3D view; the slice tool's
 * options open right beside the Slice button. View settings live in the bottom bar.
 * Every button also has a keyboard shortcut.
 */
export function Toolbar() {
  const tool = useAppleStore((s) => s.tool);
  const setTool = useAppleStore((s) => s.setTool);
  const aimDirection = useAppleStore((s) => s.aim.direction);
  const setAimDirection = useAppleStore((s) => s.setAimDirection);
  const aimProblem = useAppleStore((s) => s.aimProblem);
  const cutCount = useAppleStore((s) => s.state.cuts.length);
  const canCut = cutCount < MAX_CUTS;
  const untouched = useAppleStore((s) => isOriginal(s.state));
  const dispatch = useAppleStore((s) => s.dispatch);
  const undoable = useAppleStore((s) => canUndo(s.history));
  const undo = useAppleStore((s) => s.undo);

  return (
    <div className="toolbar-wrap">
      <div className="toolbar" role="toolbar" aria-label="Apple tools" aria-orientation="vertical">
        <ToolButton
          icon={Rotate3d}
          label="Navigate"
          shortcut="H"
          pressed={tool === 'navigate'}
          onClick={() => setTool('navigate')}
        />
        <ToolButton
          icon={MousePointer2}
          label="Select"
          shortcut="V"
          pressed={tool === 'select'}
          onClick={() => setTool('select')}
        />
        {/* The slice options open right beside the Slice button. */}
        <div className="tool-anchor">
          <ToolButton
            icon={Slice}
            label="Slice"
            shortcut="S"
            pressed={tool === 'slice'}
            onClick={() => setTool('slice')}
          />
          {tool === 'slice' && (
            <div className="tool-options" role="group" aria-label="Knife">
              <div className="tool-options-row">
                <div className="segmented" role="group" aria-label="Knife direction">
                  {DIRECTIONS.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      className="segmented-icon"
                      aria-pressed={aimDirection === d.value}
                      aria-label={d.label}
                      data-tooltip={d.label}
                      disabled={!canCut}
                      onClick={() => setAimDirection(d.value)}
                    >
                      <d.icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <GapSlider />
                <span className="tool-count" data-tooltip="Cuts used">
                  <span aria-hidden="true">
                    {cutCount}/{MAX_CUTS}
                  </span>
                  <span className="sr-only">
                    {cutCount} of {MAX_CUTS} cuts used
                  </span>
                </span>
              </div>
              {aimProblem && canCut && (
                <span className="tool-hint tool-problem" role="status">
                  {aimProblem}
                </span>
              )}
            </div>
          )}
        </div>
        <span className="toolbar-divider" aria-hidden="true" />
        <ToolButton
          icon={Undo2}
          label="Undo"
          shortcut={UNDO_KEYS}
          ariaShortcut={UNDO_ARIA}
          disabled={!undoable}
          onClick={undo}
        />
        <ToolButton
          icon={RotateCcw}
          label="Reset"
          shortcut="R"
          disabled={untouched}
          onClick={() => dispatch({ type: 'reset' })}
        />
      </div>
    </div>
  );
}

/** How far apart the cut pieces sit. Shown live while dragging, recorded on release. */
function GapSlider() {
  const gap = useAppleStore((s) => s.state.gap);
  const dispatch = useAppleStore((s) => s.dispatch);
  const setPreview = useAppleStore((s) => s.setPreview);
  return (
    <AmountSlider
      label="Gap between pieces"
      icon={GapIcon}
      value={gap}
      onPreview={(v) => setPreview({ gap: v })}
      onCommit={(v) => {
        setPreview(null);
        dispatch({ type: 'setGap', gap: v });
      }}
    />
  );
}

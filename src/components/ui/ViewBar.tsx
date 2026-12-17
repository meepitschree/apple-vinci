import { Circle, Expand, Plus, Shrink, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { COLOR_PRESETS, presetName } from '../../lib/varieties';
import type { Shading, StriationAmount } from '../../state/appleState';
import { useAppleStore } from '../../state/useAppleStore';
import { AmountSlider, ColorInput } from './controls';
import { GridCircleIcon, TextureIcon } from './icons';
import { tooltip } from '../../lib/tooltip';
import { Popover } from './Popover';
import { ToolButton } from './ToolButton';

const SHADINGS: { value: Shading; label: string; icon: LucideIcon }[] = [
  { value: 'smooth', label: 'Smooth', icon: Circle },
  { value: 'flat', label: 'Flat', icon: GridCircleIcon },
];

const AMOUNTS: { key: StriationAmount; label: string }[] = [
  { key: 'streaks', label: 'Streaks' },
  { key: 'flecks', label: 'Flecks' },
  { key: 'blush', label: 'Blush' },
];

type PopoverName = 'color' | 'texture';

/**
 * View settings along the bottom of the 3D view: explode, color, texture and shading.
 * Icons only; each control's name and shortcut show in a tooltip on hover or focus.
 * Color and texture open small popovers with their options.
 */
export function ViewBar() {
  const exploded = useAppleStore((s) => s.state.exploded);
  // The apple stays assembled while slicing.
  const slicing = useAppleStore((s) => s.tool === 'slice');
  const shading = useAppleStore((s) => s.state.shading);
  const color = useAppleStore((s) => s.preview?.color ?? s.state.color);
  const striationsOn = useAppleStore((s) => s.state.striations.enabled);
  const dispatch = useAppleStore((s) => s.dispatch);
  const [open, setOpen] = useState<PopoverName | null>(null);
  const toggle = (name: PopoverName) => setOpen((current) => (current === name ? null : name));
  const close = () => setOpen(null);
  const colorName = presetName(color) ?? color.toUpperCase();

  return (
    <div className="viewbar" role="toolbar" aria-label="View">
      <ToolButton
        icon={exploded ? Shrink : Expand}
        label={exploded ? 'Assemble' : 'Explode'}
        shortcut="E"
        pressed={exploded}
        disabled={slicing}
        onClick={() => dispatch({ type: 'toggleExploded' })}
      />
      <span className="toolbar-divider" aria-hidden="true" />

      <Popover
        open={open === 'color'}
        onClose={close}
        label="Apple color"
        trigger={(props) => (
          <button
            {...props}
            type="button"
            className="swatch swatch-current"
            style={{ background: color }}
            aria-label={`Color: ${colorName}`}
            data-tooltip={tooltip('Color', 'C')}
            onClick={() => toggle('color')}
          />
        )}
      >
        <ColorOptions />
      </Popover>

      <Popover
        open={open === 'texture'}
        onClose={close}
        label="Texture"
        trigger={(props) => (
          <button
            {...props}
            type="button"
            className="tool"
            data-active={striationsOn}
            aria-label="Texture"
            data-tooltip={tooltip('Texture', 'T')}
            onClick={() => toggle('texture')}
          >
            <TextureIcon size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      >
        <TextureOptions />
      </Popover>

      <span className="toolbar-divider" aria-hidden="true" />
      <div className="segmented" role="group" aria-label="Shading" aria-keyshortcuts="F">
        {SHADINGS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            className="segmented-icon"
            aria-pressed={shading === value}
            aria-label={`${label} shading`}
            data-tooltip={tooltip(`${label} shading`, 'F')}
            onClick={() => dispatch({ type: 'setShading', shading: value })}
          >
            <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

function ColorOptions() {
  const color = useAppleStore((s) => s.state.color);
  const dispatch = useAppleStore((s) => s.dispatch);
  const setPreview = useAppleStore((s) => s.setPreview);
  const custom = presetName(color) === null ? color : null;

  return (
    <div className="swatches" role="radiogroup" aria-label="Apple color">
      {COLOR_PRESETS.map((p) => (
        <button
          key={p.hex}
          type="button"
          role="radio"
          className="swatch"
          aria-checked={color === p.hex}
          aria-label={p.name}
          data-tooltip={p.name}
          style={{ background: p.hex }}
          onClick={() => dispatch({ type: 'setColor', color: p.hex })}
        />
      ))}
      {custom && (
        <button
          type="button"
          role="radio"
          className="swatch"
          aria-checked
          aria-label={`Custom ${custom.toUpperCase()}`}
          data-tooltip={custom.toUpperCase()}
          style={{ background: custom }}
        />
      )}
      <ColorInput
        value={color}
        onPreview={(c) => setPreview({ color: c })}
        onCommit={(c) => {
          setPreview(null);
          dispatch({ type: 'setColor', color: c });
        }}
      >
        <span className="color-add" data-tooltip="Custom color" aria-hidden="true">
          <Plus size={14} strokeWidth={2} />
        </span>
      </ColorInput>
    </div>
  );
}

function TextureOptions() {
  const striations = useAppleStore((s) => s.state.striations);
  const dispatch = useAppleStore((s) => s.dispatch);
  const setPreview = useAppleStore((s) => s.setPreview);

  return (
    <>
      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={striations.enabled}
          onChange={(e) =>
            dispatch({ type: 'setStriations', changes: { enabled: e.target.checked } })
          }
        />
        <span>Show textures</span>
        <kbd>T</kbd>
      </label>
      {AMOUNTS.map(({ key, label }) => (
        <AmountSlider
          key={key}
          label={label}
          value={striations[key]}
          disabled={!striations.enabled}
          onPreview={(v) => setPreview({ striations: { [key]: v } })}
          onCommit={(v) => {
            setPreview(null);
            dispatch({ type: 'setStriations', changes: { [key]: v } });
          }}
        />
      ))}
    </>
  );
}

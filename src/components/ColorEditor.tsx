import { useRef } from 'react';
import { HexColorPicker } from 'react-colorful';
import { Pipette } from 'lucide-react';
import { useStore } from '../state/store';
import { normalizeHex } from '../lib/color';
import type { Hex } from '../state/types';
import { ColorFields } from './ColorFields';

interface EyeDropperLike {
  open(): Promise<{ sRGBHex: string }>;
}
declare global {
  interface Window {
    EyeDropper?: new () => EyeDropperLike;
  }
}

interface Props {
  hex: Hex;
  onChange(hex: Hex): void;
}

const RECENT_LIMIT = 12;

/** Picker + HEX/RGB/HSL fields + eyedropper + recent colours. */
export function ColorEditor({ hex, onChange }: Props) {
  const recent = useStore((s) => s.recentColors);
  const pushRecent = useStore((s) => s.pushRecent);
  // While dragging the picker the store records every intermediate value as "recent";
  // remember the list from before the drag and collapse it to the final colour on release.
  const beforeDrag = useRef<Hex[] | null>(null);
  const latest = useRef(hex);
  latest.current = hex;
  const hasEyeDropper = typeof window !== 'undefined' && typeof window.EyeDropper === 'function';

  const endDrag = () => {
    const before = beforeDrag.current;
    if (!before) return;
    beforeDrag.current = null;
    const final = latest.current;
    useStore.setState({ recentColors: [final, ...before.filter((c) => c !== final)].slice(0, RECENT_LIMIT) });
  };

  const commit = (h: Hex) => {
    onChange(h);
    pushRecent(h);
  };

  const pick = async () => {
    if (!window.EyeDropper) return;
    try {
      const res = await new window.EyeDropper().open();
      const n = normalizeHex(res.sRGBHex);
      if (n) commit(n);
    } catch {
      /* user cancelled */
    }
  };

  return (
    <div className="color-editor">
      <div className="picker-wrap" onPointerUp={endDrag} onPointerCancel={endDrag} onKeyUp={endDrag} onBlur={endDrag}>
        <HexColorPicker
          color={hex}
          onChange={(h) => {
            const n = normalizeHex(h);
            if (!n) return;
            if (!beforeDrag.current) {
              beforeDrag.current = useStore.getState().recentColors;
              // release may happen outside the picker
              window.addEventListener('pointerup', () => window.setTimeout(endDrag, 0), { once: true });
            }
            latest.current = n;
            onChange(n);
          }}
        />
      </div>
      <div className="color-editor-row">
        <ColorFields hex={hex} onCommit={commit} />
        <button
          type="button"
          className="icon-btn eyedropper"
          aria-label={hasEyeDropper ? 'Pick a colour from the screen' : 'Eyedropper not supported in this browser'}
          title={hasEyeDropper ? 'Pick from screen' : 'Eyedropper is not supported in this browser (try Chrome or Edge)'}
          disabled={!hasEyeDropper}
          onClick={pick}
        >
          <Pipette size={16} />
        </button>
      </div>
      {recent.length > 0 && (
        <div className="recents">
          <span className="section-label">Recent</span>
          <div className="recent-swatches">
            {recent.map((c) => (
              <button
                key={c}
                type="button"
                className={`swatch-btn${c === hex ? ' is-current' : ''}`}
                style={{ background: c }}
                aria-label={`Use recent colour ${c}`}
                title={c}
                onClick={() => onChange(c)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

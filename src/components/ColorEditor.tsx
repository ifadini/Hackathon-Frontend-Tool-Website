import { useRef } from 'react';
import { HexColorPicker } from 'react-colorful';
import { Pipette } from 'lucide-react';
import { useStore } from '../state/store';
import { normalizeHex } from '../lib/color';
import type { EditOpts, Hex } from '../state/types';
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
  onChange(hex: Hex, opts?: EditOpts): void;
}

/** Picker + HEX/RGB/HSL fields + eyedropper + recent colours. */
export function ColorEditor({ hex, onChange }: Props) {
  const recent = useStore((s) => s.recentColors);
  const pushRecent = useStore((s) => s.pushRecent);
  // Live picker drags skip "recent colours"; the final colour is pushed once on release.
  const dragging = useRef(false);
  const latest = useRef(hex);
  latest.current = hex;
  const hasEyeDropper = typeof window !== 'undefined' && typeof window.EyeDropper === 'function';

  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    pushRecent(latest.current);
  };

  const pick = async () => {
    if (!window.EyeDropper) return;
    try {
      const res = await new window.EyeDropper().open();
      const n = normalizeHex(res.sRGBHex);
      if (n) onChange(n);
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
            if (!dragging.current) {
              dragging.current = true;
              // release may happen outside the picker
              window.addEventListener('pointerup', () => window.setTimeout(endDrag, 0), { once: true });
            }
            latest.current = n;
            onChange(n, { skipRecent: true });
          }}
        />
      </div>
      <div className="color-editor-row">
        <ColorFields hex={hex} onCommit={(h) => onChange(h)} />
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

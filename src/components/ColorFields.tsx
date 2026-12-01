import { useEffect, useId, useState } from 'react';
import { hexToHsl, hexToRgb, hslToHex, normalizeHex, rgbToHex } from '../lib/color';
import type { Hex } from '../state/types';

type Field = 'hex' | 'r' | 'g' | 'b' | 'h' | 's' | 'l';
type Drafts = Record<Field, string>;

const fromHex = (hex: Hex): Drafts => {
  const { r, g, b } = hexToRgb(hex);
  const { h, s, l } = hexToHsl(hex);
  return {
    hex,
    r: String(r),
    g: String(g),
    b: String(b),
    h: String(Math.round(h)),
    s: String(Math.round(s)),
    l: String(Math.round(l)),
  };
};

const LIMITS: Record<Exclude<Field, 'hex'>, number> = { r: 255, g: 255, b: 255, h: 360, s: 100, l: 100 };

const parseNum = (v: string, max: number): number | null => {
  if (!/^\s*\d{1,3}(\.\d+)?\s*$/.test(v)) return null;
  const n = Number(v);
  return n >= 0 && n <= max ? n : null;
};

interface Props {
  hex: Hex;
  onCommit(hex: Hex): void;
}

/** HEX / RGB / HSL inputs kept in sync; invalid input shows an error and is not committed. */
export function ColorFields({ hex, onCommit }: Props) {
  const uid = useId();
  const [drafts, setDrafts] = useState<Drafts>(() => fromHex(hex));
  const [editing, setEditing] = useState<Field | null>(null);
  const [error, setError] = useState<{ group: 'hex' | 'rgb' | 'hsl'; msg: string } | null>(null);

  // Sync from outside, but never clobber the field the user is typing in.
  useEffect(() => {
    const next = fromHex(hex);
    setDrafts((d) => {
      if (!editing) return next;
      const keep: Partial<Drafts> = {};
      const group: Field[] = editing === 'hex' ? ['hex'] : ['r', 'g', 'b'].includes(editing) ? ['r', 'g', 'b'] : ['h', 's', 'l'];
      for (const f of group) keep[f] = d[f];
      return { ...next, ...keep };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hex]);

  const tryCommit = (field: Field, d: Drafts): boolean => {
    if (field === 'hex') {
      const n = normalizeHex(d.hex);
      if (!n) {
        setError({ group: 'hex', msg: 'Enter a hex colour like #3366ff or #36f.' });
        return false;
      }
      setError(null);
      if (n !== hex) onCommit(n);
      return true;
    }
    const isRgb = field === 'r' || field === 'g' || field === 'b';
    const keys: Exclude<Field, 'hex'>[] = isRgb ? ['r', 'g', 'b'] : ['h', 's', 'l'];
    const vals = keys.map((k) => parseNum(d[k], LIMITS[k]));
    if (vals.some((v) => v === null)) {
      setError({
        group: isRgb ? 'rgb' : 'hsl',
        msg: isRgb ? 'RGB values must be 0–255.' : 'Hue 0–360, saturation & lightness 0–100.',
      });
      return false;
    }
    setError(null);
    const [a, b, c] = vals as number[];
    const next = isRgb
      ? rgbToHex({ r: Math.round(a), g: Math.round(b), b: Math.round(c) })
      : hslToHex({ h: a, s: b, l: c });
    if (next !== hex) onCommit(next);
    return true;
  };

  const change = (field: Field, value: string) => {
    const d = { ...drafts, [field]: value };
    setDrafts(d);
    setEditing(field);
    // live-commit when valid; hex only when complete (3 or 6 digits)
    if (field === 'hex') {
      const clean = value.replace(/^#/, '').trim();
      if (clean.length === 3 || clean.length === 6) tryCommit('hex', d);
      else setError(null);
    } else {
      tryCommit(field, d);
    }
  };

  const blur = () => {
    setEditing(null);
    setError(null);
    setDrafts(fromHex(hex)); // revert anything invalid / normalise display
  };

  const onKey = (field: Field) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (tryCommit(field, drafts)) (e.target as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      (e.target as HTMLInputElement).blur();
    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && field !== 'hex') {
      e.preventDefault();
      const max = LIMITS[field];
      const cur = parseNum(drafts[field], max) ?? 0;
      const step = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
      change(field, String(Math.min(max, Math.max(0, Math.round(cur + step)))));
    }
  };

  const num = (field: Exclude<Field, 'hex'>, label: string) => (
    <div className="num-field">
      <input
        id={`${uid}-${field}`}
        className="input input-num"
        inputMode="numeric"
        value={drafts[field]}
        aria-label={label}
        aria-invalid={error?.group === (['r', 'g', 'b'].includes(field) ? 'rgb' : 'hsl')}
        onChange={(e) => change(field, e.target.value)}
        onBlur={blur}
        onKeyDown={onKey(field)}
      />
      <span aria-hidden="true">{field.toUpperCase()}</span>
    </div>
  );

  return (
    <div className="color-fields">
      <div className="cf-row">
        <label htmlFor={`${uid}-hex`} className="cf-label">
          HEX
        </label>
        <input
          id={`${uid}-hex`}
          className="input input-mono"
          value={drafts.hex}
          spellCheck={false}
          autoComplete="off"
          maxLength={9}
          aria-invalid={error?.group === 'hex'}
          aria-describedby={error ? `${uid}-err` : undefined}
          onChange={(e) => change('hex', e.target.value)}
          onBlur={blur}
          onKeyDown={onKey('hex')}
        />
      </div>
      <div className="cf-row">
        <span className="cf-label" id={`${uid}-rgb`}>
          RGB
        </span>
        <div className="cf-nums" role="group" aria-labelledby={`${uid}-rgb`}>
          {num('r', 'Red')}
          {num('g', 'Green')}
          {num('b', 'Blue')}
        </div>
      </div>
      <div className="cf-row">
        <span className="cf-label" id={`${uid}-hsl`}>
          HSL
        </span>
        <div className="cf-nums" role="group" aria-labelledby={`${uid}-hsl`}>
          {num('h', 'Hue (0–360)')}
          {num('s', 'Saturation (0–100)')}
          {num('l', 'Lightness (0–100)')}
        </div>
      </div>
      {error && (
        <p className="field-error" id={`${uid}-err`} role="alert">
          {error.msg}
        </p>
      )}
    </div>
  );
}

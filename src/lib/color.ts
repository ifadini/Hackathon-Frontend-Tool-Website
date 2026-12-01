import type { ColorBlindSim, Hex } from '../state/types';

export interface Rgb {
  r: number; // 0–255
  g: number;
  b: number;
}

export interface Hsl {
  h: number; // 0–360
  s: number; // 0–100
  l: number; // 0–100
}

export type WcagLevel = 'AAA' | 'AA' | 'AA Large' | 'Fail';

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Accepts "#abc", "abc", "#AABBCC", "aabbcc" (whitespace tolerated). Returns "#rrggbb" or null. */
export function normalizeHex(input: string): Hex | null {
  if (typeof input !== 'string') return null;
  let s = input.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) {
    s = s
      .split('')
      .map((c) => c + c)
      .join('');
  }
  return /^[0-9a-f]{6}$/.test(s) ? `#${s}` : null;
}

export const isValidHex = (input: string): boolean => normalizeHex(input) !== null;

export function hexToRgb(hex: Hex): Rgb {
  const n = normalizeHex(hex) ?? '#000000';
  return {
    r: parseInt(n.slice(1, 3), 16),
    g: parseInt(n.slice(3, 5), 16),
    b: parseInt(n.slice(5, 7), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): Hex {
  const part = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function hexToHsl(hex: Hex): Hsl {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l: l * 100 };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: s * 100, l: l * 100 };
}

export function hslToHex({ h, s, l }: Hsl): Hex {
  const hh = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ln - c / 2;
  let rgb: [number, number, number];
  if (hh < 60) rgb = [c, x, 0];
  else if (hh < 120) rgb = [x, c, 0];
  else if (hh < 180) rgb = [0, c, x];
  else if (hh < 240) rgb = [0, x, c];
  else if (hh < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return rgbToHex({ r: (rgb[0] + m) * 255, g: (rgb[1] + m) * 255, b: (rgb[2] + m) * 255 });
}

const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
const fromLinear = (v: number) => {
  const c = clamp(v, 0, 1);
  return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
};

/** WCAG 2.x relative luminance (0–1). */
export function relativeLuminance(hex: Hex): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG contrast ratio, 1–21. Symmetric. */
export function contrastRatio(a: Hex, b: Hex): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** WCAG level for text. `large` = ≥24px or ≥18.66px bold. */
export function wcagLevel(ratio: number, large = false): WcagLevel {
  if (large) {
    if (ratio >= 4.5) return 'AAA';
    if (ratio >= 3) return 'AA';
    return 'Fail';
  }
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

/**
 * Non-text contrast (WCAG 1.4.11: icons, borders, focus rings). Only one threshold (3:1) exists,
 * so there is no AAA: returns 'AA' (pass) or 'Fail'.
 */
export const nonTextLevel = (ratio: number): WcagLevel => (ratio >= 3 ? 'AA' : 'Fail');

/** Human label for a ratio: "AA" / "AAA" / "AA Large" / "Fail" for text, "Pass 3:1" / "Fail 3:1" for non-text. */
export const contrastLabel = (ratio: number, nonText = false): string =>
  nonText ? (ratio >= 3 ? 'Pass 3:1' : 'Fail 3:1') : wcagLevel(ratio);

export interface ContrastConstraint {
  bg: Hex;
  target: number;
  /**
   * When set, the background is the fg colour mixed into `bg` at this amount (0–1), like
   * CSS `color-mix(in srgb, fg X%, bg)` — used for tinted alerts/badges whose text is the tint.
   */
  tint?: number;
}

/** Effective contrast of `fg` for a constraint (handles tinted backgrounds). */
export const constraintRatio = (fg: Hex, c: ContrastConstraint): number =>
  contrastRatio(fg, c.tint ? mix(c.bg, fg, c.tint) : c.bg);

const passesAll = (fg: Hex, constraints: ContrastConstraint[]) =>
  constraints.every((c) => constraintRatio(fg, c) >= c.target);

/**
 * Smallest HSL-lightness change of `color` (hue & saturation kept) for which `accept` is true.
 * Tries darker and lighter at each step and returns the closer passing candidate, or null.
 */
export function searchLightness(color: Hex, accept: (candidate: Hex) => boolean, step = 0.25): Hex | null {
  const start = normalizeHex(color) ?? '#000000';
  if (accept(start)) return start;
  const { h, s, l } = hexToHsl(start);
  for (let d = step; d <= 100; d += step) {
    if (l - d < 0 && l + d > 100) break;
    if (l - d >= 0) {
      const c = hslToHex({ h, s, l: l - d });
      if (accept(c)) return c;
    }
    if (l + d <= 100) {
      const c = hslToHex({ h, s, l: l + d });
      if (accept(c)) return c;
    }
  }
  return null;
}

/**
 * Smallest HSL-lightness change of `fg` (hue & saturation kept) so that it meets every
 * constraint. If nothing passes, returns black or white, whichever has the better worst-case
 * ratio (best effort).
 */
export function ensureContrast(fg: Hex, constraints: ContrastConstraint[]): Hex {
  const color = normalizeHex(fg) ?? '#000000';
  if (constraints.length === 0) return color;
  const found = searchLightness(color, (c) => passesAll(c, constraints));
  if (found) return found;
  const worst = (c: Hex) => Math.min(...constraints.map((k) => constraintRatio(c, k) / k.target));
  return worst('#000000') >= worst('#ffffff') ? '#000000' : '#ffffff';
}

/** Minimal lightness change of fg (keeping hue) so contrast(fg, bg) ≥ target. */
export function adjustForContrast(fg: Hex, bg: Hex, target = 4.5): Hex {
  return ensureContrast(fg, [{ bg: normalizeHex(bg) ?? '#ffffff', target }]);
}

// Machado, Oliveira & Fernandes (2009) matrices, severity 1.0, applied in linear RGB.
const CVD_MATRICES: Record<Exclude<ColorBlindSim, 'none'>, number[][]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

export function simulateColorBlindness(hex: Hex, type: ColorBlindSim): Hex {
  const n = normalizeHex(hex) ?? '#000000';
  if (type === 'none') return n;
  const m = CVD_MATRICES[type];
  const { r, g, b } = hexToRgb(n);
  const lin = [toLinear(r), toLinear(g), toLinear(b)];
  const out = m.map((row) => row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]);
  return rgbToHex({ r: fromLinear(out[0]), g: fromLinear(out[1]), b: fromLinear(out[2]) });
}

/** Linear sRGB-space mix: t=0 → a, t=1 → b. */
export function mix(a: Hex, b: Hex, t: number): Hex {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = clamp(t, 0, 1);
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * k,
    g: ca.g + (cb.g - ca.g) * k,
    b: ca.b + (cb.b - ca.b) * k,
  });
}

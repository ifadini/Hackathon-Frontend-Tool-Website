import { describe, expect, it } from 'vitest';
import {
  adjustForContrast,
  constraintRatio,
  contrastLabel,
  nonTextLevel,
  searchLightness,
  contrastRatio,
  ensureContrast,
  hexToHsl,
  hexToRgb,
  hslToHex,
  isValidHex,
  mix,
  normalizeHex,
  relativeLuminance,
  rgbToHex,
  simulateColorBlindness,
  wcagLevel,
} from './color';

describe('normalizeHex / isValidHex', () => {
  it('normalises short, long, upper-case and hash-less input', () => {
    expect(normalizeHex('#abc')).toBe('#aabbcc');
    expect(normalizeHex('abc')).toBe('#aabbcc');
    expect(normalizeHex('#AABBCC')).toBe('#aabbcc');
    expect(normalizeHex('  12ab9F ')).toBe('#12ab9f');
  });
  it('rejects garbage', () => {
    for (const bad of ['', '#ab', '#abcd', 'ggg', '#12345g', 'red', '#1234567']) {
      expect(normalizeHex(bad)).toBeNull();
      expect(isValidHex(bad)).toBe(false);
    }
  });
});

describe('conversions', () => {
  it('hex <-> rgb', () => {
    expect(hexToRgb('#ff8000')).toEqual({ r: 255, g: 128, b: 0 });
    expect(rgbToHex({ r: 255, g: 128, b: 0 })).toBe('#ff8000');
    expect(rgbToHex({ r: 300, g: -5, b: 12.6 })).toBe('#ff000d');
  });
  it('hex <-> hsl', () => {
    const red = hexToHsl('#ff0000');
    expect(red.h).toBeCloseTo(0);
    expect(red.s).toBeCloseTo(100);
    expect(red.l).toBeCloseTo(50);
    expect(hslToHex({ h: 120, s: 100, l: 25 })).toBe('#008000');
    expect(hexToHsl('#808080').s).toBe(0);
  });
  it('round-trips arbitrary colours', () => {
    for (const hex of ['#123456', '#abcdef', '#ff00ff', '#0a0a0a', '#fefefe', '#7c3aed']) {
      expect(hslToHex(hexToHsl(hex))).toBe(hex);
    }
  });
});

describe('contrast', () => {
  it('luminance extremes', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1);
  });
  it('black on white is 21:1 and symmetric', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1);
  });
  it('known pair: #767676 on white ≈ 4.54', () => {
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 1);
  });
  it('wcagLevel thresholds', () => {
    expect(wcagLevel(7.1)).toBe('AAA');
    expect(wcagLevel(4.5)).toBe('AA');
    expect(wcagLevel(3.2)).toBe('AA Large');
    expect(wcagLevel(2.9)).toBe('Fail');
    expect(wcagLevel(4.6, true)).toBe('AAA');
    expect(wcagLevel(3.1, true)).toBe('AA');
    expect(wcagLevel(2.5, true)).toBe('Fail');
  });
});

describe('adjustForContrast', () => {
  it('returns the input when already passing', () => {
    expect(adjustForContrast('#000000', '#ffffff')).toBe('#000000');
  });
  it('fixes a failing pair while keeping the hue', () => {
    const fg = '#7aa2f7';
    const fixed = adjustForContrast(fg, '#ffffff', 4.5);
    expect(contrastRatio(fixed, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(Math.abs(hexToHsl(fixed).h - hexToHsl(fg).h)).toBeLessThan(4);
    expect(hexToHsl(fixed).l).toBeLessThan(hexToHsl(fg).l);
  });
  it('goes lighter on a dark background', () => {
    const fixed = adjustForContrast('#334455', '#101010', 4.5);
    expect(contrastRatio(fixed, '#101010')).toBeGreaterThanOrEqual(4.5);
    expect(hexToHsl(fixed).l).toBeGreaterThan(hexToHsl('#334455').l);
  });
  it('picks the closer direction on a mid-grey background', () => {
    const bg = '#777777';
    const fixed = adjustForContrast('#6a6a6a', bg, 3);
    expect(contrastRatio(fixed, bg)).toBeGreaterThanOrEqual(3);
  });
  it('best effort when impossible', () => {
    const out = adjustForContrast('#888888', '#777777', 21);
    expect(['#000000', '#ffffff']).toContain(out);
  });
  it('ensureContrast satisfies several backgrounds at once', () => {
    const out = ensureContrast('#3b82f6', [
      { bg: '#ffffff', target: 4.5 },
      { bg: '#f1f5f9', target: 4.5 },
    ]);
    expect(contrastRatio(out, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(out, '#f1f5f9')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('simulateColorBlindness', () => {
  it('none is identity', () => {
    expect(simulateColorBlindness('#AbC', 'none')).toBe('#aabbcc');
  });
  it('keeps greys roughly grey and alters reds/greens', () => {
    for (const t of ['protanopia', 'deuteranopia', 'tritanopia'] as const) {
      const g = hexToRgb(simulateColorBlindness('#808080', t));
      expect(Math.abs(g.r - 128)).toBeLessThan(6);
      expect(Math.abs(g.b - 128)).toBeLessThan(6);
      expect(simulateColorBlindness('#ff0000', t)).not.toBe('#ff0000');
    }
    // red and green look much more alike to a deuteranope
    const r = simulateColorBlindness('#d03030', 'deuteranopia');
    const g = simulateColorBlindness('#30a030', 'deuteranopia');
    const dist = (a: string, b: string) => {
      const x = hexToRgb(a);
      const y = hexToRgb(b);
      return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b);
    };
    expect(dist(r, g)).toBeLessThan(dist('#d03030', '#30a030'));
  });
});

describe('mix', () => {
  it('interpolates', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#000000', '#ffffff', 2)).toBe('#ffffff');
  });
});

describe('non-text levels & tinted constraints', () => {
  it('nonTextLevel / contrastLabel have no AAA for icons', () => {
    expect(nonTextLevel(10)).toBe('AA');
    expect(nonTextLevel(2.9)).toBe('Fail');
    expect(contrastLabel(5, true)).toBe('Pass 3:1');
    expect(contrastLabel(2, true)).toBe('Fail 3:1');
    expect(contrastLabel(7.5)).toBe('AAA');
  });
  it('ensureContrast handles a background tinted by the foreground itself', () => {
    const c = { bg: '#ffffff', target: 4.5, tint: 0.14 };
    expect(constraintRatio('#b45309', c)).toBeLessThan(4.5);
    const fixed = ensureContrast('#b45309', [c]);
    expect(contrastRatio(fixed, mix('#ffffff', fixed, 0.14))).toBeGreaterThanOrEqual(4.5);
  });
  it('searchLightness returns null when nothing is acceptable', () => {
    expect(searchLightness('#808080', () => false)).toBeNull();
    expect(searchLightness('#808080', (c) => c === '#808080')).toBe('#808080');
  });
});

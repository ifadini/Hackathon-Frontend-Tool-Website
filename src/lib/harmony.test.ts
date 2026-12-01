import { describe, expect, it } from 'vitest';
import { BUILT_IN_PALETTES } from '../data/palettes';
import { ROLE_IDS, type Harmony, type Mode, type RoleColors } from '../state/types';
import { contrastRatio, hexToHsl, isValidHex, mix, normalizeHex } from './color';
import {
  allRolePairs,
  paletteFromBrandColors,
  roleContrastProblems,
  deriveMode,
  enforceAccessibility,
  generatePalette,
  generatePalettePair,
  makeSeed,
} from './harmony';
import { contrastIssues, defaultTheme, rolePairRatio } from './theme';

/** Deterministic mulberry32 PRNG. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HARMONIES: Harmony[] = ['random', 'monochromatic', 'analogous', 'complementary', 'triadic', 'split-complementary'];
const MODES: Mode[] = ['light', 'dark'];
const base = BUILT_IN_PALETTES[0];

const hueDist = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

function expectAccessible(roles: RoleColors, mode: Mode = "light") {
  for (const r of ROLE_IDS) expect(normalizeHex(roles[r])).toBe(roles[r]);
  expect(contrastRatio(roles.text, roles.background)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(roles.text, roles.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(roles.muted, roles.background)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(roles.surface, roles.primary)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(roles.surface, roles.secondary)).toBeGreaterThanOrEqual(4.5);
  for (const p of allRolePairs(mode)) {
    expect(rolePairRatio(roles, p), `${p.fg}/${p.bg}`).toBeGreaterThanOrEqual(p.target);
  }
  expect(contrastIssues(defaultTheme(roles, mode))).toEqual([]);
}

describe('generatePalette', () => {
  for (const harmony of HARMONIES) {
    for (const mode of MODES) {
      it(`${harmony} / ${mode} is AA-safe across many seeds`, () => {
        for (let i = 0; i < 40; i++) {
          expectAccessible(generatePalette(harmony, mode, base[mode], {}, seeded(i * 7919 + 1)), mode);
        }
      });
    }
  }

  it('is deterministic with the same rng', () => {
    const a = generatePalette('triadic', 'light', base.light, {}, seeded(42));
    const b = generatePalette('triadic', 'light', base.light, {}, seeded(42));
    expect(a).toEqual(b);
  });

  it('light mode has a light background and dark text; dark mode the reverse', () => {
    const l = generatePalette('random', 'light', base.light, {}, seeded(3));
    const d = generatePalette('random', 'dark', base.dark, {}, seeded(3));
    expect(hexToHsl(l.background).l).toBeGreaterThan(90);
    expect(hexToHsl(l.text).l).toBeLessThan(25);
    expect(hexToHsl(d.background).l).toBeLessThan(12);
    expect(hexToHsl(d.text).l).toBeGreaterThan(80);
  });

  it('keeps locked roles exactly', () => {
    const current = { ...base.light, primary: '#ff00aa', background: '#fdf6e3' };
    const out = generatePalette('analogous', 'light', current, { primary: true, background: true }, seeded(9));
    expect(out.primary).toBe('#ff00aa');
    expect(out.background).toBe('#fdf6e3');
  });

  it('uses the locked primary hue as base hue', () => {
    const current = { ...base.light, primary: '#1d4ed8' };
    const seed = makeSeed('complementary', current, { primary: true }, seeded(5));
    expect(hueDist(seed.baseHue, hexToHsl('#1d4ed8').h)).toBeLessThan(1);
    expect(hueDist(seed.hues[1], seed.baseHue)).toBeCloseTo(180, 0);
  });

  it('harmony hue relationships hold for primary/secondary/accent seeds', () => {
    const rng = seeded(11);
    const t = makeSeed('triadic', base.light, {}, rng);
    expect(hueDist(t.hues[0], t.hues[1])).toBeCloseTo(120, 0);
    expect(hueDist(t.hues[0], t.hues[2])).toBeCloseTo(120, 0);
    const m = makeSeed('monochromatic', base.light, {}, rng);
    expect(m.hues[0]).toBe(m.hues[1]);
    const a = makeSeed('analogous', base.light, {}, rng);
    expect(hueDist(a.hues[0], a.hues[1])).toBeCloseTo(30, 0);
  });

  it('adjusts the unlocked button colour when a locked surface is hostile', () => {
    // Locked mid-grey surface is nasty; generator should still find passing primary if possible.
    const current = { ...base.light, surface: '#ffffff', text: '#222222' };
    const out = generatePalette('random', 'light', current, { surface: true, text: true }, seeded(2));
    expect(out.surface).toBe('#ffffff');
    expect(contrastRatio(out.primary, out.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('best effort (no throw) when locks make AA impossible', () => {
    const current = { ...base.light, background: '#777777', text: '#888888' };
    const out = generatePalette('random', 'light', current, { background: true, text: true }, seeded(1));
    expect(out.background).toBe('#777777');
    expect(out.text).toBe('#888888');
    for (const r of ROLE_IDS) expect(isValidHex(out[r])).toBe(true);
  });
});

describe('generatePalettePair', () => {
  it('produces both modes AA-safe with shared hues', () => {
    for (let i = 0; i < 20; i++) {
      const pair = generatePalettePair('split-complementary', 'light', { light: base.light, dark: base.dark }, {}, seeded(i + 100));
      expectAccessible(pair.light, 'light');
      expectAccessible(pair.dark, 'dark');
      expect(hueDist(hexToHsl(pair.light.primary).h, hexToHsl(pair.dark.primary).h)).toBeLessThan(8);
    }
  });
  it('locks apply to the active mode', () => {
    const pair = generatePalettePair('random', 'dark', { light: base.light, dark: base.dark }, { primary: true }, seeded(4));
    expect(pair.dark.primary).toBe(base.dark.primary);
  });
});

describe('enforceAccessibility / deriveMode / roleContrastProblems', () => {
  it('fixes a bad unlocked palette', () => {
    const bad: RoleColors = { ...base.light, text: '#cccccc', muted: '#dddddd', primary: '#99ccff', secondary: '#ffff00', warning: '#fbbf24' };
    expectAccessible(enforceAccessibility(bad, {}, 'light'), 'light');
  });
  it('derives an accessible dark mode from every built-in light set', () => {
    for (const p of BUILT_IN_PALETTES) expectAccessible(deriveMode(p.light, 'dark'), 'dark');
  });
  it('alert text passes on its own 14% tint', () => {
    for (let i = 0; i < 20; i++) {
      const out = generatePalette('random', 'light', base.light, {}, seeded(i + 500));
      for (const r of ['success', 'warning', 'error', 'info'] as const) {
        expect(contrastRatio(out[r], mix(out.surface, out[r], 0.14))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('roleContrastProblems is empty for generated palettes and flags impossible locks', () => {
    expect(roleContrastProblems(generatePalette('triadic', 'light', base.light, {}, seeded(7)), 'light')).toEqual([]);
    const current = { ...base.light, background: '#ff0000', primary: '#ff2222' };
    const locks = { background: true, primary: true };
    const out = generatePalette('random', 'light', current, locks, seeded(3));
    const problems = roleContrastProblems(out, 'light', locks);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.some((p) => p.locked && (p.fg === 'primary' || p.bg === 'primary'))).toBe(true);
  });
});

describe('paletteFromBrandColors', () => {
  it('turns a typical 5-colour coolors palette into an AA-safe theme', () => {
    const out = paletteFromBrandColors(['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'])!;
    expectAccessible(out.light, 'light');
    expectAccessible(out.dark, 'dark');
    // the very dark colour becomes the text colour; background stays light
    expect(out.light.text).toBe('#264653');
    expect(hexToHsl(out.light.background).l).toBeGreaterThan(90);
    // brand hues are kept
    const hues = ['#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'].map((h) => hexToHsl(h).h);
    expect(hues.some((h) => hueDist(h, hexToHsl(out.light.primary).h) < 3)).toBe(true);
  });
  it('accepts a single colour and keeps it exactly when it already passes', () => {
    const out = paletteFromBrandColors(['#1d4ed8'])!;
    expect(out.light.primary).toBe('#1d4ed8');
    expectAccessible(out.light, 'light');
    expectAccessible(out.dark, 'dark');
  });
  it('accepts two colours incl. a light background', () => {
    const out = paletteFromBrandColors(['#f4f1de', '#e07a5f'])!;
    expect(out.light.background).toBe('#f4f1de');
    expect(hueDist(hexToHsl(out.light.primary).h, hexToHsl('#e07a5f').h)).toBeLessThan(3);
    expectAccessible(out.light, 'light');
  });
  it('returns null for no colours', () => {
    expect(paletteFromBrandColors([])).toBeNull();
  });
});

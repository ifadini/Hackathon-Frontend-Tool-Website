import { ROLE_IDS, type Harmony, type Hex, type Mode, type RoleColors, type RoleId } from '../state/types';
import { contrastRatio, ensureContrast, hexToHsl, hslToHex, type ContrastConstraint } from './color';
import { rolePairRatio, rolePairs, type RolePair } from './theme';

export type Rng = () => number;
export type Locks = Partial<Record<RoleId, boolean>>;

/** Hue/saturation choices shared by both modes so light & dark feel like one palette. */
export interface PaletteSeed {
  harmony: Harmony;
  baseHue: number;
  hues: [number, number, number]; // primary, secondary, accent
  sats: [number, number, number]; // 0–100
  /** 0–1 jitter used to pick lightness inside each mode's range. */
  jitter: [number, number, number];
  neutralSat: number; // 0–100, tint strength for neutrals
}

const wrap = (h: number) => ((h % 360) + 360) % 360;
const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min);

function hueOffsets(harmony: Harmony, rng: Rng): [number, number, number] {
  switch (harmony) {
    case 'monochromatic':
      return [0, 0, 0];
    case 'analogous':
      return [0, 30, -30];
    case 'complementary':
      return [0, 180, 160];
    case 'triadic':
      return [0, 120, 240];
    case 'split-complementary':
      return [0, 150, 210];
    case 'random':
    default:
      return [0, between(rng, 60, 300), between(rng, 60, 300)];
  }
}

/** Draws all random choices once. If primary is locked its hue becomes the base hue. */
export function makeSeed(harmony: Harmony, current: RoleColors, locks: Locks, rng: Rng = Math.random): PaletteSeed {
  const locked = locks.primary ? hexToHsl(current.primary) : null;
  const baseHue = locked && locked.s > 5 ? locked.h : between(rng, 0, 360);
  const off = hueOffsets(harmony, rng);
  const mono = harmony === 'monochromatic';
  return {
    harmony,
    baseHue,
    hues: [wrap(baseHue + off[0]), wrap(baseHue + off[1]), wrap(baseHue + off[2])],
    sats: [between(rng, 55, 85), mono ? between(rng, 25, 45) : between(rng, 45, 75), between(rng, 60, 90)],
    jitter: [rng(), rng(), rng()],
    neutralSat: between(rng, 6, 22),
  };
}

/** Seed that reproduces the hues/saturations of an existing role set (no randomness). */
export function seedFromRoles(roles: RoleColors, harmony: Harmony = 'random'): PaletteSeed {
  const p = hexToHsl(roles.primary);
  const s = hexToHsl(roles.secondary);
  const a = hexToHsl(roles.accent);
  return {
    harmony,
    baseHue: p.h,
    hues: [p.h, s.h, a.h],
    sats: [p.s, s.s, a.s],
    jitter: [0.5, 0.5, 0.5],
    neutralSat: Math.min(hexToHsl(roles.background).s, 25),
  };
}

const lerp = (min: number, max: number, t: number) => min + (max - min) * t;

/** Raw (not yet contrast-checked) colours for a seed in a mode. */
function rawRoles(seed: PaletteSeed, mode: Mode): RoleColors {
  const [hp, hs, ha] = seed.hues;
  const [sp, ss, sa] = seed.sats;
  const [jp, js, ja] = seed.jitter;
  const n = seed.neutralSat;
  const h = seed.baseHue;
  const light = mode === 'light';
  const mono = seed.harmony === 'monochromatic';
  const status = (hue: number, sat: number) => hslToHex({ h: hue, s: sat, l: light ? 36 : 64 });

  return {
    primary: hslToHex({ h: hp, s: sp, l: light ? lerp(36, 46, jp) : lerp(62, 72, jp) }),
    secondary: hslToHex({
      h: hs,
      s: ss,
      l: light ? lerp(mono ? 22 : 30, mono ? 30 : 42, js) : lerp(mono ? 78 : 60, mono ? 85 : 72, js),
    }),
    accent: hslToHex({ h: ha, s: sa, l: light ? lerp(42, 55, ja) : lerp(58, 70, ja) }),
    background: hslToHex({ h, s: n, l: light ? 97.5 : 7 }),
    surface: hslToHex({ h, s: n, l: light ? 100 : 11.5 }),
    text: hslToHex({ h, s: Math.min(n + 10, 30), l: light ? 11 : 93 }),
    muted: hslToHex({ h, s: Math.min(n, 15), l: light ? 38 : 68 }),
    border: hslToHex({ h, s: Math.min(n, 18), l: light ? 87 : 22 }),
    success: status(145, 63),
    warning: hslToHex({ h: 38, s: 92, l: light ? 45 : 58 }),
    error: status(358, 72),
    info: status(205, 75),
  };
}

const BASE_ROLES: RoleId[] = ['background', 'surface'];
const FIX_ORDER: RoleId[] = ['text', 'muted', 'border', 'primary', 'secondary', 'accent', 'success', 'error', 'warning', 'info'];

/** Every role-level requirement for a mode (registry checks, extra checks, alert tints). */
export const allRolePairs = (mode: Mode = 'light'): RolePair[] => rolePairs(mode);

function constraintsFor(role: RoleId, roles: RoleColors, settled: Set<RoleId>, pairs: RolePair[]): ContrastConstraint[] {
  const out: ContrastConstraint[] = [];
  for (const p of pairs) {
    if (p.fg === role && settled.has(p.bg)) {
      out.push({ bg: roles[p.bg], target: p.target, ...(p.tint ? { tint: p.tint } : {}) });
    } else if (p.bg === role && !p.tint && settled.has(p.fg)) {
      // Tinted pairs can't be solved from the background side; they are best effort there.
      out.push({ bg: roles[p.fg], target: p.target });
    }
  }
  return out;
}

/**
 * Adjusts unlocked roles (lightness only) so every role pair required in `mode` meets WCAG AA.
 * Locked roles are never changed; when locked colours make a pair impossible the result is
 * best effort — use `roleContrastProblems` to find out what still fails.
 */
export function enforceAccessibility(input: RoleColors, locks: Locks = {}, mode: Mode = 'light'): RoleColors {
  const roles = { ...input };
  const pairs = allRolePairs(mode);
  const lockedSet = new Set(ROLE_IDS.filter((r) => locks[r]));

  // 1. Backgrounds yield to locked foregrounds.
  for (const base of BASE_ROLES) {
    if (lockedSet.has(base)) continue;
    const others = new Set([...lockedSet].filter((r) => !BASE_ROLES.includes(r)));
    roles[base] = ensureContrast(roles[base], constraintsFor(base, roles, others, pairs));
  }
  // 2. Foregrounds yield to backgrounds and to whatever was settled before them.
  const settled = new Set<RoleId>([...BASE_ROLES, ...lockedSet]);
  for (const role of FIX_ORDER) {
    if (!lockedSet.has(role)) {
      roles[role] = ensureContrast(roles[role], constraintsFor(role, roles, settled, pairs));
    }
    settled.add(role);
  }
  return roles;
}

export interface RoleProblem extends RolePair {
  ratio: number;
  /** True when both roles of the pair are locked (the generator was not allowed to fix it). */
  locked: boolean;
}

/**
 * Role pairs that fail AA for a role set in `mode`. After `randomize`, anything listed here is
 * caused by locks (unlocked roles are always fixed) — the UI can show "Locked colours make AA
 * impossible" when this is non-empty.
 */
export function roleContrastProblems(roles: RoleColors, mode: Mode, locks: Locks = {}): RoleProblem[] {
  return allRolePairs(mode)
    .map((p) => ({ ...p, ratio: rolePairRatio(roles, p), locked: !!locks[p.fg] || !!locks[p.bg] }))
    .filter((p) => p.ratio < p.target);
}

/** Builds a mode's role set from a seed, keeping locked roles from `current`, AA-enforced. */
export function generateFromSeed(seed: PaletteSeed, mode: Mode, current: RoleColors, locks: Locks = {}): RoleColors {
  const raw = rawRoles(seed, mode);
  for (const r of ROLE_IDS) if (locks[r]) raw[r] = current[r];
  return enforceAccessibility(raw, locks, mode);
}

/** Generates an AA-safe palette for one mode. Locked roles keep their current value. */
export function generatePalette(
  harmony: Harmony,
  mode: Mode,
  current: RoleColors,
  locks: Locks = {},
  rng: Rng = Math.random,
): RoleColors {
  return generateFromSeed(makeSeed(harmony, current, locks, rng), mode, current, locks);
}

/**
 * Generates both modes from one seed (same hues). Locks apply to the active mode only;
 * the other mode is derived from the active result so locked hues carry over.
 */
export function generatePalettePair(
  harmony: Harmony,
  activeMode: Mode,
  current: Record<Mode, RoleColors>,
  locks: Locks = {},
  rng: Rng = Math.random,
): Record<Mode, RoleColors> {
  const seed = makeSeed(harmony, current[activeMode], locks, rng);
  const active = generateFromSeed(seed, activeMode, current[activeMode], locks);
  const otherMode: Mode = activeMode === 'light' ? 'dark' : 'light';
  const derivedSeed: PaletteSeed = { ...seedFromRoles(active, harmony), neutralSat: seed.neutralSat, baseHue: seed.baseHue };
  const other = generateFromSeed(derivedSeed, otherMode, current[otherMode], {});
  return activeMode === 'light' ? { light: active, dark: other } : { light: other, dark: active };
}

/** Derives a full role set for `mode` that shares hues with `roles` (e.g. dark from light). */
export function deriveMode(roles: RoleColors, mode: Mode): RoleColors {
  return generateFromSeed(seedFromRoles(roles), mode, roles, {});
}

// ---------------------------------------------------------------------------
// Palette from a list of brand colours

/** Lightness thresholds for treating a provided colour as background / text instead of brand. */
const BG_MIN_L = 90;
const TEXT_MAX_L = 25;

/** Brand-ness ranking: prefer saturated colours that already work as a button on white. */
const brandScore = (hex: Hex) => {
  const { s } = hexToHsl(hex);
  return s + (contrastRatio(hex, '#ffffff') >= 3 ? 100 : 0);
};

/**
 * Turns 1+ pasted colours into a full AA-safe light + dark palette.
 * - With ≥ 2 colours, a very light one (L ≥ 90) becomes the background and a very dark one
 *   (L ≤ 25) the text colour, if they contrast enough (≥ 7:1).
 * - The rest are brand colours, ranked by saturation (and whether they work on white):
 *   primary, secondary, accent. Missing ones are derived (split-complementary hues).
 * - Neutrals and status colours are derived; everything is then minimally adjusted (lightness
 *   only, hue kept) to pass AA, so colours that already pass are kept exactly.
 * Extra colours beyond what fits are ignored.
 */
export function paletteFromBrandColors(hexes: Hex[]): Record<Mode, RoleColors> | null {
  const colors = [...new Set(hexes)];
  if (colors.length === 0) return null;
  let rest = colors;
  let background: Hex | undefined;
  let text: Hex | undefined;
  if (colors.length >= 2) {
    const light = colors.filter((c) => hexToHsl(c).l >= BG_MIN_L).sort((a, b) => hexToHsl(b).l - hexToHsl(a).l)[0];
    const dark = colors.filter((c) => hexToHsl(c).l <= TEXT_MAX_L).sort((a, b) => hexToHsl(a).l - hexToHsl(b).l)[0];
    if (light) background = light;
    if (dark && contrastRatio(dark, background ?? '#ffffff') >= 7) text = dark;
    rest = colors.filter((c) => c !== background && c !== text);
    if (rest.length === 0) {
      // Only neutrals given: use the most saturated one as the brand colour instead.
      rest = [text ?? background ?? colors[0]];
      if (rest[0] === text) text = undefined;
      else background = undefined;
    }
  }
  const brand = [...rest].sort((a, b) => brandScore(b) - brandScore(a)).slice(0, 3);

  const p = hexToHsl(brand[0]);
  const seed: PaletteSeed = {
    harmony: 'split-complementary',
    baseHue: p.h,
    hues: [p.h, wrap(p.h + 150), wrap(p.h + 210)],
    sats: [Math.max(p.s, 35), Math.max(p.s * 0.8, 35), Math.max(p.s, 60)],
    jitter: [0.5, 0.5, 0.5],
    neutralSat: Math.min(p.s * 0.2, 18),
  };
  const raw = rawRoles(seed, 'light');
  const [primary, secondary, accent] = brand;
  Object.assign(raw, { primary }, secondary ? { secondary } : {}, accent ? { accent } : {});
  if (background) {
    raw.background = background;
    // keep the surface a touch lighter than a tinted background
    raw.surface = hexToHsl(background).l >= 99 ? background : '#ffffff';
  }
  if (text) raw.text = text;
  const lightRoles = enforceAccessibility(raw, {}, 'light');
  return { light: lightRoles, dark: deriveMode(lightRoles, 'dark') };
}

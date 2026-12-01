import { ROLE_IDS, type Harmony, type Mode, type RoleColors, type RoleId } from '../state/types';
import { ensureContrast, hexToHsl, hslToHex, type ContrastConstraint } from './color';
import { rolePairs, type RolePair } from './theme';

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
/** Extra requirements not expressed in the element registry (alert fills on surfaces). */
const EXTRA_PAIRS: RolePair[] = [
  { fg: 'warning', bg: 'surface', target: 3 },
  { fg: 'info', bg: 'surface', target: 3 },
];

export const allRolePairs = (): RolePair[] => [...rolePairs(), ...EXTRA_PAIRS];

function constraintsFor(role: RoleId, roles: RoleColors, settled: Set<RoleId>, pairs: RolePair[]): ContrastConstraint[] {
  const out: ContrastConstraint[] = [];
  for (const p of pairs) {
    const other = p.fg === role ? p.bg : p.bg === role ? p.fg : null;
    if (other && settled.has(other)) out.push({ bg: roles[other], target: p.target });
  }
  return out;
}

/**
 * Adjusts unlocked roles (lightness only) so every role pair implied by the element registry
 * meets WCAG AA. Locked roles are never changed; when locked colours make a pair impossible the
 * result is best effort.
 */
export function enforceAccessibility(input: RoleColors, locks: Locks = {}): RoleColors {
  const roles = { ...input };
  const pairs = allRolePairs();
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

/** Builds a mode's role set from a seed, keeping locked roles from `current`, AA-enforced. */
export function generateFromSeed(seed: PaletteSeed, mode: Mode, current: RoleColors, locks: Locks = {}): RoleColors {
  const raw = rawRoles(seed, mode);
  for (const r of ROLE_IDS) if (locks[r]) raw[r] = current[r];
  return enforceAccessibility(raw, locks);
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

/** Fills missing roles around the given ones (given roles are kept as-is, best-effort AA). */
export function completeRoles(partial: Partial<RoleColors>, mode: Mode): RoleColors {
  const provided = Object.fromEntries(Object.entries(partial).filter(([, v]) => !!v)) as Partial<RoleColors>;
  const base = rawRoles(
    {
      harmony: 'random',
      baseHue: 0,
      hues: [0, 0, 0],
      sats: [0, 0, 0],
      jitter: [0.5, 0.5, 0.5],
      neutralSat: 0,
    },
    mode,
  );
  const merged: RoleColors = { ...base, ...provided };
  // Use provided hues where available; fall back to primary's for missing secondary/accent.
  const seed = seedFromRoles(merged);
  if (!provided.secondary) seed.hues[1] = wrap(seed.hues[0] + 150);
  if (!provided.accent) seed.hues[2] = wrap(seed.hues[0] + 210);
  if (!provided.secondary) seed.sats[1] = Math.max(seed.sats[0] * 0.8, 35);
  if (!provided.accent) seed.sats[2] = Math.max(seed.sats[0], 60);
  if (!provided.background) seed.neutralSat = Math.min(seed.sats[0] * 0.2, 18);
  const locks: Locks = Object.fromEntries(Object.keys(provided).map((k) => [k, true]));
  return generateFromSeed(seed, mode, merged, locks);
}


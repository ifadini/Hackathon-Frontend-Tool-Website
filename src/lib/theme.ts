import { ELEMENTS, ELEMENT_BY_ID, defaultRoleOf } from '../data/elements';
import type { ElementColor, ElementDef, Hex, Mode, RoleColors, RoleId, ThemeColors } from '../state/types';
import { contrastRatio, mix, nonTextLevel, wcagLevel, type WcagLevel } from './color';

// ---------------------------------------------------------------------------
// How the preview paints things that are not plain "colour on colour".
// Keep in sync with src/styles/preview.css.

/** Alerts/badges: text & icon use the full colour, background = colour mixed into surface. */
export const ALERT_TINT = 0.14;
/** Alert/badge border = colour mixed into surface at this amount. */
export const ALERT_BORDER_TINT = 0.35;
export const ALERT_IDS = ['alert.success', 'alert.warning', 'alert.error', 'alert.info'] as const;
/** Shadow colour opacity used by the preview (small / large shadow). */
export const SHADOW_OPACITY: Record<Mode, { sm: number; lg: number }> = {
  light: { sm: 10, lg: 28 },
  dark: { sm: 5, lg: 9 },
};

/** Minimum contrast an element needs against its `contrastAgainst` element. */
export const requiredContrast = (def: ElementDef): number => (def.kind === 'icon' ? 3 : 4.5);

/** Fresh theme where every element follows its (mode-specific) default role and the hero is solid. */
export function defaultTheme(roles: RoleColors, mode: Mode = 'light'): ThemeColors {
  const elements: Record<string, ElementColor> = {};
  for (const e of ELEMENTS) {
    const role = defaultRoleOf(e, mode);
    elements[e.id] = { role, value: roles[role] };
  }
  return { roles: { ...roles }, elements, heroGradientTo: null };
}

/** Re-links every element to its default role for `mode`, keeping roles and gradient. */
export function relinkTheme(theme: ThemeColors, mode: Mode): ThemeColors {
  return { ...defaultTheme(theme.roles, mode), heroGradientTo: theme.heroGradientTo };
}

export function resolveElementColor(theme: ThemeColors, id: string): Hex {
  const def = ELEMENT_BY_ID[id];
  const ec = theme.elements[id];
  if (!ec) return def ? theme.roles[def.defaultRole] : '#000000';
  if (ec.role) return theme.roles[ec.role];
  return ec.value || (def ? theme.roles[def.defaultRole] : '#000000');
}

export function resolveAll(theme: ThemeColors): Record<string, Hex> {
  return Object.fromEntries(ELEMENTS.map((e) => [e.id, resolveElementColor(theme, e.id)]));
}

// ---------------------------------------------------------------------------
// Contrast checks

export interface CheckDef {
  elementId: string;
  against: string;
  required: number;
  nonText: boolean;
  /** Background = element colour mixed into `against` at this amount (alerts). */
  tint?: number;
  note?: string;
}

/** Places where an element also sits on a different background than its `contrastAgainst`. */
const EXTRA_CHECKS: CheckDef[] = [
  { elementId: 'content.muted', against: 'surface.bg', required: 4.5, nonText: false, note: 'in the hero dashboard card' },
  { elementId: 'content.h2', against: 'surface.bg', required: 4.5, nonText: false, note: 'in the hero dashboard card' },
];

const TINT_CHECKS: CheckDef[] = ALERT_IDS.map((id) => ({
  elementId: id,
  against: 'surface.bg',
  required: 4.5,
  nonText: false,
  tint: ALERT_TINT,
  note: `as text on a ${Math.round(ALERT_TINT * 100)}% tint of itself over the surface`,
}));

const REGISTRY_CHECKS: CheckDef[] = ELEMENTS.filter((e) => e.contrastAgainst).map((e) => ({
  elementId: e.id,
  against: e.contrastAgainst as string,
  required: requiredContrast(e),
  nonText: e.kind === 'icon',
}));

/** Static list of checks (registry + extra + alert tints). */
export const CONTRAST_CHECKS: readonly CheckDef[] = [...REGISTRY_CHECKS, ...EXTRA_CHECKS, ...TINT_CHECKS];

export interface ContrastPair {
  /** Unique per check (an element can be checked against several backgrounds). */
  key: string;
  elementId: string;
  against: string;
  fg: Hex;
  /** Effective background colour (tint / gradient applied). */
  bg: Hex;
  ratio: number;
  level: WcagLevel;
  required: number;
  pass: boolean;
  nonText: boolean;
  /** Extra context, e.g. "on the hero gradient end", "as text on a 14% tint…". */
  note?: string;
}

function pairFor(c: CheckDef, fg: Hex, bg: Hex, key: string, note = c.note): ContrastPair {
  const ratio = contrastRatio(fg, bg);
  return {
    key,
    elementId: c.elementId,
    against: c.against,
    fg,
    bg,
    ratio,
    level: c.nonText ? nonTextLevel(ratio) : wcagLevel(ratio),
    required: c.required,
    pass: ratio >= c.required,
    nonText: c.nonText,
    ...(note ? { note } : {}),
  };
}

/**
 * Evaluates checks for already-resolved element colours. `checks` defaults to all of them;
 * pass a subset to evaluate only the pairs you care about (used by the contrast fixer).
 */
export function evaluateChecks(
  colors: Record<string, Hex>,
  heroGradientTo: Hex | null,
  checks: readonly CheckDef[] = CONTRAST_CHECKS,
): ContrastPair[] {
  const out: ContrastPair[] = [];
  for (const c of checks) {
    const fg = colors[c.elementId];
    const base = colors[c.against];
    const bg = c.tint ? mix(base, fg, c.tint) : base;
    out.push(pairFor(c, fg, bg, `${c.elementId}|${c.against}${c.tint ? '|tint' : ''}`));
    if (heroGradientTo && c.against === 'hero.bg' && !c.tint) {
      out.push(pairFor(c, fg, heroGradientTo, `${c.elementId}|hero.gradient`, 'on the hero gradient end'));
    }
  }
  return out;
}

/** Every contrast check with its measured result (includes alert tints and hero gradient end). */
export function contrastPairs(theme: ThemeColors): ContrastPair[] {
  return evaluateChecks(resolveAll(theme), theme.heroGradientTo);
}

export interface ContrastIssue {
  elementId: string;
  against: string;
  ratio: number;
  level: WcagLevel;
  fg: Hex;
  /** Effective background (use this for swatches; it includes tints/gradient). */
  bg: Hex;
  required: number;
  note?: string;
}

/**
 * Failing checks (4.5:1 text, 3:1 icons). One entry per element — the worst failing pair —
 * so element ids are unique (safe as React keys).
 */
export function contrastIssues(theme: ThemeColors): ContrastIssue[] {
  const worst = new Map<string, ContrastPair>();
  for (const p of contrastPairs(theme)) {
    if (p.pass) continue;
    const prev = worst.get(p.elementId);
    if (!prev || p.ratio / p.required < prev.ratio / prev.required) worst.set(p.elementId, p);
  }
  return [...worst.values()].map(({ elementId, against, ratio, level, fg, bg, required, note }) => ({
    elementId,
    against,
    ratio,
    level,
    fg,
    bg,
    required,
    ...(note ? { note } : {}),
  }));
}

// ---------------------------------------------------------------------------
// Role-level requirements (used by the generator and the palette tests)

export interface RolePair {
  fg: RoleId;
  bg: RoleId;
  target: number;
  /** fg is painted as text on `mix(bg, fg, tint)`. */
  tint?: number;
}

/**
 * Role-level contrast requirements implied by the checks under each mode's default links
 * (e.g. navbar.cta.text = surface on primary ⇒ surface/primary ≥ 4.5). Deduplicated; the
 * stricter target wins.
 */
export function rolePairs(mode: Mode = 'light'): RolePair[] {
  const map = new Map<string, RolePair>();
  for (const c of CONTRAST_CHECKS) {
    const fgDef = ELEMENT_BY_ID[c.elementId];
    const bgDef = ELEMENT_BY_ID[c.against];
    if (!fgDef || !bgDef) continue;
    const fg = defaultRoleOf(fgDef, mode);
    const bg = defaultRoleOf(bgDef, mode);
    if (fg === bg) continue;
    const key = c.tint ? `${fg}>${bg}|tint` : [fg, bg].sort().join('|');
    const prev = map.get(key);
    if (!prev || prev.target < c.required) {
      map.set(key, { fg, bg, target: c.required, ...(c.tint ? { tint: c.tint } : {}) });
    }
  }
  return [...map.values()];
}

/** Effective ratio of a role pair for a role set. */
export const rolePairRatio = (roles: RoleColors, p: RolePair): number =>
  contrastRatio(roles[p.fg], p.tint ? mix(roles[p.bg], roles[p.fg], p.tint) : roles[p.bg]);

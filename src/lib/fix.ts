import type { Hex, RoleId, ThemeColors } from '../state/types';
import { ensureContrast, searchLightness, type ContrastConstraint } from './color';
import { CONTRAST_CHECKS, contrastIssues, evaluateChecks, resolveAll, type CheckDef, type ContrastPair } from './theme';

export type FixOutcome = 'ok' | 'role' | 'background-role' | 'unlinked';

export interface FixResult {
  theme: ThemeColors;
  /** How the issue was fixed: by adjusting the element's role, the background's role, or by unlinking. */
  outcome: FixOutcome;
  /** The role that was adjusted (for 'role' / 'background-role'). */
  role?: RoleId;
}

const checksFor = (ids: Set<string>): CheckDef[] =>
  CONTRAST_CHECKS.filter((c) => ids.has(c.elementId) || ids.has(c.against));

const linkedTo = (theme: ThemeColors, role: RoleId): Set<string> =>
  new Set(Object.entries(theme.elements).filter(([, ec]) => ec.role === role).map(([id]) => id));

/**
 * Tries to fix every failing check of `elementId` by changing the lightness of `role` (hue kept)
 * without making any currently passing pair that involves the role fail. Returns null if
 * no lightness works.
 */
function tryAdjustRole(theme: ThemeColors, elementId: string, role: RoleId): ThemeColors | null {
  const users = linkedTo(theme, role);
  if (users.size === 0) return null;
  const colors = resolveAll(theme);
  const checks = checksFor(new Set([...users, elementId]));
  const before = evaluateChecks(colors, theme.heroGradientTo, checks);
  const passingBefore = new Set(before.filter((p) => p.pass).map((p) => p.key));

  const accept = (candidate: Hex) => {
    const next = { ...colors };
    for (const id of users) next[id] = candidate;
    return evaluateChecks(next, theme.heroGradientTo, checks).every(
      (p) => p.pass || (p.elementId !== elementId && !passingBefore.has(p.key)),
    );
  };
  const found = searchLightness(theme.roles[role], accept, 0.5);
  if (!found || found === theme.roles[role]) return null;
  return { ...theme, roles: { ...theme.roles, [role]: found } };
}

/** Unlinks the element and gives it the minimal-lightness-change colour that passes all its checks. */
function unlinkAndAdjust(theme: ThemeColors, elementId: string): ThemeColors {
  const colors = resolveAll(theme);
  const constraints: ContrastConstraint[] = [];
  for (const c of CONTRAST_CHECKS) {
    if (c.elementId !== elementId) continue;
    constraints.push({ bg: colors[c.against], target: c.required, ...(c.tint ? { tint: c.tint } : {}) });
    if (theme.heroGradientTo && c.against === 'hero.bg' && !c.tint) {
      constraints.push({ bg: theme.heroGradientTo, target: c.required });
    }
  }
  const value = ensureContrast(colors[elementId], constraints);
  return { ...theme, elements: { ...theme.elements, [elementId]: { role: null, value } } };
}

const failing = (theme: ThemeColors, elementId: string): ContrastPair[] =>
  evaluateChecks(resolveAll(theme), theme.heroGradientTo, checksFor(new Set([elementId]))).filter(
    (p) => p.elementId === elementId && !p.pass,
  );

/**
 * Fixes the contrast of one element.
 * 1. If it is linked to an unlocked role, adjust that role's lightness so every element using
 *    the role keeps (or gains) AA — so palettes/Random keep working afterwards.
 * 2. Otherwise try the role of the background it fails on (same rule).
 * 3. Otherwise unlink the element and adjust its own colour (old behaviour).
 */
export function fixElementContrast(
  theme: ThemeColors,
  elementId: string,
  locks: Partial<Record<RoleId, boolean>> = {},
): FixResult {
  const fails = failing(theme, elementId);
  if (fails.length === 0) return { theme, outcome: 'ok' };

  const role = theme.elements[elementId]?.role ?? null;
  if (role && !locks[role]) {
    const t = tryAdjustRole(theme, elementId, role);
    if (t) return { theme: t, outcome: 'role', role };
  }
  const worst = fails.reduce((a, b) => (b.ratio / b.required < a.ratio / a.required ? b : a));
  const bgRole = theme.elements[worst.against]?.role ?? null;
  if (bgRole && bgRole !== role && !locks[bgRole]) {
    const t = tryAdjustRole(theme, elementId, bgRole);
    if (t) return { theme: t, outcome: 'background-role', role: bgRole };
  }
  return { theme: unlinkAndAdjust(theme, elementId), outcome: 'unlinked' };
}

/** Fixes every issue (a few passes, since fixing one role can affect others). */
export function fixAllContrastIssues(
  theme: ThemeColors,
  locks: Partial<Record<RoleId, boolean>> = {},
): { theme: ThemeColors; remaining: number } {
  let t = theme;
  for (let pass = 0; pass < 3; pass++) {
    const issues = contrastIssues(t);
    if (issues.length === 0) break;
    for (const i of issues) t = fixElementContrast(t, i.elementId, locks).theme;
  }
  return { theme: t, remaining: contrastIssues(t).length };
}

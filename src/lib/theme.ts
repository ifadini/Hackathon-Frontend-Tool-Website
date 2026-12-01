import { ELEMENTS, ELEMENT_BY_ID } from '../data/elements';
import type { ElementColor, ElementDef, Hex, RoleColors, RoleId, ThemeColors } from '../state/types';
import { contrastRatio, wcagLevel, type WcagLevel } from './color';

/** Minimum contrast an element needs against its `contrastAgainst` element. */
export const requiredContrast = (def: ElementDef): number => (def.kind === 'icon' ? 3 : 4.5);

/** Fresh theme where every element follows its default role and the hero is solid. */
export function defaultTheme(roles: RoleColors): ThemeColors {
  const elements: Record<string, ElementColor> = {};
  for (const e of ELEMENTS) elements[e.id] = { role: e.defaultRole, value: roles[e.defaultRole] };
  return { roles: { ...roles }, elements, heroGradientTo: null };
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

export interface ContrastPair {
  elementId: string;
  against: string;
  fg: Hex;
  bg: Hex;
  ratio: number;
  level: WcagLevel;
  required: number;
  pass: boolean;
}

/** Every element that declares `contrastAgainst`, with its measured contrast. */
export function contrastPairs(theme: ThemeColors): ContrastPair[] {
  const colors = resolveAll(theme);
  return ELEMENTS.filter((e) => e.contrastAgainst).map((e) => {
    const against = e.contrastAgainst as string;
    const fg = colors[e.id];
    const bg = colors[against] ?? theme.roles.background;
    const ratio = contrastRatio(fg, bg);
    const required = requiredContrast(e);
    return {
      elementId: e.id,
      against,
      fg,
      bg,
      ratio,
      level: wcagLevel(ratio, e.kind === 'icon'),
      required,
      pass: ratio >= required,
    };
  });
}

export interface ContrastIssue {
  elementId: string;
  against: string;
  ratio: number;
  level: WcagLevel;
}

/** Pairs below AA (4.5:1 for text, 3:1 for icons). */
export function contrastIssues(theme: ThemeColors): ContrastIssue[] {
  return contrastPairs(theme)
    .filter((p) => !p.pass)
    .map(({ elementId, against, ratio, level }) => ({ elementId, against, ratio, level }));
}

export interface RolePair {
  fg: RoleId;
  bg: RoleId;
  target: number;
}

/**
 * Role-level contrast requirements implied by the element registry's default links
 * (e.g. navbar.cta.text = surface on primary ⇒ surface/primary ≥ 4.5).
 * Deduplicated; when a pair appears twice the stricter target wins.
 */
export function rolePairs(): RolePair[] {
  const map = new Map<string, RolePair>();
  for (const e of ELEMENTS) {
    if (!e.contrastAgainst) continue;
    const bgDef = ELEMENT_BY_ID[e.contrastAgainst];
    if (!bgDef || bgDef.defaultRole === e.defaultRole) continue;
    const [a, b] = [e.defaultRole, bgDef.defaultRole].sort() as [RoleId, RoleId];
    const key = `${a}|${b}`;
    const target = requiredContrast(e);
    const prev = map.get(key);
    if (!prev || prev.target < target) map.set(key, { fg: e.defaultRole, bg: bgDef.defaultRole, target });
  }
  return [...map.values()];
}

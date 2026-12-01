import { describe, expect, it } from 'vitest';
import { ELEMENTS, defaultRoleOf } from '../data/elements';
import { BUILT_IN_PALETTES } from '../data/palettes';
import { contrastRatio, mix } from './color';
import {
  ALERT_TINT,
  CONTRAST_CHECKS,
  contrastIssues,
  contrastPairs,
  defaultTheme,
  relinkTheme,
  resolveAll,
  resolveElementColor,
  rolePairs,
} from './theme';

const roles = BUILT_IN_PALETTES[0].light;
const darkRoles = BUILT_IN_PALETTES[0].dark;

describe('defaultTheme', () => {
  it('links every element to its default role with a solid hero', () => {
    const t = defaultTheme(roles);
    expect(t.heroGradientTo).toBeNull();
    for (const e of ELEMENTS) {
      expect(t.elements[e.id].role).toBe(e.defaultRole);
      expect(resolveElementColor(t, e.id)).toBe(roles[e.defaultRole]);
    }
    expect(t.roles).not.toBe(roles); // copied
  });

  it('uses darkDefaultRole in dark mode (footer is not a bright slab, shadow is dark)', () => {
    const t = defaultTheme(darkRoles, 'dark');
    for (const e of ELEMENTS) expect(t.elements[e.id].role).toBe(defaultRoleOf(e, 'dark'));
    expect(t.elements['footer.bg'].role).toBe('surface');
    expect(t.elements['footer.text'].role).toBe('muted');
    expect(t.elements['footer.link'].role).toBe('text');
    expect(t.elements['shadow'].role).toBe('background');
    const c = resolveAll(t);
    expect(contrastRatio(c['footer.bg'], c['page.bg'])).toBeLessThan(2);
    expect(contrastRatio(c['shadow'], '#000000')).toBeLessThan(2);
  });

  it('relinkTheme re-links overrides but keeps roles and gradient', () => {
    const t = defaultTheme(roles);
    t.elements['navbar.bg'] = { role: null, value: '#123456' };
    t.heroGradientTo = '#ff0000';
    const r = relinkTheme(t, 'light');
    expect(r.elements['navbar.bg'].role).toBe('surface');
    expect(r.heroGradientTo).toBe('#ff0000');
    expect(r.roles).toEqual(t.roles);
  });
});

describe('resolve', () => {
  it('uses the explicit value when unlinked and follows role changes when linked', () => {
    const t = defaultTheme(roles);
    t.elements['navbar.bg'] = { role: null, value: '#123456' };
    t.roles.text = '#010101';
    const all = resolveAll(t);
    expect(all['navbar.bg']).toBe('#123456');
    expect(all['content.text']).toBe('#010101');
    expect(Object.keys(all)).toHaveLength(ELEMENTS.length);
  });
  it('falls back to the default role for missing entries', () => {
    const t = defaultTheme(roles);
    delete t.elements['page.bg'];
    expect(resolveElementColor(t, 'page.bg')).toBe(roles.background);
  });
});

describe('contrastPairs / contrastIssues', () => {
  it('reports nothing for a built-in palette', () => {
    expect(contrastIssues(defaultTheme(roles))).toEqual([]);
    expect(contrastIssues(defaultTheme(darkRoles, 'dark'))).toEqual([]);
  });
  it('reports a failing text element with ratio, level and effective colours', () => {
    const t = defaultTheme(roles);
    t.elements['hero.headline'] = { role: null, value: '#eeeeee' };
    const issues = contrastIssues(t);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ elementId: 'hero.headline', against: 'hero.bg', level: 'Fail', fg: '#eeeeee', required: 4.5 });
    expect(issues[0].bg).toBe(roles.background);
  });
  it('uses 3:1 and non-text levels (no AAA) for icons', () => {
    const t = defaultTheme(roles);
    t.elements['card.icon'] = { role: null, value: '#949494' }; // ~3.03 on white
    expect(contrastIssues(t).map((i) => i.elementId)).not.toContain('card.icon');
    t.elements['card.icon'] = { role: null, value: '#000000' };
    expect(contrastPairs(t).find((p) => p.elementId === 'card.icon')!.level).toBe('AA');
    t.elements['card.icon'] = { role: null, value: '#a0a0a0' }; // ~2.6
    expect(contrastIssues(t).map((i) => i.elementId)).toContain('card.icon');
  });
  it('checks alert text on its 14% tint over the surface', () => {
    const t = defaultTheme(roles);
    t.elements['alert.warning'] = { role: null, value: '#b45309' }; // 5.0 on white, ~4.15 on its tint
    expect(contrastRatio('#b45309', roles.surface)).toBeGreaterThan(4.5);
    const issue = contrastIssues(t).find((i) => i.elementId === 'alert.warning')!;
    expect(issue).toBeDefined();
    expect(issue.bg).toBe(mix(roles.surface, '#b45309', ALERT_TINT));
    expect(issue.note).toMatch(/tint/);
  });
  it('checks hero text against the gradient end', () => {
    const t = defaultTheme(roles);
    t.heroGradientTo = roles.text; // dark gradient end under dark headline
    const issue = contrastIssues(t).find((i) => i.elementId === 'hero.headline');
    expect(issue?.note).toBe('on the hero gradient end');
  });
  it('checks hero-card text against the surface too', () => {
    expect(CONTRAST_CHECKS.some((c) => c.elementId === 'content.muted' && c.against === 'surface.bg')).toBe(true);
  });
  it('issues have unique element ids (one per element, the worst)', () => {
    const t = defaultTheme(roles);
    t.roles.text = '#dddddd';
    t.heroGradientTo = '#eeeeee';
    const ids = contrastIssues(t).map((i) => i.elementId);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('contrastPairs covers every check (plus gradient checks when set)', () => {
    const t = defaultTheme(roles);
    expect(contrastPairs(t)).toHaveLength(CONTRAST_CHECKS.length);
    t.heroGradientTo = '#ffffff';
    const heroChecks = CONTRAST_CHECKS.filter((c) => c.against === 'hero.bg' && !c.tint).length;
    expect(contrastPairs(t)).toHaveLength(CONTRAST_CHECKS.length + heroChecks);
    expect(new Set(contrastPairs(t).map((p) => p.key)).size).toBe(contrastPairs(t).length);
  });
});

describe('rolePairs', () => {
  const keys = (mode: 'light' | 'dark') => rolePairs(mode).map((p) => [p.fg, p.bg].sort().join('|') + (p.tint ? '|tint' : ''));
  it('includes the button-text, footer and alert-tint pairs implied by the registry', () => {
    const k = keys('light');
    expect(k).toContain('primary|surface');
    expect(k).toContain('secondary|surface');
    expect(k).toContain('background|muted');
    expect(k).toContain('border|text');
    expect(k).toContain('success|surface|tint');
    expect(new Set(k).size).toBe(k.length);
  });
  it('dark mode footer pairs follow darkDefaultRole', () => {
    const k = keys('dark');
    expect(k).not.toContain('border|text');
    expect(k).toContain('muted|surface');
    expect(k).toContain('surface|text');
  });
});

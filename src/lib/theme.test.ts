import { describe, expect, it } from 'vitest';
import { ELEMENTS } from '../data/elements';
import { BUILT_IN_PALETTES } from '../data/palettes';
import { contrastIssues, contrastPairs, defaultTheme, resolveAll, resolveElementColor, rolePairs } from './theme';

const roles = BUILT_IN_PALETTES[0].light;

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

describe('contrastIssues', () => {
  it('reports nothing for a built-in palette', () => {
    expect(contrastIssues(defaultTheme(roles))).toEqual([]);
  });
  it('reports a failing text element with ratio and level', () => {
    const t = defaultTheme(roles);
    t.elements['hero.headline'] = { role: null, value: '#eeeeee' };
    const issues = contrastIssues(t);
    expect(issues).toHaveLength(1);
    expect(issues[0].elementId).toBe('hero.headline');
    expect(issues[0].against).toBe('hero.bg');
    expect(issues[0].ratio).toBeLessThan(4.5);
    expect(issues[0].level).toBe('Fail');
  });
  it('uses 3:1 for icons', () => {
    const t = defaultTheme(roles);
    t.elements['card.icon'] = { role: null, value: '#949494' }; // ~3.03 on white
    expect(contrastIssues(t).map((i) => i.elementId)).not.toContain('card.icon');
    t.elements['card.icon'] = { role: null, value: '#a0a0a0' }; // ~2.6
    expect(contrastIssues(t).map((i) => i.elementId)).toContain('card.icon');
  });
  it('contrastPairs covers every element with contrastAgainst', () => {
    expect(contrastPairs(defaultTheme(roles))).toHaveLength(ELEMENTS.filter((e) => e.contrastAgainst).length);
  });
});

describe('rolePairs', () => {
  it('includes the button-text and footer pairs implied by the registry', () => {
    const keys = rolePairs().map((p) => [p.fg, p.bg].sort().join('|'));
    expect(keys).toContain('primary|surface');
    expect(keys).toContain('secondary|surface');
    expect(keys).toContain('background|muted');
    expect(keys).toContain('border|text');
    expect(new Set(keys).size).toBe(keys.length);
  });
});

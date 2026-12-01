import { describe, expect, it } from 'vitest';
import { BUILT_IN_PALETTES } from '../data/palettes';
import { hexToHsl } from './color';
import { fixAllContrastIssues, fixElementContrast } from './fix';
import { contrastIssues, defaultTheme } from './theme';

const base = BUILT_IN_PALETTES[0];

describe('fixElementContrast', () => {
  it('adjusts the linked ROLE instead of unlinking (palettes keep working)', () => {
    const t = defaultTheme({ ...base.light, text: '#bbbbbb' });
    const res = fixElementContrast(t, 'hero.headline');
    expect(res.outcome).toBe('role');
    expect(res.role).toBe('text');
    expect(res.theme.elements['hero.headline'].role).toBe('text');
    // every user of the role is fixed at once
    expect(contrastIssues(res.theme).filter((i) => res.theme.elements[i.elementId]?.role === 'text')).toEqual([]);
    expect(Math.abs(hexToHsl(res.theme.roles.text).h - hexToHsl('#bbbbbb').h)).toBeLessThan(1);
  });

  it('does not break pairs that passed before', () => {
    const t = defaultTheme({ ...base.light, muted: '#cccccc' });
    const before = contrastIssues(t).map((i) => i.elementId);
    const res = fixElementContrast(t, 'hero.subtitle');
    const after = contrastIssues(res.theme).map((i) => i.elementId);
    for (const id of after) expect(before).toContain(id);
    expect(after).not.toContain('hero.subtitle');
  });

  it('unlinks when the role is locked', () => {
    const t = defaultTheme({ ...base.light, text: '#bbbbbb' });
    const res = fixElementContrast(t, 'hero.headline', { text: true });
    expect(['background-role', 'unlinked']).toContain(res.outcome);
    expect(contrastIssues(res.theme).map((i) => i.elementId)).not.toContain('hero.headline');
  });

  it('unlinks a custom element and fixes it', () => {
    const t = defaultTheme(base.light);
    t.elements['card.title'] = { role: null, value: '#eeeeee' };
    const res = fixElementContrast(t, 'card.title');
    expect(res.outcome).toBe('unlinked');
    expect(res.theme.elements['card.title'].role).toBeNull();
    expect(contrastIssues(res.theme)).toEqual([]);
  });

  it('is a no-op for passing elements', () => {
    const t = defaultTheme(base.light);
    expect(fixElementContrast(t, 'hero.headline')).toEqual({ theme: t, outcome: 'ok' });
  });

  it('fixes alert text on its tint by adjusting the status role', () => {
    const t = defaultTheme({ ...base.light, warning: '#b45309' });
    const res = fixElementContrast(t, 'alert.warning');
    expect(res.outcome).toBe('role');
    expect(contrastIssues(res.theme)).toEqual([]);
  });
});

describe('fixAllContrastIssues', () => {
  it('fixes the red-team scenario (text #bbb, muted #ccc) while keeping links', () => {
    const t = defaultTheme({ ...base.light, text: '#bbbbbb', muted: '#cccccc' });
    expect(contrastIssues(t).length).toBeGreaterThan(10);
    const { theme, remaining } = fixAllContrastIssues(t);
    expect(remaining).toBe(0);
    const unlinked = Object.values(theme.elements).filter((e) => e.role === null);
    expect(unlinked).toHaveLength(0);
  });

  it('never changes locked roles; falls back to unlinking and counts what remains', () => {
    const t = defaultTheme({ ...base.light, background: '#777777', text: '#808080' });
    const locks = { background: true, text: true };
    const { theme, remaining } = fixAllContrastIssues(t, locks);
    expect(theme.roles.background).toBe('#777777');
    expect(theme.roles.text).toBe('#808080');
    expect(theme.elements['hero.headline'].role).toBeNull();
    expect(remaining).toBe(contrastIssues(theme).length);
  });
});

import { describe, expect, it } from 'vitest';
import { ELEMENTS, cssVar } from '../data/elements';
import { BUILT_IN_PALETTES } from '../data/palettes';
import { ROLE_IDS } from '../state/types';
import { buildCss, buildMarkdown, buildTailwind, buildTokensJson, escapeCell, escapeLinkUrl, sanitizeNotes, type ExportInput } from './export';
import { defaultTheme } from './theme';

const p = BUILT_IN_PALETTES[0];

function input(overrides: Partial<ExportInput> = {}): ExportInput {
  return {
    projectName: 'Acme | Shop',
    themes: { light: defaultTheme(p.light, 'light'), dark: defaultTheme(p.dark, 'dark') },
    mode: 'light',
    radius: 12,
    fontPairId: 'playfair-source',
    notes: 'Make it **friendly**.\n\n- big hero',
    links: [{ id: '1', url: 'https://stripe.com/', label: 'Stripe [ref]', note: 'Clean layout | good spacing' }],
    ...overrides,
  };
}

const NOW = new Date('2026-03-04T10:00:00Z');

describe('buildMarkdown', () => {
  const md = buildMarkdown(input(), NOW);

  it('has every section in order', () => {
    const headings = [
      '# Design Brief: Acme | Shop',
      '_Generated 2026-03-04 with Palette Studio_',
      '## Palette (roles)',
      '## Element colours',
      '### Navbar',
      '## Light / Dark mode differences',
      '## Typography & shape',
      '## Accessibility report',
      '## Notes from the designer',
      '## Reference websites',
      '## Ready-to-use CSS variables',
      '## Instructions for the AI building the site',
    ];
    let last = -1;
    for (const h of headings) {
      const i = md.indexOf(h);
      expect(i, h).toBeGreaterThan(last);
      last = i;
    }
  });

  it('lists every role in the palette table with light/dark hexes and rgb', () => {
    for (const r of ROLE_IDS) {
      expect(md).toContain(`| ${r} | \`${p.light[r]}\` | \`${p.dark[r]}\` |`);
    }
    expect(md).toMatch(/\| rgb\(\d+, \d+, \d+\) \|/);
  });

  it('lists every element and marks custom overrides', () => {
    for (const e of ELEMENTS) expect(md).toContain(`(\`${e.id}\`)`);
    const themes = input().themes;
    themes.light.elements['navbar.bg'] = { role: null, value: '#123456' };
    const out = buildMarkdown(input({ themes }), NOW);
    expect(out).toContain('- Navbar background (`navbar.bg`): `#123456` — (custom)');
    expect(out).toContain('Elements whose role link or override differs between modes');
  });

  it('includes fonts, radius, notes verbatim and escaped links', () => {
    expect(md).toContain('Playfair Display');
    expect(md).toContain('Source Sans 3');
    expect(md).toContain('**12px**');
    expect(md).toContain('Make it **friendly**.\n\n- big hero');
    expect(md).toContain('- [Stripe \\[ref\\]](https://stripe.com/): Clean layout | good spacing');
  });

  it('reports accessibility: only failing pairs plus a pass summary', () => {
    expect(md).toContain('None — all checked pairs meet WCAG AA');
    expect(md).toMatch(/\*\*Light mode:\*\* all \d+ checked pairs pass WCAG AA\./);
    expect(md).not.toContain('| Element | Foreground |'); // no long tables of passing pairs
    const themes = input().themes;
    themes.dark.elements['hero.headline'] = { role: null, value: '#111111' };
    const out = buildMarkdown(input({ themes }), NOW);
    expect(out).toMatch(/\*\*Dark mode:\*\* 1 failing, \d+ other pairs pass\./);
    expect(out).toMatch(/ {2}- `hero\.headline` \(`#111111`\) on Hero background `hero\.bg`/);
  });

  it('explains alerts and shadows, with the preview opacities', () => {
    expect(md).toContain('### How these colours are painted');
    expect(md).toContain('14% into the surface colour');
    expect(md).toContain('10% / 28% opacity in light mode, 5% / 9% in dark mode');
    expect(md).toContain('--shadow-lg:');
    expect(md).toContain('.alert {');
  });

  it('dark-mode footer and shadow are not near-white', () => {
    expect(md).toContain(`- Footer background (\`footer.bg\`): \`${p.light.text}\` — linked to role text; dark mode: \`${p.dark.surface}\` (linked to role surface)`);
    expect(md).toContain(`dark mode: \`${p.dark.background}\` (linked to role background)`);
  });

  it('notes cannot break the document structure', () => {
    const out = buildMarkdown(input({ notes: '# Brand\nText\n```js\nconst a = 1;' }), NOW);
    expect(out).not.toMatch(/^# Brand$/m);
    expect(out).toContain('### Brand');
    expect(out).toContain('<!-- BEGIN DESIGNER NOTES -->');
    expect(out).toContain('<!-- END DESIGNER NOTES -->');
    // fence count balanced, so following sections stay outside code blocks
    const fences = out.split('\n').filter((l) => /^\s{0,3}```/.test(l)).length;
    expect(fences % 2).toBe(0);
    const notesEnd = out.indexOf('<!-- END DESIGNER NOTES -->');
    const closing = out.lastIndexOf('```\n', notesEnd);
    expect(closing).toBeGreaterThan(out.indexOf('const a = 1;'));
  });

  it('empty notes/links/project name have placeholders', () => {
    const out = buildMarkdown(input({ notes: '  ', links: [], projectName: '' }), NOW);
    expect(out).toContain('_No notes._');
    expect(out).toContain('_No reference websites._');
    expect(out).toContain('# Design Brief: Untitled project');
  });

  it('mentions hero gradient when set', () => {
    const themes = input().themes;
    themes.light.heroGradientTo = '#ff0000';
    const out = buildMarkdown(input({ themes }), NOW);
    expect(out).toContain('linear gradient from');
    expect(out).toContain('`#ff0000`');
  });

  it('embeds CSS variables for both modes', () => {
    expect(md).toContain('```css\n:root {');
    expect(md).toContain('[data-theme="dark"] {');
    expect(md).toContain(`--color-primary: ${p.light.primary};`);
    expect(md).toContain(`--color-primary: ${p.dark.primary};`);
  });
});

describe('buildCss', () => {
  it('defines role and element vars plus radius and fonts', () => {
    const css = buildCss(input());
    for (const e of ELEMENTS) expect(css).toContain(`${cssVar(e.id)}:`);
    expect(css).toContain('--radius: 12px;');
    expect(css).toContain('--font-heading:');
  });
});

describe('escapeCell', () => {
  it('escapes pipes and newlines', () => {
    expect(escapeCell('a|b\nc')).toBe('a\\|b c');
  });
});

describe('buildTokensJson / buildTailwind', () => {
  it('tokens JSON is valid and complete', () => {
    const t = JSON.parse(buildTokensJson(input()));
    expect(t.light.roles.primary).toBe(p.light.primary);
    expect(t.dark.elements['page.bg']).toBe(p.dark.background);
    expect(t.radius).toBe(12);
  });
  it('tailwind colours use hex values with light DEFAULT and dark variants', () => {
    const tw = buildTailwind(input());
    expect(tw).toContain('tailwind.colors.js');
    expect(tw).toContain('theme.extend.colors');
    expect(tw).toContain(`primary: { DEFAULT: '${p.light.primary}', dark: '${p.dark.primary}' },`);
    expect(tw).not.toContain('var(');
    expect(tw).toMatch(/module\.exports = \{\n {2}primary/);
  });
});

describe('sanitizeNotes / escapeLinkUrl', () => {
  it('demotes headings by two levels (max 6) outside code fences only', () => {
    expect(sanitizeNotes('# A\n## B\n##### E\nplain # not heading')).toBe('### A\n#### B\n###### E\nplain # not heading');
    expect(sanitizeNotes('```\n# comment\n```\n# H')).toBe('```\n# comment\n```\n### H');
  });
  it('closes an unbalanced fence', () => {
    expect(sanitizeNotes('```js\nx')).toBe('```js\nx\n```');
    expect(sanitizeNotes('~~~\nx')).toBe('~~~\nx\n~~~');
  });
  it('percent-encodes parentheses and spaces in URLs', () => {
    expect(escapeLinkUrl('https://en.wikipedia.org/wiki/Foo_(bar)')).toBe('https://en.wikipedia.org/wiki/Foo_%28bar%29');
    const out = buildMarkdown(input({ links: [{ id: '1', url: 'https://x.com/a(b', label: 'X', note: '' }] }), NOW);
    expect(out).toContain('- [X](https://x.com/a%28b)');
  });
});

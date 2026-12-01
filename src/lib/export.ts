import { ELEMENTS, ELEMENT_GROUPS, cssVar } from '../data/elements';
import { getFontPair, googleFontsHref, primaryFamily } from '../data/fonts';
import { ROLE_IDS, type AppState, type Mode, type RoleId, type ThemeColors } from '../state/types';
import { hexToRgb } from './color';
import { contrastPairs, resolveAll } from './theme';

/** The subset of AppState the exporters need. */
export type ExportInput = Pick<
  AppState,
  'projectName' | 'themes' | 'mode' | 'radius' | 'fontPairId' | 'notes' | 'links'
>;

const MODES: Mode[] = ['light', 'dark'];

export const ROLE_USAGE: Record<RoleId, string> = {
  primary: 'Main brand colour: primary buttons, key links, active states, logo.',
  secondary: 'Secondary buttons and supporting brand elements.',
  accent: 'Highlights, icons, decorative accents; use sparingly.',
  background: 'Page background.',
  surface: 'Cards, navbar, panels, and text on primary/secondary buttons.',
  text: 'Main body and heading text; also the footer background.',
  muted: 'Secondary text: captions, subtitles, placeholders.',
  border: 'Borders, dividers, input outlines; text colour on the footer.',
  success: 'Success messages and states.',
  warning: 'Warning messages and states.',
  error: 'Error messages, destructive actions, validation errors.',
  info: 'Informational messages and states.',
};

/** Escapes a value for use inside a Markdown table cell. */
export const escapeCell = (s: string): string => s.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

/** Escapes text placed inside Markdown link brackets. */
const escapeLinkText = (s: string): string => s.replace(/[[\]\\]/g, (c) => `\\${c}`).replace(/\r?\n/g, ' ');
const escapeLinkUrl = (s: string): string => s.replace(/[()\s]/g, (c) => encodeURIComponent(c));

const today = (d: Date) => d.toISOString().slice(0, 10);

const rgbString = (hex: string) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
};

const roleVar = (r: RoleId) => `--color-${r}`;

function linkLabel(theme: ThemeColors, id: string): string {
  const ec = theme.elements[id];
  return ec?.role ? `linked to role ${ec.role}` : '(custom)';
}

function cssBlock(selector: string, theme: ThemeColors): string {
  const colors = resolveAll(theme);
  const lines = [
    ...ROLE_IDS.map((r) => `  ${roleVar(r)}: ${theme.roles[r]};`),
    ...ELEMENTS.map((e) => {
      const ec = theme.elements[e.id];
      return `  ${cssVar(e.id)}: ${colors[e.id]}; /* ${ec?.role ? ec.role : 'custom'} */`;
    }),
  ];
  if (theme.heroGradientTo) lines.push(`  --hero-gradient-to: ${theme.heroGradientTo};`);
  return `${selector} {\n${lines.join('\n')}\n}`;
}

/** CSS custom properties: light values on :root, dark values under [data-theme="dark"]. */
export function buildCss(input: Pick<ExportInput, 'themes' | 'radius' | 'fontPairId'>): string {
  const font = getFontPair(input.fontPairId);
  const root = cssBlock(':root', input.themes.light).replace(
    /\n}$/,
    `\n  --radius: ${input.radius}px;\n  --font-heading: ${font.heading};\n  --font-body: ${font.body};\n}`,
  );
  return `${root}\n\n${cssBlock('[data-theme="dark"]', input.themes.dark)}`;
}

function paletteSection(s: ExportInput): string[] {
  const out = ['## Palette (roles)', '', 'Each role is a semantic colour. Light and dark are the values for each colour mode.', ''];
  out.push('| Role | Light hex | Dark hex | RGB (light) | Usage |', '| --- | --- | --- | --- | --- |');
  for (const r of ROLE_IDS) {
    const l = s.themes.light.roles[r];
    const d = s.themes.dark.roles[r];
    out.push(`| ${r} | \`${l}\` | \`${d}\` | ${rgbString(l)} | ${escapeCell(ROLE_USAGE[r])} |`);
  }
  return out;
}

function elementSection(s: ExportInput): string[] {
  const active = s.mode;
  const other: Mode = active === 'light' ? 'dark' : 'light';
  const a = resolveAll(s.themes[active]);
  const o = resolveAll(s.themes[other]);
  const out = [
    '## Element colours',
    '',
    `Colours for each part of the reference page layout. Values are for **${active} mode** (the mode the designer was editing); the ${other}-mode value is noted when it differs. "Linked to role X" means the element uses that palette role; "(custom)" means a hand-picked override.`,
  ];
  for (const g of ELEMENT_GROUPS) {
    const items = ELEMENTS.filter((e) => e.group === g);
    if (!items.length) continue;
    out.push('', `### ${g}`, '');
    for (const e of items) {
      const otherLink = linkLabel(s.themes[other], e.id);
      const sameLink = otherLink === linkLabel(s.themes[active], e.id);
      const otherNote = o[e.id] !== a[e.id] ? `; ${other} mode: \`${o[e.id]}\`${sameLink ? '' : ` (${otherLink})`}` : '';
      out.push(`- ${e.label} (\`${e.id}\`): \`${a[e.id]}\` — ${linkLabel(s.themes[active], e.id)}${otherNote}`);
    }
  }
  return out;
}

function modeDiffSection(s: ExportInput): string[] {
  const out = ['## Light / Dark mode differences', ''];
  const L = s.themes.light;
  const D = s.themes.dark;
  const roleDiffs = ROLE_IDS.filter((r) => L.roles[r] !== D.roles[r]);
  const linkDiffs = ELEMENTS.filter((e) => (L.elements[e.id]?.role ?? null) !== (D.elements[e.id]?.role ?? null));
  if (roleDiffs.length) {
    out.push('Roles with different values per mode:', '');
    for (const r of roleDiffs) out.push(`- ${r}: light \`${L.roles[r]}\` → dark \`${D.roles[r]}\``);
  } else {
    out.push('All role colours are identical in both modes.');
  }
  if (linkDiffs.length) {
    out.push('', 'Elements whose role link or override differs between modes:', '');
    for (const e of linkDiffs) {
      out.push(`- ${e.label} (\`${e.id}\`): light ${linkLabel(L, e.id)}, dark ${linkLabel(D, e.id)}`);
    }
  }
  const gl = L.heroGradientTo;
  const gd = D.heroGradientTo;
  if (gl !== gd) out.push('', `- Hero gradient end: light ${gl ? `\`${gl}\`` : 'none'}, dark ${gd ? `\`${gd}\`` : 'none'}`);
  return out;
}

function typographySection(s: ExportInput): string[] {
  const font = getFontPair(s.fontPairId);
  const out = [
    '## Typography & shape',
    '',
    `- Heading font: **${primaryFamily(font.heading)}** (\`font-family: ${font.heading}\`)`,
    `- Body font: **${primaryFamily(font.body)}** (\`font-family: ${font.body}\`)`,
    `- Load from Google Fonts: ${googleFontsHref(font)}`,
    `- Border radius: **${s.radius}px** for buttons, cards, inputs and other rounded elements`,
  ];
  for (const m of MODES) {
    const t = s.themes[m];
    const from = resolveAll(t)['hero.bg'];
    out.push(
      t.heroGradientTo
        ? `- Hero background (${m}): linear gradient from \`${from}\` to \`${t.heroGradientTo}\``
        : `- Hero background (${m}): solid \`${from}\``,
    );
  }
  return out;
}

function accessibilitySection(s: ExportInput): string[] {
  const out = [
    '## Accessibility report',
    '',
    'WCAG 2.1 contrast of every text/icon element against the surface it sits on. Required: 4.5:1 for text, 3:1 for icons.',
  ];
  const failing: string[] = [];
  for (const m of MODES) {
    out.push('', `### ${m === 'light' ? 'Light' : 'Dark'} mode`, '');
    out.push('| Element | Foreground | Background (element) | Ratio | Level |', '| --- | --- | --- | --- | --- |');
    for (const p of contrastPairs(s.themes[m])) {
      out.push(`| \`${p.elementId}\` | \`${p.fg}\` | \`${p.bg}\` (\`${p.against}\`) | ${p.ratio.toFixed(2)}:1 | ${p.pass ? p.level : `**${p.level}**`} |`);
      if (!p.pass) {
        failing.push(`- ${m}: \`${p.elementId}\` (\`${p.fg}\`) on \`${p.against}\` (\`${p.bg}\`) = ${p.ratio.toFixed(2)}:1, needs ${p.required}:1`);
      }
    }
  }
  out.push('', '### Failing pairs', '');
  if (failing.length) {
    out.push('These pairs do not meet WCAG AA. Adjust their lightness when building (keep the hue):', '', ...failing);
  } else {
    out.push('None — all checked pairs meet WCAG AA in both modes.');
  }
  return out;
}

function notesSection(s: ExportInput): string[] {
  const notes = s.notes.trim();
  return ['## Notes from the designer', '', notes ? notes : '_No notes._'];
}

function linksSection(s: ExportInput): string[] {
  const out = ['## Reference websites', ''];
  if (!s.links.length) return [...out, '_No reference websites._'];
  out.push('Use these for layout, structure and overall feel — not for colours (use the palette above).', '');
  for (const l of s.links) {
    const label = escapeLinkText(l.label.trim() || l.url);
    const note = l.note.trim().replace(/\r?\n/g, ' ');
    out.push(`- [${label}](${escapeLinkUrl(l.url)})${note ? `: ${note}` : ''}`);
  }
  return out;
}

function instructionsSection(s: ExportInput): string[] {
  const font = getFontPair(s.fontPairId);
  return [
    '## Instructions for the AI building the site',
    '',
    '1. Paste the CSS variables above into the global stylesheet and reference colours **only** through them (`var(--color-primary)`, `var(--el-navbar-bg)`, …). Do not invent or approximate other colours.',
    '2. Use the exact hex values given; do not lighten, darken or add opacity except for hover/focus states, which should stay within the same role colour.',
    `3. Support light and dark mode: light is the default (\`:root\`), dark is applied via \`[data-theme="dark"]\` on the \`<html>\` element. Add a toggle and respect \`prefers-color-scheme\` on first visit.`,
    '4. Keep every text/background combination at WCAG AA (4.5:1 for body text, 3:1 for large text and icons). If you must introduce a new pairing, check it.',
    '5. Map element colours as listed in "Element colours": e.g. navbar uses `--el-navbar-bg`, primary buttons use `--el-hero-primary-bg` with `--el-hero-primary-text`, the footer uses `--el-footer-bg`.',
    `6. Use \`border-radius: var(--radius)\` (${s.radius}px) consistently for buttons, cards, inputs and images.`,
    `7. Headings use ${primaryFamily(font.heading)} (\`var(--font-heading)\`), body text uses ${primaryFamily(font.body)} (\`var(--font-body)\`). Load them from Google Fonts.`,
    '8. Use success / warning / error / info roles only for status messages, not decoration.',
    '9. Treat the reference websites as inspiration for layout, spacing and tone only — never copy their colours, text or assets.',
    "10. Follow the designer's notes above; where they conflict with these rules, the notes win except for accessibility.",
    '11. Build a responsive layout (mobile-first) with semantic HTML, visible focus states (use `--el-input-focus`), and alt text for images.',
  ];
}

/** Self-explanatory Markdown design brief for an AI (or human) that never saw the tool. */
export function buildMarkdown(s: ExportInput, now: Date = new Date()): string {
  const name = s.projectName.trim() || 'Untitled project';
  const sections: string[][] = [
    [`# Design Brief: ${name}`, '', `_Generated ${today(now)} with Palette Studio_`],
    paletteSection(s),
    elementSection(s),
    modeDiffSection(s),
    typographySection(s),
    accessibilitySection(s),
    notesSection(s),
    linksSection(s),
    ['## Ready-to-use CSS variables', '', '```css', buildCss(s), '```'],
    instructionsSection(s),
  ];
  return sections.map((lines) => lines.join('\n')).join('\n\n') + '\n';
}

/** Design tokens as pretty-printed JSON. */
export function buildTokensJson(s: ExportInput): string {
  const font = getFontPair(s.fontPairId);
  const modeTokens = (m: Mode) => ({
    roles: { ...s.themes[m].roles },
    elements: resolveAll(s.themes[m]),
    heroGradientTo: s.themes[m].heroGradientTo,
  });
  return JSON.stringify(
    {
      name: s.projectName,
      generator: 'Palette Studio',
      radius: s.radius,
      fonts: { heading: font.heading, body: font.body, googleFontsHref: googleFontsHref(font) },
      light: modeTokens('light'),
      dark: modeTokens('dark'),
    },
    null,
    2,
  );
}

/** tailwind.config.js snippet that maps role names to the CSS variables from buildCss(). */
export function buildTailwind(s: ExportInput): string {
  const font = getFontPair(s.fontPairId);
  const colors = ROLE_IDS.map((r) => `        ${r}: 'var(${roleVar(r)})',`).join('\n');
  const quoteList = (f: string) =>
    f
      .split(',')
      .map((x) => `'${x.trim().replace(/^['"]|['"]$/g, '')}'`)
      .join(', ');
  return `// tailwind.config.js — requires the CSS variables from the design brief.
// Dark mode: set data-theme="dark" on <html>.
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
${colors}
      },
      borderRadius: {
        DEFAULT: '${s.radius}px',
      },
      fontFamily: {
        heading: [${quoteList(font.heading)}],
        body: [${quoteList(font.body)}],
      },
    },
  },
};
`;
}

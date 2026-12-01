import { ELEMENTS, ELEMENT_BY_ID, ELEMENT_GROUPS, cssVar } from '../data/elements';
import { getFontPair, googleFontsHref, primaryFamily } from '../data/fonts';
import { ROLE_IDS, type AppState, type Mode, type RoleId, type ThemeColors } from '../state/types';
import { hexToRgb } from './color';
import { ALERT_BORDER_TINT, ALERT_TINT, SHADOW_OPACITY, contrastPairs, resolveAll, type ContrastPair } from './theme';

/** The subset of AppState the exporters need. */
export type ExportInput = Pick<
  AppState,
  'projectName' | 'themes' | 'mode' | 'radius' | 'fontPairId' | 'notes' | 'links'
>;

const MODES: Mode[] = ['light', 'dark'];
const pct = (x: number) => `${Math.round(x * 100)}%`;

export const ROLE_USAGE: Record<RoleId, string> = {
  primary: 'Main brand colour: primary buttons, key links, active states, logo.',
  secondary: 'Secondary buttons and supporting brand elements.',
  accent: 'Highlights, icons, decorative accents; use sparingly.',
  background: 'Page background; shadow colour in dark mode.',
  surface: 'Cards, navbar, panels, text on primary/secondary buttons; footer background in dark mode.',
  text: 'Main body and heading text; footer background and shadow colour in light mode.',
  muted: 'Secondary text: captions, subtitles, placeholders; footer text in dark mode.',
  border: 'Borders, dividers, input outlines; footer text in light mode.',
  success: 'Success messages and states (text/icon colour; alert background is a light tint of it).',
  warning: 'Warning messages and states (text/icon colour; alert background is a light tint of it).',
  error: 'Error messages, destructive actions, validation errors.',
  info: 'Informational messages and states.',
};

/** Escapes a value for use inside a Markdown table cell. */
export const escapeCell = (s: string): string => s.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

/** Escapes text placed inside Markdown link brackets. */
const escapeLinkText = (s: string): string => s.replace(/[[\]\\]/g, (c) => `\\${c}`).replace(/\r?\n/g, ' ');
/** Makes a URL safe inside Markdown `(…)`: parentheses and whitespace are percent-encoded. */
export const escapeLinkUrl = (s: string): string =>
  s.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, (c) => encodeURIComponent(c));

const FENCE = /^\s{0,3}(```|~~~)/;

/**
 * Makes designer notes safe to embed in the brief: headings are demoted by two levels (max H6)
 * so they nest under "## Notes from the designer", and an unclosed code fence is closed so it
 * cannot swallow the rest of the document.
 */
export function sanitizeNotes(md: string): string {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  let openFence: string | null = null;
  const out = lines.map((line) => {
    const f = FENCE.exec(line);
    if (f) {
      if (!openFence) openFence = f[1];
      else if (f[1] === openFence) openFence = null;
      return line;
    }
    if (openFence) return line;
    return line.replace(/^(\s{0,3})(#{1,6})(?=\s|$)/, (_m, sp: string, hashes: string) => sp + '#'.repeat(Math.min(6, hashes.length + 2)));
  });
  if (openFence) out.push(openFence);
  return out.join('\n');
}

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

function cssBlock(selector: string, theme: ThemeColors, mode: Mode): string {
  const colors = resolveAll(theme);
  const sh = SHADOW_OPACITY[mode];
  const shadow = (o: number) => `color-mix(in srgb, var(--el-shadow) ${o}%, transparent)`;
  const lines = [
    ...ROLE_IDS.map((r) => `  ${roleVar(r)}: ${theme.roles[r]};`),
    ...ELEMENTS.map((e) => {
      const ec = theme.elements[e.id];
      return `  ${cssVar(e.id)}: ${colors[e.id]}; /* ${ec?.role ? ec.role : 'custom'} */`;
    }),
    `  --shadow-sm: 0 1px 2px ${shadow(sh.sm)}, 0 6px 20px ${shadow(sh.sm)};`,
    `  --shadow-lg: 0 2px 6px ${shadow(sh.sm)}, 0 30px 60px -12px ${shadow(sh.lg)};`,
  ];
  if (theme.heroGradientTo) lines.push(`  --hero-gradient-to: ${theme.heroGradientTo};`);
  return `${selector} {\n${lines.join('\n')}\n}`;
}

const ALERT_CSS = `/* Alerts & badges: --tint is the status colour (e.g. var(--el-alert-success)) */
.alert {
  color: var(--tint);
  background: color-mix(in srgb, var(--tint) ${pct(ALERT_TINT)}, var(--el-surface-bg));
  border: 1px solid color-mix(in srgb, var(--tint) ${pct(ALERT_BORDER_TINT)}, var(--el-surface-bg));
}`;

/** CSS custom properties: light values on :root, dark values under [data-theme="dark"]. */
export function buildCss(input: Pick<ExportInput, 'themes' | 'radius' | 'fontPairId'>): string {
  const font = getFontPair(input.fontPairId);
  const root = cssBlock(':root', input.themes.light, 'light').replace(
    /\n}$/,
    `\n  --radius: ${input.radius}px;\n  --font-heading: ${font.heading};\n  --font-body: ${font.body};\n}`,
  );
  return `${root}\n\n${cssBlock('[data-theme="dark"]', input.themes.dark, 'dark')}\n\n${ALERT_CSS}`;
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

/** Extra explanation appended to some element lines. */
function elementHint(id: string): string {
  if (id === 'shadow') {
    const { light, dark } = SHADOW_OPACITY;
    return ` (box-shadow colour, never solid: ${light.sm}% / ${light.lg}% opacity in light mode, ${dark.sm}% / ${dark.lg}% in dark mode for small / large shadows)`;
  }
  if (id.startsWith('alert.')) return ` (text & icon colour; background = ${pct(ALERT_TINT)} tint over surface)`;
  return '';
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
      out.push(`- ${e.label} (\`${e.id}\`): \`${a[e.id]}\` — ${linkLabel(s.themes[active], e.id)}${otherNote}${elementHint(e.id)}`);
    }
  }
  out.push(
    '',
    '### How these colours are painted',
    '',
    `- **Alerts & status badges** (\`alert.*\`): the status colour is used for the text, icon and title. The background is that colour mixed ${pct(ALERT_TINT)} into the surface colour (\`color-mix(in srgb, <colour> ${pct(ALERT_TINT)}, var(--el-surface-bg))\`) and the 1px border is a ${pct(ALERT_BORDER_TINT)} mix. Do not use the status colour as a solid background with white text.`,
    `- **Shadows** (\`shadow\`): only ever used as a translucent box-shadow colour (see \`--shadow-sm\` / \`--shadow-lg\` in the CSS below), never as a fill.`,
    '- **Footer** (with default links): in light mode a dark footer (text-coloured background, border-coloured text); in dark mode it uses the surface colour with muted text and text-coloured links, so it never becomes a bright block.',
    '- **Card icons**: icon in `card.icon`, on a 13% tint of the same colour over the card background.',
  );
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

const describePair = (p: ContrastPair) => {
  const on = ELEMENT_BY_ID[p.against]?.label ?? p.against;
  return `\`${p.elementId}\` (\`${p.fg}\`) on ${on} \`${p.against}\`${p.note ? ` ${p.note}` : ''} (effective background \`${p.bg}\`)`;
};

/** Only failing pairs are listed (passing ones are summarised) to keep the brief short. */
function accessibilitySection(s: ExportInput): string[] {
  const out = [
    '## Accessibility report',
    '',
    'WCAG 2.1 contrast of every text/icon element against what it sits on — including alert text on its tinted background, and hero text on the gradient end if there is one. Required: 4.5:1 for text, 3:1 for icons (non-text, WCAG 1.4.11).',
    '',
  ];
  let anyFail = false;
  for (const m of MODES) {
    const pairs = contrastPairs(s.themes[m]);
    const fails = pairs.filter((p) => !p.pass);
    const label = m === 'light' ? 'Light mode' : 'Dark mode';
    if (!fails.length) {
      out.push(`- **${label}:** all ${pairs.length} checked pairs pass WCAG AA.`);
      continue;
    }
    anyFail = true;
    out.push(`- **${label}:** ${fails.length} failing, ${pairs.length - fails.length} other pairs pass.`);
    for (const p of fails) {
      out.push(`  - ${describePair(p)} = ${p.ratio.toFixed(2)}:1, needs ${p.required}:1`);
    }
  }
  out.push('', '### Failing pairs', '');
  out.push(
    anyFail
      ? 'The pairs listed above do not meet WCAG AA. When building, adjust the foreground lightness (keep the hue) until they pass.'
      : 'None — all checked pairs meet WCAG AA in both modes.',
  );
  return out;
}

const NOTES_START = '<!-- BEGIN DESIGNER NOTES -->';
const NOTES_END = '<!-- END DESIGNER NOTES -->';

function notesSection(s: ExportInput): string[] {
  const notes = s.notes.trim();
  if (!notes) return ['## Notes from the designer', '', '_No notes._'];
  return [
    '## Notes from the designer',
    '',
    '_Written by the designer; quoted between the markers below (headings demoted by two levels)._',
    '',
    NOTES_START,
    '',
    sanitizeNotes(notes),
    '',
    NOTES_END,
  ];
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
    '2. Use the exact hex values given; do not lighten, darken or add opacity except for hover/focus states, which should stay within the same role colour. Exceptions are spelled out: shadows (`--shadow-sm`, `--shadow-lg`) and alert tints (`.alert` rule).',
    `3. Support light and dark mode: light is the default (\`:root\`), dark is applied via \`[data-theme="dark"]\` on the \`<html>\` element. Add a toggle and respect \`prefers-color-scheme\` on first visit.`,
    '4. Keep every text/background combination at WCAG AA (4.5:1 for body text, 3:1 for large text and icons). If you must introduce a new pairing, check it.',
    '5. Map element colours as listed in "Element colours": e.g. navbar uses `--el-navbar-bg`, primary buttons use `--el-hero-primary-bg` with `--el-hero-primary-text`, the footer uses `--el-footer-bg` (which differs per mode).',
    `6. Use \`border-radius: var(--radius)\` (${s.radius}px) consistently for buttons, cards, inputs and images.`,
    `7. Headings use ${primaryFamily(font.heading)} (\`var(--font-heading)\`), body text uses ${primaryFamily(font.body)} (\`var(--font-body)\`). Load them from Google Fonts.`,
    '8. Use success / warning / error / info roles only for status messages, painted as described under "How these colours are painted" (coloured text on a light tint), not as decoration.',
    '9. Treat the reference websites as inspiration for layout, spacing and tone only — never copy their colours, text or assets.',
    "10. Follow the designer's notes (between the BEGIN/END DESIGNER NOTES markers); where they conflict with these rules, the notes win except for accessibility.",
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
    shadowOpacityPercent: SHADOW_OPACITY[m],
  });
  return JSON.stringify(
    {
      name: s.projectName,
      generator: 'Palette Studio',
      radius: s.radius,
      fonts: { heading: font.heading, body: font.body, googleFontsHref: googleFontsHref(font) },
      alerts: { backgroundTintPercent: ALERT_TINT * 100, borderTintPercent: ALERT_BORDER_TINT * 100, over: 'surface.bg' },
      light: modeTokens('light'),
      dark: modeTokens('dark'),
    },
    null,
    2,
  );
}

/**
 * `tailwind.colors.js`: a colours object for `theme.extend.colors`, with plain hex values so
 * opacity modifiers (`bg-primary/50`) work. Each role has DEFAULT (light) and `dark`:
 * `bg-primary dark:bg-primary-dark`.
 */
export function buildTailwind(s: ExportInput): string {
  const L = s.themes.light.roles;
  const D = s.themes.dark.roles;
  const lines = ROLE_IDS.map((r) => `  ${r}: { DEFAULT: '${L[r]}', dark: '${D[r]}' },`).join('\n');
  return `// tailwind.colors.js — generated by Palette Studio for "${(s.projectName.trim() || 'Untitled project').replace(/[\r\n]/g, ' ')}".
// Paste into theme.extend.colors in tailwind.config.js, e.g.
//   theme: { extend: { colors: require('./tailwind.colors.js') } }
// Hex values, so opacity modifiers work (bg-primary/50).
// Usage: bg-primary text-surface dark:bg-primary-dark dark:text-surface-dark
// Border radius: ${s.radius}px (borderRadius.DEFAULT). Shadows/alert tints: see the design brief.
module.exports = {
${lines}
};
`;
}

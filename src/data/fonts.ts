import type { FontPair } from '../state/types';

/** Heading/body pairs available on Google Fonts. `heading`/`body` are CSS font-family values. */
export const FONT_PAIRS: FontPair[] = [
  { id: 'inter', label: 'Inter / Inter', heading: "'Inter', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif" },
  {
    id: 'playfair-source',
    label: 'Playfair Display / Source Sans 3',
    heading: "'Playfair Display', Georgia, serif",
    body: "'Source Sans 3', system-ui, sans-serif",
  },
  {
    id: 'space-grotesk-inter',
    label: 'Space Grotesk / Inter',
    heading: "'Space Grotesk', system-ui, sans-serif",
    body: "'Inter', system-ui, sans-serif",
  },
  {
    id: 'dm-serif-dm-sans',
    label: 'DM Serif Display / DM Sans',
    heading: "'DM Serif Display', Georgia, serif",
    body: "'DM Sans', system-ui, sans-serif",
  },
  {
    id: 'jetbrains-plex',
    label: 'JetBrains Mono / IBM Plex Sans',
    heading: "'JetBrains Mono', ui-monospace, monospace",
    body: "'IBM Plex Sans', system-ui, sans-serif",
  },
];

export const FONT_BY_ID: Record<string, FontPair> = Object.fromEntries(FONT_PAIRS.map((f) => [f.id, f]));

export const getFontPair = (id: string): FontPair => FONT_BY_ID[id] ?? FONT_PAIRS[0];

/** First family name of a CSS font-family list, without quotes: "'Inter', sans-serif" → "Inter". */
export const primaryFamily = (fontFamily: string): string =>
  fontFamily.split(',')[0].trim().replace(/^['"]|['"]$/g, '');

const WEIGHTS: Record<string, string> = {
  'Playfair Display': 'wght@600;700',
  'DM Serif Display': '', // single weight family
};

/** Google Fonts CSS2 URL loading both families of a pair. */
export function googleFontsHref(pair: FontPair): string {
  const families = [...new Set([primaryFamily(pair.heading), primaryFamily(pair.body)])];
  const params = families
    .map((f) => {
      const w = f in WEIGHTS ? WEIGHTS[f] : 'wght@400;500;600;700';
      return `family=${f.replace(/ /g, '+')}${w ? `:${w}` : ''}`;
    })
    .join('&');
  return `https://fonts.googleapis.com/css2?${params}&display=swap`;
}

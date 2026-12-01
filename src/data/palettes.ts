import { ROLE_IDS, type Palette, type RoleColors } from '../state/types';

/** Values in ROLE_IDS order: primary, secondary, accent, background, surface, text, muted, border, success, warning, error, info. */
type RoleTuple = [string, string, string, string, string, string, string, string, string, string, string, string];

const roles = (t: RoleTuple): RoleColors =>
  Object.fromEntries(ROLE_IDS.map((r, i) => [r, t[i].toLowerCase()])) as RoleColors;

const builtIn = (id: string, name: string, light: RoleTuple, dark: RoleTuple): Palette => ({
  id: `builtin-${id}`,
  name,
  builtIn: true,
  favorite: false,
  light: roles(light),
  dark: roles(dark),
});

// Shared status colours (tuned for white-ish and near-black surfaces respectively).
const S_LIGHT = ['#137337', '#9f4a07', '#b91c1c', '#1d4ed8'] as const;
const S_DARK = ['#4ade80', '#fbbf24', '#f87171', '#60a5fa'] as const;

/**
 * Built-in palettes. Every one satisfies the registry's contrast pairs in both modes
 * (see palettes.test.ts), using each mode's default links: text/muted/primary on background & surface ≥ 4.5, surface text on
 * primary & secondary buttons ≥ 4.5, accent icons ≥ 3, status text ≥ 4.5 on the surface and on its
 * own 14% alert tint, footer pairs ≥ 4.5.
 */
export const BUILT_IN_PALETTES: Palette[] = [
  builtIn(
    'minimal-light',
    'Minimal Light',
    ['#2563eb', '#0f172a', '#d97706', '#f8fafc', '#ffffff', '#0f172a', '#475569', '#e2e8f0', ...S_LIGHT],
    ['#60a5fa', '#e2e8f0', '#fbbf24', '#0b1120', '#111827', '#f1f5f9', '#94a3b8', '#1e293b', ...S_DARK],
  ),
  builtIn(
    'midnight',
    'Midnight',
    ['#4f46e5', '#312e81', '#db2777', '#f5f5fb', '#ffffff', '#111027', '#4b4a6b', '#e0def0', ...S_LIGHT],
    ['#a5b4fc', '#c4b5fd', '#f472b6', '#0a0a1a', '#12122a', '#e8e8f8', '#a3a3c2', '#25254a', ...S_DARK],
  ),
  builtIn(
    'nordic',
    'Nordic',
    ['#3b6a8f', '#4c566a', '#b4637a', '#f3f5f8', '#ffffff', '#2e3440', '#4c566a', '#d8dee9', '#3a7245', '#8c5a17', '#a6343e', '#3b6a8f'],
    ['#88c0d0', '#d8dee9', '#d08770', '#1f232b', '#2e3440', '#eceff4', '#aeb7c7', '#3b4252', '#a3be8c', '#ebcb8b', '#eba2a8', '#9fb8d0'],
  ),
  builtIn(
    'sunset',
    'Sunset',
    ['#c2410c', '#9d174d', '#e11d48', '#fff8f3', '#ffffff', '#2a1610', '#6b4a3e', '#f3ded3', ...S_LIGHT],
    ['#fb923c', '#f9a8d4', '#fb7185', '#1a0f0c', '#24150f', '#fdeee6', '#c4a397', '#3d261d', ...S_DARK],
  ),
  builtIn(
    'forest',
    'Forest',
    ['#2f6b3a', '#5b4a2e', '#b7791f', '#f5f7f2', '#ffffff', '#1c2a1f', '#4f5e51', '#dbe3d6', '#2f6b3a', '#925907', '#b42318', '#1d4ed8'],
    ['#7cc58a', '#d6c49a', '#e0b252', '#0e1510', '#162019', '#e6efe5', '#a2b3a4', '#263329', '#86efac', '#facc15', '#fca5a5', '#93c5fd'],
  ),
  builtIn(
    'corporate-blue',
    'Corporate Blue',
    ['#1d4ed8', '#1e3a5f', '#0891b2', '#f4f7fb', '#ffffff', '#0b1a2e', '#4a5a70', '#d9e2ec', ...S_LIGHT],
    ['#60a5fa', '#bfd4ee', '#22d3ee', '#0a1220', '#101b2e', '#e8eef7', '#9fb0c6', '#1f2d44', ...S_DARK],
  ),
  builtIn(
    'pastel',
    'Pastel',
    ['#7c3aed', '#be185d', '#0d9488', '#fdf9ff', '#ffffff', '#2d2340', '#635a75', '#ece4f5', ...S_LIGHT],
    ['#c4b5fd', '#f9a8d4', '#5eead4', '#17131f', '#201a2b', '#f3eefb', '#b4abc4', '#352d44', ...S_DARK],
  ),
  builtIn(
    'neon',
    'Neon',
    ['#a21caf', '#0e7490', '#ea580c', '#fbf8ff', '#ffffff', '#130b1f', '#574d66', '#e9e0f5', ...S_LIGHT],
    ['#f0abfc', '#22d3ee', '#a3e635', '#07050d', '#110c1c', '#f5f0ff', '#a99cbd', '#2a2140', ...S_DARK],
  ),
  builtIn(
    'earthy',
    'Earthy',
    ['#9a3412', '#57534e', '#a16207', '#faf6f0', '#fffdf9', '#292018', '#6a5d50', '#e7ddd0', '#3f6b2a', '#925907', '#b42318', '#1d5c8c'],
    ['#e3a27f', '#d6cfc6', '#d4a54a', '#16120e', '#201a15', '#f2ebe2', '#b5a898', '#3a3028', '#9ccc7a', '#e7c15a', '#f19c8b', '#8ab8e0'],
  ),
  builtIn(
    'monochrome',
    'Monochrome',
    ['#171717', '#525252', '#737373', '#fafafa', '#ffffff', '#0a0a0a', '#525252', '#e5e5e5', ...S_LIGHT],
    ['#f5f5f5', '#d4d4d4', '#a3a3a3', '#0a0a0a', '#171717', '#fafafa', '#a3a3a3', '#2a2a2a', ...S_DARK],
  ),
  builtIn(
    'ocean',
    'Ocean',
    ['#0369a1', '#115e59', '#0d9488', '#f2f9fb', '#ffffff', '#082f3a', '#46636d', '#d3e6ec', ...S_LIGHT],
    ['#38bdf8', '#5eead4', '#2dd4bf', '#04131a', '#0a1f28', '#e0f4f9', '#94b7c2', '#163542', ...S_DARK],
  ),
  builtIn(
    'warm-neutral',
    'Warm Neutral',
    ['#8b5e3c', '#44403c', '#c2410c', '#faf8f5', '#ffffff', '#1c1917', '#57534e', '#e7e2dc', ...S_LIGHT],
    ['#d6a77a', '#e7e5e4', '#fb923c', '#141210', '#1c1a17', '#f5f2ee', '#a8a29e', '#33302c', ...S_DARK],
  ),
  builtIn(
    'lavender-mint',
    'Lavender Mint',
    ['#6d28d9', '#047857', '#0f766e', '#f8f7fd', '#ffffff', '#1e1b2e', '#5b5870', '#e4e1f0', ...S_LIGHT],
    ['#c4b5fd', '#6ee7b7', '#5eead4', '#100e18', '#181524', '#efedf8', '#aaa6c0', '#2c2840', ...S_DARK],
  ),
  builtIn(
    'terracotta',
    'Terracotta',
    ['#b23a1c', '#2f4858', '#d97706', '#fbf6f2', '#ffffff', '#2b1a14', '#6b5249', '#efe0d7', ...S_LIGHT],
    ['#f2876b', '#a9c4d4', '#fbbf24', '#170f0c', '#221713', '#f8ece6', '#c2a99f', '#3e2a22', ...S_DARK],
  ),
];

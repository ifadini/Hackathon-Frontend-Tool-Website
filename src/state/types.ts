// Shared contract between UI (Agent A) and logic (Agent B).
// Change this file only by agreement — both sides depend on it.

export type Hex = string; // always normalised "#rrggbb" lowercase (alpha not stored)

export const ROLE_IDS = [
  'primary',
  'secondary',
  'accent',
  'background',
  'surface',
  'text',
  'muted',
  'border',
  'success',
  'warning',
  'error',
  'info',
] as const;
export type RoleId = (typeof ROLE_IDS)[number];
export type RoleColors = Record<RoleId, Hex>;

export type Mode = 'light' | 'dark';
export type Device = 'desktop' | 'tablet' | 'mobile';
export type Harmony =
  | 'random'
  | 'monochromatic'
  | 'analogous'
  | 'complementary'
  | 'triadic'
  | 'split-complementary';
export type ColorBlindSim = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

/** What kind of paint an element uses — drives how the preview applies it. */
export type ElementKind = 'background' | 'text' | 'border' | 'icon' | 'fill';

export interface ElementDef {
  id: string; // e.g. "navbar.bg" — also used as CSS var name: --el-navbar-bg
  label: string; // "Navbar background"
  group: ElementGroup;
  kind: ElementKind;
  defaultRole: RoleId; // role it links to by default
  /** Optional different default role in dark mode (e.g. footer). */
  darkDefaultRole?: RoleId;
  /** For text/icon elements: the element it sits on, for contrast checks. */
  contrastAgainst?: string;
}

export type ElementGroup =
  | 'Global'
  | 'Navbar'
  | 'Hero'
  | 'Cards'
  | 'Content'
  | 'Form'
  | 'Alerts'
  | 'Footer';

/** Per element: either linked to a role, or an explicit override. */
export interface ElementColor {
  role: RoleId | null; // null = unlinked; use `value`
  value: Hex; // last explicit value (used when role === null)
}

export interface ThemeColors {
  roles: RoleColors;
  elements: Record<string, ElementColor>;
  /** Hero gradient: second stop. null = solid hero background. */
  heroGradientTo: Hex | null;
}

export interface Palette {
  id: string;
  name: string;
  builtIn: boolean;
  favorite: boolean;
  light: RoleColors;
  dark: RoleColors;
}

export interface RefLink {
  id: string;
  url: string;
  label: string;
  note: string;
}

export interface FontPair {
  id: string;
  label: string;
  heading: string; // CSS font-family
  body: string;
}

/** The part of state that undo/redo tracks. */
export interface DesignSnapshot {
  /** Mode the change was made in; undo/redo switches to it so the change is visible. */
  mode?: Mode;
  themes: Record<Mode, ThemeColors>;
  radius: number; // px, 0–24
  fontPairId: string;
}

export interface AppState extends DesignSnapshot {
  projectName: string;
  mode: Mode;
  device: Device;
  harmony: Harmony;
  locks: Record<RoleId, boolean>;
  palettes: Palette[];
  recentColors: Hex[]; // max 12, most recent first
  notes: string; // markdown
  links: RefLink[];
  colorBlindSim: ColorBlindSim;
  // ephemeral (not persisted, not in undo)
  selectedElement: string | null;
  selectedRole: RoleId | null; // when editing a role directly instead of an element
  hoveredElement: string | null;
  past: DesignSnapshot[];
  future: DesignSnapshot[];
}

export interface AppActions {
  // selection
  selectElement(id: string | null): void;
  selectRole(role: RoleId | null): void;
  hoverElement(id: string | null): void;
  // editing (all push to undo history; rapid drags should be coalesced)
  /** Unlinks the element from its role. opts.skipRecent: don't push to recents (live picker drags). */
  setElementColor(id: string, hex: Hex, opts?: EditOpts): void;
  linkElement(id: string, role: RoleId | null): void;
  setRoleColor(role: RoleId, hex: Hex, opts?: EditOpts): void;
  /** Re-link every element to its default role in the active mode (one undo step). */
  relinkAll(): void;
  setHeroGradient(to: Hex | null): void;
  setRadius(px: number): void;
  setFontPair(id: string): void;
  // generation & palettes
  randomize(): void; // respects locks + harmony, enforces AA
  setHarmony(h: Harmony): void;
  toggleLock(role: RoleId): void;
  /** keepOverrides=false (default) relinks all elements to roles so the palette fully applies. */
  applyPalette(id: string, opts?: { keepOverrides?: boolean }): void;
  saveCurrentAsPalette(name: string): void;
  updatePalette(id: string, patch: Partial<Omit<Palette, 'id' | 'builtIn'>>): void;
  duplicatePalette(id: string): void;
  deletePalette(id: string): void; // custom only
  toggleFavorite(id: string): void;
  importPalettes(json: string): { ok: boolean; error?: string; count?: number };
  createPaletteFromHexList(name: string, text: string): { ok: boolean; error?: string };
  // contrast
  /** Fixes one pair. Linked elements: adjust the ROLE (respecting all its users) when possible, else unlink. */
  fixContrast(elementId: string): void;
  /** Fixes every issue in the active mode as ONE undo step. Returns how many issues remain. */
  fixAllContrast(): number;
  // view
  setMode(m: Mode): void;
  setDevice(d: Device): void;
  setColorBlindSim(s: ColorBlindSim): void;
  setProjectName(n: string): void;
  // notes & links
  setNotes(md: string): void;
  addLink(url: string, label?: string, note?: string): { ok: boolean; error?: string };
  updateLink(id: string, patch: Partial<Omit<RefLink, 'id'>>): void;
  removeLink(id: string): void;
  moveLink(id: string, dir: -1 | 1): void;
  // history & session
  undo(): void;
  redo(): void;
  reset(): void;
  exportSession(): string; // JSON
  importSession(json: string): { ok: boolean; error?: string };
  pushRecent(hex: Hex): void;
}

export interface EditOpts {
  skipRecent?: boolean;
}

export type Store = AppState & AppActions;

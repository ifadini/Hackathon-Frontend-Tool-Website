import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { ELEMENTS, ELEMENT_BY_ID } from '../data/elements';
import { FONT_BY_ID, FONT_PAIRS } from '../data/fonts';
import { BUILT_IN_PALETTES } from '../data/palettes';
import { adjustForContrast, normalizeHex } from '../lib/color';
import { completeRoles, deriveMode, generatePalettePair } from '../lib/harmony';
import { validateUrl } from '../lib/links';
import { defaultTheme, resolveElementColor } from '../lib/theme';
import {
  ROLE_IDS,
  type AppState,
  type ColorBlindSim,
  type DesignSnapshot,
  type Device,
  type ElementColor,
  type Harmony,
  type Hex,
  type Mode,
  type Palette,
  type RefLink,
  type RoleColors,
  type RoleId,
  type Store,
  type ThemeColors,
} from './types';

export const STORAGE_KEY = 'palette-studio:v1';
export const STORE_VERSION = 1;
export const HISTORY_LIMIT = 100;
export const COALESCE_MS = 400;
export const RECENT_LIMIT = 12;

const MODES: Mode[] = ['light', 'dark'];
const HARMONIES: Harmony[] = ['random', 'monochromatic', 'analogous', 'complementary', 'triadic', 'split-complementary'];
const DEVICES: Device[] = ['desktop', 'tablet', 'mobile'];
const SIMS: ColorBlindSim[] = ['none', 'protanopia', 'deuteranopia', 'tritanopia'];

/** Fields written to localStorage and included in session export. */
export type PersistedState = Pick<
  AppState,
  | 'projectName'
  | 'mode'
  | 'device'
  | 'harmony'
  | 'locks'
  | 'palettes'
  | 'recentColors'
  | 'notes'
  | 'links'
  | 'colorBlindSim'
  | 'themes'
  | 'radius'
  | 'fontPairId'
>;

// ---------------------------------------------------------------------------
// helpers

export function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const noLocks = (): Record<RoleId, boolean> =>
  Object.fromEntries(ROLE_IDS.map((r) => [r, false])) as Record<RoleId, boolean>;

const clampRadius = (px: number) => Math.round(Math.min(24, Math.max(0, Number.isFinite(px) ? px : 8)));

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function defaultDesign(): DesignSnapshot {
  const p = BUILT_IN_PALETTES[0];
  return {
    themes: { light: defaultTheme(p.light), dark: defaultTheme(p.dark) },
    radius: 8,
    fontPairId: FONT_PAIRS[0].id,
  };
}

export function defaultPersisted(): PersistedState {
  return {
    ...defaultDesign(),
    projectName: 'Untitled project',
    mode: 'light',
    device: 'desktop',
    harmony: 'random',
    locks: noLocks(),
    palettes: BUILT_IN_PALETTES.map((p) => ({ ...p })),
    recentColors: [],
    notes: '',
    links: [],
    colorBlindSim: 'none',
  };
}

const ephemeralDefaults = (): Pick<AppState, 'selectedElement' | 'selectedRole' | 'hoveredElement' | 'past' | 'future'> => ({
  selectedElement: null,
  selectedRole: null,
  hoveredElement: null,
  past: [],
  future: [],
});

// ---------------------------------------------------------------------------
// validation / sanitising (used for hydration, session import and palette import)

export function parseRoles(v: unknown): RoleColors | null {
  if (!isRecord(v)) return null;
  const out: Partial<RoleColors> = {};
  for (const r of ROLE_IDS) {
    const hex = typeof v[r] === 'string' ? normalizeHex(v[r] as string) : null;
    if (!hex) return null;
    out[r] = hex;
  }
  return out as RoleColors;
}

/** Validates a theme; unknown/missing element entries fall back to their default link. */
function parseTheme(v: unknown): ThemeColors | null {
  if (!isRecord(v)) return null;
  const roles = parseRoles(v.roles);
  if (!roles) return null;
  const theme = defaultTheme(roles);
  const els = isRecord(v.elements) ? v.elements : {};
  for (const e of ELEMENTS) {
    const raw = els[e.id];
    if (!isRecord(raw)) continue;
    const role = typeof raw.role === 'string' && (ROLE_IDS as readonly string[]).includes(raw.role) ? (raw.role as RoleId) : null;
    const value = typeof raw.value === 'string' ? normalizeHex(raw.value) : null;
    if (role) theme.elements[e.id] = { role, value: value ?? roles[role] };
    else if (value) theme.elements[e.id] = { role: null, value };
  }
  const grad = typeof v.heroGradientTo === 'string' ? normalizeHex(v.heroGradientTo) : null;
  theme.heroGradientTo = grad;
  return theme;
}

function parsePalette(v: unknown): Omit<Palette, 'id' | 'builtIn'> & { id?: string; builtIn?: boolean } | null {
  if (!isRecord(v)) return null;
  const light = parseRoles(v.light);
  if (!light) return null;
  const dark = parseRoles(v.dark) ?? deriveMode(light, 'dark');
  const name = typeof v.name === 'string' && v.name.trim() ? v.name.trim().slice(0, 80) : 'Imported palette';
  return {
    id: typeof v.id === 'string' ? v.id : undefined,
    builtIn: v.builtIn === true,
    name,
    favorite: v.favorite === true,
    light,
    dark,
  };
}

function parseLinks(v: unknown): RefLink[] {
  if (!Array.isArray(v)) return [];
  const out: RefLink[] = [];
  for (const l of v) {
    if (!isRecord(l) || typeof l.url !== 'string') continue;
    const res = validateUrl(l.url);
    if (!res.ok) continue;
    out.push({
      id: typeof l.id === 'string' && l.id ? l.id : newId(),
      url: res.url,
      label: typeof l.label === 'string' ? l.label : '',
      note: typeof l.note === 'string' ? l.note : '',
    });
  }
  return out;
}

/** Built-ins always come from code; stored favourite flags are applied; custom palettes appended. */
function mergePalettes(stored: unknown): Palette[] {
  const list = Array.isArray(stored) ? stored : [];
  const favs = new Set<string>();
  const custom: Palette[] = [];
  for (const raw of list) {
    const p = parsePalette(raw);
    if (!p) continue;
    if (p.id && p.id.startsWith('builtin-')) {
      if (p.favorite) favs.add(p.id);
      continue;
    }
    custom.push({ ...p, id: p.id || newId(), builtIn: false });
  }
  return [...BUILT_IN_PALETTES.map((p) => ({ ...p, favorite: favs.has(p.id) })), ...custom];
}

/** Sanitises arbitrary data into a full PersistedState, falling back to defaults per field. */
export function sanitizePersisted(v: unknown): PersistedState {
  const d = defaultPersisted();
  if (!isRecord(v)) return d;
  const themesRaw = isRecord(v.themes) ? v.themes : {};
  const light = parseTheme(themesRaw.light);
  const dark = parseTheme(themesRaw.dark);
  const locks = noLocks();
  if (isRecord(v.locks)) for (const r of ROLE_IDS) locks[r] = v.locks[r] === true;
  const pick = <T extends string>(val: unknown, allowed: readonly T[], fallback: T): T =>
    typeof val === 'string' && (allowed as readonly string[]).includes(val) ? (val as T) : fallback;

  return {
    themes: light && dark ? { light, dark } : d.themes,
    radius: typeof v.radius === 'number' ? clampRadius(v.radius) : d.radius,
    fontPairId: typeof v.fontPairId === 'string' && FONT_BY_ID[v.fontPairId] ? v.fontPairId : d.fontPairId,
    projectName: typeof v.projectName === 'string' ? v.projectName.slice(0, 120) : d.projectName,
    mode: pick(v.mode, MODES, d.mode),
    device: pick(v.device, DEVICES, d.device),
    harmony: pick(v.harmony, HARMONIES, d.harmony),
    locks,
    palettes: mergePalettes(v.palettes),
    recentColors: Array.isArray(v.recentColors)
      ? [...new Set(v.recentColors.map((c) => (typeof c === 'string' ? normalizeHex(c) : null)).filter((c): c is Hex => !!c))].slice(0, RECENT_LIMIT)
      : [],
    notes: typeof v.notes === 'string' ? v.notes : '',
    links: parseLinks(v.links),
    colorBlindSim: pick(v.colorBlindSim, SIMS, d.colorBlindSim),
  };
}

export function pickPersisted(s: AppState): PersistedState {
  return {
    themes: s.themes,
    radius: s.radius,
    fontPairId: s.fontPairId,
    projectName: s.projectName,
    mode: s.mode,
    device: s.device,
    harmony: s.harmony,
    locks: s.locks,
    palettes: s.palettes,
    recentColors: s.recentColors,
    notes: s.notes,
    links: s.links,
    colorBlindSim: s.colorBlindSim,
  };
}

/** Parses hexes separated by whitespace/commas/semicolons (with or without #). */
export function parseHexList(text: string): { hexes: Hex[]; invalid: string[] } {
  const tokens = text.split(/[\s,;]+/).filter(Boolean);
  const hexes: Hex[] = [];
  const invalid: string[] = [];
  for (const t of tokens) {
    const h = normalizeHex(t);
    if (h) hexes.push(h);
    else invalid.push(t);
  }
  return { hexes, invalid };
}

// ---------------------------------------------------------------------------
// storage: localStorage when usable, otherwise in-memory (never throws)

function safeStorage(): StateStorage {
  try {
    if (typeof localStorage !== 'undefined') {
      const probe = '__palette_studio_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch {
    /* unavailable (private mode, SSR, tests) */
  }
  const mem = new Map<string, string>();
  return {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => void mem.set(k, v),
    removeItem: (k) => void mem.delete(k),
  };
}

// ---------------------------------------------------------------------------
// undo history (coalescing bookkeeping lives outside state: it is not data)

let lastEditKey: string | null = null;
let lastEditAt = 0;

/** Test hook: forget coalescing so the next edit always creates its own undo step. */
export function resetHistoryCoalescing(): void {
  lastEditKey = null;
  lastEditAt = 0;
}

const snapshot = (s: AppState): DesignSnapshot => ({ themes: s.themes, radius: s.radius, fontPairId: s.fontPairId });

/**
 * Returns the history fields to merge for an edit identified by `key`. Edits with the same key
 * within COALESCE_MS of the previous one join the previous undo step (picker drags = one step).
 * `key = null` never coalesces.
 */
function historyFor(s: AppState, key: string | null): Pick<AppState, 'past' | 'future'> {
  const now = Date.now();
  const coalesce = key !== null && key === lastEditKey && now - lastEditAt < COALESCE_MS && s.past.length > 0;
  lastEditKey = key;
  lastEditAt = now;
  if (coalesce) return { past: s.past, future: [] };
  return { past: [...s.past, snapshot(s)].slice(-HISTORY_LIMIT), future: [] };
}

const withActiveTheme = (s: AppState, fn: (t: ThemeColors) => ThemeColors): Record<Mode, ThemeColors> => ({
  ...s.themes,
  [s.mode]: fn(s.themes[s.mode]),
});

const addRecent = (list: Hex[], hex: Hex): Hex[] => [hex, ...list.filter((c) => c !== hex)].slice(0, RECENT_LIMIT);

/** Applies role sets to both themes, keeping element links/overrides and gradients. */
const applyRoles = (themes: Record<Mode, ThemeColors>, roles: Record<Mode, RoleColors>): Record<Mode, ThemeColors> => ({
  light: { ...themes.light, roles: { ...roles.light } },
  dark: { ...themes.dark, roles: { ...roles.dark } },
});

// ---------------------------------------------------------------------------
// store

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...defaultPersisted(),
      ...ephemeralDefaults(),

      // selection -----------------------------------------------------------
      selectElement: (id) => set({ selectedElement: id, selectedRole: null }),
      selectRole: (role) => set({ selectedRole: role, selectedElement: null }),
      hoverElement: (id) => set({ hoveredElement: id }),

      // editing -------------------------------------------------------------
      setElementColor: (id, hex) => {
        const value = normalizeHex(hex);
        if (!value || !ELEMENT_BY_ID[id]) return;
        set((s) => ({
          ...historyFor(s, `el:${s.mode}:${id}`),
          themes: withActiveTheme(s, (t) => ({ ...t, elements: { ...t.elements, [id]: { role: null, value } } })),
          recentColors: addRecent(s.recentColors, value),
        }));
      },

      linkElement: (id, role) => {
        if (!ELEMENT_BY_ID[id]) return;
        set((s) => ({
          ...historyFor(s, null),
          themes: withActiveTheme(s, (t) => {
            const current = resolveElementColor(t, id);
            const ec: ElementColor = role ? { role, value: t.roles[role] } : { role: null, value: current };
            return { ...t, elements: { ...t.elements, [id]: ec } };
          }),
        }));
      },

      setRoleColor: (role, hex) => {
        const value = normalizeHex(hex);
        if (!value) return;
        set((s) => ({
          ...historyFor(s, `role:${s.mode}:${role}`),
          themes: withActiveTheme(s, (t) => ({ ...t, roles: { ...t.roles, [role]: value } })),
          recentColors: addRecent(s.recentColors, value),
        }));
      },

      setHeroGradient: (to) => {
        const value = to === null ? null : normalizeHex(to);
        if (to !== null && !value) return;
        set((s) => ({
          ...historyFor(s, `gradient:${s.mode}`),
          themes: withActiveTheme(s, (t) => ({ ...t, heroGradientTo: value })),
        }));
      },

      setRadius: (px) => set((s) => ({ ...historyFor(s, 'radius'), radius: clampRadius(px) })),

      setFontPair: (id) => {
        if (!FONT_BY_ID[id]) return;
        set((s) => ({ ...historyFor(s, null), fontPairId: id }));
      },

      // generation & palettes -------------------------------------------------
      randomize: () =>
        set((s) => {
          const roles = generatePalettePair(s.harmony, s.mode, { light: s.themes.light.roles, dark: s.themes.dark.roles }, s.locks);
          return { ...historyFor(s, null), themes: applyRoles(s.themes, roles) };
        }),

      setHarmony: (h) => set({ harmony: h }),

      toggleLock: (role) => set((s) => ({ locks: { ...s.locks, [role]: !s.locks[role] } })),

      applyPalette: (id) => {
        const p = get().palettes.find((x) => x.id === id);
        if (!p) return;
        set((s) => ({ ...historyFor(s, null), themes: applyRoles(s.themes, { light: p.light, dark: p.dark }) }));
      },

      saveCurrentAsPalette: (name) =>
        set((s) => ({
          palettes: [
            ...s.palettes,
            {
              id: newId(),
              name: name.trim() || 'My palette',
              builtIn: false,
              favorite: false,
              light: { ...s.themes.light.roles },
              dark: { ...s.themes.dark.roles },
            },
          ],
        })),

      updatePalette: (id, patch) =>
        set((s) => ({
          palettes: s.palettes.map((p) => {
            if (p.id !== id) return p;
            // Built-ins only accept favourite toggles; their colours/names stay canonical.
            if (p.builtIn) return patch.favorite === undefined ? p : { ...p, favorite: patch.favorite };
            const light = patch.light ? parseRoles(patch.light) ?? p.light : p.light;
            const dark = patch.dark ? parseRoles(patch.dark) ?? p.dark : p.dark;
            return {
              ...p,
              name: patch.name !== undefined ? patch.name.trim() || p.name : p.name,
              favorite: patch.favorite ?? p.favorite,
              light,
              dark,
            };
          }),
        })),

      duplicatePalette: (id) =>
        set((s) => {
          const i = s.palettes.findIndex((p) => p.id === id);
          if (i < 0) return {};
          const src = s.palettes[i];
          const copy: Palette = { ...src, id: newId(), name: `${src.name} (copy)`, builtIn: false, favorite: false };
          const palettes = [...s.palettes];
          palettes.splice(src.builtIn ? palettes.length : i + 1, 0, copy);
          return { palettes };
        }),

      deletePalette: (id) => set((s) => ({ palettes: s.palettes.filter((p) => p.id !== id || p.builtIn) })),

      toggleFavorite: (id) =>
        set((s) => ({ palettes: s.palettes.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p)) })),

      importPalettes: (json) => {
        let data: unknown;
        try {
          data = JSON.parse(json);
        } catch {
          return { ok: false, error: 'Not valid JSON.' };
        }
        const list = Array.isArray(data) ? data : isRecord(data) && Array.isArray(data.palettes) ? data.palettes : null;
        if (!list) return { ok: false, error: 'Expected an array of palettes or {"palettes": [...]}.' };
        const parsed = list.map(parsePalette);
        const bad = parsed.findIndex((p) => p === null);
        if (bad >= 0) return { ok: false, error: `Palette #${bad + 1} is invalid (needs "light" with all ${ROLE_IDS.length} role hexes).` };
        if (!parsed.length) return { ok: false, error: 'No palettes found.' };
        const fresh: Palette[] = parsed.map((p) => ({ ...(p as NonNullable<typeof p>), id: newId(), builtIn: false }));
        set((s) => ({ palettes: [...s.palettes, ...fresh] }));
        return { ok: true, count: fresh.length };
      },

      createPaletteFromHexList: (name, text) => {
        const { hexes, invalid } = parseHexList(text);
        if (invalid.length) return { ok: false, error: `Not a valid hex colour: ${invalid.slice(0, 3).join(', ')}` };
        if (hexes.length < 3) return { ok: false, error: 'Enter at least 3 hex colours.' };
        const partial: Partial<RoleColors> = {};
        ROLE_IDS.forEach((r, i) => {
          if (hexes[i]) partial[r] = hexes[i];
        });
        const light = completeRoles(partial, 'light');
        const dark = deriveMode(light, 'dark');
        set((s) => ({
          palettes: [...s.palettes, { id: newId(), name: name.trim() || 'Custom palette', builtIn: false, favorite: false, light, dark }],
        }));
        return { ok: true };
      },

      // contrast --------------------------------------------------------------
      fixContrast: (elementId) => {
        const def = ELEMENT_BY_ID[elementId];
        if (!def?.contrastAgainst) return;
        const s = get();
        const theme = s.themes[s.mode];
        const fg = resolveElementColor(theme, elementId);
        const bg = resolveElementColor(theme, def.contrastAgainst);
        const fixed = adjustForContrast(fg, bg, def.kind === 'icon' ? 3 : 4.5);
        if (fixed === fg && theme.elements[elementId]?.role === null) return;
        set((st) => ({
          ...historyFor(st, null),
          themes: withActiveTheme(st, (t) => ({ ...t, elements: { ...t.elements, [elementId]: { role: null, value: fixed } } })),
        }));
      },

      // view ------------------------------------------------------------------
      setMode: (m) => set({ mode: m }),
      setDevice: (d) => set({ device: d }),
      setColorBlindSim: (sim) => set({ colorBlindSim: sim }),
      setProjectName: (n) => set({ projectName: n }),

      // notes & links ---------------------------------------------------------
      setNotes: (md) => set({ notes: md }),

      addLink: (url, label = '', note = '') => {
        const res = validateUrl(url);
        if (!res.ok) return { ok: false, error: res.error };
        set((s) => ({ links: [...s.links, { id: newId(), url: res.url, label: label.trim(), note }] }));
        return { ok: true };
      },

      updateLink: (id, patch) =>
        set((s) => ({
          links: s.links.map((l) => {
            if (l.id !== id) return l;
            const next = { ...l, ...patch };
            if (patch.url !== undefined) {
              const res = validateUrl(patch.url);
              next.url = res.ok ? res.url : l.url;
            }
            return next;
          }),
        })),

      removeLink: (id) => set((s) => ({ links: s.links.filter((l) => l.id !== id) })),

      moveLink: (id, dir) =>
        set((s) => {
          const i = s.links.findIndex((l) => l.id === id);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= s.links.length) return {};
          const links = [...s.links];
          [links[i], links[j]] = [links[j], links[i]];
          return { links };
        }),

      // history & session -----------------------------------------------------
      undo: () =>
        set((s) => {
          if (!s.past.length) return {};
          resetHistoryCoalescing();
          const prev = s.past[s.past.length - 1];
          return { ...prev, past: s.past.slice(0, -1), future: [snapshot(s), ...s.future].slice(0, HISTORY_LIMIT) };
        }),

      redo: () =>
        set((s) => {
          if (!s.future.length) return {};
          resetHistoryCoalescing();
          const [next, ...rest] = s.future;
          return { ...next, past: [...s.past, snapshot(s)].slice(-HISTORY_LIMIT), future: rest };
        }),

      // Reset restores the design (themes, radius, font) and project name only. Custom palettes,
      // notes and reference links are deliberately kept: they are user-authored content that is
      // expensive to recreate, whereas the design is cheap to regenerate. Undoable.
      reset: () =>
        set((s) => ({
          ...historyFor(s, null),
          ...defaultDesign(),
          projectName: 'Untitled project',
          selectedElement: null,
          selectedRole: null,
        })),

      exportSession: () =>
        JSON.stringify({ app: 'palette-studio', version: STORE_VERSION, exportedAt: new Date().toISOString(), ...pickPersisted(get()) }, null, 2),

      importSession: (json) => {
        let data: unknown;
        try {
          data = JSON.parse(json);
        } catch {
          return { ok: false, error: 'Not valid JSON.' };
        }
        if (!isRecord(data) || data.app !== 'palette-studio') return { ok: false, error: 'This is not a Palette Studio session file.' };
        if (data.version !== STORE_VERSION) return { ok: false, error: `Unsupported session version: ${String(data.version)}.` };
        const themes = isRecord(data.themes) ? data.themes : null;
        if (!themes || !parseTheme(themes.light) || !parseTheme(themes.dark)) {
          return { ok: false, error: 'Session file has missing or invalid colours.' };
        }
        const next = sanitizePersisted(data);
        set((s) => ({ ...historyFor(s, null), ...next, selectedElement: null, selectedRole: null, hoveredElement: null }));
        return { ok: true };
      },

      pushRecent: (hex) => {
        const value = normalizeHex(hex);
        if (!value) return;
        set((s) => ({ recentColors: addRecent(s.recentColors, value) }));
      },
    }),
    {
      name: STORAGE_KEY,
      version: STORE_VERSION,
      storage: createJSONStorage(safeStorage),
      partialize: (s) => pickPersisted(s),
      // Unknown/older versions: keep whatever validates, default the rest.
      migrate: (persisted) => sanitizePersisted(persisted),
      merge: (persisted, current) => (isRecord(persisted) ? { ...current, ...sanitizePersisted(persisted) } : current),
    },
  ),
);

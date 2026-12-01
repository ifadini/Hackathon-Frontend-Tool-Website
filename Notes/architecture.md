# Palette Studio — Architecture contract

Agreed before coding so Agent A (UI) and Agent B (logic) can work in parallel without conflicts.

## Stack
Vite 5 + React 18 + TypeScript (strict), plain CSS with custom properties, `zustand` (store + persist),
`react-colorful` (picker), `lucide-react` (icons), `vitest` (unit tests). No backend.

## Shared files (owned by lead; change only by agreement)
- `src/state/types.ts` — all shared types, incl. full `AppState` + `AppActions` interface.
- `src/data/elements.ts` — registry of every recolourable preview element (`ELEMENTS`, `ELEMENT_BY_ID`, `cssVar(id)`).

## Ownership

### Agent B — logic & data (pure functions + store)
- `src/lib/color.ts` — `normalizeHex`, `isValidHex`, `hexToRgb`, `rgbToHex`, `hexToHsl`, `hslToHex`,
  `relativeLuminance`, `contrastRatio`, `wcagLevel(ratio, large?) -> 'AAA'|'AA'|'AA Large'|'Fail'`,
  `adjustForContrast(fg, bg, target=4.5) -> Hex` (changes fg lightness minimally),
  `simulateColorBlindness(hex, type)`.
- `src/lib/harmony.ts` — `generatePalette(harmony, mode, current: RoleColors, locks) -> RoleColors` (AA-safe).
- `src/lib/theme.ts` — `resolveElementColor(theme, id) -> Hex`, `resolveAll(theme) -> Record<id, Hex>`,
  `defaultTheme(roles)`, `contrastIssues(theme) -> {elementId, against, ratio}[]`.
- `src/lib/export.ts` — `buildMarkdown(state) -> string`, `buildTokensJson(state)`, `buildTailwind(state)`.
- `src/lib/links.ts` — `validateUrl`, `domainOf`, `faviconUrl`.
- `src/data/palettes.ts` — ≥12 built-in palettes (light + dark role sets).
- `src/data/fonts.ts` — 3–5 font pairs (Google Fonts).
- `src/state/store.ts` — `useStore` (zustand) implementing `AppActions`; persist to localStorage key
  `palette-studio:v1` (exclude ephemeral fields); undo/redo of `DesignSnapshot` (cap 100, coalesce
  edits to the same target within 400 ms so picker drags make one undo step).
- `src/lib/*.test.ts` — Vitest tests for color, harmony, theme, export, links.

### Agent A — UI & preview
- `src/main.tsx`, `src/App.tsx`, `src/styles/*.css` — app shell, neutral tool theme, layout, responsive drawers.
- `src/components/*` — TopBar, ElementList, ColorPanel (picker + HEX/RGB/HSL inputs + eyedropper + recents +
  role link select), PaletteList/PaletteCard/PaletteEditor, ContrastPanel, NotesPanel, LinksList,
  ExportModal, Modal/ConfirmDialog primitives.
- `src/preview/*` — the mock website. Colours applied **only** via CSS vars from `cssVar(id)` set on the
  preview root from `resolveAll(theme)`. Every recolourable node carries `data-el="<element id>"`;
  click → `selectElement`, hover in list → outline in preview.
- Keyboard: Space = randomize (not when typing in inputs), Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y = undo/redo.

## Rules
- UI never computes colours itself — it calls `lib/*` and store actions.
- Hex values are always normalised `#rrggbb` lowercase.
- Each mode (light/dark) has its own `ThemeColors`; edits apply to the active mode.
- The tool chrome stays neutral (greys + one muted accent); never use preview colours in chrome.

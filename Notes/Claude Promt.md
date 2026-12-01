I want to build a website, that should help me to find the frontend design that best suits what I'm looking for. The folder is a cloned repository, you can commit and push whenever you need.

Features of the website:
- It has a visualisation window: titles, sections, text, icons, toolbar, background etc. are shown with their repective colours
- it is possible to change the color of each element in the visualisation window, by selecting the color on a color map
- There is a random color generator button, that generates random colours
- There is a section with suggested colour palette that can be selected and also modified. It should be possible to add new colour palette to this list
- A text box, where is possible to write any comments and past links of other website as reference/suggestion
- An export button that saves the current colour selection and comments in the text box to a markdown file that can be given to claude for building the new website

The website should run locally for now. 

Use 2 agents and a red team agents, that checks critically what the others are doing and if it makes sense


# Project: Palette Studio — a local tool for finding the right frontend design

## Goal
Build a website that helps me find the colour scheme and visual style that fits a new
website I want to make. I should be able to see a realistic mock website, change the
colour of every part of it, try random and preset palettes, write notes and add reference
links, and then **export everything to a Markdown file that I can hand to Claude as the
design brief** for building the real site.

The current folder is a cloned Git repository. You may commit and push whenever it makes
sense (small, focused commits with clear messages, e.g. `feat: add palette editor`).

## Tech constraints
- Runs **locally only** for now. No backend, no accounts, no external APIs that need keys.
- Suggested stack: **Vite + React + TypeScript**, plain CSS with CSS custom properties
  (or Tailwind if you think it's clearly better: explain why first).
- Persist state in `localStorage` so nothing is lost on reload.
- Must start with one command (`npm install` then `npm run dev`). Document it in `README.md`.
- No heavy UI frameworks. Use a small, well-maintained colour-picker library
  (e.g. `react-colorful`) and `lucide-react` for icons.

## Layout and look of the tool itself
The tool's own interface must be **neutral** (dark grey/off-white, with only one subtle
accent) so it doesn't affect how the user sees the colours being tested.

Three-panel desktop layout:

```
┌──────────────────────────────────────────────────────────────────────┐
│ Top bar: logo · project name (editable) · Undo/Redo · Random · Export│
├──────────────┬────────────────────────────────────┬──────────────────┤
│ LEFT (≈260px)│ CENTER: Preview window             │ RIGHT (≈320px)   │
│ Element list │ (mock website, scrollable)         │ Colour picker    │
│ grouped by   │ Device toggle: Desktop/Tablet/Mobile│ Palettes         │
│ category     │ Light/Dark mode toggle             │ Contrast checker │
├──────────────┴────────────────────────────────────┴──────────────────┤
│ BOTTOM (collapsible): Notes & reference links                         │
└──────────────────────────────────────────────────────────────────────┘
```

- Rounded corners (8–12px), soft shadows, 8px spacing grid, clean sans-serif font (Inter or system UI).
- Smooth but short transitions (≤200ms) when colours change.
- On small screens, the side panels collapse into tabs or drawers.
- Keyboard accessible, with visible focus states.

## Features

### 1. Preview window (the mock website)
A realistic one-page website built from typical sections, each using its own colour roles:
- **Navbar/toolbar**: background, logo, links, link hover, active link, CTA button
- **Hero**: background (solid or gradient with 2 stops), headline, subtitle, primary and secondary buttons
- **Feature cards** with icons: card background, card border, icon colour, title, body text
- **Content section**: H1–H3 headings, paragraph text, muted text, links, a quote block
- **Form**: input background, input border, focus ring, placeholder, label, error/success states
- **Alerts/badges**: success, warning, error, info
- **Footer**: background, text, links, divider
- **Global**: page background, surface, border/divider, shadow tint

Interactions:
- **Clicking any element in the preview selects it** (highlight outline plus tooltip showing its name and current hex). The left list shows the same selection.
- Hovering over an element in the left list highlights it in the preview.
- Device-width toggle (1280 / 768 / 375px) and light/dark mode (each mode keeps its own colours).
- Optional global controls: border radius slider, and font pair selector (3–5 Google Font pairs bundled locally or loaded from the CDN).

### 2. Colour editing
- Colour map (saturation/brightness square plus hue slider plus optional alpha).
- Text inputs for **HEX, RGB, HSL**, all kept in sync.
- **Eyedropper** (using the EyeDropper API where available).
- "Recently used" swatches (last 12).
- Option to **link elements to palette roles** (Primary, Secondary, Accent, Background,
  Surface, Text, Muted, Success, Warning, Error), so changing "Primary" updates every element
  linked to it. Individual elements can be unlinked and overridden.

### 3. Random colour generator
- **Random** button in the top bar, plus a **Spacebar** shortcut.
- Harmony modes: Random, Monochromatic, Analogous, Complementary, Triadic, Split-complementary.
- **Lock** icon on each palette role so locked colours stay fixed when randomising.
- Generated palettes must stay readable: text-on-background pairs meet at least WCAG AA
  (4.5:1). Adjust lightness automatically if needed.

### 4. Suggested palettes
- At least 12 built-in, well-designed presets (e.g. Minimal Light, Midnight, Nordic,
  Sunset, Forest, Corporate Blue, Pastel, Neon, Earthy, Monochrome, Ocean, Warm Neutral).
- Shown as cards with a swatch strip and name. Clicking one applies it, hovering shows a quick preview.
- **Edit** any palette (rename, change swatches), **duplicate**, **delete** (custom palettes only, with confirmation).
- **"Save current as palette"** button to add the current selection to the list.
- Mark favourites with a star and filter by favourites.
- Import/export palettes as JSON. Optionally paste a list of hex codes to create a palette.

### 5. Accessibility / contrast checker
- For the selected element, show its contrast ratio against its background with AA/AAA pass/fail badges.
- An "Issues" list of every failing text/background pair in the preview, with a one-click "fix" that adjusts lightness.
- Optional colour-blindness simulation toggle (protanopia, deuteranopia, tritanopia) applied to the preview.

### 6. Notes and references
- Large text area for free-form comments (supports Markdown, autosaved).
- A **reference links** list: paste a URL, add an optional label and note, then edit, reorder or delete it.
  Validate URLs. Show the domain and favicon (via `https://www.google.com/s2/favicons?domain=`).

### 7. History and sessions
- **Undo/Redo** (Ctrl+Z / Ctrl+Shift+Z) for colour changes.
- **Reset** to default (with confirmation).
- Save/load whole sessions as a `.json` file (colours, palettes, notes, links, settings).

### 8. Export to Markdown (main output)
An **Export** button opens a modal with a preview of the Markdown, plus "Copy to clipboard"
and "Download `.md`" buttons. The file must be self-explanatory to an AI that has never seen
this tool. Structure:

```md
# Design Brief: <project name>
_Generated <date> with Palette Studio_

## Palette (roles)
| Role | Hex | RGB | Usage |
...

## Element colours
### Navbar
- Background: #...
...

## Light / Dark mode differences
## Typography & shape (font pair, border radius)
## Accessibility report (contrast ratios, any failing pairs)
## Notes from the designer
## Reference websites
- [label](url): note

## Ready-to-use CSS variables
```css
:root { --color-primary: #...; ... }
```

## Instructions for the AI building the site
Use the colours above exactly, keep contrast at WCAG AA or better, ...
```

Optional extras: also export `tokens.json` and a Tailwind `theme.extend.colors` snippet.

## Quality bar / acceptance criteria
- `npm run dev` starts the app with no errors or console warnings.
- Every element in the preview can be selected and recoloured, and the change shows instantly.
- State survives a page reload.
- Exported Markdown matches the structure above and contains every colour, note and link.
- Works in recent Chrome, Edge and Firefox (the eyedropper may degrade gracefully).
- Code is typed, split into small components, and colour logic (conversion, contrast,
  harmony generation) lives in pure functions with unit tests (Vitest).
- README with setup, features, keyboard shortcuts and a screenshot.

## How to work: 3 agents
Run with **two builder agents and one red-team agent**:

1. **Agent A: UI and preview.** App shell, layout, preview mock website, element
   selection, device/theme toggles, styling of the tool itself.
2. **Agent B: logic and data.** State management, colour picker integration, colour
   utilities (conversion, contrast, harmonies, random generation), palettes CRUD,
   persistence, undo/redo, notes/links, Markdown/JSON export, unit tests.
3. **Red-team agent.** Doesn't write features. After each milestone, it critically reviews
   the work: runs the app, tries edge cases (invalid hex, empty palettes, very long notes,
   bad URLs, reload mid-edit, mobile width), checks accessibility and contrast logic,
   checks the exported Markdown is really useful to an AI, flags over-engineering or
   features that don't serve the goal, and checks that A and B's pieces fit together. It
   writes findings to `Notes/red-team-review.md` with severity (blocker / should-fix / nit).
   Blockers must be fixed before moving on.

Milestones (commit and push after each one, once the red-team review passes):
1. Project setup, layout shell, state model and colour utilities with tests
2. Preview website, element selection and colour editing
3. Random generator, palettes and contrast checker
4. Notes/links, export, sessions and undo/redo
5. Polish, responsiveness, README, final red-team pass

Before writing code, agree on a shared state shape and file structure so A and B don't
conflict, and keep it in `Notes/architecture.md`.
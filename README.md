# Palette Studio

Find the colour scheme for a new website by seeing it on a real-looking site and then handing the result to an AI.

**Live:** https://ifadini.github.io/Hackathon-Frontend-Tool-Website/ (deployed automatically from `main` by GitHub Actions). Everything you do is saved only in your own browser.

Palette Studio shows a realistic mock landing page ("Lumen"). You can recolour every part of it: navbar, hero, buttons, cards, text, forms, alerts and footer. You can try random or preset palettes, check WCAG contrast, and write notes and reference links. When you're done, export a **Markdown design brief** that an AI such as Claude can turn into a real site.

![Palette Studio: element list, live preview, colour editor](docs/screenshot.jpg)

Everything runs locally in the browser. There's no backend and no account, and your work is autosaved to `localStorage`.

## Setup

Requires Node 18+.

```bash
npm install      # install dependencies
npm run dev      # start the dev server → http://localhost:5173
npm test         # run the unit tests (Vitest)
npm run build    # type-check + production build into dist/
```

## Features

- **Live preview.** A one-page website with navbar, hero (solid or gradient), feature cards, article content, a form with focus/error/success states, alerts and badges, and a footer. You can view it at **Desktop 1280px / Tablet 768px / Mobile 375px**, and it scales down to fit.
- **Click to edit.** Click anything in the preview, or pick it from the grouped element list on the left (48 elements), to select it. The list shows each element's swatch, hex value and whether it follows a palette role.
- **Roles and links.** 12 palette roles (primary, secondary, accent, background, surface, text, muted, border, success, warning, error, info) drive most elements. Each element can be linked to a role or given its own colour. **Edit role instead** changes every linked element at once. **Relink all** links every element back to its default role again.
- **Colour editor.** A saturation/hue picker, with HEX, RGB and HSL fields kept in sync. Invalid input is flagged and not applied. There's an eyedropper (Chrome/Edge), a recent-colours list, a hero gradient toggle, a border-radius slider and font-pair presets (Google Fonts).
- **Random palettes.** Space or the Random button generates a palette using the chosen harmony (random, monochromatic, analogous, complementary, triadic, split-complementary). Lock roles you want to keep. Generated palettes meet WCAG AA.
- **Palettes.** Built-in palettes plus your own. Hover a card to preview it and click to apply. You can favourite, duplicate, edit (editing a built-in edits a copy), delete, save the current palette, import or export JSON, or paste a list of hex codes.
- **Light and dark mode.** Each mode has its own colours.
- **Contrast checker.** Lists every text/icon pair below WCAG AA (text 4.5:1, icons 3:1). **Fix** adjusts one pair and **Fix all** fixes them all in one undo step. Colour-blindness simulation covers protanopia, deuteranopia and tritanopia.
- **Notes and references.** Markdown notes with a preview, plus reference links with a label and note (editable and reorderable). Links show a letter tile instead of a remote favicon, so the app makes no third-party requests.
- **Export.** A Markdown design brief, `tokens.json` (design tokens) or a Tailwind colour config. You can copy or download each.
- **Sessions.** Save the whole project to a JSON file and load it again later. Loading asks for confirmation, because it replaces notes, links and custom palettes. Undo/redo is supported for all design changes.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Space` | Random palette (not while typing or with a dialog open) |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z`, `Ctrl + Y` | Redo |
| `Esc` | Close dialog / menu / drawer |
| `←` `→` | Switch tabs in the right panel |
| `↑` `↓` (in RGB/HSL fields) | Nudge value by 1 (`Shift` = 10) |

While you're typing in a text field, Ctrl+Z works as normal text undo.

## Using the exported brief with Claude

1. Click **Export**, then go to **Markdown brief** and click **Download** (or **Copy to clipboard**).
2. Start a conversation with Claude, attach or paste the brief, and add your request. For example:

   > Build a responsive landing page for my product using this design brief. Use the colour roles and CSS variables exactly as specified, including the dark-mode values, and keep every text/background pair at WCAG AA or better.

3. The brief contains everything Claude needs:
   - palette roles with their intended usage (light and dark)
   - each UI element's colour and which role it follows
   - contrast results
   - font pair with the Google Fonts URL
   - border radius
   - your notes and reference sites
   - ready-to-paste CSS variables
   - implementation instructions
4. If you want tokens in code, also attach `tokens.json` or the Tailwind config.

## Project structure

```
src/
  main.tsx, App.tsx       app entry and layout (top bar, panels, preview, notes drawer)
  state/
    types.ts              shared types (the contract between UI and logic)
    store.ts              zustand store: actions, undo/redo, persistence
  data/
    elements.ts           registry of every recolourable preview element
    palettes.ts           built-in palettes
    fonts.ts              font pairs (Google Fonts)
  lib/                    pure logic, unit-tested
    color.ts              hex/RGB/HSL conversion, WCAG contrast, colour-blindness
    harmony.ts            palette generation (harmonies, locks, AA enforcement)
    theme.ts              resolving element colours, contrast pairs/issues
    fix.ts                contrast fixer (adjusts roles first, unlinks only as a last resort)
    export.ts             Markdown brief, tokens.json, Tailwind
    links.ts              URL validation for reference links
  preview/                the mock "Lumen" website (colours via CSS variables only)
  components/             tool UI: top bar, element list, colour/palette/contrast panels,
                          notes & links, export modal, dialogs, toasts
  hooks/                  UI hooks (keyboard shortcuts, fonts, UI-only state, files,
                          shared actions with toasts, narrow-screen defaults)
  styles/                 neutral tool theme (app.css) and the mock site (preview.css)
Notes/                    architecture contract and review notes
```

The tool's own interface is deliberately neutral (dark greys with one muted accent), so it doesn't affect how you see the colours in the preview.

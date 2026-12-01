# Red-team review — milestones 1–4 — 2026-12-01

## Summary (verdict: PASS WITH FIXES)
The core is solid. Colour maths (WCAG luminance, contrast and thresholds) is correct. Random generation produced 0 contrast issues in 480 runs (6 harmonies × 40 runs × 2 modes). Persistence survives corrupt or old data, links reject `javascript:`/`data:`, and the notes preview cannot inject HTML. 171 tests pass and `tsc` is clean.
One blocker: "Fix" and "Fix all" permanently unlink elements from their roles. After that, palettes and Random no longer recolour those elements, which breaks the main "try palettes" loop.
The export is complete but misleading in three places: dark-mode footer and shadow, alert styling, and notes that can break the document structure. Loading a session silently destroys notes, links and custom palettes, and Undo cannot get them back.
Nothing from milestones 1–4 is committed yet (only the scaffold commit exists).

## Blockers

### B1. After "Fix"/"Fix all", palettes and Random no longer reach the fixed elements
- Where: `src/state/store.ts:482-495` (`fixContrast` writes `{ role: null, value }`), `src/state/store.ts:313-316` (`applyRoles` keeps overrides), `src/components/ContrastPanel.tsx:44`
- Evidence: in light mode I set text=`#bbbbbb` and muted=`#cccccc`. That gave 15 issues. Fix all unlinked all 15 elements. I then applied the built-in **Forest** palette: 10 pairs still failed (hero.headline, content.h1/h2/text/muted, input.text/placeholder, footer.text/link…). `content.text` stayed at the custom grey `#737373` instead of Forest's `#1c2a1f`. Random behaves the same way. There is no "relink all" control. The only ways back are relinking each of up to 15 elements one by one through the select, or Reset.
- Why it matters: the core loop is "try a palette → check contrast → fix → try another palette". After one Fix all, every later palette looks broken and shows new issues. The user cannot tell why, because nothing says that Fix unlinks. The export then labels these stale greys as "(custom)" overrides.
- Suggested fix, any of these:
  - (a) When an element is linked, adjust the **role** instead of unlinking. If the role has other users with different backgrounds, use `ensureContrast` with all their constraints.
  - (b) Mark fix-overrides (`fixed: true`) and relink them on `applyPalette`/`randomize`.
  - (c) At minimum, add "Relink all elements to roles" (undoable) and an "Apply palette: keep / drop custom overrides" choice, and say "this unlinks the element" in the Fix button tooltip.

## Should-fix

### S1. Loading a session silently replaces notes, links and custom palettes, and Undo does not restore them
- Where: `src/components/TopBar.tsx:77-83`, `src/state/store.ts:570-586`
- Evidence: I imported a valid session that had `notes:"from file"`, `links:[]` and `palettes:[]`, then pressed Undo. Notes stayed "from file", links stayed 0 (were 3) and custom palettes stayed 0 (were 2). Only the colours came back. There was no confirmation dialog. The Undo button stays enabled, which suggests the load can be undone.
- Fix: add a ConfirmDialog ("Replace current project? Notes, links and custom palettes will be overwritten") and offer "Save current session first". Alternatively, merge custom palettes instead of replacing them.

### S2. Dark-mode footer is a near-white slab, and the export tells the AI to build it that way
- Where: `src/data/elements.ts:64` (`footer.bg` → `text`), `:65-66` (footer text → `border`, links → `surface`)
- Evidence: Minimal Light in dark mode renders the footer at `#f1f5f9` under a `#0b1120` page (screenshot taken). It is the same for all 14 built-ins. The brief prints "Footer background … dark mode: `#f1f5f9`".
- Why: it looks wrong and would be copied into the real site.
- Fix: in dark mode, default footer.bg to `surface` (or a darker neutral), with text → `muted` and links → `text`. Or give elements a per-mode default role. Re-run palettes.test.ts.

### S3. Shadow tint exported as the text colour, near-white in dark mode
- Where: `src/data/elements.ts:9`, patched only in `src/styles/preview.css:671-676`
- Evidence: export: "Shadow tint (`shadow`): `#0f172a` … dark mode: `#f1f5f9`". The preview hides this with lower opacity, but the brief does not, so an AI will build glowing white shadows.
- Fix: default `shadow` to black (a fixed `#000000`, or a new neutral role). Also state the opacity used (10%/28% light, 5%/9% dark) in the export.

### S4. Alert text fails AA and is not reported; the export never explains how alerts are painted
- Where: `src/styles/preview.css:461-503` (alert text = tint colour on `mix(tint 14%, surface)`), `src/lib/harmony.ts:107` (only warning/info vs surface at 3:1), `src/data/elements.ts` (alerts have no `contrastAgainst`)
- Evidence: I computed tint against the mixed background for every built-in. **In light mode, every built-in has success and/or warning alert text at 3.9–4.3:1** (e.g. Minimal Light success 4.14, warning 4.15; Nordic dark info 3.71). The Contrast tab still says "All text passes WCAG AA ✓". The brief lists `alert.success: #15803d` with no hint that it is used as text on a 14% tint.
- Fix: add contrast pairs for alert text against the computed tint background (or darken the tint text). In "Element colours", describe fills: "used as text/icon colour; background = 14% tint over surface; border = 35% tint".

### S5. Designer notes can break the brief's structure
- Where: `src/lib/export.ts:181-184` (`notesSection` inserts notes verbatim)
- Evidence: notes `# Brand` + "```js" (unclosed). The export contains a top-level `# Brand` H1 alongside `# Design Brief`. The unclosed fence turns **Reference websites, CSS variables and Instructions** into one code block when rendered.
- Fix: demote note headings by 2 levels (`#` → `###`) and close an odd number of ``` fences. Optionally wrap the notes in a quoted block with a clear start and end marker.

### S6. "From hex list" with a typical 5-colour palette gives an unusable theme
- Where: `src/state/store.ts:465-479` (colours fill roles in order and are locked)
- Evidence: I pasted a coolors palette `#264653, #2a9d8f, #e9c46a, #f4a261, #e76f51`. The result was background=`#f4a261` (orange), surface=`#e76f51` (red), with 7 light-mode contrast failures (hero.secondary.text 1.07, card.icon 1.85, CTA text 3.26…). The status colours were darkened to near-black (error `#590f11`, success `#0c331c`). Pasting 2 colours is rejected ("at least 3").
- Fix: take the provided colours as brand colours. Sort them by saturation into primary/secondary/accent, use extra light/dark ones as background/text only if they pass a lightness check, and derive the neutrals. Accept 1–2 colours too.

### S7. "Fix all" creates one undo step per element
- Where: `src/components/ContrastPanel.tsx:44` loops `fixContrast`, and each call uses `historyFor(st, null)`
- Evidence: 15 issues produced 15 new undo entries.
- Fix: add a store action `fixAllContrast()` that does a single `set` with one history entry.

### S8. Undo/redo silently changes the mode that isn't on screen
- Where: `src/state/store.ts:539-553`
- Evidence: I edited dark-mode primary, switched to light and pressed Undo. The dark primary reverted, but nothing changed on screen. It looks as if Undo is broken, or it silently loses work the user can't see.
- Fix: store `mode` in the snapshot (switch to the mode the step belongs to on undo/redo), or show a toast such as "Undid change in dark mode".

### S9. Mobile top bar takes ~210px (4 rows) at 375px (confirmed self-reported #5; milestone 5 work)
- Evidence: at 375×812 the top bar has 4 rows and the preview defaults to 1280px at 26%.
- Fix: move harmony, colour-blindness, save/load/reset into an overflow menu below 600px, and default the device to `mobile` on narrow screens.

## Nits
- N1. `escapeLinkUrl` (`src/lib/export.ts:35`) does nothing for parentheses, because `encodeURIComponent('(') === '('`. Unbalanced `(` in a URL breaks the Markdown link. Use `.replace(/\(/g,'%28').replace(/\)/g,'%29')`.
- N2. Notes preview renders `[x](javascript:alert(1))` as "x)" (`src/components/Markdown.tsx:13`, `[^)\s]+` stops at the first `)`). It is safe but looks odd. Code fences are not rendered either.
- N3. Ctrl+Z / Ctrl+Y do nothing while focus is on a range slider, checkbox or `<select>` (`src/hooks/useKeyboardShortcuts.ts:4-9` treats any INPUT/SELECT as text). After changing "Linked to role" or radius, Ctrl+Z appears broken. Only treat text-type inputs and textareas as text targets.
- N4. `validateUrl("localhost:3000")` and `("example.com:8080/x")` are rejected with "Only http:// and https:// links are allowed". The scheme regex mistakes `host:` for a scheme. Check for `://`, or try `https://` + raw first.
- N5. Reset restores the project name, but Undo after Reset does not bring the name back. The reset dialog says "you can undo the reset".
- N6. The same element id is used on different backgrounds. `content.muted` and `content.h2` inside the hero "window" sit on `surface.bg` but are checked against `page.bg`, and hero text is not checked against the gradient's second stop.
- N7. `wcagLevel(ratio, large=true)` is used for icons and reports "AAA" at ≥4.5. WCAG 1.4.11 (non-text) has no AAA. Show "Pass/Fail 3:1" instead.
- N8. Built-in palettes cannot be edited (self-reported #2). The spec says "Edit any palette". Have Edit on a built-in duplicate it and open the editor on the copy.
- N9. `card.border` cannot be clicked in the preview (it is the only one of 48 that can't be hit; I checked with elementFromPoint). It is still selectable from the list. Hover/selection should outline the card.
- N10. The Tailwind tab says "Paste into theme.extend.colors", but the content is a full `module.exports` config and the filename is `tailwind.colors.js`. Also, `var(--color-x)` colours break Tailwind opacity modifiers (`bg-primary/50`).
- N11. Notes autosave is debounced 300ms with no `beforeunload`/`pagehide` flush, so a reload right after typing loses the last keystrokes.
- N12. Favicons from `google.com/s2/favicons` return 404 for unknown domains and log console errors. The spec says "no console errors or warnings". The UI falls back correctly, though.
- N13. Self-reported #1 (recents workaround in ColorEditor) works, but the store still writes the whole persisted state (~14KB JSON) to localStorage on every picker move. Add a `skipRecent` parameter or a throttled storage.
- N14. Random with impossible locks (e.g. background `#ff0000` and primary `#ff2222` both locked) turns *surface* into `#1b1b1b` in light mode. Best effort is fine, but tell the user "Locked colours make AA impossible".
- N15. The brief is ~18KB, and most of it is the two 35-row accessibility tables of passing pairs. Consider listing only failing pairs plus a one-line "all others pass" summary, which costs the AI fewer tokens.

## Product-fit notes
- The mock site ("Lumen") looks like a realistic, attractive SaaS landing page with navbar, hero and dashboard visual, cards, article, form, status alerts and footer. Good choice. The only visual oddity is the dark-mode footer (S2).
- The tool chrome is properly neutral: greys plus one muted blue-grey accent (`#8fa3bf`), and pass/fail badges are desaturated. It never uses preview colours.
- 48 elements is the right granularity. The role-linking model is a good fit for "find a scheme", as long as B1 is fixed so links aren't lost by accident.
- Colour-blindness simulation, recents, favourites, tokens.json and Tailwind are cheap and fine. Nothing looks over-engineered.
- The export is genuinely usable by an AI: roles with usage, every element with role link and both modes, CSS variables for both modes, fonts with a Google Fonts URL, radius, and numbered instructions. The fixes needed are S2–S5.
- Missing vs spec, mostly milestone 5: README (with a screenshot), commits/pushes per milestone, editing a link's URL (only label/note are editable), alpha in the picker (optional in the spec).

## Verified OK
- WCAG relative luminance, contrast ratio, AA/AAA thresholds (4.5/7, large 3/4.5); `adjustForContrast` searches lightness minimally in both directions.
- Random: 6 harmonies × 40 runs × 2 modes = 0 contrast issues. Locks respected; dark mode derived from the active mode's hues.
- Hex input: `#zzz` shows an error and does not commit. `#123456` + Enter commits and unlinks. Incomplete input reverts on blur.
- Edits are per mode: a dark-mode role edit did not touch light.
- Undo coalescing is keyed by `mode:target`, so separate targets get separate steps. History is capped at 100 and is not persisted.
- Persistence: corrupt JSON in `palette-studio:v1` boots with defaults and no crash. A wrong-shape state (bad hex, `radius:999`, `mode:"purple"`, `javascript:` link, numeric notes) is sanitised per field: radius clamped to 24, bad link dropped, `example.com` normalised.
- Palette import rejects bad JSON, empty arrays and partial role sets with clear messages. Built-in ids and `builtIn:true` in imports cannot overwrite built-ins.
- Session import rejects non-Palette-Studio files and files with missing or invalid colours.
- XSS: `<img onerror>` in notes is rendered as text. Markdown links only allow http(s)/mailto. Link URLs are validated to http(s) on add and on session/LS load. Palette and link names render as React text.
- Links: rejects `javascript:` (any case), `data:`, `ftp:`, whitespace and empty input; IDN domains are punycoded. The export escapes `]` in labels and flattens newlines in notes.
- Space does not randomise while typing in the notes textarea. Modals trap focus, Escape closes them and focus returns to the opener. A global `:focus-visible` ring is present, and `prefers-reduced-motion` is handled.
- 47 of 48 elements can be clicked in the preview (all except card.border).
- Export modal opens; the brief has all spec sections in the right order with both modes' role values, all 48 elements, mode differences, fonts and radius, accessibility, notes, links, CSS and instructions. A `|` in the project name only appears in the H1, so tables are unaffected.
- `npx vitest run`: 171/171 pass; `tsc -b --noEmit` is clean. No React warnings in the console.
- Cleanup: the dev server on :5174 is stopped and the `palette-studio:v1` localStorage key is removed.

---

# Final review — milestone 5 — 2026-12-01

Reviewed `git diff e928b1d 6582da0`. I ran `vitest` (211/211 pass), `tsc -b --noEmit` (clean) and `vite build` (clean), then drove the app on :5174 in the browser pane at desktop and 375px widths.

## Summary (verdict: PASS WITH FIXES)
Every milestone 1–4 blocker and should-fix is fixed and verified.
- The new role-based contrast fixer works well. In 165 realistic cases (a built-in palette with one role set to a random colour, both modes), "Fix all" left 0 issues and 0 unlinked elements. It also never broke a pair that was passing before the fix.
- The v1→v2 migration, throttled storage, mode-aware undo, session confirmation, notes sanitising and alert contrast checks all behave correctly.

There are no blockers. Four new should-fixes, all small:
1. Edge-clicking makes the preview's form inputs mostly select "Input border".
2. The ColorPanel text now gives wrong information about custom colours, because Random and palettes now drop them.
3. A pre-existing horizontal overflow on phones, which the new overflow menu makes visible.
4. Favicons were removed although the spec asks for them.

Process: 6582da0 is committed but not pushed. `git status` shows `origin/main [gone]`.

## Status of earlier findings

| # | Finding | Status | Evidence |
| --- | --- | --- | --- |
| B1 | Fix unlinks elements; palettes/Random stop reaching them | **Fixed** | Repeated the old repro (text `#bbbbbb`, muted `#cccccc`, 15 issues) → Fix all: 1 undo step, 0 remaining, **0 unlinked**. The text and muted roles themselves were adjusted to `#737373`. Then applying Forest gave 0 issues and 0 unlinked elements. There is now a "Relink all" button. |
| S1 | Load session silently overwrites notes/links/palettes | **Fixed** | "Replace current project?" alertdialog with Cancel / Save current first / Choose file…, on desktop and in the mobile overflow menu. It still can't be undone, but the dialog says so. |
| S2 | Dark-mode footer is a white slab | **Fixed** | `darkDefaultRole` (footer → surface/muted/text). Screenshot shows a dark footer. A v1 localStorage state with old dark links migrated to the new links, a deliberate override (`hero.headline` `#ff00ff`) was kept, and the stored version became 2. |
| S3 | Shadow exported as near-white | **Fixed** | Dark default is `background`. The export states the opacities and includes `--shadow-sm/lg` in the CSS. |
| S4 | Alert text fails AA unreported; export unclear | **Fixed** | Tint checks added; all 14 built-ins × 2 modes now report 0 issues. 180 Random runs: 0 issues. The export has a "How these colours are painted" section and an `.alert` CSS rule. |
| S5 | Notes break the brief | **Fixed** | `# Brand` → `### Brand`. An unclosed ```` ``` ```` is closed before `<!-- END DESIGNER NOTES -->`, and `#` inside the fence is left alone. |
| S6 | Hex-list paste gives an unusable theme | **Fixed** | The coolors 5-colour list gives a light background, white surface, dark text and 0 issues in both modes. 1 and 2 colours are accepted. (Nit: paste order is ignored; see N-new-3.) |
| S7 | Fix all = N undo steps | **Fixed** | 1 step. |
| S8 | Undo silently changes the hidden mode | **Fixed** | Undo/redo switches to the mode the change was made in. (Nit: N-new-2.) |
| S9 | Mobile top bar 4 rows | **Fixed** | Now 2 rows (~87px). Harmony, vision simulation, save/load/reset moved to a "More options" menu. Device defaults to mobile on first narrow load. See S-new-3 for the overflow problem. |
| N1 | `escapeLinkUrl` parens | Fixed | `Foo_(bar` → `Foo_%28bar` |
| N2 | `[x](javascript:…)` shows "x)" / no code fences | Fixed | renders `<span>x</span>`; fenced code renders as `<pre>` |
| N3 | Ctrl+Z dead on slider/select/checkbox | Fixed | only text-type inputs keep native undo (code check) |
| N4 | `localhost:3000` rejected | Fixed | accepted → `https://localhost:3000/` |
| N5 | Reset / project name | Fixed | Reset now keeps the name; the dialog text matches |
| N6 | Same element on other backgrounds / gradient end | Fixed | extra checks for the hero card and the gradient end |
| N7 | "AAA" for icons | Fixed | "Pass/Fail 3:1" |
| N8 | Built-ins not editable | Fixed | Edit opens a copy (nit: Cancel leaves the copy behind) |
| N9 | `card.border` not clickable | Fixed, but regressed inputs | see S-new-1 |
| N10 | Tailwind snippet | Fixed | hex DEFAULT/dark per role; opacity modifiers work |
| N11 | Notes lost on fast reload | Fixed | pagehide/beforeunload flush (store and notes debounce). A project-name change followed immediately by `location.reload()` survived. |
| N12 | Favicon 404s in console | Fixed, but by dropping the feature | see S-new-4 |
| N13 | localStorage write per picker move | Fixed | 50 picker moves over 1.4s → 3 writes; recents only take the final colour |
| N14 | Impossible locks give no feedback | Fixed | toast "Locked colours make AA impossible for: …" |
| N15 | Brief too long | Fixed | only failing pairs are listed; 17.8KB → mostly CSS |

## New findings

### Should-fix

#### S-new-1. Edge-picking uses screen pixels, so most of each form input selects "Input border"
- Where: `src/preview/Preview.tsx:17` (`EDGE_PX = 6`, compared against on-screen distances), `src/preview/MockSite.tsx` (`data-el-edge="input.border"` on the four inputs)
- Evidence: the preview runs at 34% scale in a 1024px window. An input is about 15.6px tall on screen, so only a ~3.6px strip in the middle stays outside the 6px edge zone. Clicking every pixel of the "Team size" input selected `input.border` 2121 times and `input.bg` 644 times, i.e. **76% border**. The other inputs behave the same, so input.text, input.placeholder and input.focus can only be hit in a thin middle strip. Cards are fine (card.bg still won most of the card's area).
- Fix: scale the edge zone with the preview (`EDGE_PX * scale`, ~2px at 34%), and cap it at ~20% of the node's smaller side. Or only apply edge-picking to the card.

#### S-new-2. ColorPanel says custom colours survive palettes/Random, but both now discard them silently
- Where: `src/components/ColorPanel.tsx:183` ("…won’t change with palettes or Random"), `src/state/store.ts` (`randomize` and `applyPalette` now call `applyRoles(…, relink=true)` for **both** modes)
- Evidence: the code relinks every element on Random and on palette apply. The panel tells the user the opposite. A user who reads this and presses Space loses every hand-picked override in both modes. There is no toast, so only Undo recovers them. `applyPalette`'s `keepOverrides` option is not exposed in the UI.
- Fix: correct the text ("…Random and palettes will reset them; Undo restores"). After Random/apply, if overrides were dropped, show a toast "N custom colours were reset — Undo". Better still, keep user overrides and relink only elements that were unlinked by Fix.

#### S-new-3. Off-canvas drawers make the page wider than the screen on phones (pre-existing, now visible)
- Where: `src/styles/app.css:1403-1427` (`.panel-right { transform: translateX(100%) }` inside `.workspace`, which does not clip overflow)
- Evidence: in 375px mobile emulation, `innerWidth` and `documentElement.scrollWidth` were **706px**. Tapping "More options" panned the visual viewport by 94px, so the newly opened menu appeared partly off-screen and the page shifted sideways. Injecting `.workspace{overflow:hidden}` at runtime brought both back to 375px, and the menu then rendered correctly (screenshot taken).
- Fix: add `overflow: hidden` (or `overflow-x: clip`) to `.workspace` (or `.app`).

#### S-new-4. Reference-link favicons were removed; the spec asks for them
- Where: `src/components/LinksList.tsx` (`SiteAvatar` letter tile replaces the `google.com/s2/favicons` image)
- Evidence: the spec (§6) says "Show the domain and favicon (via `https://www.google.com/s2/favicons?domain=`)". The fix for N12 dropped the favicon instead of tolerating the 404 for unknown domains. The README does not mention the change.
- Fix: this is a product decision for the user. Either restore the favicon `<img>` with the letter tile as `onError` fallback (accepting console 404s for unknown domains), or keep the letter tiles and record the deviation in the README.

### Nits
- N-new-1. Session import accepts `version: 1.5` and rejects the string `"2"` with "Unsupported session version: 2", which reads as if v2 were unsupported. Use `Number.isInteger` and quote the value.
- N-new-2. Undo of a mode-independent change (radius, font) switches the preview to the mode that was active at the time (repro: change radius in light, switch to dark, Undo → jumps to light). Harmless but surprising. Only switch mode when `themes[mode]` actually differs.
- N-new-3. "From hex list" ignores paste order. In the coolors example the first colour `#264653` became *text*, and primary became a darkened `#e76f51` (`#cf401d`). Users usually list their brand colour first. Consider "first saturated colour = primary".
- N-new-4. "Save current first" in the load dialog downloads the session and opens the file picker in the same click. That works, but two things happening at once can confuse; consider the label "Save, then choose file…".
- N-new-5. On first narrow load, `useNarrowDefaults` persists `device: 'mobile'` in the design store, so the same project later opened on a desktop starts in the mobile preview.
- N-new-6. "Edit" on a built-in creates the copy before the editor opens, so Cancel leaves an unwanted "(copy)" palette.
- N-new-7. README "Project structure" omits `src/lib/fix.ts` and `src/hooks/actions.ts` / `useNarrowDefaults.ts`. It also says "Generated palettes meet WCAG AA" without the locked-colours caveat that the app itself shows.
- N-new-8. `fixAllContrastIssues` can take up to ~230ms on extreme random role sets (p95 184ms, measured in the browser). That is fine for a button, but don't call it on every change.
- N-new-9. With pathological role sets (random hexes for all 12 roles), Fix all leaves issues in ~1/3 of cases (two-background elements `content.h2/muted`, and alerts on a mid-grey surface). This is best effort and expected. The "N still below AA" toast reports it correctly.

## README check
- Accurate: setup commands, features (Relink all, edit-a-copy, Fix all = one undo step, load confirmation), keyboard shortcuts table, the export→Claude workflow, the neutral chrome. The screenshot `docs/screenshot.jpg` is real and current.
- Inaccurate or incomplete: N-new-7 above. It does not mention that Random and palettes reset custom element colours (S-new-2), or the favicon deviation (S-new-4).

## Verified OK
- `src/lib/fix.ts`:
  - Linked element → adjusts its role. Locked role → tries the background's role. Otherwise unlinks.
  - 150 random role sets: outcome role 131 / background-role 6 / unlinked 13.
  - Only 1 previously passing pair broke, and that was in an impossible hero-gradient case.
  - Realistic cases: 0 remaining, 0 unlinked.
- v1→v2 migration: localStorage (zustand `migrate`) and session files (`version: 1` accepted and upgraded, `3` rejected). Deliberate overrides are preserved.
- Throttled storage: trailing write every 500ms, flushed on `pagehide`. `getItem` returns the pending value. Storage errors are swallowed.
- Mode-aware undo/redo: both switch to the mode where the change was made; redo restores correctly.
- Notes export: headings demoted, fences closed, BEGIN/END markers present. Instruction 10 refers to the markers.
- Markdown preview: `javascript:` links render as plain text, `<img onerror>` is escaped, mailto and https links work, code fences render.
- Overflow menu: closes on outside pointerdown and Escape, returns focus to the button, and its actions close it. Duplicate harmony/vision selects use separate ids.
- Space: no randomise on checkboxes, selects or sliders; Random shows the locked-AA toast when relevant.
- Link editing now includes the URL, re-validated (bad URL shows an error and is not saved).
- Built-ins: 14 palettes × 2 modes pass every check, including alert tints and the hero card. Random over 6 harmonies × 30 runs × 2 modes: 0 issues.
- Build is clean. The only console errors were `ERR_CONNECTION_REFUSED` from Vite's HMR client while the server was restarting (test artifact).
- Cleanup: the dev server on :5174 is stopped (an orphaned `vite.js` process was killed too). localStorage keys `palette-studio:v1` and `palette-studio:ui` are removed. The tab was moved off the app first, so throttled writes could not recreate them.

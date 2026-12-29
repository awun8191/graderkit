# GraderKit Design Guide: Waybill

Status: current for v0.1 (2026-12-29). This guide replaces the earlier
Swiss/blue guide. The tokens live in `frontend/src/app/globals.css`; the
primitives live in `frontend/src/components/ui/` and the shell in
`frontend/src/components/app/`.

Waybill is a low-drama working surface for long review sessions: a deep
evergreen rail keeps navigation and system state in one place, a chalk canvas
holds porcelain work panels, and a single citron waymark shows where the work
is. Green is the brand colour; orange and rust stay in the semantic warning and
danger roles only.

## 1. Principles

1. **Evidence first.** Questions, responses, scores, labels and human ratings
   carry the strongest weight after navigation. Decoration never competes with
   data.
2. **One rail, one canvas.** The left rail owns wayfinding and vault state.
   The canvas owns the task. The top bar only holds the breadcrumb and the
   page actions.
3. **One action colour at a time.** Evergreen is for primary actions, links and
   the active route stop. Citron is for the current waymark, counts and gentle
   highlights. Status colours are reserved for status.
4. **Rounded, but not pill-shaped.** Every rounded corner uses the continuous
   G2 curve. Buttons, tags, badges and chips never become pills.
5. **One family, clear roles.** Schibsted Grotesk carries the interface at
   four working weights. Monospace is a scalpel for code, IDs, keys and raw
   model output, not a costume for labels.
6. **Every state is designed.** Loading, empty, error, locked and active states
   belong to the same world as the finished screen.
7. **Plain words.** Sentence case everywhere. No uppercase micro labels. Short
   sentences in active voice.

The product is a local-first bench for one person at a desk in ordinary light.
It should feel warm and confident, never cinematic or loud.

## 2. Colour

All values are CSS custom properties in the `@theme` block of `globals.css`.

| Token | Value | Role |
|---|---|---|
| `canvas` | `#EEF2EC` | Chalk page background with a green cast |
| `surface` | `#FFFEF9` | Porcelain panels, dialogs, inputs |
| `plate` | `#F5F8F2` | Table headers, code blocks, quiet insets |
| `row-hover` | `#F8FBF6` | Row hover |
| `selected-row` | `#E7F1E7` | Selected row or highlighted case |
| `ink` | `#12251E` | Titles and primary text |
| `ink-soft` | `#33493F` | Body copy |
| `muted` | `#5B7065` | Secondary copy, captions, placeholders |
| `accent` | `#15654C` | Primary buttons, links, score bars, done stops |
| `accent-deep` | `#0F4A38` | Primary button hover |
| `accent-ink` | `#FFFEF9` | Text on evergreen |
| `shell` | `#0D3B30` | Navigation rail |
| `shell-ink` | `#FFFEF9` | Text on the rail |
| `shell-muted` | `#B6D3C4` | Secondary text and icons on the rail |
| `mark` | `#C6E06A` | Current waymark, rail action, brand mark |
| `mark-soft` | `#EBF4D6` | Quiet highlight, counts, active mobile nav |
| `mark-ink` | `#3C5410` | Text on citron-soft, running status |
| `hairline` | `#DCE5DD` | Panel borders and row dividers |
| `card-border` | `#CBD8CE` | Subtle control outlines |
| `line-strong` | `#6C8378` | Input and secondary button borders (4:1 non-text) |
| `success` | `#256A40` | Completed and saved status |
| `success-soft` | `#E0F0E5` | Success background |
| `warning` | `#7A4B00` | Warnings and interrupted runs |
| `warning-soft` | `#FBEBC8` | Warning background |
| `danger` | `#A63324` | Failed status, destructive actions, errors |
| `danger-soft` | `#F7E1DC` | Error background |
| `focus` | `#0B5A44` | Focus outline |
| `track` | `#DFE8DF` | Progress and score bar tracks |
| `route-line` | `#D4E0D6` | Route strip connecting track |
| `skeleton` | `#E2EBE3` | Skeleton blocks and loading placeholders |
| `selection` | `#CFE7B1` | Selected text background, with `ink` text |

Rules:

- Use evergreen for primary actions. Do not add a second brand colour; blue,
  purple and teal stay out of the brand layer.
- Citron marks "where the work is now": the current stop on the route strip,
  the project glyph, the brand mark and one quiet highlight per view.
- Status colours are semantic only. Running is `mark-ink`, completed and
  passed are `success`, failed and invalid are `danger`, neutral and cancelled
  are `muted`. Warning is amber and danger is brick red; neither is a brand
  colour.
- Do not hardcode hex values in components. Add a token here and in `@theme`
  when a new role is needed.
- Checked contrast pairs (WCAG 2.2):

| Pair | Ratio |
|---|---|
| `ink` on `surface` / `canvas` | 15.9 / 14.2 |
| `ink-soft` on `surface` | 9.6 |
| `muted` on `surface` / `canvas` / `plate` | 5.3 / 4.7 / 5.0 |
| `accent` on `surface`; `accent-ink` on `accent` | 6.9 |
| `mark-ink` on `mark-soft` / `surface` | 7.5 / 8.4 |
| `success` on `surface` / `success-soft` | 6.5 / 5.5 |
| `danger` on `surface` / `danger-soft` | 6.7 / 5.4 |
| `shell-ink` / `shell-muted` / `mark` on `shell` | 12.3 / 7.8 / 8.5 |
| `focus` on `surface` | 8.1 |
| `mark` on `shell` (dark-surface focus outline) | 8.5 |

## 3. Typography

One webfont family: **Schibsted Grotesk** (variable, 400 to 800), self-hosted
from `frontend/public/fonts/`. The OS monospace stack is used only for inline
IDs, provider slugs, keys, model identifiers and raw code or JSON blocks.

| Role | Size / line height | Weight | Notes |
|---|---|---|---|
| Page title (h1) | 42 / 1.05 desktop, 34 / 1.08 mobile | 700 | Tracking -0.035em; always the page or record name |
| Panel title (h2) | 18 to 19 / 1.25 | 700 | Tracking -0.02em |
| Record title | 22 to 28 / 1.15 to 1.2 | 700 | Active run and latest run cards |
| Body | 15 / 1.5 | 430 | Base text |
| Dense body / table cell | 13.5 / 1.45 | 430 to 600 | Questions and primary cells 600 |
| Secondary copy | 13 / 1.5 | 430 | Descriptions, helper text |
| Micro label | 12 to 12.5 / 1.4 | 600 | Sentence case, `muted` colour, no tracking tricks |
| Metric | 22 to 30 / 1.1 | 700 | Tabular numbers |
| Code, raw output | 12 to 12.5 / 1.6 | 400 | OS monospace, never for prose labels |

Rules:

- No `text-transform: uppercase` in UI. Labels, table headers, statuses and
  buttons are sentence case.
- Do not set `font-variation-settings` on `body`; it overrides weight classes
  for every heading below it.
- Body weight is 430. Headings are 700. Buttons and table headers are 600.
- Keep monospace share low: raw output, IDs, keys, model IDs and slugs only.
- Numeric columns use `font-variant-numeric: tabular-nums`, via `.gk-tabular`.

## 4. Shape, Radius and Elevation

The radius scale:

| Token | Value | Use |
|---|---|---|
| 4px | bar caps | Score and progress bar fills |
| 8px (`--radius-xs`) | 8px | Row chips, key hints, small insets |
| 10px (`--radius-sm`) | 10px | Small buttons, page arrows, project glyph, brand mark |
| 12px (`--radius-md`) | 12px | Buttons, inputs, selects, rail links |
| 16px (`--radius-lg`) | 16px | Callouts, notices, inner cards, progressive panels |
| 18px (`--radius-panel-sm`) | 18px | Outer panels below 640px |
| 22px (`--radius-xl`) | 22px | Outer panels |
| 24px | 24px | Dialogs |
| 26px (`--radius-2xl`) | 26px | Side sheet and mobile drawer leading corners |

Rules:

- **G2 continuous corners.** `globals.css` applies `corner-shape: squircle` to
  every element and pseudo-element. Browsers without `corner-shape` keep the
  same `border-radius` as a graceful fallback. Chromium 139+ renders the
  superellipse curve natively. Do not mix square corners into controls.
- **No pills.** Never use fully rounded buttons, tags, badges, chips, nav items
  or status labels. A 42px control uses 12px corners, not 999px.
- **Elevation.** Panels use a single soft green-tinted shadow:
  `0 18px 40px -34px rgba(9, 40, 31, 0.34)`. Overlays and popovers use
  `0 24px 48px -22px rgba(9, 40, 31, 0.4)`. Inputs do not float.
- **Borders.** Panels use `1px solid var(--color-hairline)`. Inputs and
  secondary buttons use `var(--color-line-strong)` so the control boundary
  meets 3:1 against `surface`.

## 5. Layout

- **Rail.** 256px wide, fixed, full viewport height, `shell` background,
  28px top padding. Brand, primary navigation (Overview, Projects, Providers),
  project block (glyph, name, counts, section links) and vault state pinned to
  the bottom.
- **Top bar.** 64px, sticky, `canvas` with a bottom hairline. Desktop:
  breadcrumb at left, page actions at right. Mobile: compact brand and a 44px
  menu button. Page actions also appear under the page title below 1024px, so
  they are never hidden on small screens.
- **Canvas.** `padding-left: 256px` from 768px up. Content is centred at a
  maximum width of 1240px with 36px side padding on desktop, 16px on mobile.
- **Mobile navigation.** Right-side drawer, `min(88vw, 340px)` wide, porcelain
  surface, 26px leading corners, current page in `mark-soft`. Escape and the
  backdrop close it; the body does not scroll underneath.
- **Grid patterns.** Dashboard: active run and review queue side by side from
  1280px. Project overview: 1.4fr / 1fr panel grid from 1024px. Run detail:
  route and summary side by side from 1024px. Single column below 640px except
  compact metric grids.
- **Minimum target.** 44px on touch widths. Desktop controls are 36 to 42px.

## 6. Components

- **Button** (`components/ui/button.tsx`). 42px default, 36px small, 12px
  radius, 600 weight. Primary is evergreen with cream text; secondary is
  porcelain with a 3:1 border; ghost is text only; danger is red text on
  surface. Pressed state scales to 0.975.
- **Status badge** (`badge.tsx`). An 8px rounded square plus a 13px 600 label.
  No border, no background, no pill.
- **Panel** (`.gk-panel`). Porcelain, hairline border, 22px radius, soft
  shadow. Panel headers hold a title and an optional text action.
- **Route strip** (`route-strip.tsx`). Three stops: Queued, Judging, Review.
  Done stops are filled evergreen squares, the current stop is citron with an
  evergreen rim, future stops are hollow. A connecting track and fill show the
  distance covered.
- **Data table** (`table.tsx`). One outer panel, plate header row with 12px
  sentence-case column labels, 13.5px cells, row hover `row-hover`, selected
  row `selected-row` with a 3px evergreen bar. Sortable headers are buttons.
  Below 768px the table becomes a list of 15px-radius cards with primary text
  on top and labelled facts beneath. Inline `embedded` mode sits inside a
  parent panel (provider keys, model browser). A 70vh scroll region keeps the
  header and pagination in view.
- **Inputs** (`form-controls.tsx`). 40px high, 12px radius, 14px text,
  `line-strong` border, hover darkens, focus shows the 2px `focus` outline.
  Textareas for prompts use the monospace stack. Errors use red text under the
  field and a red border. `FormError` is the shared server-error box.
- **Dialog and side sheet.** Dialogs are 24px-radius porcelain cards, max
  520px wide, with a 40px close target. The case inspector is a 540px side
  sheet with a 26px leading radius and the same tab strip as the rest of the
  app. Focus moves into the dialog on open (passphrase field for vault
  dialogs).
- **Tabs** (`tabs.tsx`). 44px tall, 14px 600 text, 3px evergreen underline for
  the active tab, horizontal scroll on narrow screens.
- **Empty state.** Stacked-sheet illustration in evergreen and citron, a 12.5px
  label, a 15px sentence and one optional action. No stock icons.
- **Error state.** `danger-soft` card with a 36px icon tile, a 600 headline,
  a 13px next step and a secondary Retry button.
- **Skeleton.** `#E2EBE3` blocks with a single left-to-right sheen at 1.6s.
  Under reduced motion the sheen is removed.

## 7. Motion

- Easing: `var(--ease-ui)` = `cubic-bezier(0.23, 1, 0.32, 1)`.
- Durations: 150ms for colour and border changes, 200ms for progress fills,
  300ms for the route-strip fill, 0.975 press scale on buttons.
- Do not animate layout, tables or text sizes. Live runs update through data
  and the route fill, not through bouncing widgets.
- `prefers-reduced-motion: reduce` removes the skeleton sheen, the spinner
  animation and all non-essential transitions.

## 8. Page patterns

- **Overview.** Page title, active run panel (status, evaluator, model, route
  strip, label distribution, scored/mean/failed/human stats, Open run) beside
  the "Needs a human look" queue (lowest scores in the active run). Below:
  workspace totals, setup checklist while steps remain, recent runs table.
  With no active run the hero becomes a calm "No run is in progress" panel.
- **Projects.** Two-column grid of project cards: index chip, actions menu,
  name, description, dataset/case/run counts, last run and Open project.
- **Project overview.** Snapshot strip (datasets, cases, judge runs, latest
  mean), then Latest run, Default judge, System instructions and Datasets
  panels. Empty panels explain the next step in place.
- **Data.** Filter row (dataset select, search, count, density toggle), then
  the cases table. Row click opens the case inspector. The export action
  requires a selected dataset and says so in its title.
- **Import CSV.** Three numbered panels: choose file, map columns (metadata
  chips, first rows preview, required and optional mapping), import. The result
  view reports imported, skipped and dataset totals.
- **Evaluators.** Evaluator table with type, level count and default marker.
  The editor keeps rubric levels as inset cards with label, score and
  description, a 7-level cap, add/delete controls and a custom prompt
  collapsible.
- **Runs.** Run table with evaluator, model, status, progress bar and mean
  score. New run dialog collects evaluator, key, live model, case scope,
  temperature and surfaces conflicts with the active run.
- **Run detail.** Title, status subline, route strip and five summary stats,
  then status tabs, search, sort and the judgments table. Judge score cells
  pair a number, a 12px evergreen bar and a tone-coloured rubric label. The row
  opens the inspector with Judge and Human tabs. Running and pending runs
  refresh counts every 1.5s.
- **Providers.** When locked, one explainer panel with the vault action. When
  unlocked, an API keys panel (provider, label, hint, last test, actions) and
  a Model browser panel (key select, model search, refresh, live model table).

## 9. States

Every data screen must show:

- **Loading:** skeletons with the same geometry as the loaded content.
- **Empty:** the stacked-sheet empty state and one next action.
- **Error:** message, next step and Retry. `423` locked responses trigger a
  vault refresh and point to Unlock.
- **Locked vault:** rail shows "Vault locked" and an Unlock the vault button;
  provider panels explain what unlocks; key and model controls are disabled.
- **Active run:** route strip, live counts, Cancel run, and periodic refresh.
- **Interrupted run:** Resume run as the primary action.

## 10. Accessibility

- WCAG 2.2 AA. Body text contrast 4.5:1 or more; control borders 3:1 or more.
  Focus uses a 2px outline with 2px offset: `focus` evergreen on light
  surfaces, and `mark` citron on the dark rail and toasts. Table rows and the
  model combobox tuck the same outline inside the control with a negative
  offset.
- Keyboard: skip link to `#main-content`; dialogs trap focus natively with
  `<dialog>`; Escape closes dialogs, sheets, menus and the mobile drawer;
  tables respond to Enter and arrow keys; menus focus the first item and
  return focus to the trigger on Escape.
- Touch targets are at least 44px below 768px.
- No horizontal overflow at 1440, 390 or 320px.
- No pill shapes, no uppercase UI labels, no monospace labels.

## 11. Quality checklist

Before a slice goes to QA:

- [ ] No hardcoded hex values outside the `@theme` tokens (inline code and
      font files are exempt).
- [ ] No uppercase UI labels; monospace only for IDs, keys, code and raw output.
- [ ] All rounded corners use the shared radius scale and inherit G2 curvature.
- [ ] Every new screen has loading, empty, error and locked states checked.
- [ ] 1440, 390 and 320px pass with no horizontal overflow.
- [ ] Keyboard walk and axe scan return zero violations.
- [ ] The default production build contains no fixture or demo data.
- [ ] Copy is sentence case and describes the next action.

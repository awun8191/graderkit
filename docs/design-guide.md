# GraderKit Design Guide

Status: draft for review (v0.1). This guide covers the Next.js UI. It uses the
same design language as `raregazzetto.me`: Swiss International, pure.

## 1. Principles

GraderKit is a tool for reading data. The interface must make tables, scores
and states easy to scan. The design is quiet and exact.

1. Use a white canvas, ink text and one blue accent. No second accent.
2. Use the grid, the type scale and hairline rules to organize the page.
3. Use flat surfaces. Do not use shadows, gradients, glass effects or texture.
4. Use one light theme only. There is no dark mode.
5. Give data the strongest visual weight after the page title.
6. Show every state: locked, loading, empty, error, running, done.
7. Use status colors (green, amber, red) for status only. Never use them as
   decoration.
8. Write interface copy in ASD-STE100. Short sentences. Active voice.

The UI must feel related to the portfolio site. A visitor must see the same
wordmark treatment, type, rules and sharp corners.

## 2. Tokens

### 2.1 Color

| Token | Value | Use |
|---|---|---|
| `canvas` | `#FFFFFF` | Page background |
| `surface` | `#FFFFFF` | Panels and cards |
| `plate` | `#F2F6FF` | Data fields, code blocks, preview area |
| `ink` | `#111111` | Titles and primary text |
| `ink-soft` | `#3F3F46` | Body text |
| `muted` | `#6B7280` | Labels, captions, secondary text |
| `accent` | `#2563EB` | Primary actions, links, active navigation, scores |
| `accent-bright` | `#3B82F6` | Hover fills and large blue shapes |
| `accent-deep` | `#1D4ED8` | Small blue text that must pass AA |
| `hairline` | `rgba(17, 17, 17, 0.14)` | 1px dividers and table row lines |
| `card-border` | `rgba(17, 17, 17, 0.18)` | Input and card outlines |
| `card-border-hover` | `rgba(17, 17, 17, 0.5)` | Hover outline |
| `tag-bg` | `rgba(37, 99, 235, 0.06)` | Tag background |
| `tag-border` | `rgba(37, 99, 235, 0.25)` | Tag outline |
| `success` | `#15803D` | Completed status |
| `success-soft` | `rgba(21, 128, 61, 0.08)` | Completed background |
| `warning` | `#B45309` | Interrupted status, vault notice |
| `warning-soft` | `rgba(180, 83, 9, 0.08)` | Warning background |
| `danger` | `#B91C1C` | Failed status, destructive actions |
| `danger-soft` | `rgba(185, 28, 28, 0.08)` | Error background |

Rules:

- `ink` is `#111111`, not `#000000`.
- `accent` is the only blue for normal text and primary buttons.
- `accent-bright` is for large text and fills only. It fails AA at small sizes.
- `accent-deep` is the AA-safe blue for small text.
- Status colors are for status and error feedback only.
- Do not add a second accent. Do not use purple, teal or orange.
- The only filled blue surfaces are the primary button, the active navigation
  marker and the score bar.

### 2.2 Radius

| Token | Value | Use |
|---|---|---|
| `radius-none` | `0px` | Page sections, tables, navigation, dividers |
| `radius-sm` | `2px` | Tags and small chips |
| `radius-lg` | `4px` | Buttons, inputs, cards, dialogs, menus |

No pills. No squircles. A status badge uses `radius-sm` and a square shape.

### 2.3 Borders and focus

- Use 1px borders only. No 2px borders.
- Use `card-border` for inputs, cards, dialogs and menus.
- Use `hairline` for dividers, table headers and table rows.
- On hover, deepen the border to `card-border-hover`. Do not add elevation.
- There are no shadows. Use a focus outline of 2px `accent` with a 2px offset.
- A dialog sits on an overlay of `rgba(17, 17, 17, 0.32)`. The dialog has a
  1px `card-border`. It has no shadow.

### 2.4 Spacing

Use a 4px scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96.

| Item | Value |
|---|---|
| Sidebar width | 240px |
| Top bar height | 56px |
| Content maximum width | 1280px |
| Content padding | 32px desktop, 16px mobile |
| Text measure | 68ch maximum |
| Form width | 720px maximum |
| Page section gap | 32px |
| Card padding | 20px |
| Table cell padding | 12px 16px |
| Table row height | 44px comfortable, 36px compact |
| Control height | 36px default, 32px small |

### 2.5 Motion

- Use two timings only: 150ms and 200ms, with `ease-ui`
  (`cubic-bezier(0.23, 1, 0.32, 1)`).
- On press, scale to 0.97 for 120ms.
- Do not bounce, glow or draw lines.
- The run progress bar moves to the new value in 200ms.
- Respect `prefers-reduced-motion: reduce`. Remove transforms and keep short
  opacity changes.

## 3. Typography

Fonts are self-hosted. Do not load fonts from a CDN.

- **General Sans** (400, 500, 600, 700): headings, body text, table text.
- **JetBrains Mono** (400, 500, 700): wordmark, labels, kickers, buttons,
  numbers, IDs, dates, scores, code and status.

| Role | Font | Size / line height | Tracking | Color |
|---|---|---|---|---|
| Wordmark | JetBrains Mono 500 | 15px / 1 | 0.06em | `ink`, blue period |
| Page title | General Sans 700 | 32px / 1.05 | -0.02em | `ink` |
| Section title | General Sans 600 | 20px / 1.2 | -0.01em | `ink` |
| Card title | General Sans 600 | 16px / 1.3 | 0 | `ink` |
| Body | General Sans 400 | 15px / 1.6 | 0 | `ink-soft` |
| Table text | General Sans 400 | 14px / 1.45 | 0 | `ink` |
| Field label | General Sans 500 | 13px / 1.3 | 0 | `ink` |
| Helper text | General Sans 400 | 12px / 1.4 | 0 | `muted` |
| Kicker | JetBrains Mono 400 | 11px / 1.4 | 0.14em | `muted` or `accent` |
| Table header | JetBrains Mono 400 | 11px / 1.4 | 0.12em | `muted` |
| Mono data | JetBrains Mono 400 | 13px / 1.4 | 0 | `ink` |
| Button label | JetBrains Mono 400 | 12px / 1 | 0.12em | by variant |
| Metric | General Sans 700 | 40px / 1 | -0.02em | `ink` |
| Code | JetBrains Mono 400 | 13px / 1.5 | 0 | `ink` |

Rules:

- Kickers, table headers and button labels are uppercase.
- Field labels, card titles and page titles use sentence case.
- All numbers use `font-variant-numeric: tabular-nums lining-nums`.
- All IDs, dates, scores, counts, token counts and model IDs use JetBrains
  Mono. Names and prose use General Sans.
- Set `text-wrap: balance` on headings.
- Do not center prose. Do not use a serif font.

## 4. Layout and navigation

```
+----------------------+---------------------------------------------------+
| graderkit.           | PROJECT / 04 / RUNS         [Start run]           |
|                      +---------------------------------------------------+
| DASHBOARD            |                                                   |
| PROJECTS             |  Page title                                       |
| KEYS                 |  One sentence.                                    |
|                      |  ---------------------------------------------    |
| --- project ---      |                                                   |
| OVERVIEW             |  Content area (max 1280px)                        |
| DATA                 |                                                   |
| EVALUATORS           |                                                   |
| RUNS                 |                                                   |
|                      |                                                   |
| --- vault ---        |                                                   |
| UNLOCKED             |                                                   |
+----------------------+---------------------------------------------------+
```

- The sidebar is fixed on desktop. It has a 1px `hairline` right border and a
  white background.
- The top bar has a 1px `hairline` bottom border. It contains breadcrumbs on
  the left and the page action on the right.
- The project navigation group appears only in project routes.
- The vault status sits at the bottom of the sidebar. It shows two facts:
  `VAULT / UNLOCKED` or `VAULT / LOCKED`. It is a button that opens the
  unlock dialog.
- The active navigation item has `accent` text, an `accent` 2px left bar and
  an `accent` background at 5% alpha.
- On screens below 768px, the sidebar becomes a full-screen white menu. The
  top bar keeps the wordmark and a 44px menu button.

### 4.1 Routes

Use resource nouns in the path. Do not use verbs in the path.

| Route | Page |
|---|---|
| `/` | Dashboard |
| `/projects` | Project list |
| `/projects/[projectId]` | Project overview |
| `/projects/[projectId]/data` | Case table |
| `/projects/[projectId]/data/import` | CSV import step |
| `/projects/[projectId]/evaluators` | Evaluator list |
| `/projects/[projectId]/evaluators/[evaluatorId]` | Evaluator editor |
| `/projects/[projectId]/runs` | Run list |
| `/projects/[projectId]/runs/[runId]` | Run detail and judgments |
| `/settings/providers` | Provider keys and models |

- A case inspector opens as a side sheet at `?case=<caseId>` on the data and
  run pages. The URL keeps the state.
- Filters, sorting, pagination and tabs live in the URL query string.
- A missing project or run shows the not-found page with a link to the list.

### 4.2 Page header

Every page starts with the same block:

1. A mono kicker, for example `PROJECT / 04`.
2. A page title in 32px General Sans 700.
3. One sentence of context in `ink-soft`.
4. Primary and secondary actions on the right.
5. A 1px `hairline` divider below the block.

## 5. Components

### 5.1 Button

| Variant | Rest | Hover | Active | Use |
|---|---|---|---|---|
| Primary | `accent` fill, white label | `accent-bright` fill | scale 0.97 | One each page or section |
| Secondary | white fill, 1px `card-border` | border to `card-border-hover` | scale 0.97 | Normal actions |
| Ghost | no border, `ink-soft` text | `ink` text, 3% ink fill | scale 0.97 | Row actions and toolbars |
| Danger | white fill, `danger` border and label | `danger-soft` fill | scale 0.97 | Delete actions |

- Height: 36px default, 32px small. Icon buttons are 36px square with a 44px
  hit area on touch screens.
- Labels are uppercase JetBrains Mono 12px.
- Disabled buttons use `muted` text, a 1px `hairline` border and no hover.
- Show a 14px spinner in the button during a pending action. Keep the label.

### 5.2 Table (main data surface)

Tables are the core of GraderKit. Do not replace them with cards on desktop.

| Property | Rule |
|---|---|
| Header | Sticky. Mono 11px uppercase, `muted`. 1px `hairline` below. |
| Row | 44px comfortable, 36px compact. 1px `hairline` below. |
| Hover | Row fill of `rgba(17, 17, 17, 0.025)`. No border change. |
| Selected | Row fill of `rgba(37, 99, 235, 0.06)`, 2px `accent` left bar. |
| Cell | Padding 12px 16px. Long text wraps to 2 lines, then truncates. |
| Numbers | Right aligned. Mono with tabular numerals. |
| Text | Left aligned. Never center. |
| First column | Question or name. Sticky during horizontal scroll. |
| Sort | Mono chevron next to the header label. One sort column at a time. |
| Density | Compact and comfortable. The choice is saved in local storage. |
| Pagination | Footer with page size 25 / 50 / 100 and a range label. Mono. |
| Selection | Checkbox column. A selection bar shows the count and bulk actions. |
| Loading | 5 skeleton rows. Keep the header. |
| Empty | A short statement and one action. No illustration. |
| Error | A `danger-soft` row with the message and a Retry button. |
| Mobile | Below 768px, rows become stacked cards with label and value pairs. |

Table behavior:

- Sorting and paging run on the server for large tables. The API returns
  `total`, `page`, `limit` and `pages`.
- Put the column sort, order, page and filters in the URL.
- A row click opens the inspector sheet. A checkbox click does not.
- Keyboard: Tab moves between controls. Arrow keys move the row focus. Enter
  opens the inspector. Space toggles the selection.

Question and response columns use a two-line clamp. The inspector shows the
full text. A model ID cell uses mono text and truncates from the left with the
provider as a prefix, for example `anthropic / claude-...`.

### 5.3 Status badge and score

- Badges are square, `radius-sm`, 1px border, with a small square dot and a
  mono uppercase label. Use the soft color for the fill and the strong color
  for text and border.
- Badge text always names the state. Color is not the only signal.
- A score shows as `0.75` in mono 13px.
- A score bar is 4px high, 56px wide. The track is `hairline`. The fill is
  `accent`. The width is the score on a 0 to 1 scale.
- A label score uses the rubric label in General Sans 13px, next to the number
  when space permits. In tables, show the number only and put the label in the
  inspector.

Run status mapping:

| Status | Color |
|---|---|
| `pending` | `muted` |
| `running` | `accent` |
| `completed` | `success` |
| `failed` | `danger` |
| `cancelled` | `muted` |
| `interrupted` | `warning` |

Judgment status mapping:

| Status | Color |
|---|---|
| `pending` | `muted` |
| `completed` | `success` |
| `failed` | `danger` |
| `skipped` | `warning` |

### 5.4 Form controls

- Input, textarea and select: white fill, 1px `card-border`, `radius-lg`,
  36px height (40px for textarea rows), 12px horizontal padding.
- Field label above the control. Helper text below the label, `muted`.
- On focus: 2px `accent` outline with a 2px offset. Do not use a shadow.
- On error: 1px `danger` border, a `danger` message below with the fix. Use
  `aria-describedby` to link the message.
- Disabled: `muted` text, white fill, `hairline` border, not focusable.
- Select menus: white panel, 1px `card-border`, `radius-lg`, a 4px inner
  padding. The selected option has an `accent` check mark and 6% accent fill.
- The model combobox has a search field, a provider group label and a scrolling
  list. Show a `muted` line when the search has no result.
- Use a single column form. Do not place two long fields side by side.
- Put the primary action at the left of the button row at the end of the form.

### 5.5 Overlays

- **Dialog:** 480px maximum width, 24px padding, 1px border, white fill.
  Title, one sentence, actions. Escape closes it. Focus moves into the dialog
  and returns on close.
- **Side sheet (case inspector):** 520px wide from the right edge, full height,
  1px left border, white fill. Header is sticky. Escape closes it.
- **Dropdown menu:** 1px border, `radius-lg`, 4px padding. Items are 32px high.
  Danger items use `danger` text.
- **Toast:** bottom right, 360px maximum width, `ink` fill, white text, 1px
  `ink` border, `radius-lg`. Auto-dismiss in 5 seconds. One close button.
- **Tooltip:** `ink` fill, white text, 12px General Sans, 6px padding, no
  arrow. Show on hover and focus after 300ms.

### 5.6 Feedback and progress

- **Run progress:** a 4px bar across the content width with the `accent` fill
  and a `hairline` track. Below it, mono text: `42 / 80 SCORED` and the failed
  count. Poll the run every 1.5 seconds while it is active.
- **Skeleton:** a `plate` block with no animation, or a 300ms pulse of 4%
  ink. Use them only for unknown content.
- **Empty state:** a mono kicker, one sentence, one primary action. No
  illustration or icon. Example: `NO CASES YET` / "Import a CSV file to add
  questions and responses." / `Import CSV`.
- **Error state:** a `danger-soft` panel with 1px `danger` border, the cause,
  and the next step. Example: "The provider rejected the API key. Add a new
  key or test the current one."

## 6. Page specifications

### 6.1 Vault gate

The vault unlocks the stored API keys. The dashboard and project pages work
without it. Pages that use keys show a notice with an Unlock action.

- Setup screen (first run): passphrase and repeat fields. One sentence:
  "GraderKit derives one AES-256 key from this passphrase. It cannot recover
  the passphrase." Show the passphrase strength as a three-step mono bar.
- Unlock dialog: one passphrase field and an Unlock button. Show an inline
  error after a failed attempt.
- Lock button: in the sidebar vault row menu.

### 6.2 Dashboard (`/`)

- Page title: `Dashboard`. Kicker: `OVERVIEW`.
- Metric row: projects, cases, runs, completed runs. Four cells separated by
  hairline vertical rules. Number 40px mono-tabular. Label mono uppercase.
- Primary action: `New project`.
- Recent runs table: run ID, project, evaluator, judge model, status, mean
  score, created time. Six rows maximum, with a link to `/projects`.
- Setup checklist (only while incomplete): vault set up, provider key,
  first project, first dataset, first run. Each row has a state mark and a
  link. It disappears when all items are complete.

### 6.3 Providers (`/settings/providers`)

- Kicker: `SETTINGS`. Title: `Providers`.
- Section 1: API keys table. Columns: provider, label, hint, last test,
  actions. The Add key button opens a dialog with provider, label and key.
  A new key shows its hint after save. The table has no key value.
- Row actions: `Test`, `Delete`. Test shows a mono line: "OK / 34 models /
  412 ms" or a danger error.
- Section 2: model browser. Choose a stored key, then see the model list
  with search. This is the same data as the model picker. It is read only.
- Neither page shows a key after it is saved. The key value never returns from
  the API.
- If the vault is locked, both sections show the unlock notice in place of
  the controls.

### 6.4 Projects (`/projects`)

- Title: `Projects`. Kicker: `WORKSPACE`. Action: `New project`.
- A table with name, description, cases, runs, last run, and row menu. The
  name links to the project overview.
- Empty state text and action.

### 6.5 Project overview (`/projects/[projectId]`)

- Kicker: `PROJECT / 04`. Title: project name. Actions: `Edit`, `New run`.
- Summary line: dataset count, case count, run count, latest mean score.
- Three panels with hairline rules:
  1. **System instructions:** first 4 lines of the project system prompt and
     a link to edit it.
  2. **Default judge:** key label, model ID and evaluator name. A `muted`
     line when not set.
  3. **Latest run:** status badge, progress, mean score, link to detail.
- Project tabs use the sidebar group, not in-page tabs.
- Empty states for a new project: "Add a dataset to start." and "No runs
  yet. Start a run when your data is ready."

### 6.6 Data (`/projects/[projectId]/data`)

- Title: `Data`. Kicker: `PROJECT / 04 / DATA`. Action: `Import CSV`.
- A dataset select, a search field, a row count and the density control.
- Table columns: checkbox, row number (mono, `muted`), question, response,
  dataset, human rating. The question and response columns are clamped to two
  lines.
- Hovering or clicking a row opens the case inspector at `?case=<id>`.
- Delete case is in the row menu. It returns 409 when the case has judgments.
- Export button: downloads the dataset CSV.
- Empty state: `Import CSV` primary action.

### 6.7 CSV import (`/projects/[projectId]/data/import`)

One screen with three steps. Keep the fields visible to avoid a wizard feel.

1. **Choose the file.** Drop zone with a 1px dashed `card-border` and
   `plate` fill. State the maximum size (10 MB) and the required encoding.
2. **Map the columns.** After upload, show the preview from
   `POST /api/v1/csv/preview`: column names, delimiter, row count, the first
   five rows in a small table. Select fields for question (required),
   response (required), system prompt, expected output and external ID. The
   mapping panel sits to the right of the preview on desktop.
3. **Import.** Pick a dataset (new or existing). The action label is
   `Import 312 rows`. A result panel shows imported and skipped counts. Each
   skipped row shows its row number and cause.

- The primary action is disabled until the required fields are valid.
- Error messages sit next to the related field.
- If the preview fails, stay on step 1 and show the cause. Keep the file.

### 6.8 Evaluators (`/projects/[projectId]/evaluators`)

- Title: `Evaluators`. Kicker: `PROJECT / 04 / EVALUATORS`. Action:
  `New evaluator`.
- An evaluator table: name, kind, level count, default mark, updated time.
- A detail editor at `/projects/[projectId]/evaluators/[evaluatorId]`:
  - Name field.
  - Kind (read only in v0.1: `Instruction alignment`).
  - System instruction note: the judge uses the project or case prompt.
  - Rubric editor: a vertical list of levels. Each level has a label, a
    score field, a description field and a Delete action. The Add level action
    appends a level. Minimum two levels. Score range is 0 to 1 with two
    decimals. Show a `danger` message when scores repeat or fall outside the
    range.
  - Advanced: an optional custom judge prompt in a mono textarea. The helper
    text lists the placeholders.
  - Mark as default option.
- Save and Cancel at the top right. The page warns when you leave with unsaved
  changes.
- Editing does not change old runs. Add this one-line note under the title.

### 6.9 Runs (`/projects/[projectId]/runs`)

- Title: `Runs`. Kicker: `PROJECT / 04 / RUNS`. Action: `New run`.
- Table: run ID, evaluator, judge model, status, progress, mean score,
  created time.
- New run dialog:
  - Evaluator select (required).
  - Judge key select (default from the project).
  - Judge model combobox (loaded from the key, default from the project).
  - Cases: all cases, or a selected count from the data table.
  - Temperature field, default 0.
  - System instruction check: show a `warning` note when the project prompt
    and selected cases have no system prompt.
  - Start run primary action.
- A conflict (active run exists) shows the cause and a link to it.

### 6.10 Run detail (`/projects/[projectId]/runs/[runId]`)

- Kicker: `PROJECT / 04 / RUN 12`. Title: evaluator name and judge model.
- Status line with badge, counts and times.
- Progress bar while the run is active. Buttons: Cancel, Resume (when
  interrupted), Delete (when not active).
- Metric row: mean score, completed, failed, human rated, human mean gap.
  Show the gap only when human scores exist.
- Judgments table: row number, question, response, status, score, label,
  human rating. Filters: status, search, dataset. Sort: row, score, time.
  Page size 25, 50 or 100.
- Row click opens the case inspector. The inspector shows the case text, the
  system prompt, the judge result with the explanation, the raw output in a
  collapsible mono block, and the human rating form.
- Export CSV button in the header.
- Live changes do not reset scroll position. New rows show a small
  "updated" marker.

### 6.11 Case inspector

- Width 520px. Header: row number and status badge. Close button.
- Tabs in the sheet: `Case`, `Judge`, `Human`.
- `Case`: question, response and system prompt in full. The system prompt is
  labelled as the project default or as a case override. An Edit button opens
  the case form.
- `Judge`: score, score bar, label, explanation and the judge model. A
  collapsible block shows the raw output. Show the latest judgment and a
  link to earlier runs of the case.
- `Human`: a 0 to 1 score field, a label select, a note field and a Save
  rating action. Below, the rating history in a compact table.
- Saves are optimistic. A failed save returns the old value and shows a toast.

## 7. State and data behavior

- Use TanStack Query for all server data.
- Use the URL for filters, sort, page, tab and the open inspector. Use `nuqs`
  for typed query state.
- Use React Hook Form with Zod for forms. Show field errors as described in
  5.4. Map a problem+json `detail` to the form or to a toast.
- Use local React state for selections and open menus.
- Do not add a global client store in v0.1.
- Query rules: `staleTime` 15 seconds for lists. Run detail polls every 1.5
  seconds while `status` is `pending` or `running`. Refetch on window focus
  for lists. Stop polling when the status is final.
- Mutations that change tables use optimistic updates only when the change is
  simple: delete key, delete rating, edit case. Roll back on an error.
- Every failed mutation shows a toast with the cause and, when the API gives
  it, the next step.
- The run status is a state machine. Do not show `Cancel` for a completed
  run, or `Resume` for a running run.

## 8. Accessibility

- Text contrast must meet WCAG 2.2 AA. Use the token table above.
- Every control has a visible focus outline (2px `accent`, 2px offset).
- Use native elements first: `button`, `a`, `table`, `dialog`, `label`,
  `input`, `select`.
- Give every table a caption and scope on header cells.
- Announce toasts and run progress in an `aria-live="polite"` region.
- Focus order follows the visual order. Trap focus in dialogs and the side
  sheet. Restore focus when they close.
- Touch targets are 44px minimum on small screens.
- Color is never the only signal. Use text labels with all status colors.
- Honor `prefers-reduced-motion`.
- Minimum page zoom is 200% without horizontal scroll on forms.

## 9. Copy rules

- Use ASD-STE100 for all interface sentences. Maximum 20 words for an
  instruction and 25 words for a description.
- Use sentence case for field labels, menu items and headings.
- Use uppercase mono for kickers, table headers and button labels.
- An error says two things in order: what is wrong, then what to do.
  Example: "The vault is locked. Unlock it to add an API key."
- An empty state uses one sentence and one action.
- Use the same word for the same item. Use `case`, not `row` or `item`, for a
  question and response pair. Use `judge` for the scoring model. Use `score`
  for the number and `label` for the rubric name.
- Dates use ISO 8601 or `29 Dec 2026, 14:05`. Times are local.
- A score has two decimals: `0.75`, not `.75` or `75%`.
- Token counts use thin spaces or commas: `12,480`.
- Do not use em dashes or semicolons.

## 10. Quality checklist

- [ ] One blue accent family. Status colors appear only on status elements.
- [ ] No shadows, no gradients, no glass blur, no texture.
- [ ] Radius values are 0, 2 or 4px only.
- [ ] All borders are 1px.
- [ ] Hairlines and borders match the tokens.
- [ ] All numerals use tabular lining figures.
- [ ] All IDs, dates, scores and counts use JetBrains Mono.
- [ ] The wordmark is `graderkit.` in mono, with a blue period.
- [ ] Tables have sticky headers, URL state, loading, empty and error states.
- [ ] Every interactive control has hover, focus, disabled and pending states.
- [ ] Touch targets are 44px minimum on mobile.
- [ ] Reduced-motion is respected.
- [ ] All text passes AA contrast.
- [ ] Copy is ASD-STE100.
- [ ] No dark mode styles exist.

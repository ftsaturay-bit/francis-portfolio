# Projects Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unbox the Projects section and carry the hero's three vertical guide lines, faint horizontal rules and corner crosses down through it, with its content snapped to those guides.

**Architecture:** One shared geometry, expressed in container-query units so it resolves against the full section width wherever it is used: guide 1 (text edge) at `var(--pad)`, guide 2 (photo left) at `calc(55cqw + 44px)`, guide 3 (photo right) at `calc(100cqw - var(--pad))`. The hero's lines stop at the hero's bottom; Projects draws matching lines from its own top (a `Guides` component), and its horizontal rules are a `GuideRule` component that draws a full-bleed line with a cross at each guide.

**Tech Stack:** React 19 + TypeScript, Vite, plain CSS in `src/index.css`. No test runner in the project: each task is checked with `npx tsc -b`, `npm run lint`, and a measurement script run in the browser pane against the dev server (`http://localhost:5173`, config in `.claude/launch.json`).

**Spec:** `docs/superpowers/specs/2026-12-12-projects-flow-design.md`

## Global Constraints

- Guide lines use `--grid` (`rgb(17 17 17 / 0.1)`); crosses reuse the existing `.cross` class (11×11, centred by offsetting −5/−6px).
- Experience and Contact keep their boxes; card internals (tags, stats, arrow) unchanged; no new animation.
- Desktop geometry must hold at every width above 1100px and with the rail pinned open or not.
- Tablet (≤1100px) and mobile (≤767px): only guide 1 continues; guides 2 and 3 and their crosses are hidden.
- Commits go through the `smart-commit` skill, and the user sees and okays each message before it is committed. One commit at the end (Task 5), not per task.

## Review Focus

- **Rail pinned open (220px) vs closed (56px):** guides must still sit on the hero's lines. Pinned check is in the Task 1 measurement.
- **Window between 1101px and 1280px:** the featured card's text column gets narrow; text must wrap, not overflow. Checked in Task 3 at 1180px.
- **Filters that empty the grid** ("No projects match"): the section gets short, and the guides must still run to its bottom. Checked in Task 2.
- **Splash playing (`?intro`):** guides must not show above the dark curtain. Checked in Task 5.
- **Tablet hero (≤1100px):** the photo lines must not poke out below the hero into Projects. Checked in Task 4.

---

### Shared measurement script

Used by Tasks 1–4. Paste into the browser pane's JS tool after the page settles; every `ok` must be `true`.

```js
const x = (el, side = 'left') => Math.round(el.getBoundingClientRect()[side])
const q = (s) => document.querySelector(s)
const hero = { g1: x(q('.hero__edge')), g2: x(q('.cline--left')), g3: x(q('.cline--right')) }
const proj = { g1: x(q('.guides__line--1')), g2: x(q('.guides__line--2')), g3: x(q('.guides__line--3')) }
const near = (a, b) => Math.abs(a - b) <= 1
;({ hero, proj, ok: near(hero.g1, proj.g1) && near(hero.g2, proj.g2) && near(hero.g3, proj.g3) })
```

---

### Task 1: Unbox Projects and run the vertical guides through it

**Files:**
- Create: `src/components/Guides.tsx`
- Modify: `src/App.tsx` (the `<section id="projects">` element)
- Modify: `src/index.css` (`.frame` / `.hero` variables, `.cline--left, .cline--right`, new `.projects` and `.guides*` rules, the two media blocks)

**Interfaces:**
- Produces: `export function Guides(): JSX.Element` — renders `<div className="guides" aria-hidden="true">` with three `<span className="guides__line guides__line--N">` (N = 1, 2, 3), each holding a `<span className="cross">` at its bottom end.
- Produces CSS: `.projects { container-type: inline-size; }` and variables on `.frame`: `--pad: clamp(12px, 1.6vw, 24px)` (moved from `.hero`), `--g1: var(--pad)`, `--g2: calc(55cqw + 44px)`, `--g3: calc(100cqw - var(--pad))`. The `cqw` values only resolve inside `.projects`; that is the only place they are used.

- [ ] **Step 1: Run the measurement script on the current page**
  Expected: it throws on `.guides__line--1` (element doesn't exist yet).

- [ ] **Step 2: Implement**
  - Move `--pad` from `.hero` to `.frame` (mobile media block: set `--pad: 16px` on `.frame`, matching `.hero__edge { left: 16px }`).
  - `.frame > #projects` (class `projects`): `border: 0; container-type: inline-size;`.
  - `.guides`: `position: absolute; inset: 0; z-index: -1; pointer-events: none;` and `.guides__line`: `position: absolute; top: 0; bottom: 0; width: 1px; background: var(--grid);` with `left: var(--g1|--g2|--g3)` per line; bottom crosses at `bottom: -6px; left: -5px`.
  - `.cline--left, .cline--right`: `bottom: calc(-1 * (var(--cap) + 32px))` so they end exactly at the hero's bottom edge (was `-140px`).
  - Render `<Guides />` as the first child of the Projects section in `App.tsx`.

- [ ] **Step 3: Verify alignment at 1440×900, rail closed and pinned**
  Run the measurement script; click "Pin navigation open"; wait 400ms; run it again.
  Expected: `ok: true` both times. Screenshot the seam: no gap, overlap or doubled line where hero lines meet Projects lines.

- [ ] **Step 4: Type-check and lint**
  Run: `npx tsc -b && npm run lint` — Expected: no errors.

---

### Task 2: Horizontal guide rules with crosses; content snapped to guides 1 and 3

**Files:**
- Modify: `src/components/Guides.tsx` (add `GuideRule`)
- Modify: `src/App.tsx` (Projects section-head and filters)
- Modify: `src/index.css` (`.section-head`, `.featured`, `.filters`, `.grid`, `.empty` within `.projects`)

**Interfaces:**
- Consumes: `--g1/--g2/--g3`, `.projects` container from Task 1.
- Produces: `export function GuideRule({ at }: { at: 'top' | 'bottom' }): JSX.Element` — an `aria-hidden` element positioned at its parent's top or bottom edge: a 1px `--grid` line from `left: -100vw` to `right: -100vw` (same as `.cline--top`), plus three `.cross` spans centred on `--g1`, `--g2`, `--g3`. Parent must be `position: relative`.

- [ ] **Step 1: Implement**
  - Projects `.section-head` gets `<GuideRule at="bottom" />`; `.filters` gets `<GuideRule at="top" />` and `<GuideRule at="bottom" />`, and loses its `border-block`.
  - Inside `.projects`, horizontal padding of `.section-head`, `.featured`, `.filters`, `.grid`, `.empty` becomes `padding-inline: var(--g1)` so content runs from guide 1 to guide 3. Vertical padding unchanged.
  - Clip the full-bleed rules with the existing `.main { overflow-x: clip }` (already present; confirm no horizontal scrollbar).

- [ ] **Step 2: Verify at 1440×900**
  - Measurement script: `ok: true`.
  - In JS: `x(q('.projects .title'))`, `x(q('.filters button'))`, `x(q('.grid > :first-child'))` each within 1px of `proj.g1`; `x(q('.grid > :last-child'), 'right')` and `x(q('.filters input'), 'right')` within 1px of `proj.g3`.
  - `document.documentElement.scrollWidth === innerWidth` (no sideways scroll).
  - Type "zzz" in the project search: the "No projects match" line shows and the three guide lines still reach the bottom of Projects (screenshot).

- [ ] **Step 3: Type-check and lint** — `npx tsc -b && npm run lint`, no errors.

---

### Task 3: Featured card mirrors the hero (text left, image on the photo guides)

**Files:**
- Modify: `src/index.css` (`.card--featured` rules, desktop only)
- Modify: `src/components/ProjectCard.tsx` (only if the DOM order must change: text before image for the featured card)

**Interfaces:**
- Consumes: `--g2`, `--g3` from Task 1.

- [ ] **Step 1: Implement**
  `.card--featured .card__face` becomes a 2-column grid: `grid-template-columns: minmax(0, 1fr) calc(var(--g3) - var(--g2))`, text in column 1, image in column 2 (use `order` or swap DOM order for featured only; screen-reader order of name/summary before the image is fine either way). Image placeholder's dashed divider moves to its left side. Stats row (`.card__foot`) stays full width below.

- [ ] **Step 2: Verify at 1440×900 and 1180×800**
  At each size: `x(q('.card--featured .card__image'))` within 1px of `proj.g2`, and its `'right'` within 1px of `proj.g3`. At 1180px, screenshot: summary text wraps inside its column, nothing overflows.

- [ ] **Step 3: Type-check and lint** — `npx tsc -b && npm run lint`, no errors.

---

### Task 4: Tablet/mobile behaviour and hero status line

**Files:**
- Modify: `src/index.css` (the `max-width: 1100px` and `767px` blocks)
- Modify: `src/components/Hero.tsx:153` (status line), plus its now-unused `CountUp` and `projects` imports

- [ ] **Step 1: Implement**
  - ≤1100px: hide `.guides__line--2`, `.guides__line--3`, and the `GuideRule` crosses on guides 2 and 3; the tablet hero keeps `.cline--left/right` at the new `bottom` (no poke-through into Projects).
  - ≤767px: guide 1 sits at 16px (from `--pad: 16px`); remove the old `.section-head, .featured, .filters, .grid ... { padding-inline: 16px }` entries for Projects elements now covered by `var(--g1)` (keep `.jobs, .contact`).
  - Status line reads `MNL <time> · status: building ▮` (drop `PROJECTS <CountUp …/> ·`).

- [ ] **Step 2: Verify**
  - At 1024×768 and 375×812 (`resize_window` presets): screenshot the hero→Projects seam; only one vertical guide in Projects, aligned with the hero's text-edge line; no lines extend below the hero's photo into Projects on tablet.
  - Read the status line text: no "PROJECTS".
  - `npx tsc -b && npm run lint`, no errors (unused imports gone).

---

### Task 5: Full pass and commit

- [ ] **Step 1: Splash check** — open `http://localhost:5173/?intro`; screenshot mid-splash: no guide lines drawn over the dark curtain.
- [ ] **Step 2: Rerun Task 1–3 verifications at 1440×900** once more on the final code; all pass. Reset viewport to desktop.
- [ ] **Step 3: Commit** — run `smart-commit` on `src/`, `docs/superpowers/specs/2026-12-12-projects-flow-design.md` and this plan; show the message; commit and push only after the user's go.

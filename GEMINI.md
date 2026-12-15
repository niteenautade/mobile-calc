# GEMINI.md — MIUI / HyperOS Programmable Calculator PWA

Project guide and engineering conventions for future sessions.

## Overview
A Xiaomi HyperOS / MIUI-styled Calculator **Progressive Web App (PWA)** built with **zero-build native HTML, CSS, and ES6+ JavaScript** (no Node.js, npm, or bundler required). It runs directly over any static HTTP server and deploys cleanly to GitHub Pages with full offline Android PWA support.

## Architecture & File Map
- **PWA Shell & Icons**
  - `index.html` — App shell, top navigation (`Calculator` | `Converter` | `Finance`), floating/compact toggle, History drawer, Settings drawer.
  - `manifest.webmanifest` — Standalone PWA manifest using relative `./` URLs (`id`, `start_url`, `scope`) and separate `"any"` + `"maskable"` PNG icons.
  - `sw.js` — Service worker (`CACHE_NAME` currently `miui-calc-v17`) using `{ cache: 'reload' }` during `install` and `{ cache: 'no-cache' }` network-first with cache fallback on `fetch`.
  - `icons/` — `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`.
- **Styling**
  - `styles/tokens.css` — HyperOS Light, AMOLED Dark, and Auto (`prefers-color-scheme`) design tokens + Xiaomi Orange (`#FF6700`) accent.
  - `styles/app.css` — Mobile-first shell, floating/compact mode, basic & scientific keypads, converter grids, finance cards, and pointer drag-and-drop styles.
- **Pure Math & Formula Engines (`src/engine/`)**
  - `math-engine.js` — Safe tokenizer + recursive-descent parser/evaluator (**never `eval()` or `new Function()`**), MIUI `%` semantics (`100 + 10% = 110`), `DEG`/`RAD` trig, implicit multiplication, IEEE-754 cleanup (`cleanFloat`), `formatNumber` (standard commas), `formatMaxDecimals` (default `'indian'` comma grouping, max 2 decimals), and `numberToIndianWords`.
  - `formula-engine.js` — Validates and evaluates programmable **multi-variable formula cards** (supports sequential output chaining) and **2-way custom unit pairs**.
- **Converters & Storage (`src/converters/`, `src/formulas/`)**
  - `unit-definitions.js` — Length, Area, Volume, Mass, Temperature, Speed, Time, Data, and Numeral System (`BIN` / `OCT` / `DEC` / `HEX`).
  - `currency.js` — Offline preset rates + `localStorage` cache + manual override + optional live fetch (`open.er-api.com`).
  - `life-calculators.js` — BMI, Age, Date Difference, Discount, Percentage.
  - `finance-calculators.js` — Loan/EMI, Mortgage, SIP (with `initialLumpSum`, `stepUpType: 'percent' | 'amount'`, `absoluteReturnPct`), SWP (month-by-month simulation with `depletedAfterMonths`), Investment, GST/Tax, Split & Tip.
  - `custom-store.js` — `localStorage` persistence (`miui_calc_custom_formulas_v1`), one-time inbuilt preset seeding (`miui_calc_seeded_presets_v1`), `reorderArray`, and JSON import/export.
- **UI Controllers (`src/ui/`, `src/app.js`)**
  - `src/app.js` — Tab switching + horizontal swipe gesture (`touchstart`/`touchend` on `.main-content`), History drawer, Settings drawer (Auto/Light/Dark theme selector + **Clear UI Cache & Refresh**), and SW registration (`updateViaCache: 'none'`).
  - `dom-helpers.js` — `escapeHtml` and `renderSubViewHeader`.
  - `calculator-view.js` — Basic & Scientific calculator, live preview, peek history, and desktop keyboard shortcuts.
  - `converter-view.js` — 3-column HyperOS converter grid, unit/numeral/currency/life tools, and delegation to `custom-formulas-view.js`.
  - `custom-formulas-view.js` — Library, runner, editor (with `⋮⋮` pointer-event drag-and-drop output reordering), and JSON import/export.
  - `finance-view.js` — Finance grid and calculators (SIP, SWP, Loan/EMI, Mortgage, Investment, GST/Tax, Split & Tip).
- **Tests**
  - `tests/run-tests.mjs` — Pure ES module unit test suite (currently 107 assertions) runnable via macOS `jsc`.

## Core Conventions & User Requirements
1. **Zero-Build Native Stack & Safety:** No frameworks, no build tools, and no `eval()`/`new Function()`. Always escape dynamic strings in HTML templates with `escapeHtml()`.
2. **Relative Paths Only (`./`):** Never use root-relative `/...` URLs in HTML, manifest, CSS, JS, or `sw.js` so GitHub Pages subpath hosting (`https://<user>.github.io/<repo>/`) works without modification.
3. **Service Worker & Cache Busting:**
   - Bump `CACHE_NAME` in `sw.js` on every UI/JS/CSS change and keep `APP_SHELL` in sync when adding files.
   - **Clear UI Cache & Refresh** in Settings fetches fresh `sw.js`, clears Cache Storage, unregisters service workers, re-fetches all `APP_SHELL` assets with `{ cache: 'reload' }` to overwrite Chrome/GitHub Pages HTTP cache (`max-age=600`), and reloads with `?_cb=` without deleting `localStorage` user data.
4. **Navigation & Theme Placement:**
   - Horizontal swipe across `.main-content` switches tabs (`Calculator` ↔ `Converter` ↔ `Finance`); preserve `touch-action: pan-y`.
   - Light / Dark / Auto theme controls stay **inside the Settings drawer**, not in the top bar.
5. **Custom Programmable Formulas:**
   - Multi-formula outputs must be styled uniformly (never highlight only the first output).
   - Output formulas in the editor must remain reorderable via pointer-based drag-and-drop (`⋮⋮` handle, supporting both touch and mouse).
   - **Stock Target Price** (`preset_stock_target`: `x * 1.0314`, `1.035`, `1.04`, `1.0471`, `1.05`, `1.0628`) is an inbuilt editable Custom Formula preset seeded once into `localStorage` and reachable from both the Converter grid and Custom Formulas.
6. **Finance Formatting & Features:**
   - Format all Finance numeric outputs to **max 2 decimal places** with **Indian number grouping** (`1,00,000`, `1,23,45,678.9`) via `formatMaxDecimals`.
   - **SIP** supports Monthly SIP, Initial Lump Sum, Step-Up Type dropdown (`Percentage (%)` or `Amount`), and displays Absolute Return `%`.
   - **SWP** displays live **Total Investment in Indian words** (`numberToIndianWords`) below the Total Investment input while typing.

## Local Run, Testing & Deployment
- **Serve locally:** `python3 -m http.server 8080` and open `http://localhost:8080` (do not use `0.0.0.0` if testing PWA install).
- **Android PWA install:** Chrome requires HTTPS (e.g., GitHub Pages) or `localhost`; plain `http://<lan-ip>:<port>` is blocked unless added to `chrome://flags/#unsafely-treat-insecure-origin-as-secure`.
- **Run unit tests (macOS `jsc`):**
  ```bash
  /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m tests/run-tests.mjs
  ```
- **Syntax check UI/SW modules:**
  ```bash
  /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -e 'checkSyntax("sw.js"); checkModuleSyntax(read("src/app.js"))'
  ```

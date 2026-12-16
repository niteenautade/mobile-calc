# GEMINI.md — MIUI / HyperOS Programmable Calculator PWA

Project guide and engineering conventions for future sessions.

## Overview
A Xiaomi HyperOS / MIUI-styled Calculator **Progressive Web App (PWA)** built with **zero-build native HTML, CSS, and ES6+ JavaScript** (no Node.js, npm, or bundler required). It runs directly over any static HTTP server and deploys cleanly to GitHub Pages with full offline Android PWA support.

## Architecture & File Map
- **PWA Shell & Icons**
  - `index.html` — App shell, top navigation (`Calculator` | `Converter` | `Finance`), `#tabTrack` swipe carousel container, floating/compact toggle, History drawer, Settings drawer (theme, Android haptic feedback, cache refresh).
  - `manifest.webmanifest` — Standalone PWA manifest using relative `./` URLs (`id`, `start_url`, `scope`) and separate `"any"` + `"maskable"` PNG icons.
  - `sw.js` — Service worker (`CACHE_NAME` currently `miui-calc-v33`) using `{ cache: 'reload' }` during `install` and `{ cache: 'no-cache' }` network-first with cache fallback on `fetch`.
  - `icons/` — `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`.
- **Styling**
  - `styles/tokens.css` — HyperOS Light, AMOLED Dark, and Auto (`prefers-color-scheme`) design tokens + Xiaomi Orange (`#FF6700`) accent.
  - `styles/app.css` — Mobile-first shell, floating/compact mode, smooth `.tab-track` carousel, bold HyperOS calculator display & keypads, `.tile-card`/`.tile-pin-btn` grids, `.report-table` SWP schedules, finance cards, and pointer drag-and-drop styles.
- **Pure Math & Formula Engines (`src/engine/`)**
  - `math-engine.js` — Safe tokenizer + recursive-descent parser/evaluator (**never `eval()` or `new Function()`**), MIUI `%` semantics (`100 + 10% = 110`), `DEG`/`RAD` trig, implicit multiplication, IEEE-754 cleanup (`cleanFloat`), `formatNumber` (standard commas), `formatMaxDecimals` (default `'indian'` comma grouping, max 2 decimals), `sanitizeDecimalInput`, `formatIndianInput`, and `numberToIndianWords`.
  - `formula-engine.js` — Validates and evaluates programmable **multi-variable formula cards** (supports sequential output chaining) and **2-way custom unit pairs**.
- **Converters & Storage (`src/converters/`, `src/formulas/`)**
  - `unit-definitions.js` — Length, Area, Volume, Mass, Temperature, Speed, Time, Data, and Numeral System (`BIN` / `OCT` / `DEC` / `HEX`).
  - `currency.js` — Offline preset rates + `localStorage` cache + manual override + optional live fetch (`open.er-api.com`).
  - `life-calculators.js` — BMI, Age, Date Difference, Discount, Percentage, Stock Averaging (`calculateStockAverage` + `solveTargetAverage`), Position Size & R:R (`calculatePositionSize`), and Indian Equity Brokerage (`calculateIndianBrokerage`).
  - `finance-calculators.js` — Loan/EMI, Mortgage, SIP (`initialLumpSum`, `stepUpType: 'percent' | 'amount'`, `absoluteReturnPct`), SWP (Effective CAGR `(1 + r)^(1/12) - 1` default, optional annual withdrawal `withdrawalChangeValue`/`withdrawalChangeType`, `depletedAfterMonths`, `monthlySchedule`, `yearlySchedule`), FIRE / Goal Corpus (`calculateFIRECorpus`), Investment, GST/Tax, Split & Tip.
  - `custom-store.js` — `localStorage` persistence (`miui_calc_custom_formulas_v1`), one-time inbuilt preset seeding (`miui_calc_seeded_presets_v1`), `reorderArray`, and JSON import/export.
- **UI Controllers (`src/ui/`, `src/app.js`)**
  - `src/app.js` — Smooth finger-following `#tabTrack` horizontal swipe carousel (`touchstart`/`touchmove`/`touchend`/`touchcancel`), History drawer, Settings drawer (Auto/Light/Dark theme selector, Android Haptic Feedback `miui_calc_haptic_v1` via delegated `pointerdown` `navigator.vibrate`, and **Clear UI Cache & Refresh**), and SW registration (`updateViaCache: 'none'`).
  - `dom-helpers.js` — `escapeHtml`, `renderSubViewHeader`, `loadPinnedIds`, `togglePinnedId`, `partitionPinnedTiles`, `renderTileGrid` (supporting `Pinned` + custom `sections`), and cursor-preserving `applyIndianAmountFormatting`.
  - `calculator-view.js` — Basic & Scientific calculator, live preview, peek history, and desktop keyboard shortcuts.
  - `converter-view.js` — 3-column HyperOS grid with **Pinned** section, **Stock Trading** top category (`Stock Target`, `Stock Average` + Target Average Solver, `Position & R:R`, `Brokerage`), standard unit/numeral/currency/life tools, Indian comma amount inputs, and delegation to `custom-formulas-view.js`.
  - `custom-formulas-view.js` — Library, runner (with Indian comma formatting on numeric inputs), editor (with `⋮⋮` pointer-event drag-and-drop output reordering), and JSON import/export.
  - `finance-view.js` — Finance grid with **Pinned** section (`miui_calc_pinned_fin_v1`), calculators (`SIP`, `SWP` + **SWP Report** Yearly/Monthly table tab, `FIRE / Corpus`, `Loan / EMI`, `Mortgage`, `Investment`, `GST / Tax`, `Split & Tip`), and Indian comma amount inputs.
- **Tests**
  - `tests/run-tests.mjs` — Pure ES module unit test suite (currently 155 assertions) runnable via macOS `jsc`.

## Core Conventions & User Requirements
1. **Zero-Build Native Stack & Safety:** No frameworks, no build tools, and no `eval()`/`new Function()`. Always escape dynamic strings in HTML templates with `escapeHtml()`.
2. **Relative Paths Only (`./`):** Never use root-relative `/...` URLs in HTML, manifest, CSS, JS, or `sw.js` so GitHub Pages subpath hosting (`https://<user>.github.io/<repo>/`) works without modification.
3. **Service Worker & Cache Busting:**
   - Bump `CACHE_NAME` in `sw.js` on every UI/JS/CSS change and keep `APP_SHELL` in sync when adding files.
   - **Clear UI Cache & Refresh** in Settings fetches fresh `sw.js`, clears Cache Storage, unregisters service workers, re-fetches all `APP_SHELL` assets with `{ cache: 'reload' }` to overwrite Chrome/GitHub Pages HTTP cache (`max-age=600`), and reloads with `?_cb=` without deleting `localStorage` user data.
4. **Calculator, Navigation & Settings UX:**
   - Calculator input/output display (`.calc-expr`, `.calc-preview`) and keypad buttons (`.key-btn`) use bold Xiaomi-style weights (`600`–`700`).
   - Horizontal finger-following swipe across `.main-content` / `#tabTrack` smoothly switches tabs (`Calculator` ↔ `Converter` ↔ `Finance`); preserve `touch-action: pan-y` and `window.history.replaceState` (avoid shadowing by local `let history`).
   - Light / Dark / Auto theme controls and the **Android Haptic Feedback** (`On`/`Off`) toggle stay **inside the Settings drawer**, not in the top bar.
5. **Converters, Stock Trading & Custom Formulas:**
   - Converter and Finance tiles support user pinning via top-left star buttons (`miui_calc_pinned_conv_v1`, `miui_calc_pinned_fin_v1`); **Stock Trading** sits at the top of Converter (`Stock Target`, `Stock Average` + Target Average Solver, `Position & R:R`, `Brokerage`).
   - Multi-formula outputs must be styled uniformly (never highlight only the first output).
   - Output formulas in the editor must remain reorderable via pointer-based drag-and-drop (`⋮⋮` handle, supporting both touch and mouse).
   - **Stock Target Price** (`preset_stock_target`: `x * 1.0314`, `1.035`, `1.04`, `1.0471`, `1.05`, `1.0628`) is an inbuilt editable Custom Formula preset seeded once into `localStorage` and reachable from both **Stock Trading** and **Custom Formulas**.
6. **Indian Number Formatting & Finance Features:**
   - Format all Finance numeric outputs to **max 2 decimal places** with **Indian number grouping** (`1,00,000`, `1,23,45,678.9`) via `formatMaxDecimals`.
   - All monetary/amount input boxes use `type="text" inputmode="decimal"` with live cursor-preserving Indian comma formatting via `applyIndianAmountFormatting` / `formatIndianInput`.
   - **SIP** supports Monthly SIP, Initial Lump Sum, Step-Up Type dropdown (`Percentage (%)` or `Amount`), and displays Absolute Return `%`.
   - **SWP** defaults to `1,00,00,000` (1 Cr), `50,000`/mo, `12%` Effective CAGR, `50` years, supports optional annual withdrawal +/- (`%` or fixed amount), displays live Indian words (`numberToIndianWords`) for Total Investment, Monthly Withdrawal, and **Final Balance Amount**, and provides a **SWP Report** tab with Yearly/Monthly schedule tables.
   - **FIRE / Corpus** computes inflation-adjusted corpus needed at goal start (consistent with SWP's Effective CAGR & annual inflation step-up) and required monthly SIP.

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

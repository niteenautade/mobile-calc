# HyperOS / MIUI Programmable Calculator PWA

A Xiaomi HyperOS / MIUI-styled Calculator **Progressive Web App (PWA)** built with **native HTML, CSS, and ES6+ JavaScript** — zero frameworks, zero build step, and full offline support on desktop and Android.

## Features

### Calculator
- **Basic & Scientific Modes (`⇄`):** Full expression input with live preview, `AC`/`C`, `⌫`, MIUI-style `%` semantics (`100 + 10% = 110`), `2nd` functions, `DEG`/`RAD` toggle, trig/inverse trig, `lg`, `ln`, `xʸ`, `√x`/`x²`, `x!`, `1/x`, `π`, `e`, and desktop keyboard shortcuts.
- **History & Floating View:** Inline peek history, slide-up History drawer (tap to reuse any result), and a desktop compact/floating window toggle.
- **Swipe Navigation:** Swipe left/right across the content area to switch between **Calculator**, **Converter**, and **Finance** tabs.

### Converters & Programmable Custom Formulas
- **Standard Unit & Numeral Converters:** Length, Area, Volume, Mass, Temperature (`°C`, `°F`, `K`, `°R`, `°Ré`), Speed, Time, Data, and Numeral System (`BIN`, `OCT`, `DEC`, `HEX` with base-aware keypad).
- **Currency & Life Tools:** Currency (offline fallback rates, optional live refresh, manual rate override), BMI, Age, Date Difference, Discount, and Percentage.
- **Custom Formulas (Programmable Converter):**
  - **Multi-Variable Formula Cards:** Define named input variables and multiple chained output formulas (with uniform output cards and `⋮⋮` pointer drag-and-drop reordering in the editor).
  - **2-Way Custom Unit Pairs:** Define custom `Unit A ↔ Unit B` converters with forward `f(x)` and inverse `g(x)` expressions.
  - **Inbuilt Editable Presets:** Includes **Stock Target Price** (`x * 1.0314`, `1.035`, `1.04`, `1.0471`, `1.05`, `1.0628` — also accessible directly from the Converter grid), **Ohm's Law & Power**, **Compound Growth**, **Fuel Economy (`km/L ↔ mpg`)**, and **Pressure (`PSI ↔ Bar`)**.
  - **Safe Parser & Portability:** Custom recursive-descent math parser (never uses `eval()`), `localStorage` persistence, and **JSON Export / Import**.

### Finance Calculators
All Finance results format up to **2 decimal places** with **Indian number grouping** (`1,00,000`, `1,23,45,678.9`):
- **SIP:** Monthly SIP, Initial Lump Sum, Expected Return, Duration, Annual Step-Up with **Percentage (%) / Amount** selector, and **Absolute Return %**.
- **SWP:** Total Investment (with live amount in **Indian words** as you type), Monthly Withdrawal, Expected Return, Time Period, and corpus depletion detection.
- **Loan / EMI**, **Mortgage**, **Investment (Lump Sum / SIP)**, **GST / Tax**, and **Split & Tip**.

### Settings & PWA Cache Control
- Open the **Settings** gear icon in the top bar to switch between **Auto**, **Light**, and **AMOLED Dark** themes, or tap **Clear UI Cache & Refresh** to clear Service Worker and HTTP caches and load the latest deployment without losing saved formulas or history.

## Project Structure

```text
├── index.html                  # App shell, tabs, History & Settings drawers
├── manifest.webmanifest        # Standalone PWA manifest (relative ./ paths)
├── sw.js                       # Offline-capable Service Worker
├── icons/                      # Any & maskable PNG app icons (192px, 512px)
├── styles/
│   ├── tokens.css              # Light, AMOLED Dark, and Auto theme tokens
│   └── app.css                 # Responsive HyperOS UI styles
├── src/
│   ├── app.js                  # Shell controller, swipe tabs, settings & SW
│   ├── engine/
│   │   ├── math-engine.js      # Safe math parser, formatting, Indian words
│   │   └── formula-engine.js   # Multi-var & 2-way formula validator/evaluator
│   ├── converters/
│   │   ├── unit-definitions.js
│   │   ├── currency.js
│   │   ├── life-calculators.js
│   │   └── finance-calculators.js
│   ├── formulas/
│   │   └── custom-store.js     # localStorage CRUD, preset seeding, JSON I/O
│   └── ui/
│       ├── dom-helpers.js
│       ├── calculator-view.js
│       ├── converter-view.js
│       ├── custom-formulas-view.js
│       └── finance-view.js
└── tests/
    └── run-tests.mjs           # Unit test suite (107 assertions)
```

## Running Locally

Serve the repository over HTTP using Python's built-in server:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` in your browser (use `localhost` rather than `0.0.0.0` so Chrome treats it as a secure context for PWA installation).

## Deploying to GitHub Pages (Android PWA Install)

All paths are relative (`./`), so the app works out of the box on GitHub Pages subpath URLs (`https://<username>.github.io/<repo>/`):

1. Push this repository to GitHub.
2. Go to **Settings → Pages → Build and deployment**, select **Deploy from a branch** (`main` / `/ (root)`), and save.
3. Open the GitHub Pages HTTPS URL in Android Chrome and tap **Install app**.

## Running Tests

Run the unit test suite using macOS JavaScriptCore (`jsc`):

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m tests/run-tests.mjs
```

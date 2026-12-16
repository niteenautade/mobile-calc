/**
 * Xiaomi HyperOS / MIUI Converter Grid & All Standard Converters:
 *  - Custom Formulas (delegates to custom-formulas-view.js)
 *  - Currency (live + offline + manual rate override)
 *  - Length, Area, Volume, Mass, Temperature, Speed, Time, Data
 *  - Numeral System (BIN, OCT, DEC, HEX)
 *  - Life Utilities: BMI, Age, Date Difference, Discount, Percentage
 */

import { CURRENCIES, convertCurrency, loadCurrencyState, refreshLiveRates, saveCurrencyState } from '../converters/currency.js';
import {
  calculateAge,
  calculateBMI,
  calculateDateDiff,
  calculateDiscount,
  calculateIndianBrokerage,
  calculatePercentage,
  calculatePositionSize,
  calculateStockAverage,
  solveTargetAverage,
} from '../converters/life-calculators.js';
import { NUMERAL_BASES, UNIT_CATEGORIES, convertNumeralBase, convertUnitValue, formatConvertedValue } from '../converters/unit-definitions.js';
import { formatIndianInput, formatMaxDecimals, formatNumber } from '../engine/math-engine.js';
import { createCustomFormulasView } from './custom-formulas-view.js';
import {
  applyIndianAmountFormatting,
  escapeHtml,
  loadPinnedIds,
  renderSubViewHeader,
  renderTileGrid,
  togglePinnedId,
} from './dom-helpers.js';

const PINNED_CONV_KEY = 'miui_calc_pinned_conv_v1';

const CONVERTER_TILES = [
  { id: 'stockTarget', name: 'Stock Target', icon: 'stock', category: 'stock' },
  { id: 'stockAvg', name: 'Stock Average', icon: 'stockAvg', category: 'stock' },
  { id: 'positionSize', name: 'Position & R:R', icon: 'posSize', category: 'stock' },
  { id: 'brokerage', name: 'Brokerage', icon: 'brokerage', category: 'stock' },
  { id: 'custom', name: 'Custom Formulas', featured: true, badge: 'NEW', icon: 'fx' },
  { id: 'currency', name: 'Currency', icon: 'currency' },
  { id: 'length', name: 'Length', icon: 'length' },
  { id: 'area', name: 'Area', icon: 'area' },
  { id: 'volume', name: 'Volume', icon: 'volume' },
  { id: 'mass', name: 'Mass', icon: 'mass' },
  { id: 'temperature', name: 'Temperature', icon: 'temp' },
  { id: 'speed', name: 'Speed', icon: 'speed' },
  { id: 'time', name: 'Time', icon: 'time' },
  { id: 'data', name: 'Data', icon: 'data' },
  { id: 'numeral', name: 'Numeral System', icon: 'numeral' },
  { id: 'bmi', name: 'BMI', icon: 'bmi' },
  { id: 'age', name: 'Age', icon: 'age' },
  { id: 'date', name: 'Date', icon: 'date' },
  { id: 'discount', name: 'Discount', icon: 'discount' },
  { id: 'percentage', name: 'Percentage', icon: 'percent' },
];

const ICONS = {
  fx: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 17c1.5 0 2-1.5 2.5-5l1-6c.5-2.5 1.5-3 3-3"/><path d="M8 10h6"/><path d="M15 13l4 4m0-4l-4 4"/></svg>',
  currency: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M14.5 9a3 3 0 0 0-5 0c0 2.5 5 2 5 4.5a3 3 0 0 1-5 0"/><path d="M12 6v12"/></svg>',
  length: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8h18v8H3z"/><path d="M7 8v4m4-4v3m4-3v4m4-4v3"/></svg>',
  area: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/></svg>',
  volume: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>',
  mass: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9h12l2 11H4L6 9z"/><path d="M9 9a3 3 0 0 1 6 0"/></svg>',
  temp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>',
  speed: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 14l4-4"/><path d="M4 16a8 8 0 1 1 16 0"/></svg>',
  time: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  data: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.66 3.13 3 7 3s7-1.34 7-3V6"/><path d="M5 12c0 1.66 3.13 3 7 3s7-1.34 7-3"/></svg>',
  numeral: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h2v10M14 7h3a2 2 0 0 1 0 10h-3V7z"/></svg>',
  bmi: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="6" r="2.5"/><path d="M8 11h8l-1 9h-6l-1-9z"/></svg>',
  age: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h16v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6z"/><path d="M12 12V7m0-4v1"/></svg>',
  date: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
  discount: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12l-8 8-8-8V4h8l8 8z"/><circle cx="9" cy="9" r="1.5"/></svg>',
  percent: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/></svg>',
  stock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/></svg>',
  stockAvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 17l5-5 4 4 7-8"/><path d="M4 12h16" stroke-dasharray="2 2"/></svg>',
  posSize: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3"/></svg>',
  brokerage: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h4M9 16h6"/></svg>',
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function createConverterView(container, { showToast }) {
  const state = {
    activeTool: null, // null -> grid
    // Unit converter state
    unitActiveRow: 0, // 0 or 1
    unitSelections: {
      length: ['m', 'cm'],
      area: ['m2', 'sqft'],
      volume: ['L', 'mL'],
      mass: ['kg', 'lb'],
      temperature: ['C', 'F'],
      speed: ['kmh', 'mph'],
      time: ['h', 'min'],
      data: ['GB', 'MB'],
    },
    unitInputStr: '1',
    // Numeral system state
    numActiveRow: 0,
    numBases: [10, 16],
    numInputStr: '255',
    // Currency state
    currency: loadCurrencyState(),
    currActiveRow: 0,
    currInputStr: '100',
    currFetching: false,
    currEditingRate: false,
    // Life tool states
    bmi: { weight: '70', height: '175', unitSystem: 'metric' },
    age: { dob: '1998-05-15', target: todayISO() },
    dateDiff: { start: '2026-01-01', end: todayISO() },
    discount: { price: '1000', discountPct: '20', taxPct: '0' },
    percentage: { mode: 'percentOf', a: '15', b: '200' },
    stockAvg: [
      { quantity: '100', price: '200' },
      { quantity: '50', price: '150' },
    ],
    stockAvgTarget: { targetAverage: '165', marketPrice: '140' },
    positionSize: { capital: '100000', riskPct: '1', entryPrice: '500', stopLoss: '480', targetPrice: '550' },
    brokerage: { mode: 'delivery', buyPrice: '500', sellPrice: '525', quantity: '100', includeDp: true },
    pinnedIds: loadPinnedIds(PINNED_CONV_KEY),
  };

  let customFormulasController = null;

  function renderGrid() {
    container.innerHTML = renderTileGrid({
      tiles: CONVERTER_TILES,
      pinnedIds: state.pinnedIds,
      openAttr: 'data-open-tool',
      icons: ICONS,
      unpinnedTitle: 'Converters & Programmable Formulas',
      sections: [
        { key: 'stock', title: 'Stock Trading' },
        { key: 'general', title: 'Converters & Programmable Formulas' },
      ],
    });
  }

  function renderUnitTool(catId) {
    const cat = UNIT_CATEGORIES[catId];
    const [u0Id, u1Id] = state.unitSelections[catId];
    const u0 = cat.units.find((u) => u.id === u0Id) || cat.units[0];
    const u1 = cat.units.find((u) => u.id === u1Id) || cat.units[1];

    const fromId = state.unitActiveRow === 0 ? u0.id : u1.id;
    const toId = state.unitActiveRow === 0 ? u1.id : u0.id;
    let converted = '0';
    try {
      const val = convertUnitValue(catId, fromId, toId, state.unitInputStr || '0');
      converted = formatConvertedValue(val);
    } catch {
      converted = 'Error';
    }

    const val0 = state.unitActiveRow === 0 ? state.unitInputStr : converted;
    const val1 = state.unitActiveRow === 1 ? state.unitInputStr : converted;

    const optionsFor = (selectedId) =>
      cat.units
        .map((u) => `<option value="${u.id}" ${u.id === selectedId ? 'selected' : ''}>${escapeHtml(u.name)} (${escapeHtml(u.symbol)})</option>`)
        .join('');

    container.innerHTML = `
      <div class="subview">
        ${renderSubViewHeader({ title: cat.name, backAction: 'back-grid' })}
        <div class="subview-body">
          <div class="unit-rows">
            <div class="unit-card ${state.unitActiveRow === 0 ? 'active' : ''}" data-unit-row="0">
              <div class="unit-select-wrap">
                <select class="unit-select" data-unit-select="0">${optionsFor(u0.id)}</select>
                <span class="unit-sub">${escapeHtml(u0.symbol)}</span>
              </div>
              <div class="unit-value-box">${escapeHtml(val0)}</div>
            </div>
            <div class="unit-card ${state.unitActiveRow === 1 ? 'active' : ''}" data-unit-row="1">
              <div class="unit-select-wrap">
                <select class="unit-select" data-unit-select="1">${optionsFor(u1.id)}</select>
                <span class="unit-sub">${escapeHtml(u1.symbol)}</span>
              </div>
              <div class="unit-value-box">${escapeHtml(val1)}</div>
            </div>
          </div>
          <div class="converter-keypad">
            <button class="conv-key" data-ukey="7">7</button>
            <button class="conv-key" data-ukey="8">8</button>
            <button class="conv-key" data-ukey="9">9</button>
            <button class="conv-key fn" data-ukey="AC">AC</button>

            <button class="conv-key" data-ukey="4">4</button>
            <button class="conv-key" data-ukey="5">5</button>
            <button class="conv-key" data-ukey="6">6</button>
            <button class="conv-key fn" data-ukey="BS">⌫</button>

            <button class="conv-key" data-ukey="1">1</button>
            <button class="conv-key" data-ukey="2">2</button>
            <button class="conv-key" data-ukey="3">3</button>
            <button class="conv-key fn" data-ukey="NEG">+/-</button>

            <button class="conv-key" data-ukey="0">0</button>
            <button class="conv-key" data-ukey=".">.</button>
            <button class="conv-key fn" data-ukey="SWAP" style="grid-column: span 2;">Swap ⇅</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderNumeralTool() {
    const [b0, b1] = state.numBases;
    const activeBase = state.numActiveRow === 0 ? b0 : b1;
    const otherBase = state.numActiveRow === 0 ? b1 : b0;

    let otherStr = '0';
    try {
      otherStr = convertNumeralBase(state.numInputStr || '0', activeBase, otherBase);
    } catch {
      otherStr = 'Error';
    }

    const val0 = state.numActiveRow === 0 ? state.numInputStr : otherStr;
    const val1 = state.numActiveRow === 1 ? state.numInputStr : otherStr;

    const baseOpts = (sel) =>
      NUMERAL_BASES.map((b) => `<option value="${b.base}" ${b.base === sel ? 'selected' : ''}>${b.name} (${b.id})</option>`).join('');

    const isAllowed = (ch) => {
      const idx = '0123456789ABCDEF'.indexOf(ch);
      return idx >= 0 && idx < activeBase;
    };

    const hexKeys = ['A', 'B', 'C', 'D', 'E', 'F'];
    const digitRows = [
      ['7', '8', '9', 'AC'],
      ['4', '5', '6', 'BS'],
      ['1', '2', '3', 'SWAP'],
    ];

    container.innerHTML = `
      <div class="subview">
        ${renderSubViewHeader({ title: 'Numeral System', backAction: 'back-grid' })}
        <div class="subview-body">
          <div class="unit-rows">
            <div class="unit-card ${state.numActiveRow === 0 ? 'active' : ''}" data-num-row="0">
              <div class="unit-select-wrap">
                <select class="unit-select" data-num-select="0">${baseOpts(b0)}</select>
                <span class="unit-sub">Base ${b0}</span>
              </div>
              <div class="unit-value-box input-mono">${escapeHtml(val0)}</div>
            </div>
            <div class="unit-card ${state.numActiveRow === 1 ? 'active' : ''}" data-num-row="1">
              <div class="unit-select-wrap">
                <select class="unit-select" data-num-select="1">${baseOpts(b1)}</select>
                <span class="unit-sub">Base ${b1}</span>
              </div>
              <div class="unit-value-box input-mono">${escapeHtml(val1)}</div>
            </div>
          </div>

          <div class="converter-keypad" style="grid-template-columns:repeat(6,1fr);gap:6px;">
            ${hexKeys.map((k) => `<button class="conv-key fn" data-nkey="${k}" ${isAllowed(k) ? '' : 'disabled'}>${k}</button>`).join('')}
          </div>
          <div class="converter-keypad" style="margin-top:0;">
            ${digitRows
              .flat()
              .map((k) => {
                if (k === 'AC' || k === 'BS' || k === 'SWAP') {
                  const lbl = k === 'BS' ? '⌫' : k === 'SWAP' ? '⇅' : 'AC';
                  return `<button class="conv-key fn" data-nkey="${k}">${lbl}</button>`;
                }
                return `<button class="conv-key" data-nkey="${k}" ${isAllowed(k) ? '' : 'disabled'}>${k}</button>`;
              })
              .join('')}
            <button class="conv-key" data-nkey="0" style="grid-column: span 4;">0</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderCurrencyTool() {
    const { rates, source, updatedAt, selected } = state.currency;
    const activeCode = selected[state.currActiveRow] || selected[0];
    const amount = Number(state.currInputStr || '0');

    const rowsHTML = selected
      .map((code, idx) => {
        const meta = CURRENCIES.find((c) => c.code === code) || { code, name: code, symbol: '' };
        let valDisplay = state.currInputStr;
        if (idx !== state.currActiveRow) {
          try {
            valDisplay = formatNumber(convertCurrency(amount, activeCode, code, rates), 8);
          } catch {
            valDisplay = 'Error';
          }
        }
        const opts = CURRENCIES.map(
          (c) => `<option value="${c.code}" ${c.code === code ? 'selected' : ''}>${c.code} — ${escapeHtml(c.name)}</option>`
        ).join('');

        return `
          <div class="unit-card ${state.currActiveRow === idx ? 'active' : ''}" data-curr-row="${idx}">
            <div class="unit-select-wrap">
              <select class="unit-select" data-curr-select="${idx}">${opts}</select>
              <span class="unit-sub">1 USD = ${formatNumber(rates[code], 6)} ${code}</span>
            </div>
            <div class="unit-value-box">${escapeHtml(valDisplay)}</div>
          </div>
        `;
      })
      .join('');

    const rateEditorHTML = state.currEditingRate
      ? `
        <div class="card">
          <div class="field-label">Manual Rate Override (vs 1 USD)</div>
          <div class="field-row-inline">
            <input class="input" id="manualRateInput" type="number" step="any" value="${rates[activeCode]}" />
            <button class="btn btn-primary" data-cmd="save-manual-rate">Save ${escapeHtml(activeCode)}</button>
          </div>
        </div>
      `
      : '';

    const timeNote = updatedAt ? new Date(updatedAt).toLocaleString() : 'Offline preset rates';

    container.innerHTML = `
      <div class="subview">
        ${renderSubViewHeader({
          title: 'Currency',
          backAction: 'back-grid',
          rightHtml: `<button class="btn btn-sm btn-secondary" data-cmd="refresh-rates">${state.currFetching ? 'Updating...' : 'Refresh'}</button>`,
        })}
        <div class="subview-body">
          <div class="status-banner">
            <span>${escapeHtml(source)} · ${escapeHtml(timeNote)}</span>
            <button class="btn btn-sm btn-secondary" data-cmd="toggle-manual-rate">Edit Rate</button>
          </div>
          ${rateEditorHTML}
          <div class="unit-rows">${rowsHTML}</div>
          <div class="converter-keypad">
            <button class="conv-key" data-rkey="7">7</button>
            <button class="conv-key" data-rkey="8">8</button>
            <button class="conv-key" data-rkey="9">9</button>
            <button class="conv-key fn" data-rkey="AC">AC</button>

            <button class="conv-key" data-rkey="4">4</button>
            <button class="conv-key" data-rkey="5">5</button>
            <button class="conv-key" data-rkey="6">6</button>
            <button class="conv-key fn" data-rkey="BS">⌫</button>

            <button class="conv-key" data-rkey="1">1</button>
            <button class="conv-key" data-rkey="2">2</button>
            <button class="conv-key" data-rkey="3">3</button>
            <button class="conv-key fn" data-rkey="SWAP">⇅</button>

            <button class="conv-key" data-rkey="0" style="grid-column: span 2;">0</button>
            <button class="conv-key" data-rkey="00">00</button>
            <button class="conv-key" data-rkey=".">.</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderLifeTool(toolId) {
    if (toolId === 'bmi') {
      let resHTML = '';
      try {
        const wKg = state.bmi.unitSystem === 'imperial' ? Number(state.bmi.weight) * 0.45359237 : Number(state.bmi.weight);
        const hCm = state.bmi.unitSystem === 'imperial' ? Number(state.bmi.height) * 2.54 : Number(state.bmi.height);
        const r = calculateBMI({ weightKg: wKg, heightCm: hCm });
        resHTML = `
          <div class="result-hero">
            <div class="result-hero-label">Body Mass Index (WHO)</div>
            <div class="result-hero-value" style="color:${r.color};">${r.bmi} · ${r.category}</div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Healthy Range</span><span class="stat-value">${r.minHealthyKg} – ${r.maxHealthyKg} kg</span></div>
            <div class="stat-box"><span class="stat-label">Normal BMI</span><span class="stat-value">18.5 – 24.9</span></div>
          </div>
        `;
      } catch (err) {
        resHTML = `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
      }

      container.innerHTML = `
        <div class="subview">
          ${renderSubViewHeader({ title: 'BMI Calculator', backAction: 'back-grid' })}
          <div class="subview-body">
            <div class="chip-row">
              <button class="chip ${state.bmi.unitSystem === 'metric' ? 'active' : ''}" data-bmi-sys="metric">Metric (kg / cm)</button>
              <button class="chip ${state.bmi.unitSystem === 'imperial' ? 'active' : ''}" data-bmi-sys="imperial">Imperial (lb / in)</button>
            </div>
            <div class="card">
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Weight (${state.bmi.unitSystem === 'metric' ? 'kg' : 'lb'})</label>
                  <input class="input" type="number" step="any" data-life="bmi.weight" value="${escapeHtml(state.bmi.weight)}" />
                </div>
                <div class="field-row">
                  <label class="field-label">Height (${state.bmi.unitSystem === 'metric' ? 'cm' : 'in'})</label>
                  <input class="input" type="number" step="any" data-life="bmi.height" value="${escapeHtml(state.bmi.height)}" />
                </div>
              </div>
            </div>
            <div id="lifeResultBox" style="display:flex;flex-direction:column;gap:10px;">${resHTML}</div>
          </div>
        </div>
      `;
      return;
    }

    if (toolId === 'age') {
      let resHTML = '';
      try {
        const r = calculateAge(state.age.dob, state.age.target);
        resHTML = `
          <div class="result-hero">
            <div class="result-hero-label">Exact Age</div>
            <div class="result-hero-value">${r.years}y ${r.months}m ${r.days}d</div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Next Birthday</span><span class="stat-value">${r.daysToNextBirthday} days</span></div>
            <div class="stat-box"><span class="stat-label">Born On</span><span class="stat-value">${escapeHtml(r.birthWeekday)}</span></div>
            <div class="stat-box"><span class="stat-label">Total Months</span><span class="stat-value">${formatNumber(r.totalMonths)}</span></div>
            <div class="stat-box"><span class="stat-label">Total Days</span><span class="stat-value">${formatNumber(r.totalDays)}</span></div>
          </div>
        `;
      } catch (err) {
        resHTML = `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
      }
      container.innerHTML = `
        <div class="subview">
          ${renderSubViewHeader({ title: 'Age Calculator', backAction: 'back-grid' })}
          <div class="subview-body">
            <div class="card">
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Date of Birth</label>
                  <input class="input" type="date" data-life="age.dob" value="${escapeHtml(state.age.dob)}" />
                </div>
                <div class="field-row">
                  <label class="field-label">Target Date</label>
                  <input class="input" type="date" data-life="age.target" value="${escapeHtml(state.age.target)}" />
                </div>
              </div>
            </div>
            <div id="lifeResultBox" style="display:flex;flex-direction:column;gap:10px;">${resHTML}</div>
          </div>
        </div>
      `;
      return;
    }

    if (toolId === 'date') {
      let resHTML = '';
      try {
        const r = calculateDateDiff(state.dateDiff.start, state.dateDiff.end);
        resHTML = `
          <div class="result-hero">
            <div class="result-hero-label">Difference</div>
            <div class="result-hero-value">${r.years}y ${r.months}m ${r.days}d</div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Total Days</span><span class="stat-value">${formatNumber(r.totalDays)}</span></div>
            <div class="stat-box"><span class="stat-label">Weeks + Days</span><span class="stat-value">${r.totalWeeks}w ${r.remDays}d</span></div>
          </div>
        `;
      } catch (err) {
        resHTML = `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
      }
      container.innerHTML = `
        <div class="subview">
          ${renderSubViewHeader({ title: 'Date Difference', backAction: 'back-grid' })}
          <div class="subview-body">
            <div class="card">
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">From</label>
                  <input class="input" type="date" data-life="dateDiff.start" value="${escapeHtml(state.dateDiff.start)}" />
                </div>
                <div class="field-row">
                  <label class="field-label">To</label>
                  <input class="input" type="date" data-life="dateDiff.end" value="${escapeHtml(state.dateDiff.end)}" />
                </div>
              </div>
            </div>
            <div id="lifeResultBox" style="display:flex;flex-direction:column;gap:10px;">${resHTML}</div>
          </div>
        </div>
      `;
      return;
    }

    if (toolId === 'discount') {
      let resHTML = '';
      try {
        const r = calculateDiscount(state.discount);
        resHTML = `
          <div class="result-hero">
            <div class="result-hero-label">Final Price</div>
            <div class="result-hero-value">${formatNumber(r.finalPrice)}</div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">You Save</span><span class="stat-value" style="color:var(--success);">${formatNumber(r.saved)}</span></div>
            <div class="stat-box"><span class="stat-label">Tax Added</span><span class="stat-value">${formatNumber(r.taxAmount)}</span></div>
          </div>
        `;
      } catch (err) {
        resHTML = `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
      }
      container.innerHTML = `
        <div class="subview">
          ${renderSubViewHeader({ title: 'Discount', backAction: 'back-grid' })}
          <div class="subview-body">
            <div class="card">
              <div class="field-row">
                <label class="field-label">Original Price</label>
                <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="discount.price" value="${escapeHtml(formatIndianInput(state.discount.price))}" />
              </div>
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Discount (%)</label>
                  <input class="input" type="number" step="any" data-life="discount.discountPct" value="${escapeHtml(state.discount.discountPct)}" />
                </div>
                <div class="field-row">
                  <label class="field-label">Tax (%)</label>
                  <input class="input" type="number" step="any" data-life="discount.taxPct" value="${escapeHtml(state.discount.taxPct)}" />
                </div>
              </div>
            </div>
            <div id="lifeResultBox" style="display:flex;flex-direction:column;gap:10px;">${resHTML}</div>
          </div>
        </div>
      `;
      return;
    }

    if (toolId === 'percentage') {
      let resHTML = '';
      try {
        const r = calculatePercentage(state.percentage.mode, state.percentage.a, state.percentage.b);
        resHTML = `
          <div class="result-hero">
            <div class="result-hero-label">${escapeHtml(r.label)}</div>
            <div class="result-hero-value">${formatNumber(r.value)}${r.suffix || ''}</div>
          </div>
        `;
      } catch (err) {
        resHTML = `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
      }
      container.innerHTML = `
        <div class="subview">
          ${renderSubViewHeader({ title: 'Percentage', backAction: 'back-grid' })}
          <div class="subview-body">
            <div class="chip-row">
              <button class="chip ${state.percentage.mode === 'percentOf' ? 'active' : ''}" data-pct-mode="percentOf">X% of Y</button>
              <button class="chip ${state.percentage.mode === 'whatPercent' ? 'active' : ''}" data-pct-mode="whatPercent">X is ?% of Y</button>
              <button class="chip ${state.percentage.mode === 'percentChange' ? 'active' : ''}" data-pct-mode="percentChange">% Change X → Y</button>
            </div>
            <div class="card">
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Value X</label>
                  <input class="input" type="number" step="any" data-life="percentage.a" value="${escapeHtml(state.percentage.a)}" />
                </div>
                <div class="field-row">
                  <label class="field-label">Value Y</label>
                  <input class="input" type="number" step="any" data-life="percentage.b" value="${escapeHtml(state.percentage.b)}" />
                </div>
              </div>
            </div>
            <div id="lifeResultBox">${resHTML}</div>
          </div>
        </div>
      `;
      return;
    }

    if (toolId === 'stockAvg') {
      const lotsHTML = state.stockAvg
        .map((lot, idx) => {
          const qty = Number(lot.quantity);
          const price = Number(lot.price);
          const costText =
            Number.isFinite(qty) && qty > 0 && Number.isFinite(price) && price >= 0
              ? `Invested: ${formatMaxDecimals(qty * price, 2, 'indian')}`
              : '';
          return `
            <div class="card" style="padding:10px;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="field-label">Buy #${idx + 1}</span>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="stat-label" id="lotCost-${idx}">${escapeHtml(costText)}</span>
                  ${state.stockAvg.length > 1 ? `<button class="btn btn-sm btn-danger" data-rm-lot="${idx}">Remove</button>` : ''}
                </div>
              </div>
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Quantity</label>
                  <input class="input" type="number" step="any" data-lot="${idx}:quantity" value="${escapeHtml(lot.quantity)}" placeholder="Shares" />
                </div>
                <div class="field-row">
                  <label class="field-label">Buy Price</label>
                  <input class="input" type="text" inputmode="decimal" data-amount="true" data-lot="${idx}:price" value="${escapeHtml(formatIndianInput(lot.price))}" placeholder="Price" />
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      container.innerHTML = `
        <div class="subview">
          ${renderSubViewHeader({
            title: 'Stock Averaging',
            backAction: 'back-grid',
            rightHtml: `<button class="btn btn-sm btn-secondary" data-cmd="reset-stock-avg">Reset</button>`,
          })}
          <div class="subview-body">
            <div id="lifeResultBox" style="display:flex;flex-direction:column;gap:10px;">
              ${buildStockAvgResultHTML()}
            </div>
            <div class="card">
              <div class="field-label">Target Average Solver</div>
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Target Average</label>
                  <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="stockAvgTarget.targetAverage" value="${escapeHtml(formatIndianInput(state.stockAvgTarget.targetAverage))}" />
                </div>
                <div class="field-row">
                  <label class="field-label">Current Market Price</label>
                  <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="stockAvgTarget.marketPrice" value="${escapeHtml(formatIndianInput(state.stockAvgTarget.marketPrice))}" />
                </div>
              </div>
              <div id="targetAvgSolverBox">${buildTargetAvgSolverHTML()}</div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="section-label" style="margin:0;">Purchase Entries</span>
              <button class="btn btn-sm btn-primary" data-cmd="add-lot">+ Add Buy</button>
            </div>
            ${lotsHTML}
          </div>
        </div>
      `;
      return;
    }

    if (toolId === 'positionSize') {
      container.innerHTML = `
        <div class="subview">
          ${renderSubViewHeader({ title: 'Position Size & R:R', backAction: 'back-grid' })}
          <div class="subview-body">
            <div class="card">
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Capital</label>
                  <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="positionSize.capital" value="${escapeHtml(formatIndianInput(state.positionSize.capital))}" />
                </div>
                <div class="field-row">
                  <label class="field-label">Risk / Trade (%)</label>
                  <input class="input" type="number" step="any" data-life="positionSize.riskPct" value="${escapeHtml(state.positionSize.riskPct)}" />
                </div>
              </div>
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Entry Price</label>
                  <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="positionSize.entryPrice" value="${escapeHtml(formatIndianInput(state.positionSize.entryPrice))}" />
                </div>
                <div class="field-row">
                  <label class="field-label">Stop-Loss</label>
                  <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="positionSize.stopLoss" value="${escapeHtml(formatIndianInput(state.positionSize.stopLoss))}" />
                </div>
              </div>
              <div class="field-row">
                <label class="field-label">Target Price</label>
                <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="positionSize.targetPrice" value="${escapeHtml(formatIndianInput(state.positionSize.targetPrice))}" />
              </div>
            </div>
            <div id="lifeResultBox" style="display:flex;flex-direction:column;gap:10px;">
              ${buildPositionSizeHTML()}
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (toolId === 'brokerage') {
      container.innerHTML = `
        <div class="subview">
          ${renderSubViewHeader({ title: 'Equity Brokerage (India)', backAction: 'back-grid' })}
          <div class="subview-body">
            <div class="chip-row">
              <button class="chip ${state.brokerage.mode === 'delivery' ? 'active' : ''}" data-brok-mode="delivery">Delivery (CNC)</button>
              <button class="chip ${state.brokerage.mode === 'intraday' ? 'active' : ''}" data-brok-mode="intraday">Intraday (MIS)</button>
            </div>
            <div class="card">
              <div class="field-row-inline">
                <div class="field-row">
                  <label class="field-label">Buy Price</label>
                  <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="brokerage.buyPrice" value="${escapeHtml(formatIndianInput(state.brokerage.buyPrice))}" />
                </div>
                <div class="field-row">
                  <label class="field-label">Sell Price</label>
                  <input class="input" type="text" inputmode="decimal" data-amount="true" data-life="brokerage.sellPrice" value="${escapeHtml(formatIndianInput(state.brokerage.sellPrice))}" />
                </div>
              </div>
              <div class="field-row">
                <label class="field-label">Quantity</label>
                <input class="input" type="number" step="1" data-life="brokerage.quantity" value="${escapeHtml(state.brokerage.quantity)}" />
              </div>
              ${
                state.brokerage.mode === 'delivery'
                  ? `<label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-secondary);cursor:pointer;">
                      <input type="checkbox" id="brokDpToggle" ${state.brokerage.includeDp ? 'checked' : ''} />
                      Include CDSL DP Charge (₹15.34 on sell)
                    </label>`
                  : ''
              }
            </div>
            <div id="lifeResultBox" style="display:flex;flex-direction:column;gap:10px;">
              ${buildBrokerageHTML()}
            </div>
          </div>
        </div>
      `;
    }
  }

  function buildTargetAvgSolverHTML() {
    try {
      const avg = calculateStockAverage(state.stockAvg);
      const solved = solveTargetAverage({
        totalShares: avg.totalShares,
        totalInvested: avg.totalInvested,
        targetAverage: state.stockAvgTarget.targetAverage,
        marketPrice: state.stockAvgTarget.marketPrice,
      });
      if (solved.status === 'already') {
        return `<div class="status-banner success">Already at target average (${formatMaxDecimals(solved.resultingAverage, 2, 'indian')})</div>`;
      }
      return `
        <div class="status-banner success" style="flex-direction:column;align-items:flex-start;gap:4px;">
          <strong>Buy ${formatNumber(solved.wholeShares)} more shares at ₹${formatMaxDecimals(state.stockAvgTarget.marketPrice, 2, 'indian')} to bring average to ₹${formatMaxDecimals(solved.resultingAverage, 2, 'indian')}</strong>
          <span>Additional cost: ₹${formatMaxDecimals(solved.additionalCost, 2, 'indian')} (exact: ${formatNumber(solved.exactShares, 4)} shares)</span>
        </div>
      `;
    } catch (err) {
      return `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
    }
  }

  function buildPositionSizeHTML() {
    try {
      const r = calculatePositionSize(state.positionSize);
      return `
        <div class="result-hero">
          <div class="result-hero-label">Quantity to Buy (${escapeHtml(r.side)}) · R:R 1 : ${formatMaxDecimals(r.riskRewardRatio, 2)}</div>
          <div class="result-hero-value">${formatNumber(r.quantity)} shares</div>
        </div>
        <div class="stat-grid">
          <div class="stat-box"><span class="stat-label">Capital Needed</span><span class="stat-value">${formatMaxDecimals(r.capitalRequired, 2, 'indian')} (${formatMaxDecimals(r.capitalUsedPct, 1)}%)</span></div>
          <div class="stat-box"><span class="stat-label">Max Loss</span><span class="stat-value" style="color:var(--danger);">${formatMaxDecimals(r.maxLoss, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">Expected Profit</span><span class="stat-value" style="color:var(--success);">${formatMaxDecimals(r.expectedProfit, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">Risk : Reward</span><span class="stat-value">1 : ${formatMaxDecimals(r.riskRewardRatio, 2)}</span></div>
        </div>
      `;
    } catch (err) {
      return `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
    }
  }

  function buildBrokerageHTML() {
    try {
      const r = calculateIndianBrokerage(state.brokerage);
      const pnlColor = r.netPnl >= 0 ? 'var(--success)' : 'var(--danger)';
      return `
        <div class="result-hero">
          <div class="result-hero-label">Net P&amp;L · Break-Even Sell: ₹${formatMaxDecimals(r.breakEvenSellPrice, 2, 'indian')}</div>
          <div class="result-hero-value" style="color:${pnlColor};">${r.netPnl >= 0 ? '+' : ''}₹${formatMaxDecimals(r.netPnl, 2, 'indian')}</div>
          <div class="stat-label" style="color:var(--text-secondary);">Points to break even: +₹${formatMaxDecimals(r.pointsToBreakEven, 2, 'indian')} / share</div>
        </div>
        <div class="stat-grid">
          <div class="stat-box"><span class="stat-label">Turnover</span><span class="stat-value">₹${formatMaxDecimals(r.turnover, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">Total Charges</span><span class="stat-value" style="color:var(--danger);">₹${formatMaxDecimals(r.totalCharges, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">Brokerage</span><span class="stat-value">₹${formatMaxDecimals(r.brokerage, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">STT</span><span class="stat-value">₹${formatMaxDecimals(r.stt, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">Exchange + SEBI</span><span class="stat-value">₹${formatMaxDecimals(r.exchangeTxn + r.sebiCharges, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">Stamp Duty</span><span class="stat-value">₹${formatMaxDecimals(r.stampDuty, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">18% GST</span><span class="stat-value">₹${formatMaxDecimals(r.gst, 2, 'indian')}</span></div>
          <div class="stat-box"><span class="stat-label">DP Charge</span><span class="stat-value">₹${formatMaxDecimals(r.dpCharge, 2, 'indian')}</span></div>
        </div>
      `;
    } catch (err) {
      return `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
    }
  }

  function buildStockAvgResultHTML() {
    try {
      const r = calculateStockAverage(state.stockAvg);
      return `
        <div class="result-hero">
          <div class="result-hero-label">Average Stock Price</div>
          <div class="result-hero-value">${formatMaxDecimals(r.averagePrice, 2, 'indian')}</div>
        </div>
        <div class="stat-grid">
          <div class="stat-box"><span class="stat-label">Total Shares</span><span class="stat-value">${formatNumber(r.totalShares)}</span></div>
          <div class="stat-box"><span class="stat-label">Total Invested</span><span class="stat-value">${formatMaxDecimals(r.totalInvested, 2, 'indian')}</span></div>
        </div>
      `;
    } catch (err) {
      return `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
    }
  }

  function isCustomControlled() {
    return state.activeTool === 'custom' || state.activeTool === 'stockTarget';
  }

  function render() {
    if (!state.activeTool) {
      if (customFormulasController) {
        customFormulasController.destroy();
        customFormulasController = null;
      }
      renderGrid();
      return;
    }
    if (isCustomControlled()) {
      if (!customFormulasController) {
        customFormulasController = createCustomFormulasView(container, {
          onBackToGrid: () => {
            state.activeTool = null;
            render();
          },
          showToast,
          initialFormulaId: state.activeTool === 'stockTarget' ? 'preset_stock_target' : null,
        });
      }
      return;
    }
    if (UNIT_CATEGORIES[state.activeTool]) {
      renderUnitTool(state.activeTool);
      return;
    }
    if (state.activeTool === 'numeral') {
      renderNumeralTool();
      return;
    }
    if (state.activeTool === 'currency') {
      renderCurrencyTool();
      return;
    }
    renderLifeTool(state.activeTool);
  }

  function handleNumericInputStr(cur, key) {
    if (key === 'AC') return '0';
    if (key === 'BS') return cur.length <= 1 || (cur.length === 2 && cur.startsWith('-')) ? '0' : cur.slice(0, -1);
    if (key === 'NEG') return cur.startsWith('-') ? cur.slice(1) : cur === '0' ? '0' : `-${cur}`;
    if (key === '.') return cur.includes('.') ? cur : `${cur}.`;
    if (key === '00') return cur === '0' ? '0' : `${cur}00`;
    return cur === '0' ? key : `${cur}${key}`;
  }

  container.addEventListener('click', async (e) => {
    if (isCustomControlled()) return; // Handled by customFormulasController

    const target = e.target.closest('[data-pin-id], [data-open-tool], [data-action], [data-unit-row], [data-ukey], [data-num-row], [data-nkey], [data-curr-row], [data-rkey], [data-cmd], [data-bmi-sys], [data-pct-mode], [data-brok-mode], [data-rm-lot]');
    if (!target) return;

    if (target.dataset.pinId) {
      state.pinnedIds = togglePinnedId(PINNED_CONV_KEY, target.dataset.pinId);
      render();
      return;
    }

    if (target.dataset.rmLot !== undefined) {
      const idx = Number(target.dataset.rmLot);
      if (state.stockAvg.length > 1) {
        state.stockAvg.splice(idx, 1);
        render();
      }
      return;
    }

    if (target.dataset.openTool) {
      state.activeTool = target.dataset.openTool;
      state.unitInputStr = '1';
      render();
      return;
    }
    if (target.dataset.action === 'back-grid') {
      state.activeTool = null;
      render();
      return;
    }

    if (target.dataset.unitRow !== undefined && !e.target.closest('select')) {
      const nextRow = Number(target.dataset.unitRow);
      if (nextRow !== state.unitActiveRow) {
        const catId = state.activeTool;
        const [u0, u1] = state.unitSelections[catId];
        const fromId = state.unitActiveRow === 0 ? u0 : u1;
        const toId = state.unitActiveRow === 0 ? u1 : u0;
        try {
          state.unitInputStr = String(convertUnitValue(catId, fromId, toId, state.unitInputStr || '0'));
        } catch {
          state.unitInputStr = '0';
        }
        state.unitActiveRow = nextRow;
        render();
      }
      return;
    }

    if (target.dataset.ukey) {
      const k = target.dataset.ukey;
      if (k === 'SWAP') {
        const catId = state.activeTool;
        const [u0, u1] = state.unitSelections[catId];
        state.unitSelections[catId] = [u1, u0];
      } else {
        state.unitInputStr = handleNumericInputStr(state.unitInputStr, k);
      }
      render();
      return;
    }

    if (target.dataset.numRow !== undefined && !e.target.closest('select')) {
      const nextRow = Number(target.dataset.numRow);
      if (nextRow !== state.numActiveRow) {
        const [b0, b1] = state.numBases;
        try {
          state.numInputStr = convertNumeralBase(state.numInputStr || '0', state.numActiveRow === 0 ? b0 : b1, nextRow === 0 ? b0 : b1);
        } catch {
          state.numInputStr = '0';
        }
        state.numActiveRow = nextRow;
        render();
      }
      return;
    }

    if (target.dataset.nkey) {
      const k = target.dataset.nkey;
      if (k === 'AC') state.numInputStr = '0';
      else if (k === 'BS') state.numInputStr = state.numInputStr.length <= 1 ? '0' : state.numInputStr.slice(0, -1);
      else if (k === 'SWAP') state.numBases = [state.numBases[1], state.numBases[0]];
      else state.numInputStr = state.numInputStr === '0' ? k : `${state.numInputStr}${k}`;
      render();
      return;
    }

    if (target.dataset.currRow !== undefined && !e.target.closest('select')) {
      const nextRow = Number(target.dataset.currRow);
      if (nextRow !== state.currActiveRow) {
        const fromCode = state.currency.selected[state.currActiveRow];
        const toCode = state.currency.selected[nextRow];
        try {
          state.currInputStr = String(convertCurrency(state.currInputStr || '0', fromCode, toCode, state.currency.rates));
        } catch {
          state.currInputStr = '0';
        }
        state.currActiveRow = nextRow;
        render();
      }
      return;
    }

    if (target.dataset.rkey) {
      const k = target.dataset.rkey;
      if (k === 'SWAP') {
        const sel = state.currency.selected;
        [sel[0], sel[1]] = [sel[1], sel[0]];
        saveCurrencyState(state.currency);
      } else {
        state.currInputStr = handleNumericInputStr(state.currInputStr, k);
      }
      render();
      return;
    }

    if (target.dataset.bmiSys) {
      state.bmi.unitSystem = target.dataset.bmiSys;
      render();
      return;
    }

    if (target.dataset.pctMode) {
      state.percentage.mode = target.dataset.pctMode;
      render();
      return;
    }

    if (target.dataset.brokMode) {
      state.brokerage.mode = target.dataset.brokMode;
      render();
      return;
    }

    switch (target.dataset.cmd) {
      case 'refresh-rates': {
        state.currFetching = true;
        render();
        const res = await refreshLiveRates(state.currency);
        state.currFetching = false;
        state.currency = res.state;
        showToast(res.ok ? 'Exchange rates updated' : res.error);
        render();
        break;
      }
      case 'toggle-manual-rate':
        state.currEditingRate = !state.currEditingRate;
        render();
        break;
      case 'save-manual-rate': {
        const val = Number(container.querySelector('#manualRateInput')?.value);
        const code = state.currency.selected[state.currActiveRow];
        if (!Number.isFinite(val) || val <= 0) {
          showToast('Enter a positive rate');
          return;
        }
        state.currency.rates[code] = val;
        state.currency.source = 'Manual override';
        state.currency.updatedAt = new Date().toISOString();
        state.currEditingRate = false;
        saveCurrencyState(state.currency);
        showToast(`Updated ${code} rate`);
        render();
        break;
      }
      case 'add-lot':
        state.stockAvg.push({ quantity: '50', price: '100' });
        render();
        break;
      case 'reset-stock-avg':
        state.stockAvg = [
          { quantity: '100', price: '200' },
          { quantity: '50', price: '150' },
        ];
        render();
        break;
      default:
        break;
    }
  });

  container.addEventListener('change', (e) => {
    if (isCustomControlled()) return;
    const el = e.target;
    if (el.dataset.unitSelect !== undefined) {
      const idx = Number(el.dataset.unitSelect);
      state.unitSelections[state.activeTool][idx] = el.value;
      render();
    } else if (el.dataset.numSelect !== undefined) {
      const idx = Number(el.dataset.numSelect);
      state.numBases[idx] = Number(el.value);
      if (idx === state.numActiveRow) state.numInputStr = '0';
      render();
    } else if (el.id === 'brokDpToggle') {
      state.brokerage.includeDp = el.checked;
      const box = container.querySelector('#lifeResultBox');
      if (box) box.innerHTML = buildBrokerageHTML();
    } else if (el.dataset.currSelect !== undefined) {
      const idx = Number(el.dataset.currSelect);
      state.currency.selected[idx] = el.value;
      saveCurrencyState(state.currency);
      render();
    }
  });

  container.addEventListener('input', (e) => {
    if (isCustomControlled()) return;
    const el = e.target;
    if (el.dataset.lot) {
      const [idxStr, field] = el.dataset.lot.split(':');
      const idx = Number(idxStr);
      if (state.stockAvg[idx]) {
        state.stockAvg[idx][field] = el.dataset.amount === 'true' ? applyIndianAmountFormatting(el) : el.value;
        const lotCostEl = container.querySelector(`#lotCost-${idx}`);
        if (lotCostEl) {
          const qty = Number(state.stockAvg[idx].quantity);
          const price = Number(state.stockAvg[idx].price);
          lotCostEl.textContent =
            Number.isFinite(qty) && qty > 0 && Number.isFinite(price) && price >= 0
              ? `Invested: ${formatMaxDecimals(qty * price, 2, 'indian')}`
              : '';
        }
        const box = container.querySelector('#lifeResultBox');
        if (box) box.innerHTML = buildStockAvgResultHTML();
        const solverBox = container.querySelector('#targetAvgSolverBox');
        if (solverBox) solverBox.innerHTML = buildTargetAvgSolverHTML();
      }
      return;
    }
    if (el.dataset.life) {
      const [group, field] = el.dataset.life.split('.');
      state[group][field] = el.dataset.amount === 'true' ? applyIndianAmountFormatting(el) : el.value;
      if (group === 'stockAvgTarget') {
        const solverBox = container.querySelector('#targetAvgSolverBox');
        if (solverBox) solverBox.innerHTML = buildTargetAvgSolverHTML();
        return;
      }
      // Update result box in place to preserve input focus
      const box = container.querySelector('#lifeResultBox');
      if (box) {
        renderLifeResultInto(state.activeTool, box);
      }
    }
  });

  function renderLifeResultInto(toolId, box) {
    try {
      if (toolId === 'bmi') {
        const wKg = state.bmi.unitSystem === 'imperial' ? Number(state.bmi.weight) * 0.45359237 : Number(state.bmi.weight);
        const hCm = state.bmi.unitSystem === 'imperial' ? Number(state.bmi.height) * 2.54 : Number(state.bmi.height);
        const r = calculateBMI({ weightKg: wKg, heightCm: hCm });
        box.innerHTML = `
          <div class="result-hero">
            <div class="result-hero-label">Body Mass Index (WHO)</div>
            <div class="result-hero-value" style="color:${r.color};">${r.bmi} · ${r.category}</div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Healthy Range</span><span class="stat-value">${r.minHealthyKg} – ${r.maxHealthyKg} kg</span></div>
            <div class="stat-box"><span class="stat-label">Normal BMI</span><span class="stat-value">18.5 – 24.9</span></div>
          </div>
        `;
      } else if (toolId === 'age') {
        const r = calculateAge(state.age.dob, state.age.target);
        box.innerHTML = `
          <div class="result-hero"><div class="result-hero-label">Exact Age</div><div class="result-hero-value">${r.years}y ${r.months}m ${r.days}d</div></div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Next Birthday</span><span class="stat-value">${r.daysToNextBirthday} days</span></div>
            <div class="stat-box"><span class="stat-label">Born On</span><span class="stat-value">${escapeHtml(r.birthWeekday)}</span></div>
            <div class="stat-box"><span class="stat-label">Total Months</span><span class="stat-value">${formatNumber(r.totalMonths)}</span></div>
            <div class="stat-box"><span class="stat-label">Total Days</span><span class="stat-value">${formatNumber(r.totalDays)}</span></div>
          </div>
        `;
      } else if (toolId === 'date') {
        const r = calculateDateDiff(state.dateDiff.start, state.dateDiff.end);
        box.innerHTML = `
          <div class="result-hero"><div class="result-hero-label">Difference</div><div class="result-hero-value">${r.years}y ${r.months}m ${r.days}d</div></div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Total Days</span><span class="stat-value">${formatNumber(r.totalDays)}</span></div>
            <div class="stat-box"><span class="stat-label">Weeks + Days</span><span class="stat-value">${r.totalWeeks}w ${r.remDays}d</span></div>
          </div>
        `;
      } else if (toolId === 'discount') {
        const r = calculateDiscount(state.discount);
        box.innerHTML = `
          <div class="result-hero"><div class="result-hero-label">Final Price</div><div class="result-hero-value">${formatNumber(r.finalPrice)}</div></div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">You Save</span><span class="stat-value" style="color:var(--success);">${formatNumber(r.saved)}</span></div>
            <div class="stat-box"><span class="stat-label">Tax Added</span><span class="stat-value">${formatNumber(r.taxAmount)}</span></div>
          </div>
        `;
      } else if (toolId === 'percentage') {
        const r = calculatePercentage(state.percentage.mode, state.percentage.a, state.percentage.b);
        box.innerHTML = `
          <div class="result-hero"><div class="result-hero-label">${escapeHtml(r.label)}</div><div class="result-hero-value">${formatNumber(r.value)}${r.suffix || ''}</div></div>
        `;
      } else if (toolId === 'positionSize') {
        box.innerHTML = buildPositionSizeHTML();
      } else if (toolId === 'brokerage') {
        box.innerHTML = buildBrokerageHTML();
      }
    } catch (err) {
      box.innerHTML = `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
    }
  }

  function handleBack() {
    if (!state.activeTool) return false;
    if (isCustomControlled() && customFormulasController?.handleBack()) {
      return true;
    }
    state.activeTool = null;
    render();
    return true;
  }

  render();
  return { render, handleBack };
}

/**
 * Persistent storage & JSON import/export for Programmable Custom Formulas.
 */

import { validateFormulaDefinition } from '../engine/formula-engine.js';

const STORAGE_KEY = 'miui_calc_custom_formulas_v1';
const SEEDED_KEY = 'miui_calc_seeded_presets_v1';

export const DEFAULT_FORMULAS = [
  {
    id: 'preset_stock_target',
    mode: 'multi',
    name: 'Stock Target Price',
    category: 'Stocks',
    inputs: [
      { key: 'x', label: 'Current Stock Price', unit: '', defaultValue: 100 },
    ],
    outputs: [
      { key: 't1', label: 'Target 1 (+3.14%)', unit: '', expr: 'x * 1.0314' },
      { key: 't2', label: 'Target 2 (+3.5%)', unit: '', expr: 'x * 1.035' },
      { key: 't3', label: 'Target 3 (+4%)', unit: '', expr: 'x * 1.04' },
      { key: 't4', label: 'Target 4 (+4.71%)', unit: '', expr: 'x * 1.0471' },
      { key: 't5', label: 'Target 5 (+5%)', unit: '', expr: 'x * 1.05' },
      { key: 't6', label: 'Target 6 (+6.28%)', unit: '', expr: 'x * 1.0628' },
    ],
  },
  {
    id: 'preset_ohms_law',
    mode: 'multi',
    name: "Ohm's Law & Power",
    category: 'Physics',
    inputs: [
      { key: 'I', label: 'Current', unit: 'A', defaultValue: 2 },
      { key: 'R', label: 'Resistance', unit: 'Ω', defaultValue: 12 },
    ],
    outputs: [
      { key: 'V', label: 'Voltage (V = I × R)', unit: 'V', expr: 'I * R' },
      { key: 'P', label: 'Power (P = V × I)', unit: 'W', expr: 'V * I' },
    ],
  },
  {
    id: 'preset_compound_growth',
    mode: 'multi',
    name: 'Compound Growth',
    category: 'Math / Finance',
    inputs: [
      { key: 'P', label: 'Principal', unit: '', defaultValue: 10000 },
      { key: 'r', label: 'Rate / yr', unit: '%', defaultValue: 8 },
      { key: 't', label: 'Years', unit: 'yr', defaultValue: 5 },
    ],
    outputs: [
      { key: 'A', label: 'Final Amount', unit: '', expr: 'P * (1 + r / 100)^t' },
      { key: 'G', label: 'Net Gain', unit: '', expr: 'A - P' },
    ],
  },
  {
    id: 'preset_fuel_efficiency',
    mode: 'unit_pair',
    name: 'Fuel Economy (km/L ↔ mpg)',
    category: '2-Way Unit',
    unitA: { name: 'Kilometers per Liter', symbol: 'km/L' },
    unitB: { name: 'Miles per Gallon (US)', symbol: 'mpg' },
    forwardExpr: 'x * 2.3521458',
    inverseExpr: 'x / 2.3521458',
  },
  {
    id: 'preset_pressure_psi_bar',
    mode: 'unit_pair',
    name: 'Pressure (PSI ↔ Bar)',
    category: '2-Way Unit',
    unitA: { name: 'Pound per sq inch', symbol: 'psi' },
    unitB: { name: 'Bar', symbol: 'bar' },
    forwardExpr: 'x * 0.06894757',
    inverseExpr: 'x / 0.06894757',
  },
];

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_FORMULAS));
}

function getSafeStorage(override) {
  if (override) return override;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadFormulas(storage) {
  const store = getSafeStorage(storage);
  if (!store) return cloneDefaults();
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) {
      const defaults = cloneDefaults();
      store.setItem(STORAGE_KEY, JSON.stringify(defaults));
      store.setItem(SEEDED_KEY, JSON.stringify(DEFAULT_FORMULAS.map((f) => f.id)));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return cloneDefaults();

    // Seed newly introduced inbuilt presets once without resurrecting user-deleted presets
    let seededIds = [];
    try {
      const seededRaw = store.getItem(SEEDED_KEY);
      seededIds = seededRaw ? JSON.parse(seededRaw) : [];
    } catch {
      seededIds = [];
    }
    const seededSet = new Set(Array.isArray(seededIds) ? seededIds : []);
    const existingIds = new Set(parsed.map((f) => f.id));
    const newlyAdded = DEFAULT_FORMULAS.filter((f) => !seededSet.has(f.id) && !existingIds.has(f.id));
    if (newlyAdded.length > 0) {
      const merged = [...JSON.parse(JSON.stringify(newlyAdded)), ...parsed];
      store.setItem(STORAGE_KEY, JSON.stringify(merged));
      store.setItem(SEEDED_KEY, JSON.stringify(DEFAULT_FORMULAS.map((f) => f.id)));
      return merged;
    }
    if (seededSet.size !== DEFAULT_FORMULAS.length) {
      store.setItem(SEEDED_KEY, JSON.stringify(DEFAULT_FORMULAS.map((f) => f.id)));
    }
    return parsed;
  } catch {
    return cloneDefaults();
  }
}

export function saveFormulas(formulas, storage) {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(formulas));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertFormula(formulas, formula) {
  const check = validateFormulaDefinition(formula);
  if (!check.valid) {
    return { ok: false, errors: check.errors, formulas };
  }
  const normalized = {
    ...formula,
    id: formula.id || `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    mode: formula.mode === 'unit_pair' ? 'unit_pair' : 'multi',
  };
  const idx = formulas.findIndex((f) => f.id === normalized.id);
  const next = idx >= 0
    ? formulas.map((f, i) => (i === idx ? normalized : f))
    : [normalized, ...formulas];
  return { ok: true, formula: normalized, formulas: next };
}

export function deleteFormula(formulas, id) {
  return formulas.filter((f) => f.id !== id);
}

export function exportFormulasJSON(formulas) {
  return JSON.stringify(
    {
      schema: 'miui-calc-formulas-v1',
      exportedAt: new Date().toISOString(),
      formulas,
    },
    null,
    2
  );
}

export function importFormulasJSON(jsonText, existingFormulas = []) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax' };
  }

  const list = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.formulas) ? parsed.formulas : null;
  if (!list) {
    return { ok: false, error: 'JSON must be an array or { formulas: [...] }' };
  }

  const validItems = [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const check = validateFormulaDefinition(item);
    if (!check.valid) {
      return { ok: false, error: `Formula #${i + 1} (${item?.name || 'Unnamed'}): ${check.errors[0]}` };
    }
    validItems.push({
      ...item,
      id: item.id || `imp_${Date.now()}_${i}`,
      mode: item.mode === 'unit_pair' ? 'unit_pair' : 'multi',
    });
  }

  // Merge by id without destroying existing user formulas unless same id
  const map = new Map(existingFormulas.map((f) => [f.id, f]));
  for (const item of validItems) {
    map.set(item.id, item);
  }
  return { ok: true, importedCount: validItems.length, formulas: [...map.values()] };
}

export function reorderArray(list, fromIndex, toIndex) {
  if (!Array.isArray(list)) return [];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

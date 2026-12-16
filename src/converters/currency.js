/**
 * Offline-first Currency Converter with cached & manual rates + optional live fetch.
 */

import { cleanFloat } from '../engine/math-engine.js';

const STORAGE_KEY = 'miui_calc_currency_v1';
const DEFAULT_CURRENCY_KEY = 'miui_calc_default_currency_v1';
export const FALLBACK_DEFAULT_CURRENCY = 'INR';

export const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
];

// Fallback rates relative to 1 USD
export const DEFAULT_USD_RATES = Object.freeze({
  USD: 1,
  EUR: 0.92,
  INR: 84.5,
  GBP: 0.79,
  JPY: 153.2,
  CNY: 7.24,
  AED: 3.6725,
  AUD: 1.54,
  CAD: 1.41,
  SGD: 1.34,
  CHF: 0.88,
  KRW: 1410,
  SAR: 3.75,
  BRL: 5.8,
  MXN: 20.1,
  ZAR: 18.1,
});

export function loadCurrencyState(storage = getSafeStorage()) {
  const fallback = {
    rates: { ...DEFAULT_USD_RATES },
    updatedAt: null,
    source: 'Offline preset',
    selected: ['USD', 'INR', 'EUR'],
  };
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      rates: { ...DEFAULT_USD_RATES, ...(parsed.rates || {}) },
      updatedAt: parsed.updatedAt || null,
      source: parsed.source || 'Cached',
      selected: Array.isArray(parsed.selected) && parsed.selected.length >= 2 ? parsed.selected : fallback.selected,
    };
  } catch {
    return fallback;
  }
}

export function saveCurrencyState(state, storage = getSafeStorage()) {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function convertCurrency(amount, fromCode, toCode, rates) {
  const num = Number(amount);
  if (!Number.isFinite(num)) throw new Error('Invalid amount');
  const fromRate = Number(rates[fromCode]);
  const toRate = Number(rates[toCode]);
  if (!Number.isFinite(fromRate) || fromRate <= 0 || !Number.isFinite(toRate) || toRate <= 0) {
    throw new Error('Missing currency rate');
  }
  const usd = num / fromRate;
  return cleanFloat(usd * toRate);
}

export async function refreshLiveRates(currentState) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || !data.rates) throw new Error('Invalid response');
    const merged = { ...currentState.rates };
    for (const c of CURRENCIES) {
      if (typeof data.rates[c.code] === 'number' && data.rates[c.code] > 0) {
        merged[c.code] = data.rates[c.code];
      }
    }
    const next = {
      ...currentState,
      rates: merged,
      updatedAt: new Date().toISOString(),
      source: 'Live (open.er-api)',
    };
    saveCurrencyState(next);
    return { ok: true, state: next };
  } catch (err) {
    return { ok: false, error: err.message || 'Offline — using saved rates', state: currentState };
  } finally {
    clearTimeout(timer);
  }
}

function getSafeStorage(override) {
  if (override) return override;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadDefaultCurrency(storage) {
  const store = getSafeStorage(storage);
  if (!store) return FALLBACK_DEFAULT_CURRENCY;
  try {
    const code = store.getItem(DEFAULT_CURRENCY_KEY);
    return CURRENCIES.some((c) => c.code === code) ? code : FALLBACK_DEFAULT_CURRENCY;
  } catch {
    return FALLBACK_DEFAULT_CURRENCY;
  }
}

export function saveDefaultCurrency(code, storage) {
  if (!CURRENCIES.some((c) => c.code === code)) return;
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(DEFAULT_CURRENCY_KEY, code);
  } catch {
    // Ignore storage quota errors
  }
}

export function getCurrencyMeta(code) {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES.find((c) => c.code === FALLBACK_DEFAULT_CURRENCY);
}

export function getCurrencySymbol(code = loadDefaultCurrency()) {
  return getCurrencyMeta(code)?.symbol || '₹';
}

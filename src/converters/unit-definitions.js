/**
 * Standard Xiaomi HyperOS / MIUI Unit & Numeral System converters.
 * Linear categories use factor relative to a canonical base unit;
 * affine categories (temperature) provide explicit toBase / fromBase functions.
 */

import { cleanFloat, formatNumber } from '../engine/math-engine.js';

export const UNIT_CATEGORIES = {
  length: {
    id: 'length',
    name: 'Length',
    base: 'm',
    units: [
      { id: 'km', name: 'Kilometer', symbol: 'km', factor: 1000 },
      { id: 'm', name: 'Meter', symbol: 'm', factor: 1 },
      { id: 'dm', name: 'Decimeter', symbol: 'dm', factor: 0.1 },
      { id: 'cm', name: 'Centimeter', symbol: 'cm', factor: 0.01 },
      { id: 'mm', name: 'Millimeter', symbol: 'mm', factor: 0.001 },
      { id: 'um', name: 'Micrometer', symbol: 'µm', factor: 1e-6 },
      { id: 'nm', name: 'Nanometer', symbol: 'nm', factor: 1e-9 },
      { id: 'mi', name: 'Mile', symbol: 'mi', factor: 1609.344 },
      { id: 'yd', name: 'Yard', symbol: 'yd', factor: 0.9144 },
      { id: 'ft', name: 'Foot', symbol: 'ft', factor: 0.3048 },
      { id: 'in', name: 'Inch', symbol: 'in', factor: 0.0254 },
      { id: 'nmi', name: 'Nautical Mile', symbol: 'nmi', factor: 1852 },
    ],
  },
  area: {
    id: 'area',
    name: 'Area',
    base: 'm2',
    units: [
      { id: 'km2', name: 'Square Kilometer', symbol: 'km²', factor: 1e6 },
      { id: 'ha', name: 'Hectare', symbol: 'ha', factor: 10000 },
      { id: 'm2', name: 'Square Meter', symbol: 'm²', factor: 1 },
      { id: 'dm2', name: 'Square Decimeter', symbol: 'dm²', factor: 0.01 },
      { id: 'cm2', name: 'Square Centimeter', symbol: 'cm²', factor: 1e-4 },
      { id: 'mm2', name: 'Square Millimeter', symbol: 'mm²', factor: 1e-6 },
      { id: 'acre', name: 'Acre', symbol: 'ac', factor: 4046.8564224 },
      { id: 'sqmi', name: 'Square Mile', symbol: 'mi²', factor: 2589988.110336 },
      { id: 'sqyd', name: 'Square Yard', symbol: 'yd²', factor: 0.83612736 },
      { id: 'sqft', name: 'Square Foot', symbol: 'ft²', factor: 0.09290304 },
      { id: 'sqin', name: 'Square Inch', symbol: 'in²', factor: 0.00064516 },
    ],
  },
  volume: {
    id: 'volume',
    name: 'Volume',
    base: 'L',
    units: [
      { id: 'm3', name: 'Cubic Meter', symbol: 'm³', factor: 1000 },
      { id: 'L', name: 'Liter', symbol: 'L', factor: 1 },
      { id: 'dL', name: 'Deciliter', symbol: 'dL', factor: 0.1 },
      { id: 'mL', name: 'Milliliter', symbol: 'mL', factor: 0.001 },
      { id: 'cm3', name: 'Cubic Centimeter', symbol: 'cm³', factor: 0.001 },
      { id: 'gal_us', name: 'Gallon (US)', symbol: 'gal', factor: 3.785411784 },
      { id: 'gal_uk', name: 'Gallon (UK)', symbol: 'gal(UK)', factor: 4.54609 },
      { id: 'qt', name: 'Quart (US)', symbol: 'qt', factor: 0.946352946 },
      { id: 'pt', name: 'Pint (US)', symbol: 'pt', factor: 0.473176473 },
      { id: 'cup', name: 'Cup (US)', symbol: 'cup', factor: 0.2365882365 },
      { id: 'floz', name: 'Fluid Ounce (US)', symbol: 'fl oz', factor: 0.0295735295625 },
      { id: 'ft3', name: 'Cubic Foot', symbol: 'ft³', factor: 28.316846592 },
      { id: 'in3', name: 'Cubic Inch', symbol: 'in³', factor: 0.016387064 },
    ],
  },
  mass: {
    id: 'mass',
    name: 'Mass',
    base: 'kg',
    units: [
      { id: 't', name: 'Metric Ton', symbol: 't', factor: 1000 },
      { id: 'kg', name: 'Kilogram', symbol: 'kg', factor: 1 },
      { id: 'g', name: 'Gram', symbol: 'g', factor: 0.001 },
      { id: 'mg', name: 'Milligram', symbol: 'mg', factor: 1e-6 },
      { id: 'ug', name: 'Microgram', symbol: 'µg', factor: 1e-9 },
      { id: 'lb', name: 'Pound', symbol: 'lb', factor: 0.45359237 },
      { id: 'oz', name: 'Ounce', symbol: 'oz', factor: 0.028349523125 },
      { id: 'st', name: 'Stone', symbol: 'st', factor: 6.35029318 },
      { id: 'ct', name: 'Carat', symbol: 'ct', factor: 0.0002 },
      { id: 'q', name: 'Quintal', symbol: 'q', factor: 100 },
    ],
  },
  temperature: {
    id: 'temperature',
    name: 'Temperature',
    base: 'C',
    units: [
      { id: 'C', name: 'Celsius', symbol: '°C', toBase: (v) => v, fromBase: (v) => v },
      { id: 'F', name: 'Fahrenheit', symbol: '°F', toBase: (v) => (v - 32) * (5 / 9), fromBase: (v) => v * (9 / 5) + 32 },
      { id: 'K', name: 'Kelvin', symbol: 'K', toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
      { id: 'R', name: 'Rankine', symbol: '°R', toBase: (v) => (v - 491.67) * (5 / 9), fromBase: (v) => (v + 273.15) * (9 / 5) },
      { id: 'Re', name: 'Réaumur', symbol: '°Ré', toBase: (v) => v * 1.25, fromBase: (v) => v * 0.8 },
    ],
  },
  speed: {
    id: 'speed',
    name: 'Speed',
    base: 'ms',
    units: [
      { id: 'ms', name: 'Meter/sec', symbol: 'm/s', factor: 1 },
      { id: 'kmh', name: 'Kilometer/hr', symbol: 'km/h', factor: 1 / 3.6 },
      { id: 'mph', name: 'Mile/hr', symbol: 'mph', factor: 0.44704 },
      { id: 'knot', name: 'Knot', symbol: 'kn', factor: 1852 / 3600 },
      { id: 'fts', name: 'Foot/sec', symbol: 'ft/s', factor: 0.3048 },
      { id: 'mach', name: 'Mach (ISA)', symbol: 'Ma', factor: 340.29 },
      { id: 'c', name: 'Speed of Light', symbol: 'c', factor: 299792458 },
    ],
  },
  time: {
    id: 'time',
    name: 'Time',
    base: 's',
    units: [
      { id: 'yr', name: 'Year (365d)', symbol: 'yr', factor: 31536000 },
      { id: 'wk', name: 'Week', symbol: 'wk', factor: 604800 },
      { id: 'd', name: 'Day', symbol: 'd', factor: 86400 },
      { id: 'h', name: 'Hour', symbol: 'h', factor: 3600 },
      { id: 'min', name: 'Minute', symbol: 'min', factor: 60 },
      { id: 's', name: 'Second', symbol: 's', factor: 1 },
      { id: 'ms', name: 'Millisecond', symbol: 'ms', factor: 0.001 },
      { id: 'us', name: 'Microsecond', symbol: 'µs', factor: 1e-6 },
    ],
  },
  data: {
    id: 'data',
    name: 'Data',
    base: 'B',
    units: [
      { id: 'bit', name: 'Bit', symbol: 'b', factor: 0.125 },
      { id: 'B', name: 'Byte', symbol: 'B', factor: 1 },
      { id: 'KB', name: 'Kilobyte (1024)', symbol: 'KB', factor: 1024 },
      { id: 'MB', name: 'Megabyte (1024²)', symbol: 'MB', factor: 1024 ** 2 },
      { id: 'GB', name: 'Gigabyte (1024³)', symbol: 'GB', factor: 1024 ** 3 },
      { id: 'TB', name: 'Terabyte (1024⁴)', symbol: 'TB', factor: 1024 ** 4 },
      { id: 'PB', name: 'Petabyte (1024⁵)', symbol: 'PB', factor: 1024 ** 5 },
    ],
  },
};

export function convertUnitValue(categoryId, fromUnitId, toUnitId, value) {
  const cat = UNIT_CATEGORIES[categoryId];
  if (!cat) throw new Error(`Unknown unit category "${categoryId}"`);
  const fromUnit = cat.units.find((u) => u.id === fromUnitId);
  const toUnit = cat.units.find((u) => u.id === toUnitId);
  if (!fromUnit || !toUnit) throw new Error('Invalid unit selection');

  const num = Number(value);
  if (!Number.isFinite(num)) throw new Error('Invalid number');

  if (fromUnit.id === toUnit.id) return cleanFloat(num);

  const baseVal = fromUnit.toBase ? fromUnit.toBase(num) : num * fromUnit.factor;
  const outVal = toUnit.fromBase ? toUnit.fromBase(baseVal) : baseVal / toUnit.factor;
  return cleanFloat(outVal);
}

export function formatConvertedValue(num) {
  return formatNumber(num, 10);
}

export const NUMERAL_BASES = [
  { id: 'BIN', name: 'Binary', base: 2, symbol: 'BIN' },
  { id: 'OCT', name: 'Octal', base: 8, symbol: 'OCT' },
  { id: 'DEC', name: 'Decimal', base: 10, symbol: 'DEC' },
  { id: 'HEX', name: 'Hexadecimal', base: 16, symbol: 'HEX' },
];

const DIGIT_MAP = '0123456789ABCDEF';

export function convertNumeralBase(rawStr, fromBase, toBase) {
  const clean = String(rawStr ?? '').trim().toUpperCase();
  if (!clean || clean === '-') return '0';

  const negative = clean.startsWith('-');
  const digits = negative ? clean.slice(1) : clean;
  if (!digits) return '0';

  const validChars = new Set(DIGIT_MAP.slice(0, fromBase).split(''));
  let dec = 0n;
  const bigBase = BigInt(fromBase);

  for (const ch of digits) {
    if (!validChars.has(ch)) {
      throw new Error(`Invalid digit "${ch}" for base ${fromBase}`);
    }
    dec = dec * bigBase + BigInt(DIGIT_MAP.indexOf(ch));
  }

  const out = dec.toString(toBase).toUpperCase();
  return negative && dec !== 0n ? `-${out}` : out;
}

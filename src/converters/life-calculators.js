/**
 * Life & Quick Utility Calculators: BMI, Age, Date Difference, Discount, Percentage.
 */

import { cleanFloat } from '../engine/math-engine.js';

export function calculateBMI({ weightKg, heightCm }) {
  const w = Number(weightKg);
  const hCm = Number(heightCm);
  if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(hCm) || hCm <= 0) {
    throw new Error('Height and weight must be positive');
  }
  const hM = hCm / 100;
  const bmi = cleanFloat(w / (hM * hM));
  let category = 'Normal';
  let color = 'var(--success)';
  if (bmi < 18.5) {
    category = 'Underweight';
    color = 'var(--info)';
  } else if (bmi < 25) {
    category = 'Normal';
    color = 'var(--success)';
  } else if (bmi < 30) {
    category = 'Overweight';
    color = 'var(--warning)';
  } else {
    category = 'Obese';
    color = 'var(--danger)';
  }
  const minHealthyKg = cleanFloat(18.5 * hM * hM);
  const maxHealthyKg = cleanFloat(24.9 * hM * hM);
  return { bmi, category, color, minHealthyKg, maxHealthyKg };
}

export function calculateDateDiff(startDateStr, endDateStr) {
  const d1 = new Date(`${startDateStr}T00:00:00`);
  const d2 = new Date(`${endDateStr}T00:00:00`);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) {
    throw new Error('Invalid date');
  }

  const reversed = d2 < d1;
  const start = reversed ? d2 : d1;
  const end = reversed ? d1 : d2;

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    const prevMonthLastDay = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  const totalDays = Math.round((end.getTime() - start.getTime()) / 86400000);
  const totalWeeks = Math.floor(totalDays / 7);
  const remDays = totalDays % 7;
  const totalMonths = years * 12 + months;
  const totalHours = totalDays * 24;

  return { years, months, days, totalDays, totalWeeks, remDays, totalMonths, totalHours, reversed };
}

export function calculateAge(dobStr, targetDateStr) {
  const dob = new Date(`${dobStr}T00:00:00`);
  const target = new Date(`${targetDateStr}T00:00:00`);
  if (Number.isNaN(dob.getTime()) || Number.isNaN(target.getTime())) {
    throw new Error('Invalid date');
  }
  if (target < dob) {
    throw new Error('Target date must be on or after birth date');
  }

  const diff = calculateDateDiff(dobStr, targetDateStr);

  let nextBday = new Date(target.getFullYear(), dob.getMonth(), dob.getDate());
  if (nextBday <= target) {
    nextBday = new Date(target.getFullYear() + 1, dob.getMonth(), dob.getDate());
  }
  const daysToNextBirthday = Math.round((nextBday.getTime() - target.getTime()) / 86400000);
  const weekday = dob.toLocaleDateString('en-US', { weekday: 'long' });

  return { ...diff, daysToNextBirthday, birthWeekday: weekday };
}

export function calculateDiscount({ price, discountPct, taxPct = 0 }) {
  const p = Number(price);
  const d = Number(discountPct);
  const t = Number(taxPct);
  if (!Number.isFinite(p) || p < 0 || !Number.isFinite(d) || d < 0 || d > 100 || !Number.isFinite(t) || t < 0) {
    throw new Error('Enter valid price, discount (0-100%), and tax %');
  }
  const saved = cleanFloat(p * (d / 100));
  const afterDiscount = cleanFloat(p - saved);
  const taxAmount = cleanFloat(afterDiscount * (t / 100));
  const finalPrice = cleanFloat(afterDiscount + taxAmount);
  return { saved, afterDiscount, taxAmount, finalPrice };
}

export function calculatePercentage(mode, a, b) {
  const x = Number(a);
  const y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error('Enter valid numbers');
  }
  switch (mode) {
    case 'percentOf': // x% of y
      return { value: cleanFloat((x / 100) * y), label: `${x}% of ${y}` };
    case 'whatPercent': // x is what % of y
      if (y === 0) throw new Error("Can't divide by 0");
      return { value: cleanFloat((x / y) * 100), suffix: '%', label: `${x} of ${y}` };
    case 'percentChange': // % change from x to y
      if (x === 0) throw new Error("Base value can't be 0");
      return { value: cleanFloat(((y - x) / Math.abs(x)) * 100), suffix: '%', label: `Change from ${x} to ${y}` };
    default:
      throw new Error('Unknown percentage mode');
  }
}

export function calculateStockAverage(lots) {
  if (!Array.isArray(lots) || lots.length === 0) {
    throw new Error('Add at least one purchase entry');
  }
  let totalShares = 0;
  let totalInvested = 0;
  const breakdown = lots.map((lot, idx) => {
    const qty = Number(lot?.quantity);
    const price = Number(lot?.price);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
      throw new Error(`Enter positive quantity and non-negative price for Buy #${idx + 1}`);
    }
    const cost = cleanFloat(qty * price);
    totalShares += qty;
    totalInvested += qty * price;
    return { quantity: cleanFloat(qty), price: cleanFloat(price), cost };
  });

  return {
    totalShares: cleanFloat(totalShares),
    totalInvested: cleanFloat(totalInvested),
    averagePrice: cleanFloat(totalInvested / totalShares),
    breakdown,
  };
}

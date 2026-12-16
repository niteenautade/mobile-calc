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

export function solveTargetAverage({ totalShares, totalInvested, targetAverage, marketPrice }) {
  const Q = Number(totalShares);
  const C = Number(totalInvested);
  const T = Number(targetAverage);
  const M = Number(marketPrice);

  if (!Number.isFinite(Q) || Q <= 0 || !Number.isFinite(C) || C < 0 || !Number.isFinite(T) || T <= 0 || !Number.isFinite(M) || M <= 0) {
    throw new Error('Enter positive holdings, target average, and market price');
  }

  const currentAvg = C / Q;
  if (Math.abs(T - currentAvg) < 1e-9) {
    return {
      status: 'already',
      exactShares: 0,
      wholeShares: 0,
      additionalCost: 0,
      resultingAverage: cleanFloat(currentAvg),
    };
  }

  if (T < currentAvg && M >= T) {
    throw new Error('Market price must be lower than target average to average down');
  }
  if (T > currentAvg && M <= T) {
    throw new Error('Market price must be higher than target average to average up');
  }

  const exactShares = (C - T * Q) / (T - M);
  const wholeShares = Math.ceil(exactShares - 1e-9);
  const additionalCost = wholeShares * M;
  const resultingAverage = (C + additionalCost) / (Q + wholeShares);

  return {
    status: T < currentAvg ? 'down' : 'up',
    exactShares: cleanFloat(exactShares),
    wholeShares,
    additionalCost: cleanFloat(additionalCost),
    resultingAverage: cleanFloat(resultingAverage),
  };
}

export function calculatePositionSize({ capital, riskPct, entryPrice, stopLoss, targetPrice }) {
  const cap = Number(capital);
  const risk = Number(riskPct);
  const entry = Number(entryPrice);
  const sl = Number(stopLoss);
  const target = Number(targetPrice);

  if (
    !Number.isFinite(cap) ||
    cap <= 0 ||
    !Number.isFinite(risk) ||
    risk <= 0 ||
    risk > 100 ||
    !Number.isFinite(entry) ||
    entry <= 0 ||
    !Number.isFinite(sl) ||
    sl <= 0 ||
    !Number.isFinite(target) ||
    target <= 0
  ) {
    throw new Error('Enter positive capital, risk % (0-100), entry, stop-loss, and target');
  }
  if (entry === sl) {
    throw new Error('Stop-loss must differ from entry price');
  }

  const side = entry > sl ? 'Long' : 'Short';
  if (side === 'Long' && target <= entry) {
    throw new Error('Target price must be above entry for a Long trade');
  }
  if (side === 'Short' && target >= entry) {
    throw new Error('Target price must be below entry for a Short trade');
  }

  const riskPerShare = Math.abs(entry - sl);
  const rewardPerShare = Math.abs(target - entry);
  const maxRiskBudget = cap * (risk / 100);
  const quantity = Math.floor(maxRiskBudget / riskPerShare);
  const capitalRequired = quantity * entry;

  return {
    side,
    quantity,
    capitalRequired: cleanFloat(capitalRequired),
    capitalUsedPct: cleanFloat((capitalRequired / cap) * 100),
    maxRiskBudget: cleanFloat(maxRiskBudget),
    maxLoss: cleanFloat(quantity * riskPerShare),
    expectedProfit: cleanFloat(quantity * rewardPerShare),
    riskPerShare: cleanFloat(riskPerShare),
    rewardPerShare: cleanFloat(rewardPerShare),
    riskRewardRatio: cleanFloat(rewardPerShare / riskPerShare),
  };
}

export function calculateIndianBrokerage({
  mode = 'delivery',
  buyPrice,
  sellPrice,
  quantity,
  brokeragePct,
  maxPerOrder = 20,
  includeDp = true,
}) {
  const buy = Number(buyPrice);
  const sell = Number(sellPrice);
  const qty = Number(quantity);
  const capPerOrder = Number(maxPerOrder);

  if (
    (mode !== 'delivery' && mode !== 'intraday') ||
    !Number.isFinite(buy) ||
    buy <= 0 ||
    !Number.isFinite(sell) ||
    sell < 0 ||
    !Number.isFinite(qty) ||
    qty <= 0 ||
    !Number.isFinite(capPerOrder) ||
    capPerOrder < 0
  ) {
    throw new Error('Enter positive buy price, quantity, and valid sell price');
  }

  const brokPct =
    brokeragePct !== undefined && brokeragePct !== '' && brokeragePct !== null
      ? Number(brokeragePct)
      : mode === 'delivery'
        ? 0
        : 0.03;
  if (!Number.isFinite(brokPct) || brokPct < 0) {
    throw new Error('Brokerage % must be non-negative');
  }
  const brokRate = brokPct / 100;

  function computeForSell(sPrice) {
    const buyValue = buy * qty;
    const sellValue = sPrice * qty;
    const turnover = buyValue + sellValue;

    const buyBrok = brokRate > 0 ? Math.min(buyValue * brokRate, capPerOrder || Infinity) : 0;
    const sellBrok = brokRate > 0 ? Math.min(sellValue * brokRate, capPerOrder || Infinity) : 0;
    const brokerage = buyBrok + sellBrok;

    const stt = mode === 'delivery' ? turnover * 0.001 : sellValue * 0.00025;
    const exchangeTxn = turnover * 0.0000297;
    const sebiCharges = turnover * 0.000001;
    const stampDuty = mode === 'delivery' ? buyValue * 0.00015 : buyValue * 0.00003;
    const gst = (brokerage + exchangeTxn + sebiCharges) * 0.18;
    const dpCharge = mode === 'delivery' && includeDp ? 15.34 : 0;
    const totalCharges = brokerage + stt + exchangeTxn + sebiCharges + stampDuty + gst + dpCharge;
    const grossPnl = sellValue - buyValue;
    const netPnl = grossPnl - totalCharges;

    return {
      buyValue,
      sellValue,
      turnover,
      brokerage,
      stt,
      exchangeTxn,
      sebiCharges,
      stampDuty,
      gst,
      dpCharge,
      totalCharges,
      grossPnl,
      netPnl,
    };
  }

  const actual = computeForSell(sell);

  // Exact break-even sell price via monotonic binary search
  let lo = buy;
  let hi = Math.max(buy * 2, buy + 100);
  while (computeForSell(hi).netPnl < 0 && hi < buy * 1000) {
    hi *= 2;
  }
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (computeForSell(mid).netPnl >= 0) hi = mid;
    else lo = mid;
  }
  const breakEvenSellPrice = (lo + hi) / 2;

  return {
    mode,
    buyValue: cleanFloat(actual.buyValue),
    sellValue: cleanFloat(actual.sellValue),
    turnover: cleanFloat(actual.turnover),
    brokerage: cleanFloat(actual.brokerage),
    stt: cleanFloat(actual.stt),
    exchangeTxn: cleanFloat(actual.exchangeTxn),
    sebiCharges: cleanFloat(actual.sebiCharges),
    stampDuty: cleanFloat(actual.stampDuty),
    gst: cleanFloat(actual.gst),
    dpCharge: cleanFloat(actual.dpCharge),
    totalCharges: cleanFloat(actual.totalCharges),
    grossPnl: cleanFloat(actual.grossPnl),
    netPnl: cleanFloat(actual.netPnl),
    breakEvenSellPrice: cleanFloat(breakEvenSellPrice),
    pointsToBreakEven: cleanFloat(breakEvenSellPrice - buy),
  };
}

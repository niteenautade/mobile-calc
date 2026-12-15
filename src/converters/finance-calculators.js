/**
 * Finance & Life Calculators: Loan/EMI, Mortgage, Investment (SIP/Lump Sum), GST/Tax, Tip/Split.
 */

import { cleanFloat } from '../engine/math-engine.js';

export function calculateLoan({ principal, annualRate, months }) {
  const P = Number(principal);
  const rate = Number(annualRate);
  const n = Math.round(Number(months));

  if (!Number.isFinite(P) || P <= 0 || !Number.isFinite(rate) || rate < 0 || !Number.isFinite(n) || n <= 0) {
    throw new Error('Enter positive principal, tenure, and non-negative rate');
  }

  const r = rate / 12 / 100;
  let emi;
  if (r === 0) {
    emi = P / n;
  } else {
    const pow = Math.pow(1 + r, n);
    emi = (P * r * pow) / (pow - 1);
  }

  const totalPayment = emi * n;
  const totalInterest = totalPayment - P;

  return {
    emi: cleanFloat(emi),
    totalPayment: cleanFloat(totalPayment),
    totalInterest: cleanFloat(totalInterest),
    principal: cleanFloat(P),
    interestSharePct: cleanFloat((totalInterest / totalPayment) * 100),
  };
}

export function calculateMortgage({ homePrice, downPayment, annualRate, years }) {
  const price = Number(homePrice);
  const down = Number(downPayment);
  const rate = Number(annualRate);
  const yrs = Number(years);

  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(down) || down < 0 || down >= price) {
    throw new Error('Down payment must be between 0 and home price');
  }
  const loanAmount = price - down;
  const loan = calculateLoan({ principal: loanAmount, annualRate: rate, months: yrs * 12 });
  return { ...loan, loanAmount: cleanFloat(loanAmount), downPayment: cleanFloat(down) };
}

export function calculateInvestment({ mode, amount, annualReturn, years }) {
  const A = Number(amount);
  const rAnnual = Number(annualReturn);
  const yrs = Number(years);

  if (!Number.isFinite(A) || A <= 0 || !Number.isFinite(rAnnual) || rAnnual < 0 || !Number.isFinite(yrs) || yrs <= 0) {
    throw new Error('Enter positive amount, duration, and non-negative return %');
  }

  const months = Math.round(yrs * 12);
  const rMonthly = rAnnual / 12 / 100;

  let invested;
  let futureValue;

  if (mode === 'sip') {
    invested = A * months;
    if (rMonthly === 0) {
      futureValue = invested;
    } else {
      futureValue = A * (((Math.pow(1 + rMonthly, months) - 1) / rMonthly) * (1 + rMonthly));
    }
  } else {
    // Lump sum compounded monthly
    invested = A;
    futureValue = A * Math.pow(1 + rMonthly, months);
  }

  const estReturns = futureValue - invested;
  return {
    invested: cleanFloat(invested),
    estReturns: cleanFloat(estReturns),
    futureValue: cleanFloat(futureValue),
    returnsSharePct: futureValue > 0 ? cleanFloat((estReturns / futureValue) * 100) : 0,
    absoluteReturnPct: invested > 0 ? cleanFloat((estReturns / invested) * 100) : 0,
  };
}

export function calculateSIP({
  monthlyAmount,
  annualReturn,
  years,
  stepUpValue,
  stepUpType = 'percent',
  stepUpPct = 0,
  initialLumpSum = 0,
}) {
  const initial = Number(initialLumpSum);
  const baseMonthly = Number(monthlyAmount);
  const rAnnual = Number(annualReturn);
  const yrs = Number(years);
  const stepUp = Number(stepUpValue !== undefined ? stepUpValue : stepUpPct);

  if (
    !Number.isFinite(initial) ||
    initial < 0 ||
    !Number.isFinite(baseMonthly) ||
    baseMonthly < 0 ||
    (initial === 0 && baseMonthly === 0) ||
    !Number.isFinite(rAnnual) ||
    rAnnual < 0 ||
    !Number.isFinite(yrs) ||
    yrs <= 0 ||
    !Number.isFinite(stepUp) ||
    stepUp < 0 ||
    (stepUpType !== 'percent' && stepUpType !== 'amount')
  ) {
    throw new Error('Enter valid lump sum / monthly SIP, duration, and non-negative return & step-up');
  }

  const months = Math.round(yrs * 12);
  const rMonthly = rAnnual / 12 / 100;
  let invested = initial;
  let futureValue = initial;

  for (let m = 0; m < months; m++) {
    const yearIndex = Math.floor(m / 12);
    const contribution =
      stepUpType === 'amount'
        ? baseMonthly + stepUp * yearIndex
        : baseMonthly * Math.pow(1 + stepUp / 100, yearIndex);
    invested += contribution;
    futureValue = (futureValue + contribution) * (1 + rMonthly);
  }

  const estReturns = futureValue - invested;
  return {
    invested: cleanFloat(invested),
    estReturns: cleanFloat(estReturns),
    futureValue: cleanFloat(futureValue),
    returnsSharePct: futureValue > 0 ? cleanFloat((estReturns / futureValue) * 100) : 0,
    absoluteReturnPct: invested > 0 ? cleanFloat((estReturns / invested) * 100) : 0,
  };
}

export function calculateSWP({ principal, monthlyWithdrawal, annualReturn, years, compounding = 'cagr' }) {
  const P = Number(principal);
  const W = Number(monthlyWithdrawal);
  const rAnnual = Number(annualReturn);
  const yrs = Number(years);

  if (
    !Number.isFinite(P) ||
    P <= 0 ||
    !Number.isFinite(W) ||
    W <= 0 ||
    !Number.isFinite(rAnnual) ||
    rAnnual < 0 ||
    !Number.isFinite(yrs) ||
    yrs <= 0 ||
    (compounding !== 'cagr' && compounding !== 'nominal')
  ) {
    throw new Error('Enter positive investment, withdrawal, duration, and non-negative return %');
  }

  const months = Math.round(yrs * 12);
  const rMonthly = compounding === 'nominal' ? rAnnual / 12 / 100 : Math.pow(1 + rAnnual / 100, 1 / 12) - 1;
  let balance = P;
  let totalWithdrawn = 0;
  let depletedAfterMonths = null;

  for (let m = 1; m <= months; m++) {
    balance = balance * (1 + rMonthly);
    if (balance <= W) {
      totalWithdrawn += balance;
      balance = 0;
      depletedAfterMonths = m;
      break;
    }
    balance -= W;
    totalWithdrawn += W;
  }

  const totalGain = totalWithdrawn + balance - P;
  return {
    principal: cleanFloat(P),
    totalWithdrawn: cleanFloat(totalWithdrawn),
    finalValue: cleanFloat(balance),
    totalGain: cleanFloat(totalGain),
    depletedAfterMonths,
    months,
  };
}

export function calculateGST({ amount, ratePct, inclusive = false }) {
  const amt = Number(amount);
  const rate = Number(ratePct);
  if (!Number.isFinite(amt) || amt < 0 || !Number.isFinite(rate) || rate < 0) {
    throw new Error('Enter non-negative amount and tax %');
  }

  let netAmount;
  let taxAmount;
  let totalAmount;

  if (inclusive) {
    totalAmount = amt;
    netAmount = amt / (1 + rate / 100);
    taxAmount = totalAmount - netAmount;
  } else {
    netAmount = amt;
    taxAmount = amt * (rate / 100);
    totalAmount = netAmount + taxAmount;
  }

  return {
    netAmount: cleanFloat(netAmount),
    taxAmount: cleanFloat(taxAmount),
    cgst: cleanFloat(taxAmount / 2),
    sgst: cleanFloat(taxAmount / 2),
    totalAmount: cleanFloat(totalAmount),
  };
}

export function calculateSplitBill({ billAmount, tipPct, people }) {
  const bill = Number(billAmount);
  const tip = Number(tipPct);
  const count = Math.round(Number(people));
  if (!Number.isFinite(bill) || bill < 0 || !Number.isFinite(tip) || tip < 0 || !Number.isFinite(count) || count <= 0) {
    throw new Error('Enter valid bill, tip %, and at least 1 person');
  }

  const tipAmount = bill * (tip / 100);
  const totalAmount = bill + tipAmount;
  const perPerson = totalAmount / count;
  const tipPerPerson = tipAmount / count;

  return {
    tipAmount: cleanFloat(tipAmount),
    totalAmount: cleanFloat(totalAmount),
    perPerson: cleanFloat(perPerson),
    tipPerPerson: cleanFloat(tipPerPerson),
  };
}

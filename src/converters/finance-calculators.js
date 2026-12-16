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

export function calculateSWP({
  principal,
  monthlyWithdrawal,
  annualReturn,
  years,
  compounding = 'cagr',
  withdrawalChangeValue = 0,
  withdrawalChangeType = 'percent',
}) {
  const P = Number(principal);
  const W = Number(monthlyWithdrawal);
  const rAnnual = Number(annualReturn);
  const yrs = Number(years);
  const changeVal = Number(withdrawalChangeValue);

  if (
    !Number.isFinite(P) ||
    P <= 0 ||
    !Number.isFinite(W) ||
    W <= 0 ||
    !Number.isFinite(rAnnual) ||
    rAnnual < 0 ||
    !Number.isFinite(yrs) ||
    yrs <= 0 ||
    (compounding !== 'cagr' && compounding !== 'nominal') ||
    !Number.isFinite(changeVal) ||
    (withdrawalChangeType !== 'percent' && withdrawalChangeType !== 'amount')
  ) {
    throw new Error('Enter positive investment, withdrawal, duration, and valid return & annual change');
  }
  if (withdrawalChangeType === 'percent' && changeVal < -100) {
    throw new Error('Percentage decrease cannot exceed 100%');
  }

  const months = Math.round(yrs * 12);
  const rMonthly = compounding === 'nominal' ? rAnnual / 12 / 100 : Math.pow(1 + rAnnual / 100, 1 / 12) - 1;
  let balance = P;
  let totalWithdrawn = 0;
  let depletedAfterMonths = null;
  const monthlySchedule = [];
  const yearlySchedule = [];
  let curYear = null;

  for (let m = 1; m <= months; m++) {
    const yearIndex = Math.floor((m - 1) / 12);
    if ((m - 1) % 12 === 0) {
      curYear = {
        period: yearIndex + 1,
        opening: balance,
        interest: 0,
        withdrawn: 0,
        closing: balance,
      };
    }

    const rawW =
      withdrawalChangeType === 'amount'
        ? W + changeVal * yearIndex
        : W * Math.pow(1 + changeVal / 100, yearIndex);
    const monthlyW = Math.max(0, rawW);

    const opening = balance;
    const interest = opening * rMonthly;
    const grown = opening + interest;

    if (monthlyW > 0 && grown <= monthlyW) {
      const withdrawn = grown;
      balance = 0;
      totalWithdrawn += withdrawn;
      depletedAfterMonths = m;

      monthlySchedule.push({
        period: m,
        opening: cleanFloat(opening),
        interest: cleanFloat(interest),
        withdrawn: cleanFloat(withdrawn),
        closing: 0,
      });

      curYear.interest += interest;
      curYear.withdrawn += withdrawn;
      yearlySchedule.push({
        period: curYear.period,
        opening: cleanFloat(curYear.opening),
        interest: cleanFloat(curYear.interest),
        withdrawn: cleanFloat(curYear.withdrawn),
        closing: 0,
      });
      break;
    }

    balance = grown - monthlyW;
    totalWithdrawn += monthlyW;

    monthlySchedule.push({
      period: m,
      opening: cleanFloat(opening),
      interest: cleanFloat(interest),
      withdrawn: cleanFloat(monthlyW),
      closing: cleanFloat(balance),
    });

    curYear.interest += interest;
    curYear.withdrawn += monthlyW;

    if (m % 12 === 0 || m === months) {
      yearlySchedule.push({
        period: curYear.period,
        opening: cleanFloat(curYear.opening),
        interest: cleanFloat(curYear.interest),
        withdrawn: cleanFloat(curYear.withdrawn),
        closing: cleanFloat(balance),
      });
    }
  }

  const totalGain = totalWithdrawn + balance - P;
  return {
    principal: cleanFloat(P),
    totalWithdrawn: cleanFloat(totalWithdrawn),
    finalValue: cleanFloat(balance),
    totalGain: cleanFloat(totalGain),
    depletedAfterMonths,
    months,
    monthlySchedule,
    yearlySchedule,
  };
}

export function calculateFIRECorpus({
  monthlyExpense,
  yearsToGoal = 0,
  retirementYears = 30,
  annualReturn = 12,
  inflationPct = 6,
}) {
  const expense = Number(monthlyExpense);
  const goalYrs = Number(yearsToGoal);
  const retYrs = Number(retirementYears);
  const rAnnual = Number(annualReturn);
  const infAnnual = Number(inflationPct);

  if (
    !Number.isFinite(expense) ||
    expense <= 0 ||
    !Number.isFinite(goalYrs) ||
    goalYrs < 0 ||
    !Number.isFinite(retYrs) ||
    retYrs <= 0 ||
    !Number.isFinite(rAnnual) ||
    rAnnual < 0 ||
    !Number.isFinite(infAnnual) ||
    infAnnual < 0
  ) {
    throw new Error('Enter positive expense & retirement duration, and non-negative years, return, & inflation');
  }

  const infRate = infAnnual / 100;
  const rMonthly = Math.pow(1 + rAnnual / 100, 1 / 12) - 1;
  const monthlyExpenseAtGoal = expense * Math.pow(1 + infRate, goalYrs);

  const retMonths = Math.round(retYrs * 12);
  let requiredCorpus = 0;
  let totalWithdrawn = 0;
  let discountFactor = 1;

  // Present value at goal start of inflation-adjusted monthly withdrawals (matches SWP yearly step-up)
  for (let m = 1; m <= retMonths; m++) {
    const yearIndex = Math.floor((m - 1) / 12);
    const wm = monthlyExpenseAtGoal * Math.pow(1 + infRate, yearIndex);
    discountFactor *= 1 + rMonthly;
    requiredCorpus += wm / discountFactor;
    totalWithdrawn += wm;
  }

  let monthlySipNeeded = 0;
  const goalMonths = Math.round(goalYrs * 12);
  if (goalMonths > 0) {
    if (rMonthly === 0) {
      monthlySipNeeded = requiredCorpus / goalMonths;
    } else {
      monthlySipNeeded = requiredCorpus / (((Math.pow(1 + rMonthly, goalMonths) - 1) / rMonthly) * (1 + rMonthly));
    }
  }

  return {
    requiredCorpus: cleanFloat(requiredCorpus),
    monthlyExpenseAtGoal: cleanFloat(monthlyExpenseAtGoal),
    monthlySipNeeded: cleanFloat(monthlySipNeeded),
    totalWithdrawn: cleanFloat(totalWithdrawn),
    classic25xToday: cleanFloat(expense * 12 * 25),
    goalMonths,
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

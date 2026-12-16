import {
  evaluateExpression,
  evaluateLivePreview,
  formatCurrency,
  formatIndianInput,
  formatMaxDecimals,
  formatNumber,
  numberToIndianWords,
  sanitizeDecimalInput,
} from '../src/engine/math-engine.js';
import { evaluateMultiFormula, evaluateUnitPair, validateFormulaDefinition } from '../src/engine/formula-engine.js';
import { convertNumeralBase, convertUnitValue } from '../src/converters/unit-definitions.js';
import {
  DEFAULT_USD_RATES,
  convertCurrency,
  getCurrencySymbol,
  loadDefaultCurrency,
  saveDefaultCurrency,
} from '../src/converters/currency.js';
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
} from '../src/converters/life-calculators.js';
import { loadPinnedIds, partitionPinnedTiles, togglePinnedId } from '../src/ui/dom-helpers.js';
import { buildSWPChartModel, formatCompactIndian, renderSWPChartHTML } from '../src/ui/swp-chart.js';
import {
  calculateFIRECorpus,
  calculateGST,
  calculateInvestment,
  calculateLoan,
  calculateMortgage,
  calculateSIP,
  calculateSplitBill,
  calculateSWP,
} from '../src/converters/finance-calculators.js';
import {
  DEFAULT_FORMULAS,
  deleteFormula,
  exportFormulasJSON,
  importFormulasJSON,
  loadFormulas,
  reorderArray,
  upsertFormula,
} from '../src/formulas/custom-store.js';

let passed = 0;
let failed = 0;

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    failed++;
    print(`FAIL: ${label}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`);
  } else {
    passed++;
  }
}

function assertApprox(actual, expected, eps, label) {
  if (typeof actual !== 'number' || Number.isNaN(actual) || Math.abs(actual - expected) > eps) {
    failed++;
    print(`FAIL: ${label}\n  expected: ~${expected} (±${eps})\n  actual:   ${actual}`);
  } else {
    passed++;
  }
}

function assertThrows(fn, expectedSubstr, label) {
  let threw = false;
  try {
    fn();
  } catch (err) {
    threw = true;
    if (expectedSubstr && !String(err.message).includes(expectedSubstr)) {
      failed++;
      print(`FAIL: ${label}\n  expected error containing "${expectedSubstr}", got "${err.message}"`);
      return;
    }
    passed++;
  }
  if (!threw) {
    failed++;
    print(`FAIL: ${label}\n  expected function to throw`);
  }
}

// 1. Math Engine Tests
assertEqual(evaluateExpression('2 + 3 × 4').value, 14, 'operator precedence');
assertEqual(evaluateExpression('(2 + 3) × 4').value, 20, 'parentheses');
assertEqual(evaluateExpression('2^3^2').value, 512, 'right-associative power');
assertEqual(evaluateExpression('2^-2').value, 0.25, 'negative exponent');
assertEqual(evaluateExpression('0.1 + 0.2').value, 0.3, 'IEEE-754 float cleanup');
assertEqual(evaluateExpression('2(3+4)').value, 14, 'implicit multiplication with parens');
assertApprox(evaluateExpression('2π').value, Math.PI * 2, 1e-10, 'implicit multiplication with pi');
assertEqual(evaluateExpression('5!').value, 120, 'factorial 5!');
assertEqual(evaluateExpression('0!').value, 1, 'factorial 0!');

// MIUI Percent Tests
assertEqual(evaluateExpression('50%').value, 0.5, 'standalone percent');
assertEqual(evaluateExpression('100 + 10%').value, 110, 'MIUI add percent');
assertEqual(evaluateExpression('100 − 20%').value, 80, 'MIUI subtract percent');
assertEqual(evaluateExpression('200 × 15%').value, 30, 'MIUI multiply percent');
assertEqual(evaluateExpression('200 ÷ 50%').value, 400, 'MIUI divide percent');
assertEqual(evaluateExpression('100 + 10% + 5%').value, 115.5, 'MIUI chained percents');

// Scientific Trig & Logs
assertApprox(evaluateExpression('sin(30)', { angleMode: 'deg' }).value, 0.5, 1e-10, 'sin(30 deg)');
assertEqual(evaluateExpression('sin(180)', { angleMode: 'deg' }).value, 0, 'sin(180 deg) -> 0');
assertApprox(evaluateExpression('asin(0.5)', { angleMode: 'deg' }).value, 30, 1e-10, 'asin(0.5 deg)');
assertApprox(evaluateExpression('sin(π÷6)', { angleMode: 'rad' }).value, 0.5, 1e-10, 'sin(pi/6 rad)');
assertEqual(evaluateExpression('lg(1000)').value, 3, 'lg(1000)');
assertEqual(evaluateExpression('ln(e)').value, 1, 'ln(e)');
assertEqual(evaluateExpression('2sin(30)', { angleMode: 'deg' }).value, 1, 'implicit mult before function');
assertEqual(evaluateLivePreview('12 + 3 +').value, 15, 'live preview strips trailing operator');

// Math Error & Security Tests
assertThrows(() => evaluateExpression('5 ÷ 0'), "Can't divide by 0", 'division by zero');
assertThrows(() => evaluateExpression('tan(90)', { angleMode: 'deg' }), 'Domain error', 'tan(90 deg) domain error');
assertThrows(() => evaluateExpression('√(-4)'), 'Domain error', 'sqrt(-4) domain error');
assertThrows(() => evaluateExpression('(-1)!'), 'Domain error', 'negative factorial');
assertThrows(() => evaluateExpression('(() => 1)()'), null, 'reject JS arrow function injection');
assertThrows(() => evaluateExpression('globalThis'), 'Unknown variable', 'reject global object access');

// 2. Programmable Formula Engine & Store Tests
const ohms = DEFAULT_FORMULAS.find((f) => f.id === 'preset_ohms_law');
const ohmsOut = evaluateMultiFormula(ohms, { I: 3, R: 10 });
assertEqual(ohmsOut.ok, true, "Ohm's Law evaluates");
assertEqual(ohmsOut.results[0].value, 30, "Ohm's Law V = 30");
assertEqual(ohmsOut.results[1].value, 90, "Ohm's Law chained P = 90");

const stockPreset = DEFAULT_FORMULAS.find((f) => f.id === 'preset_stock_target');
const stockOut = evaluateMultiFormula(stockPreset, { x: 100 });
assertEqual(stockOut.ok, true, 'Stock Target preset evaluates');
assertEqual(stockOut.results.length, 6, 'Stock Target preset has 6 formulas');
assertEqual(stockOut.results[0].value, 103.14, 'Stock Target x*1.0314');
assertEqual(stockOut.results[1].value, 103.5, 'Stock Target x*1.035');
assertEqual(stockOut.results[2].value, 104, 'Stock Target x*1.04');
assertEqual(stockOut.results[3].value, 104.71, 'Stock Target x*1.0471');
assertEqual(stockOut.results[4].value, 105, 'Stock Target x*1.05');
assertEqual(stockOut.results[5].value, 106.28, 'Stock Target x*1.0628');

const fuel = DEFAULT_FORMULAS.find((f) => f.id === 'preset_fuel_efficiency');
const mpg = evaluateUnitPair(fuel, 'AtoB', 10);
assertApprox(mpg.value, 23.521458, 1e-6, '2-way unit pair A->B');
const kmL = evaluateUnitPair(fuel, 'BtoA', mpg.value);
assertApprox(kmL.value, 10, 1e-6, '2-way unit pair round-trip B->A');

assertEqual(
  validateFormulaDefinition({
    mode: 'multi',
    name: 'Bad Var',
    inputs: [{ key: 'sin', label: 'Sin' }],
    outputs: [{ label: 'Out', expr: 'sin * 2' }],
  }).valid,
  false,
  'reject reserved function name as variable'
);

assertEqual(
  validateFormulaDefinition({
    mode: 'multi',
    name: 'Missing Var',
    inputs: [{ key: 'a', label: 'A' }],
    outputs: [{ label: 'Out', expr: 'a + b' }],
  }).valid,
  false,
  'reject undefined variable in formula'
);

// Store CRUD + JSON import/export with mock storage
const memStore = new Map();
const mockStorage = {
  getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
  setItem: (k, v) => memStore.set(k, v),
};
let formulas = loadFormulas(mockStorage);
assertEqual(formulas.length, DEFAULT_FORMULAS.length, 'load default formulas');
const added = upsertFormula(formulas, {
  mode: 'multi',
  name: 'Kinetic Energy',
  inputs: [
    { key: 'm', label: 'Mass', defaultValue: 2 },
    { key: 'v', label: 'Velocity', defaultValue: 3 },
  ],
  outputs: [{ key: 'KE', label: 'Energy', expr: '0.5 * m * v^2' }],
});
assertEqual(added.ok, true, 'add valid custom formula');
assertEqual(evaluateMultiFormula(added.formula, { m: 4, v: 5 }).results[0].value, 50, 'evaluate added formula');
const jsonExport = exportFormulasJSON(added.formulas);
const imported = importFormulasJSON(jsonExport, []);
assertEqual(imported.ok, true, 're-import exported JSON');
assertEqual(imported.importedCount, added.formulas.length, 'imported count matches');
assertEqual(importFormulasJSON('{bad json', formulas).ok, false, 'reject invalid JSON import');
assertEqual(deleteFormula(added.formulas, added.formula.id).length, formulas.length, 'delete custom formula');
assertEqual(reorderArray(['a', 'b', 'c'], 0, 2).join(','), 'b,c,a', 'reorderArray moves item forward');
assertEqual(reorderArray(['a', 'b', 'c'], 2, 0).join(','), 'c,a,b', 'reorderArray moves item backward');
assertEqual(reorderArray(['a', 'b', 'c'], 0, 99).join(','), 'a,b,c', 'reorderArray ignores out-of-bounds');

// 3. Unit & Numeral Converters
assertApprox(convertUnitValue('length', 'km', 'm', 2.5), 2500, 1e-9, '2.5 km -> m');
assertApprox(convertUnitValue('temperature', 'C', 'F', 0), 32, 1e-9, '0 C -> 32 F');
assertApprox(convertUnitValue('temperature', 'C', 'F', -40), -40, 1e-9, '-40 C -> -40 F');
assertApprox(convertUnitValue('temperature', 'C', 'K', 100), 373.15, 1e-9, '100 C -> 373.15 K');
assertEqual(convertUnitValue('data', 'GB', 'MB', 2), 2048, '2 GB -> 2048 MB');
assertEqual(convertNumeralBase('255', 10, 16), 'FF', 'DEC 255 -> HEX FF');
assertEqual(convertNumeralBase('FF', 16, 2), '11111111', 'HEX FF -> BIN 11111111');
assertEqual(convertNumeralBase('377', 8, 10), '255', 'OCT 377 -> DEC 255');
assertThrows(() => convertNumeralBase('102', 2, 10), 'Invalid digit', 'reject invalid binary digit');

// 4. Currency, Life & Finance
assertApprox(convertCurrency(100, 'USD', 'INR', DEFAULT_USD_RATES), 8450, 1e-6, 'USD -> INR offline rate');
assertApprox(calculateBMI({ weightKg: 70, heightCm: 175 }).bmi, 22.8571428571, 1e-4, 'BMI calculation');
assertEqual(calculateBMI({ weightKg: 70, heightCm: 175 }).category, 'Normal', 'BMI category');
assertEqual(calculateDateDiff('2026-01-01', '2026-01-31').totalDays, 30, 'date difference days');
assertEqual(calculateAge('2000-02-29', '2026-02-28').years, 25, 'age before leap-day anniversary');
assertEqual(calculateDiscount({ price: 1000, discountPct: 20, taxPct: 10 }).finalPrice, 880, 'discount + tax');
assertEqual(calculatePercentage('percentOf', 15, 200).value, 30, '15% of 200');
assertEqual(calculatePercentage('whatPercent', 50, 200).value, 25, '50 is 25% of 200');
assertEqual(calculatePercentage('percentChange', 100, 125).value, 25, '100 -> 125 is +25%');

const stockAvg = calculateStockAverage([
  { quantity: 100, price: 200 },
  { quantity: 50, price: 150 },
]);
assertEqual(stockAvg.totalShares, 150, 'stock avg total shares');
assertEqual(stockAvg.totalInvested, 27500, 'stock avg total invested');
assertApprox(stockAvg.averagePrice, 183.333333333, 1e-6, 'stock avg weighted price');
assertThrows(() => calculateStockAverage([]), 'at least one purchase', 'stock avg rejects empty list');
assertThrows(
  () => calculateStockAverage([{ quantity: 0, price: 100 }]),
  'positive quantity',
  'stock avg rejects zero quantity'
);
const targetSolve = solveTargetAverage({
  totalShares: 100,
  totalInvested: 18375,
  targetAverage: 165,
  marketPrice: 140,
});
assertEqual(targetSolve.wholeShares, 75, 'target average solver buys 75 shares');
assertEqual(targetSolve.resultingAverage, 165, 'target average solver achieves 165 average');
assertThrows(
  () => solveTargetAverage({ totalShares: 100, totalInvested: 20000, targetAverage: 165, marketPrice: 170 }),
  'lower than target average',
  'target average solver rejects market price >= target when averaging down'
);

const posLong = calculatePositionSize({ capital: 100000, riskPct: 1, entryPrice: 500, stopLoss: 480, targetPrice: 550 });
assertEqual(posLong.side, 'Long', 'position size detects Long');
assertEqual(posLong.quantity, 50, 'position size quantity = 1000 / 20 = 50');
assertEqual(posLong.riskRewardRatio, 2.5, 'position size R:R = 1:2.5');
assertEqual(posLong.capitalRequired, 25000, 'position size capital needed');
const posShort = calculatePositionSize({ capital: 100000, riskPct: 2, entryPrice: 400, stopLoss: 420, targetPrice: 340 });
assertEqual(posShort.side, 'Short', 'position size detects Short');
assertEqual(posShort.quantity, 100, 'short position size quantity');
assertEqual(posShort.riskRewardRatio, 3, 'short position R:R = 1:3');

const brokDel = calculateIndianBrokerage({ mode: 'delivery', buyPrice: 500, sellPrice: 525, quantity: 100, includeDp: true });
assertEqual(brokDel.brokerage, 0, 'delivery brokerage is 0');
assertEqual(brokDel.dpCharge, 15.34, 'delivery includes 15.34 DP charge');
const brokBreakEvenCheck = calculateIndianBrokerage({
  mode: 'delivery',
  buyPrice: 500,
  sellPrice: brokDel.breakEvenSellPrice,
  quantity: 100,
  includeDp: true,
});
assertApprox(brokBreakEvenCheck.netPnl, 0, 0.05, 'delivery break-even sell yields ~0 net P&L');
const brokIntra = calculateIndianBrokerage({ mode: 'intraday', buyPrice: 500, sellPrice: 510, quantity: 200 });
assertEqual(brokIntra.brokerage, 40, 'intraday brokerage capped at 20 + 20 = 40');
assertEqual(brokIntra.dpCharge, 0, 'intraday has 0 DP charge');
const intraBreakEven = calculateIndianBrokerage({
  mode: 'intraday',
  buyPrice: 500,
  sellPrice: brokIntra.breakEvenSellPrice,
  quantity: 200,
});
assertApprox(intraBreakEven.netPnl, 0, 0.05, 'intraday break-even sell yields ~0 net P&L');

// Verify one-time preset seeding migration for existing saved user formulas
const legacyStoreMap = new Map([
  ['miui_calc_custom_formulas_v1', JSON.stringify([ohms])],
]);
const legacyStorage = {
  getItem: (k) => (legacyStoreMap.has(k) ? legacyStoreMap.get(k) : null),
  setItem: (k, v) => legacyStoreMap.set(k, v),
};
const migrated = loadFormulas(legacyStorage);
assertEqual(migrated.some((f) => f.id === 'preset_stock_target'), true, 'migrates Stock Target preset into existing storage');
const afterDelete = deleteFormula(migrated, 'preset_stock_target');
legacyStorage.setItem('miui_calc_custom_formulas_v1', JSON.stringify(afterDelete));
assertEqual(loadFormulas(legacyStorage).some((f) => f.id === 'preset_stock_target'), false, 'does not resurrect deleted preset');

const loan = calculateLoan({ principal: 100000, annualRate: 12, months: 12 });
assertApprox(loan.emi, 8884.878868, 1e-3, 'loan EMI');
const mort = calculateMortgage({ homePrice: 500000, downPayment: 100000, annualRate: 6, years: 30 });
assertEqual(mort.loanAmount, 400000, 'mortgage loan principal');
const sip = calculateInvestment({ mode: 'sip', amount: 1000, annualReturn: 12, years: 1 });
assertApprox(sip.invested, 12000, 1e-6, 'SIP invested');
assertApprox(sip.futureValue, 12809.328, 1e-2, 'SIP future value');
const sipStepUp = calculateSIP({ monthlyAmount: 1000, annualReturn: 12, years: 2, stepUpPct: 10 });
assertEqual(sipStepUp.invested, 25200, 'Step-up SIP 2yr invested');
assertEqual(sipStepUp.futureValue > 25200, true, 'Step-up SIP earns positive returns');
const sipStepUpAmt = calculateSIP({ monthlyAmount: 1000, annualReturn: 12, years: 2, stepUpValue: 500, stepUpType: 'amount' });
assertEqual(sipStepUpAmt.invested, 30000, 'Amount step-up SIP 2yr invested');
assertEqual(sipStepUpAmt.futureValue > 30000, true, 'Amount step-up SIP earns positive returns');
const sipWithLumpSum = calculateSIP({ monthlyAmount: 1000, initialLumpSum: 50000, annualReturn: 12, years: 1 });
assertEqual(sipWithLumpSum.invested, 62000, 'SIP + Initial Lump Sum invested');
assertApprox(sipWithLumpSum.futureValue, 50000 * Math.pow(1.01, 12) + 12809.328, 1e-1, 'SIP + Initial Lump Sum future value');
assertApprox(sipWithLumpSum.absoluteReturnPct, (sipWithLumpSum.estReturns / 62000) * 100, 1e-6, 'SIP absolute return %');
const swpSustained = calculateSWP({ principal: 1000000, monthlyWithdrawal: 5000, annualReturn: 12, years: 5 });
assertEqual(swpSustained.depletedAfterMonths, null, 'SWP corpus sustains 5 years');
assertApprox(swpSustained.totalWithdrawn, 300000, 1e-6, 'SWP total withdrawn');
assertEqual(swpSustained.finalValue > 1000000, true, 'SWP corpus grows when return > withdrawal');
const swpDepleted = calculateSWP({ principal: 10000, monthlyWithdrawal: 3000, annualReturn: 0, years: 2 });
assertEqual(swpDepleted.finalValue, 0, 'SWP depleted final value is 0');
assertEqual(swpDepleted.depletedAfterMonths, 4, 'SWP depletes in month 4');
assertEqual(swpDepleted.totalWithdrawn, 10000, 'SWP depleted total withdrawn equals principal');
assertEqual(swpDepleted.monthlySchedule.length, 4, 'SWP depleted monthly schedule stops at month 4');
assertEqual(swpDepleted.yearlySchedule.length, 1, 'SWP depleted yearly schedule has 1 partial year');
assertEqual(swpDepleted.yearlySchedule[0].closing, 0, 'SWP depleted yearly closing is 0');
const swpCagrDefault = calculateSWP({ principal: 10000000, monthlyWithdrawal: 50000, annualReturn: 12, years: 50 });
assertApprox(swpCagrDefault.finalValue, 1372430610.26, 1, 'SWP default 1Cr/50k/12%/50y effective CAGR');
assertEqual(swpCagrDefault.yearlySchedule.length, 50, 'SWP 50y yearly schedule has 50 rows');
assertEqual(swpCagrDefault.monthlySchedule.length, 600, 'SWP 50y monthly schedule has 600 rows');
assertEqual(swpCagrDefault.yearlySchedule[49].closing, swpCagrDefault.finalValue, 'SWP yearly final closing matches finalValue');
const fireZero = calculateFIRECorpus({
  monthlyExpense: 50000,
  yearsToGoal: 0,
  retirementYears: 10,
  annualReturn: 0,
  inflationPct: 0,
});
assertEqual(fireZero.requiredCorpus, 6000000, 'FIRE 0% return/inflation exact sum');
assertEqual(fireZero.monthlySipNeeded, 0, 'FIRE with 0 years to goal needs 0 monthly SIP');
const fireTest = calculateFIRECorpus({
  monthlyExpense: 50000,
  yearsToGoal: 10,
  retirementYears: 30,
  annualReturn: 12,
  inflationPct: 6,
});
assertEqual(fireTest.requiredCorpus > 0 && fireTest.monthlySipNeeded > 0, true, 'FIRE computes positive corpus & SIP');
const fireSwpVerify = calculateSWP({
  principal: fireTest.requiredCorpus,
  monthlyWithdrawal: fireTest.monthlyExpenseAtGoal,
  annualReturn: 12,
  years: 30,
  withdrawalChangeValue: 6,
  withdrawalChangeType: 'percent',
});
assertApprox(fireSwpVerify.finalValue, 0, 1, 'FIRE corpus sustains exact 30yr inflation-adjusted SWP');
const swpNominal = calculateSWP({ principal: 10000000, monthlyWithdrawal: 50000, annualReturn: 12, years: 50, compounding: 'nominal' });
assertApprox(swpNominal.finalValue, 1962916985, 1, 'SWP 1Cr/50k/12%/50y nominal r/12');
const swpIncAmt = calculateSWP({
  principal: 1000000,
  monthlyWithdrawal: 5000,
  annualReturn: 0,
  years: 2,
  withdrawalChangeValue: 1000,
  withdrawalChangeType: 'amount',
});
assertEqual(swpIncAmt.totalWithdrawn, 5000 * 12 + 6000 * 12, 'SWP annual fixed amount increase');
assertEqual(swpIncAmt.finalValue, 1000000 - (60000 + 72000), 'SWP balance after annual fixed amount increase');
const swpDecPct = calculateSWP({
  principal: 1000000,
  monthlyWithdrawal: 10000,
  annualReturn: 0,
  years: 2,
  withdrawalChangeValue: -10,
  withdrawalChangeType: 'percent',
});
assertEqual(swpDecPct.totalWithdrawn, 10000 * 12 + 9000 * 12, 'SWP annual % decrease');
assertThrows(
  () => calculateSWP({ principal: 100000, monthlyWithdrawal: 1000, annualReturn: 0, years: 2, withdrawalChangeValue: -150, withdrawalChangeType: 'percent' }),
  'cannot exceed 100%',
  'reject SWP percentage decrease > 100%'
);
const gstInc = calculateGST({ amount: 1180, ratePct: 18, inclusive: true });
assertApprox(gstInc.netAmount, 1000, 1e-6, 'GST inclusive extraction');
const split = calculateSplitBill({ billAmount: 100, tipPct: 20, people: 4 });
assertEqual(split.perPerson, 30, 'split bill per person');
assertEqual(formatNumber(1234567.89), '1,234,567.89', 'number formatting with commas');
assertEqual(formatMaxDecimals(8884.878868, 2), '8,884.88', 'finance format rounds up to 2 decimals');
assertEqual(formatMaxDecimals(1000, 2), '1,000', 'finance format strips trailing zeros');
assertEqual(formatMaxDecimals(100000, 2), '1,00,000', 'finance format uses Indian lakh grouping by default');
assertEqual(formatMaxDecimals(12345678.9, 2), '1,23,45,678.9', 'finance format uses Indian crore grouping');
assertEqual(formatMaxDecimals(-1234567.89, 2), '-12,34,567.89', 'finance format handles negative Indian grouping');
assertEqual(formatMaxDecimals(12.5001, 2), '12.5', 'finance format keeps 1 decimal when second is zero');
assertEqual(formatMaxDecimals(0.004, 2), '0', 'finance format rounds tiny values to 0');
assertEqual(numberToIndianWords('0'), 'Zero', 'words: 0');
assertEqual(numberToIndianWords('1000000'), 'Ten Lakh', 'words: 10,00,000 -> Ten Lakh');
assertEqual(numberToIndianWords('150000'), 'One Lakh Fifty Thousand', 'words: 1,50,000');
assertEqual(numberToIndianWords('25000000'), 'Two Crore Fifty Lakh', 'words: 2,50,00,000');
assertEqual(numberToIndianWords('1234.56'), 'One Thousand Two Hundred Thirty Four Point Five Six', 'words: decimal');
assertEqual(numberToIndianWords(''), '', 'words: empty input');

// Pin / Favorite tiles helper tests
const pinMap = new Map();
const pinStore = {
  getItem: (k) => (pinMap.has(k) ? pinMap.get(k) : null),
  setItem: (k, v) => pinMap.set(k, v),
};
assertEqual(loadPinnedIds('k', pinStore).length, 0, 'initially no pinned tiles');
assertEqual(togglePinnedId('k', 'swp', pinStore).join(','), 'swp', 'pin swp tile');
assertEqual(togglePinnedId('k', 'sip', pinStore).join(','), 'swp,sip', 'pin sip tile');
const partitioned = partitionPinnedTiles([{ id: 'loan' }, { id: 'sip' }, { id: 'swp' }], ['swp', 'sip']);
assertEqual(partitioned.pinned.map((t) => t.id).join(','), 'swp,sip', 'pinned order matches pin sequence');
assertEqual(partitioned.unpinned.map((t) => t.id).join(','), 'loan', 'unpinned tiles preserved');
assertEqual(togglePinnedId('k', 'swp', pinStore).join(','), 'sip', 'unpin swp tile');

assertEqual(formatIndianInput('10000000'), '1,00,00,000', 'formatIndianInput 1 crore');
assertEqual(formatIndianInput('100000.'), '1,00,000.', 'formatIndianInput preserves trailing dot while typing');
assertEqual(formatIndianInput('100000.05'), '1,00,000.05', 'formatIndianInput preserves decimals');
assertEqual(formatIndianInput('-50000', true), '-50,000', 'formatIndianInput supports negative');
assertEqual(sanitizeDecimalInput('1,00,000.50'), '100000.50', 'sanitizeDecimalInput strips commas');

assertEqual(formatCompactIndian(10000000), '1 Cr', 'compact indian 1 Cr');
assertEqual(formatCompactIndian(250000), '2.5 L', 'compact indian 2.5 L');
assertEqual(formatCompactIndian(50000), '50 K', 'compact indian 50 K');

const depletedModel = buildSWPChartModel(swpDepleted);
assertEqual(depletedModel.exhaustionPoint !== null, true, 'SWP chart model captures exhaustion point');
assertEqual(depletedModel.exhaustionPoint.balance, 0, 'SWP chart exhaustion balance is 0');
const depletedChart = renderSWPChartHTML(swpDepleted);
assertEqual(depletedChart.html.includes('Exhausted · 0y 4m'), true, 'SWP chart renders exhaustion badge');
const sustainedChart = renderSWPChartHTML(swpCagrDefault);
assertEqual(sustainedChart.html.includes('Sustains all 50 years'), true, 'SWP chart renders sustained banner');

assertEqual(formatCurrency(100000, '₹'), '₹1,00,000', 'formatCurrency INR');
assertEqual(formatCurrency(-5000, '$'), '-$5,000', 'formatCurrency negative USD');
assertEqual(formatCurrency(1250, 'CHF'), 'CHF 1,250', 'formatCurrency spaced alpha code');

const currMap = new Map();
const currStorage = {
  getItem: (k) => (currMap.has(k) ? currMap.get(k) : null),
  setItem: (k, v) => currMap.set(k, v),
};
assertEqual(loadDefaultCurrency(currStorage), 'INR', 'default currency defaults to INR');
assertEqual(getCurrencySymbol(loadDefaultCurrency(currStorage)), '₹', 'default currency symbol is ₹');
saveDefaultCurrency('USD', currStorage);
assertEqual(loadDefaultCurrency(currStorage), 'USD', 'saves selected default currency');
assertEqual(getCurrencySymbol(loadDefaultCurrency(currStorage)), '$', 'reads updated currency symbol');

print(`Tests completed: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  throw new Error(`${failed} test(s) failed`);
}

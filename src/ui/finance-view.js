/**
 * Xiaomi HyperOS / MIUI Finance Tab:
 *  - Loan / EMI, Mortgage, Investment (SIP & Lump Sum), GST / Tax, Tip & Split Bill.
 */

import { getCurrencySymbol } from '../converters/currency.js';
import {
  calculateFIRECorpus,
  calculateGST,
  calculateInvestment,
  calculateLoan,
  calculateMortgage,
  calculateSIP,
  calculateSplitBill,
  calculateSWP,
} from '../converters/finance-calculators.js';
import {
  formatCurrency,
  formatIndianInput,
  formatMaxDecimals as fmt,
  numberToIndianWords,
  sanitizeDecimalInput,
} from '../engine/math-engine.js';
import {
  applyIndianAmountFormatting,
  escapeHtml,
  loadPinnedIds,
  renderSubViewHeader,
  renderTileGrid,
  togglePinnedId,
} from './dom-helpers.js';
import { renderSWPChartHTML } from './swp-chart.js';

const PINNED_FIN_KEY = 'miui_calc_pinned_fin_v1';

const FINANCE_TILES = [
  { id: 'sip', name: 'SIP', icon: 'sip' },
  { id: 'swp', name: 'SWP', icon: 'swp' },
  { id: 'fire', name: 'FIRE / Corpus', icon: 'fire' },
  { id: 'loan', name: 'Loan / EMI', icon: 'loan' },
  { id: 'mortgage', name: 'Mortgage', icon: 'home' },
  { id: 'investment', name: 'Investment', icon: 'invest' },
  { id: 'gst', name: 'GST / Tax', icon: 'tax' },
  { id: 'split', name: 'Split & Tip', icon: 'split' },
];

const FIN_ICONS = {
  sip: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/></svg>',
  swp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 17 14 10 10 14 3 7"/><polyline points="15 17 21 17 21 11"/></svg>',
  fire: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2c.5 4.5-3 6.5-3 10a5 5 0 0 0 10 0c0-3-2-5.5-3-7 0 2-1 3-2 3s-1.5-2-2-6z"/></svg>',
  loan: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
  home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5z"/></svg>',
  invest: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/></svg>',
  tax: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6"/></svg>',
  split: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3"/><circle cx="16" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 14c2.8 0 5 2.2 5 5"/></svg>',
};

export function createFinanceView(container) {
  const money = (n) => formatCurrency(n, getCurrencySymbol());
  const state = {
    activeTool: null,
    loan: { principal: '500000', annualRate: '8.5', months: '60' },
    mortgage: { homePrice: '400000', downPayment: '80000', annualRate: '6.5', years: '30' },
    sip: { monthlyAmount: '5000', initialLumpSum: '0', annualReturn: '12', years: '10', stepUpValue: '0', stepUpType: 'percent' },
    swp: {
      principal: '10000000',
      monthlyWithdrawal: '50000',
      annualReturn: '12',
      years: '50',
      withdrawalChangeValue: '0',
      withdrawalChangeType: 'percent',
    },
    swpTab: 'summary', // 'summary' | 'report' | 'graph'
    swpReportFreq: 'yearly', // 'yearly' | 'monthly'
    fire: {
      monthlyExpense: '50000',
      yearsToGoal: '10',
      retirementYears: '30',
      annualReturn: '12',
      inflationPct: '6',
    },
    pinnedIds: loadPinnedIds(PINNED_FIN_KEY),
    investment: { mode: 'sip', amount: '5000', annualReturn: '12', years: '10' },
    gst: { amount: '1000', ratePct: '18', inclusive: false },
    split: { billAmount: '120', tipPct: '15', people: '4' },
  };

  function renderResultHTML(toolId) {
    try {
      if (toolId === 'loan') {
        const r = calculateLoan(state.loan);
        const principalPct = Math.max(0, 100 - r.interestSharePct);
        return `
          <div class="result-hero">
            <div class="result-hero-label">Monthly EMI</div>
            <div class="result-hero-value">${money(r.emi)}</div>
          </div>
          <div class="split-bar">
            <div class="split-bar-fill" style="width:${principalPct}%;"></div>
            <div class="split-bar-secondary" style="width:${r.interestSharePct}%;"></div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Principal</span><span class="stat-value">${money(r.principal)}</span></div>
            <div class="stat-box"><span class="stat-label">Total Interest</span><span class="stat-value" style="color:var(--info);">${money(r.totalInterest)}</span></div>
            <div class="stat-box" style="grid-column: span 2;"><span class="stat-label">Total Payment</span><span class="stat-value">${money(r.totalPayment)}</span></div>
          </div>
        `;
      }
      if (toolId === 'mortgage') {
        const r = calculateMortgage(state.mortgage);
        const principalPct = Math.max(0, 100 - r.interestSharePct);
        return `
          <div class="result-hero">
            <div class="result-hero-label">Monthly Payment</div>
            <div class="result-hero-value">${money(r.emi)}</div>
          </div>
          <div class="split-bar">
            <div class="split-bar-fill" style="width:${principalPct}%;"></div>
            <div class="split-bar-secondary" style="width:${r.interestSharePct}%;"></div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Loan Principal</span><span class="stat-value">${money(r.loanAmount)}</span></div>
            <div class="stat-box"><span class="stat-label">Total Interest</span><span class="stat-value" style="color:var(--info);">${money(r.totalInterest)}</span></div>
            <div class="stat-box" style="grid-column: span 2;"><span class="stat-label">Total Cost (P + I)</span><span class="stat-value">${money(r.totalPayment)}</span></div>
          </div>
        `;
      }
      if (toolId === 'sip') {
        const r = calculateSIP(state.sip);
        const invPct = Math.max(0, 100 - r.returnsSharePct);
        return `
          <div class="result-hero">
            <div class="result-hero-label">Total SIP Value</div>
            <div class="result-hero-value">${money(r.futureValue)}</div>
          </div>
          <div class="split-bar">
            <div class="split-bar-fill" style="width:${invPct}%;"></div>
            <div class="split-bar-secondary" style="width:${r.returnsSharePct}%;"></div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Invested Amount</span><span class="stat-value">${money(r.invested)}</span></div>
            <div class="stat-box"><span class="stat-label">Est. Returns</span><span class="stat-value" style="color:var(--success);">${money(r.estReturns)}</span></div>
            <div class="stat-box" style="grid-column: span 2;"><span class="stat-label">Absolute Return</span><span class="stat-value" style="color:var(--success);">${fmt(r.absoluteReturnPct)}%</span></div>
          </div>
        `;
      }
      if (toolId === 'swp') {
        const r = calculateSWP(state.swp);
        const depletedText = r.depletedAfterMonths
          ? `Corpus exhausted in ${Math.floor(r.depletedAfterMonths / 12)}y ${r.depletedAfterMonths % 12}m`
          : `Corpus sustains all ${state.swp.years} years`;
        const roundedFinal = Math.round((r.finalValue + 1e-12) * 100) / 100;
        return `
          <div class="result-hero">
            <div class="result-hero-label">Final Balance Amount</div>
            <div class="result-hero-value">${money(r.finalValue)}</div>
            <div class="stat-label" style="color:var(--text-secondary);">${escapeHtml(numberToIndianWords(roundedFinal))}</div>
          </div>
          <div class="status-banner ${r.depletedAfterMonths ? 'error' : 'success'}">
            <span>${escapeHtml(depletedText)}</span>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Total Investment</span><span class="stat-value">${money(r.principal)}</span></div>
            <div class="stat-box"><span class="stat-label">Total Withdrawn</span><span class="stat-value">${money(r.totalWithdrawn)}</span></div>
            <div class="stat-box" style="grid-column: span 2;"><span class="stat-label">Net Return Earned</span><span class="stat-value" style="color:var(--success);">${money(r.totalGain)}</span></div>
          </div>
        `;
      }
      if (toolId === 'fire') {
        const r = calculateFIRECorpus(state.fire);
        const roundedCorpus = Math.round((r.requiredCorpus + 1e-12) * 100) / 100;
        return `
          <div class="result-hero">
            <div class="result-hero-label">Required FIRE Corpus</div>
            <div class="result-hero-value">${money(r.requiredCorpus)}</div>
            <div class="stat-label" style="color:var(--text-secondary);">${escapeHtml(numberToIndianWords(roundedCorpus))}</div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Monthly Expense at Goal</span><span class="stat-value">${money(r.monthlyExpenseAtGoal)}</span></div>
            <div class="stat-box"><span class="stat-label">${r.goalMonths > 0 ? 'Monthly SIP Needed' : 'Classic 25× (Today)'}</span><span class="stat-value" style="color:var(--accent);">${money(r.goalMonths > 0 ? r.monthlySipNeeded : r.classic25xToday)}</span></div>
            <div class="stat-box"><span class="stat-label">Total Payouts</span><span class="stat-value">${money(r.totalWithdrawn)}</span></div>
            <div class="stat-box"><span class="stat-label">25× Rule (Today)</span><span class="stat-value">${money(r.classic25xToday)}</span></div>
          </div>
        `;
      }
      if (toolId === 'investment') {
        const r = calculateInvestment(state.investment);
        const invPct = Math.max(0, 100 - r.returnsSharePct);
        return `
          <div class="result-hero">
            <div class="result-hero-label">Future Value</div>
            <div class="result-hero-value">${money(r.futureValue)}</div>
          </div>
          <div class="split-bar">
            <div class="split-bar-fill" style="width:${invPct}%;"></div>
            <div class="split-bar-secondary" style="width:${r.returnsSharePct}%;"></div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Invested</span><span class="stat-value">${money(r.invested)}</span></div>
            <div class="stat-box"><span class="stat-label">Est. Returns</span><span class="stat-value" style="color:var(--success);">${money(r.estReturns)}</span></div>
          </div>
        `;
      }
      if (toolId === 'gst') {
        const r = calculateGST(state.gst);
        return `
          <div class="result-hero">
            <div class="result-hero-label">${state.gst.inclusive ? 'Net Amount (Pre-Tax)' : 'Total Amount (Incl. Tax)'}</div>
            <div class="result-hero-value">${money(state.gst.inclusive ? r.netAmount : r.totalAmount)}</div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Tax (${escapeHtml(state.gst.ratePct)}%)</span><span class="stat-value">${money(r.taxAmount)}</span></div>
            <div class="stat-box"><span class="stat-label">CGST / SGST (50/50)</span><span class="stat-value">${money(r.cgst)} each</span></div>
          </div>
        `;
      }
      if (toolId === 'split') {
        const r = calculateSplitBill(state.split);
        return `
          <div class="result-hero">
            <div class="result-hero-label">Per Person Total</div>
            <div class="result-hero-value">${money(r.perPerson)}</div>
          </div>
          <div class="stat-grid">
            <div class="stat-box"><span class="stat-label">Total Bill + Tip</span><span class="stat-value">${money(r.totalAmount)}</span></div>
            <div class="stat-box"><span class="stat-label">Tip Amount</span><span class="stat-value">${money(r.tipAmount)}</span></div>
          </div>
        `;
      }
      return '';
    } catch (err) {
      return `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
    }
  }

  function renderTool(toolId) {
    const meta = FINANCE_TILES.find((t) => t.id === toolId);
    let formHTML = '';

    if (toolId === 'loan') {
      formHTML = `
        <div class="card">
          <div class="field-row">
            <label class="field-label">Loan Principal</label>
            <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="loan.principal" value="${escapeHtml(formatIndianInput(state.loan.principal))}" />
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Interest Rate (% / yr)</label>
              <input class="input" type="number" step="any" data-fin="loan.annualRate" value="${escapeHtml(state.loan.annualRate)}" />
            </div>
            <div class="field-row">
              <label class="field-label">Tenure (Months)</label>
              <input class="input" type="number" step="1" data-fin="loan.months" value="${escapeHtml(state.loan.months)}" />
            </div>
          </div>
        </div>
      `;
    } else if (toolId === 'mortgage') {
      formHTML = `
        <div class="card">
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Home Price</label>
              <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="mortgage.homePrice" value="${escapeHtml(formatIndianInput(state.mortgage.homePrice))}" />
            </div>
            <div class="field-row">
              <label class="field-label">Down Payment</label>
              <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="mortgage.downPayment" value="${escapeHtml(formatIndianInput(state.mortgage.downPayment))}" />
            </div>
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Rate (% / yr)</label>
              <input class="input" type="number" step="any" data-fin="mortgage.annualRate" value="${escapeHtml(state.mortgage.annualRate)}" />
            </div>
            <div class="field-row">
              <label class="field-label">Term (Years)</label>
              <input class="input" type="number" step="1" data-fin="mortgage.years" value="${escapeHtml(state.mortgage.years)}" />
            </div>
          </div>
        </div>
      `;
    } else if (toolId === 'sip') {
      formHTML = `
        <div class="card">
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Monthly SIP</label>
              <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="sip.monthlyAmount" value="${escapeHtml(formatIndianInput(state.sip.monthlyAmount))}" />
            </div>
            <div class="field-row">
              <label class="field-label">Initial Lump Sum</label>
              <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="sip.initialLumpSum" value="${escapeHtml(formatIndianInput(state.sip.initialLumpSum))}" />
            </div>
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Expected Return (% / yr)</label>
              <input class="input" type="number" step="any" data-fin="sip.annualReturn" value="${escapeHtml(state.sip.annualReturn)}" />
            </div>
            <div class="field-row">
              <label class="field-label">Duration (Years)</label>
              <input class="input" type="number" step="any" data-fin="sip.years" value="${escapeHtml(state.sip.years)}" />
            </div>
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Step-Up Type</label>
              <select class="input" data-fin="sip.stepUpType">
                <option value="percent" ${state.sip.stepUpType === 'percent' ? 'selected' : ''}>Percentage (%)</option>
                <option value="amount" ${state.sip.stepUpType === 'amount' ? 'selected' : ''}>Amount</option>
              </select>
            </div>
            <div class="field-row">
              <label class="field-label" id="sipStepUpLabel">Annual Step-Up (${state.sip.stepUpType === 'amount' ? 'Amt' : '%'})</label>
              <input class="input" type="text" inputmode="decimal" data-amount="${state.sip.stepUpType === 'amount' ? 'true' : 'false'}" data-fin="sip.stepUpValue" value="${escapeHtml(state.sip.stepUpType === 'amount' ? formatIndianInput(state.sip.stepUpValue) : state.sip.stepUpValue)}" />
            </div>
          </div>
        </div>
      `;
    } else if (toolId === 'swp') {
      const swpTabsHTML = `
        <div class="chip-row">
          <button class="chip ${state.swpTab === 'summary' ? 'active' : ''}" data-swp-tab="summary">Calculator</button>
          <button class="chip ${state.swpTab === 'report' ? 'active' : ''}" data-swp-tab="report">SWP Report</button>
          <button class="chip ${state.swpTab === 'graph' ? 'active' : ''}" data-swp-tab="graph">Graph</button>
        </div>
      `;
      if (state.swpTab === 'report' || state.swpTab === 'graph') {
        const tabBodyHTML = state.swpTab === 'report' ? renderSWPReportHTML() : renderSWPGraphSection();
        container.innerHTML = `
          <div class="subview">
            ${renderSubViewHeader({ title: meta.name, backAction: 'back-grid' })}
            <div class="subview-body">
              ${swpTabsHTML}
              ${tabBodyHTML}
            </div>
          </div>
        `;
        return;
      }

      formHTML = `
        ${swpTabsHTML}
        <div class="card">
          <div class="field-row">
            <label class="field-label">Total Investment</label>
            <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="swp.principal" value="${escapeHtml(formatIndianInput(state.swp.principal))}" />
            <div id="swpPrincipalWords" class="stat-label" style="min-height:15px;color:var(--text-secondary);">${escapeHtml(numberToIndianWords(state.swp.principal))}</div>
          </div>
          <div class="field-row">
            <label class="field-label">Monthly Withdrawal</label>
            <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="swp.monthlyWithdrawal" value="${escapeHtml(formatIndianInput(state.swp.monthlyWithdrawal))}" />
            <div id="swpWithdrawalWords" class="stat-label" style="min-height:15px;color:var(--text-secondary);">${escapeHtml(numberToIndianWords(state.swp.monthlyWithdrawal))}</div>
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Expected Return (% / yr)</label>
              <input class="input" type="number" step="any" data-fin="swp.annualReturn" value="${escapeHtml(state.swp.annualReturn)}" />
            </div>
            <div class="field-row">
              <label class="field-label">Time Period (Years)</label>
              <input class="input" type="number" step="any" data-fin="swp.years" value="${escapeHtml(state.swp.years)}" />
            </div>
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Annual Change Type</label>
              <select class="input" data-fin="swp.withdrawalChangeType">
                <option value="percent" ${state.swp.withdrawalChangeType === 'percent' ? 'selected' : ''}>Percentage (%)</option>
                <option value="amount" ${state.swp.withdrawalChangeType === 'amount' ? 'selected' : ''}>Fixed Amount</option>
              </select>
            </div>
            <div class="field-row">
              <label class="field-label" id="swpChangeLabel">Annual +/- (${state.swp.withdrawalChangeType === 'amount' ? 'Amt' : '%'})</label>
              <input class="input" type="text" inputmode="decimal" data-allow-neg="true" data-amount="${state.swp.withdrawalChangeType === 'amount' ? 'true' : 'false'}" data-fin="swp.withdrawalChangeValue" value="${escapeHtml(state.swp.withdrawalChangeType === 'amount' ? formatIndianInput(state.swp.withdrawalChangeValue, true) : state.swp.withdrawalChangeValue)}" />
            </div>
          </div>
          <div class="stat-label" style="color:var(--text-muted);">Optional: positive to increase, negative (e.g. -5 or -2000) to decrease yearly</div>
        </div>
      `;
    } else if (toolId === 'fire') {
      formHTML = `
        <div class="card">
          <div class="field-row">
            <label class="field-label">Current Monthly Expense</label>
            <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="fire.monthlyExpense" value="${escapeHtml(formatIndianInput(state.fire.monthlyExpense))}" />
            <div id="fireExpenseWords" class="stat-label" style="min-height:15px;color:var(--text-secondary);">${escapeHtml(numberToIndianWords(state.fire.monthlyExpense))}</div>
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Years to Goal</label>
              <input class="input" type="number" step="any" data-fin="fire.yearsToGoal" value="${escapeHtml(state.fire.yearsToGoal)}" />
            </div>
            <div class="field-row">
              <label class="field-label">Sustain For (Years)</label>
              <input class="input" type="number" step="any" data-fin="fire.retirementYears" value="${escapeHtml(state.fire.retirementYears)}" />
            </div>
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Expected Return (% / yr)</label>
              <input class="input" type="number" step="any" data-fin="fire.annualReturn" value="${escapeHtml(state.fire.annualReturn)}" />
            </div>
            <div class="field-row">
              <label class="field-label">Inflation (% / yr)</label>
              <input class="input" type="number" step="any" data-fin="fire.inflationPct" value="${escapeHtml(state.fire.inflationPct)}" />
            </div>
          </div>
        </div>
      `;
    } else if (toolId === 'investment') {
      formHTML = `
        <div class="chip-row">
          <button class="chip ${state.investment.mode === 'sip' ? 'active' : ''}" data-inv-mode="sip">Monthly SIP</button>
          <button class="chip ${state.investment.mode === 'lumpsum' ? 'active' : ''}" data-inv-mode="lumpsum">One-Time Lump Sum</button>
        </div>
        <div class="card">
          <div class="field-row">
            <label class="field-label">${state.investment.mode === 'sip' ? 'Monthly Investment' : 'Total Investment'}</label>
            <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="investment.amount" value="${escapeHtml(formatIndianInput(state.investment.amount))}" />
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Expected Return (% / yr)</label>
              <input class="input" type="number" step="any" data-fin="investment.annualReturn" value="${escapeHtml(state.investment.annualReturn)}" />
            </div>
            <div class="field-row">
              <label class="field-label">Duration (Years)</label>
              <input class="input" type="number" step="any" data-fin="investment.years" value="${escapeHtml(state.investment.years)}" />
            </div>
          </div>
        </div>
      `;
    } else if (toolId === 'gst') {
      const presets = ['5', '12', '18', '28'];
      formHTML = `
        <div class="chip-row">
          <button class="chip ${!state.gst.inclusive ? 'active' : ''}" data-gst-inc="false">Add Tax (+GST)</button>
          <button class="chip ${state.gst.inclusive ? 'active' : ''}" data-gst-inc="true">Extract Tax (Incl.)</button>
        </div>
        <div class="card">
          <div class="field-row">
            <label class="field-label">Amount</label>
            <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="gst.amount" value="${escapeHtml(formatIndianInput(state.gst.amount))}" />
          </div>
          <div class="field-row">
            <label class="field-label">Tax Rate (%)</label>
            <div class="chip-row" style="margin-bottom:4px;">
              ${presets.map((p) => `<button class="chip ${String(state.gst.ratePct) === p ? 'active' : ''}" data-gst-rate="${p}">${p}%</button>`).join('')}
            </div>
            <input class="input" type="number" step="any" data-fin="gst.ratePct" value="${escapeHtml(state.gst.ratePct)}" />
          </div>
        </div>
      `;
    } else if (toolId === 'split') {
      formHTML = `
        <div class="card">
          <div class="field-row">
            <label class="field-label">Bill Amount</label>
            <input class="input" type="text" inputmode="decimal" data-amount="true" data-fin="split.billAmount" value="${escapeHtml(formatIndianInput(state.split.billAmount))}" />
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Tip (%)</label>
              <input class="input" type="number" step="any" data-fin="split.tipPct" value="${escapeHtml(state.split.tipPct)}" />
            </div>
            <div class="field-row">
              <label class="field-label">People</label>
              <input class="input" type="number" step="1" min="1" data-fin="split.people" value="${escapeHtml(state.split.people)}" />
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="subview">
        ${renderSubViewHeader({ title: meta.name, backAction: 'back-grid' })}
        <div class="subview-body">
          ${formHTML}
          <div id="finResultBox" style="display:flex;flex-direction:column;gap:10px;">
            ${renderResultHTML(toolId)}
          </div>
        </div>
      </div>
    `;
  }

  let lastChartData = null;

  function renderSWPGraphSection() {
    try {
      const r = calculateSWP(state.swp);
      const chart = renderSWPChartHTML(r, getCurrencySymbol());
      lastChartData = chart;
      return chart.html;
    } catch (err) {
      lastChartData = null;
      return `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
    }
  }

  function scrubChartAtClientX(clientX) {
    if (!lastChartData) return;
    const svg = container.querySelector('#swpChartSvg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;

    const svgX = ((clientX - rect.left) / rect.width) * 360;
    const { points } = lastChartData.model;
    const { balCoords, withCoords } = lastChartData.coords;

    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < balCoords.length; i++) {
      const dist = Math.abs(balCoords[i].x - svgX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    const pt = points[bestIdx];
    const bc = balCoords[bestIdx];
    const wc = withCoords[bestIdx];

    const crosshair = svg.querySelector('#swpCrosshair');
    const dotBal = svg.querySelector('#swpDotBal');
    const dotWith = svg.querySelector('#swpDotWith');
    const readout = container.querySelector('#swpInspectReadout');

    if (crosshair) {
      crosshair.setAttribute('x1', bc.x.toFixed(1));
      crosshair.setAttribute('x2', bc.x.toFixed(1));
    }
    if (dotBal) {
      dotBal.setAttribute('cx', bc.x.toFixed(1));
      dotBal.setAttribute('cy', bc.y.toFixed(1));
    }
    if (dotWith) {
      dotWith.setAttribute('cx', wc.x.toFixed(1));
      dotWith.setAttribute('cy', wc.y.toFixed(1));
    }
    if (readout) {
      readout.innerHTML = `
        <span class="swp-inspect-yr">${escapeHtml(pt.label)}</span>
        <span>Bal: <strong>${money(pt.balance)}</strong></span>
        <span>Withdrawn: <strong style="color:var(--success);">${money(pt.cumWithdrawn)}</strong></span>
      `;
    }
  }

  function renderSWPReportHTML() {
    try {
      const r = calculateSWP(state.swp);
      const sym = getCurrencySymbol();
      const isMonthly = state.swpReportFreq === 'monthly';
      const rows = isMonthly ? r.monthlySchedule : r.yearlySchedule;
      const periodLabel = isMonthly ? 'Mo' : 'Yr';
      const rowsHTML = rows
        .map(
          (row) => `
          <tr>
            <td>${row.period}</td>
            <td>${money(row.opening)}</td>
            <td style="color:var(--success);">${money(row.interest)}</td>
            <td>${money(row.withdrawn)}</td>
            <td style="font-weight:600;">${money(row.closing)}</td>
          </tr>
        `
        )
        .join('');

      return `
        <div class="chip-row" style="justify-content:space-between;align-items:center;">
          <div class="chip-row">
            <button class="chip ${!isMonthly ? 'active' : ''}" data-swp-freq="yearly">Yearly (${r.yearlySchedule.length})</button>
            <button class="chip ${isMonthly ? 'active' : ''}" data-swp-freq="monthly">Monthly (${r.monthlySchedule.length})</button>
          </div>
        </div>
        <div class="status-banner">
          <span>Corpus: ${money(r.principal)} · Final: ${money(r.finalValue)}</span>
        </div>
        <div class="report-table-wrap">
          <table class="report-table">
            <thead>
              <tr>
                <th>${periodLabel}</th>
                <th>Opening (${escapeHtml(sym)})</th>
                <th>Interest (${escapeHtml(sym)})</th>
                <th>Withdrawn (${escapeHtml(sym)})</th>
                <th>Closing (${escapeHtml(sym)})</th>
              </tr>
            </thead>
            <tbody>${rowsHTML}</tbody>
          </table>
        </div>
      `;
    } catch (err) {
      return `<div class="status-banner error">${escapeHtml(err.message)}</div>`;
    }
  }

  function render() {
    if (!state.activeTool) {
      container.innerHTML = renderTileGrid({
        tiles: FINANCE_TILES,
        pinnedIds: state.pinnedIds,
        openAttr: 'data-open-fin',
        icons: FIN_ICONS,
        unpinnedTitle: 'Finance & Billing',
      });
      return;
    }
    renderTool(state.activeTool);
  }

  container.addEventListener('click', (e) => {
    const target = e.target.closest('[data-pin-id], [data-open-fin], [data-action], [data-inv-mode], [data-gst-inc], [data-gst-rate], [data-swp-tab], [data-swp-freq]');
    if (!target) return;

    if (target.dataset.pinId) {
      state.pinnedIds = togglePinnedId(PINNED_FIN_KEY, target.dataset.pinId);
      render();
      return;
    }

    if (target.dataset.openFin) {
      state.activeTool = target.dataset.openFin;
      render();
    } else if (target.dataset.action === 'back-grid') {
      state.activeTool = null;
      render();
    } else if (target.dataset.invMode) {
      state.investment.mode = target.dataset.invMode;
      render();
    } else if (target.dataset.swpTab) {
      state.swpTab = target.dataset.swpTab;
      render();
    } else if (target.dataset.swpFreq) {
      state.swpReportFreq = target.dataset.swpFreq;
      render();
    } else if (target.dataset.gstInc !== undefined) {
      state.gst.inclusive = target.dataset.gstInc === 'true';
      render();
    } else if (target.dataset.gstRate) {
      state.gst.ratePct = target.dataset.gstRate;
      render();
    }
  });

  function updateFinanceField(el) {
    if (!el.dataset.fin) return;
    const [group, field] = el.dataset.fin.split('.');
    const allowNeg = el.dataset.allowNeg === 'true';
    const val = el.dataset.amount === 'true' ? applyIndianAmountFormatting(el, allowNeg) : sanitizeDecimalInput(el.value, true);
    state[group][field] = el.tagName === 'SELECT' ? el.value : val;

    if (group === 'sip' && field === 'stepUpType') {
      const lbl = container.querySelector('#sipStepUpLabel');
      if (lbl) lbl.textContent = `Annual Step-Up (${el.value === 'amount' ? 'Amt' : '%'})`;
      const stepEl = container.querySelector('[data-fin="sip.stepUpValue"]');
      if (stepEl) {
        stepEl.dataset.amount = el.value === 'amount' ? 'true' : 'false';
        stepEl.value = el.value === 'amount' ? formatIndianInput(state.sip.stepUpValue) : sanitizeDecimalInput(state.sip.stepUpValue);
      }
    } else if (group === 'swp') {
      if (field === 'withdrawalChangeType') {
        const lbl = container.querySelector('#swpChangeLabel');
        if (lbl) lbl.textContent = `Annual +/- (${el.value === 'amount' ? 'Amt' : '%'})`;
        const chgEl = container.querySelector('[data-fin="swp.withdrawalChangeValue"]');
        if (chgEl) {
          chgEl.dataset.amount = el.value === 'amount' ? 'true' : 'false';
          chgEl.value = el.value === 'amount' ? formatIndianInput(state.swp.withdrawalChangeValue, true) : sanitizeDecimalInput(state.swp.withdrawalChangeValue, true);
        }
      } else {
        const wordsMap = { principal: '#swpPrincipalWords', monthlyWithdrawal: '#swpWithdrawalWords' };
        const wordsSelector = wordsMap[field];
        const wordsEl = wordsSelector ? container.querySelector(wordsSelector) : null;
        if (wordsEl) wordsEl.textContent = numberToIndianWords(val);
      }
    } else if (group === 'fire' && field === 'monthlyExpense') {
      const wordsEl = container.querySelector('#fireExpenseWords');
      if (wordsEl) wordsEl.textContent = numberToIndianWords(val);
    }
    const box = container.querySelector('#finResultBox');
    if (box) box.innerHTML = renderResultHTML(state.activeTool);
  }

  container.addEventListener('input', (e) => updateFinanceField(e.target));
  container.addEventListener('change', (e) => {
    if (e.target.tagName === 'SELECT') updateFinanceField(e.target);
  });

  container.addEventListener('pointerdown', (e) => {
    const svg = e.target.closest('#swpChartSvg');
    if (svg) scrubChartAtClientX(e.clientX);
  });

  container.addEventListener('pointermove', (e) => {
    const svg = e.target.closest('#swpChartSvg');
    if (svg && (e.buttons > 0 || e.pointerType === 'mouse')) {
      scrubChartAtClientX(e.clientX);
    }
  });

  function handleBack() {
    if (!state.activeTool) return false;
    if (state.activeTool === 'swp' && state.swpTab !== 'summary') {
      state.swpTab = 'summary';
      render();
      return true;
    }
    state.activeTool = null;
    render();
    return true;
  }

  render();
  return { render, handleBack };
}

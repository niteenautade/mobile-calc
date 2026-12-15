/**
 * Xiaomi HyperOS / MIUI Basic & Scientific Calculator View.
 */

import { evaluateExpression, evaluateLivePreview, formatNumber } from '../engine/math-engine.js';
import { escapeHtml } from './dom-helpers.js';

const OPERATORS = new Set(['+', '−', '×', '÷', '^']);

export function createCalculatorView(container, { getHistory, addHistory, showToast, onOpenHistory }) {
  const state = {
    expr: '',
    evaluated: false,
    evaluatedDisplay: '',
    errorMsg: '',
    scientific: false,
    secondFn: false,
    angleMode: 'deg', // 'deg' | 'rad'
  };

  function getLastNumberSegment(expr) {
    const match = expr.match(/(\d*\.?\d*)$/);
    return match ? match[1] : '';
  }

  function appendValue(val) {
    if (state.evaluated) {
      // If user taps an operator right after '=', continue with the previous result (MIUI behavior)
      if (OPERATORS.has(val)) {
        state.expr = state.evaluatedDisplay.replace(/,/g, '') + val;
      } else {
        state.expr = val;
      }
      state.evaluated = false;
      state.evaluatedDisplay = '';
      state.errorMsg = '';
      render();
      return;
    }

    state.errorMsg = '';
    if (val === '.') {
      const seg = getLastNumberSegment(state.expr);
      if (seg.includes('.')) return;
      state.expr += seg === '' ? '0.' : '.';
    } else {
      state.expr += val;
    }
    render();
  }

  function appendOperator(op) {
    if (state.evaluated) {
      state.expr = state.evaluatedDisplay.replace(/,/g, '') + op;
      state.evaluated = false;
      state.evaluatedDisplay = '';
      state.errorMsg = '';
      render();
      return;
    }

    state.errorMsg = '';
    if (!state.expr) {
      if (op === '−') {
        state.expr = '−';
        render();
      }
      return;
    }

    const last = state.expr.slice(-1);
    if (OPERATORS.has(last)) {
      if (op === '−' && (last === '×' || last === '÷' || last === '^')) {
        state.expr += op;
      } else {
        state.expr = state.expr.slice(0, -1) + op;
      }
    } else if (last === '(' && op !== '−') {
      return;
    } else {
      state.expr += op;
    }
    render();
  }

  function appendFn(fnText) {
    if (state.evaluated) {
      state.expr = `${fnText}${state.evaluatedDisplay.replace(/,/g, '')})`;
      state.evaluated = false;
      state.evaluatedDisplay = '';
    } else {
      state.expr += fnText;
    }
    state.errorMsg = '';
    render();
  }

  function appendPostfix(sym) {
    if (state.evaluated) {
      state.expr = state.evaluatedDisplay.replace(/,/g, '') + sym;
      state.evaluated = false;
      state.evaluatedDisplay = '';
      render();
      return;
    }
    if (!state.expr) return;
    const last = state.expr.slice(-1);
    if (OPERATORS.has(last) || last === '(') return;
    state.expr += sym;
    state.errorMsg = '';
    render();
  }

  function handleClear() {
    state.expr = '';
    state.evaluated = false;
    state.evaluatedDisplay = '';
    state.errorMsg = '';
    render();
  }

  function handleBackspace() {
    if (state.evaluated) {
      state.evaluated = false;
      state.evaluatedDisplay = '';
      state.errorMsg = '';
      render();
      return;
    }
    // Remove multi-char function names cleanly
    const fnSuffix = state.expr.match(/(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|lg\(|ln\(|√\()$/);
    if (fnSuffix) {
      state.expr = state.expr.slice(0, -fnSuffix[0].length);
    } else {
      state.expr = state.expr.slice(0, -1);
    }
    state.errorMsg = '';
    render();
  }

  function handleEquals() {
    if (!state.expr) return;
    try {
      const res = evaluateExpression(state.expr, {
        angleMode: state.angleMode,
        percentMode: 'miui',
      });
      if (!res) return;
      state.evaluated = true;
      state.evaluatedDisplay = res.formatted;
      state.errorMsg = '';
      addHistory({
        expr: state.expr,
        result: res.formatted,
        rawValue: res.value,
      });
      render();
    } catch (err) {
      state.errorMsg = err.message || 'Error';
      render();
    }
  }

  function handleScientificAction(action) {
    switch (action) {
      case 'toggle-sci':
        state.scientific = !state.scientific;
        render();
        break;
      case 'toggle-2nd':
        state.secondFn = !state.secondFn;
        render();
        break;
      case 'toggle-angle':
        state.angleMode = state.angleMode === 'deg' ? 'rad' : 'deg';
        render();
        break;
      case 'sin':
        appendFn(state.secondFn ? 'asin(' : 'sin(');
        break;
      case 'cos':
        appendFn(state.secondFn ? 'acos(' : 'cos(');
        break;
      case 'tan':
        appendFn(state.secondFn ? 'atan(' : 'tan(');
        break;
      case 'lg':
        appendFn(state.secondFn ? '10^(' : 'lg(');
        break;
      case 'ln':
        appendFn(state.secondFn ? 'e^(' : 'ln(');
        break;
      case 'sqrt':
        if (state.secondFn) appendPostfix('^2');
        else appendFn('√(');
        break;
      case 'inv':
        if (state.evaluated) {
          state.expr = `1÷(${state.evaluatedDisplay.replace(/,/g, '')})`;
          state.evaluated = false;
        } else if (state.expr) {
          state.expr = `1÷(${state.expr})`;
        } else {
          state.expr = '1÷(';
        }
        render();
        break;
      case 'fact':
        appendPostfix('!');
        break;
      case 'pow':
        appendOperator('^');
        break;
      case 'lparen':
        appendValue('(');
        break;
      case 'rparen':
        appendValue(')');
        break;
      case 'pi':
        appendValue('π');
        break;
      case 'e':
        appendValue('e');
        break;
      default:
        break;
    }
  }

  function useHistoryItem(exprOrResult) {
    state.expr = String(exprOrResult).replace(/,/g, '');
    state.evaluated = false;
    state.evaluatedDisplay = '';
    state.errorMsg = '';
    render();
  }

  function handleKeyboard(e) {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const k = e.key;
    if (k >= '0' && k <= '9') {
      e.preventDefault();
      appendValue(k);
    } else if (k === '.') {
      e.preventDefault();
      appendValue('.');
    } else if (k === '+') {
      e.preventDefault();
      appendOperator('+');
    } else if (k === '-') {
      e.preventDefault();
      appendOperator('−');
    } else if (k === '*') {
      e.preventDefault();
      appendOperator('×');
    } else if (k === '/') {
      e.preventDefault();
      appendOperator('÷');
    } else if (k === '^') {
      e.preventDefault();
      appendOperator('^');
    } else if (k === '%') {
      e.preventDefault();
      appendPostfix('%');
    } else if (k === '(' || k === ')') {
      e.preventDefault();
      appendValue(k);
    } else if (k === 'Enter' || k === '=') {
      e.preventDefault();
      handleEquals();
    } else if (k === 'Backspace') {
      e.preventDefault();
      handleBackspace();
    } else if (k === 'Escape') {
      e.preventDefault();
      handleClear();
    }
  }

  function buildKeypadHTML() {
    const clearLabel = state.expr ? 'C' : 'AC';
    if (!state.scientific) {
      return `
        <div class="keypad-grid basic">
          <button class="key-btn fn" data-cmd="clear">${clearLabel}</button>
          <button class="key-btn fn" data-cmd="backspace" aria-label="Backspace">⌫</button>
          <button class="key-btn fn" data-cmd="percent">%</button>
          <button class="key-btn op" data-op="÷">÷</button>

          <button class="key-btn" data-val="7">7</button>
          <button class="key-btn" data-val="8">8</button>
          <button class="key-btn" data-val="9">9</button>
          <button class="key-btn op" data-op="×">×</button>

          <button class="key-btn" data-val="4">4</button>
          <button class="key-btn" data-val="5">5</button>
          <button class="key-btn" data-val="6">6</button>
          <button class="key-btn op" data-op="−">−</button>

          <button class="key-btn" data-val="1">1</button>
          <button class="key-btn" data-val="2">2</button>
          <button class="key-btn" data-val="3">3</button>
          <button class="key-btn op" data-op="+">+</button>

          <button class="key-btn fn" data-sci="toggle-sci" title="Scientific mode" aria-label="Switch to scientific keypad">⇄</button>
          <button class="key-btn" data-val="0">0</button>
          <button class="key-btn" data-val=".">.</button>
          <button class="key-btn equals" data-cmd="equals">=</button>
        </div>
      `;
    }

    return `
      <div class="keypad-grid scientific">
        <button class="key-btn sci ${state.secondFn ? 'active-toggle' : ''}" data-sci="toggle-2nd">2nd</button>
        <button class="key-btn sci" data-sci="toggle-angle">${state.angleMode}</button>
        <button class="key-btn sci" data-sci="sin">${state.secondFn ? 'sin⁻¹' : 'sin'}</button>
        <button class="key-btn sci" data-sci="cos">${state.secondFn ? 'cos⁻¹' : 'cos'}</button>
        <button class="key-btn sci" data-sci="tan">${state.secondFn ? 'tan⁻¹' : 'tan'}</button>

        <button class="key-btn sci" data-sci="pow">xʸ</button>
        <button class="key-btn sci" data-sci="lg">${state.secondFn ? '10ˣ' : 'lg'}</button>
        <button class="key-btn sci" data-sci="ln">${state.secondFn ? 'eˣ' : 'ln'}</button>
        <button class="key-btn sci" data-sci="lparen">(</button>
        <button class="key-btn sci" data-sci="rparen">)</button>

        <button class="key-btn sci" data-sci="sqrt">${state.secondFn ? 'x²' : '√x'}</button>
        <button class="key-btn fn" data-cmd="clear">${clearLabel}</button>
        <button class="key-btn fn" data-cmd="backspace">⌫</button>
        <button class="key-btn fn" data-cmd="percent">%</button>
        <button class="key-btn op" data-op="÷">÷</button>

        <button class="key-btn sci" data-sci="fact">x!</button>
        <button class="key-btn" data-val="7">7</button>
        <button class="key-btn" data-val="8">8</button>
        <button class="key-btn" data-val="9">9</button>
        <button class="key-btn op" data-op="×">×</button>

        <button class="key-btn sci" data-sci="inv">1/x</button>
        <button class="key-btn" data-val="4">4</button>
        <button class="key-btn" data-val="5">5</button>
        <button class="key-btn" data-val="6">6</button>
        <button class="key-btn op" data-op="−">−</button>

        <button class="key-btn sci" data-sci="pi">π</button>
        <button class="key-btn" data-val="1">1</button>
        <button class="key-btn" data-val="2">2</button>
        <button class="key-btn" data-val="3">3</button>
        <button class="key-btn op" data-op="+">+</button>

        <button class="key-btn sci active-toggle" data-sci="toggle-sci" title="Basic mode">⇄</button>
        <button class="key-btn sci" data-sci="e">e</button>
        <button class="key-btn" data-val="0">0</button>
        <button class="key-btn" data-val=".">.</button>
        <button class="key-btn equals" data-cmd="equals">=</button>
      </div>
    `;
  }

  function render() {
    const history = getHistory().slice(0, 3).reverse();
    const peekHTML = history
      .map(
        (h) => `
        <div class="peek-item" data-reuse="${escapeHtml(h.result)}" title="Tap to reuse result">
          ${escapeHtml(h.expr)} = ${escapeHtml(h.result)}
        </div>`
      )
      .join('');

    let previewText = '';
    if (state.errorMsg) {
      previewText = state.errorMsg;
    } else if (state.evaluated) {
      previewText = `= ${state.evaluatedDisplay}`;
    } else if (state.expr) {
      const live = evaluateLivePreview(state.expr, {
        angleMode: state.angleMode,
        percentMode: 'miui',
      });
      if (live && live.formatted !== state.expr) {
        previewText = `= ${live.formatted}`;
      }
    }

    const exprCompact = state.expr.length > 13 ? 'compact' : '';
    const exprEval = state.evaluated ? 'evaluated' : '';
    const prevClass = state.errorMsg ? 'error' : state.evaluated ? 'promoted' : '';

    container.innerHTML = `
      <div class="calc-container">
        <div class="calc-display">
          <div class="calc-history-peek">${peekHTML}</div>
          <div class="calc-status-row">
            <span class="mode-badge">${state.scientific ? `${state.angleMode.toUpperCase()} · SCI` : 'BASIC'}</span>
            ${previewText && !state.errorMsg ? `<button class="mode-badge" data-cmd="copy-result" title="Copy result">Copy</button>` : ''}
          </div>
          <div class="calc-expr ${exprCompact} ${exprEval}" id="calcExpr">${escapeHtml(state.expr || '0')}</div>
          <div class="calc-preview ${prevClass}" id="calcPreview">${escapeHtml(previewText)}</div>
        </div>
        <div class="calc-divider"></div>
        ${buildKeypadHTML()}
      </div>
    `;
  }

  container.addEventListener('click', (e) => {
    const btn = e.target.closest('button, .peek-item');
    if (!btn) return;

    if (btn.dataset.reuse) {
      useHistoryItem(btn.dataset.reuse);
      return;
    }
    if (btn.dataset.val !== undefined) {
      appendValue(btn.dataset.val);
      return;
    }
    if (btn.dataset.op !== undefined) {
      appendOperator(btn.dataset.op);
      return;
    }
    if (btn.dataset.sci !== undefined) {
      handleScientificAction(btn.dataset.sci);
      return;
    }
    switch (btn.dataset.cmd) {
      case 'clear':
        handleClear();
        break;
      case 'backspace':
        handleBackspace();
        break;
      case 'percent':
        appendPostfix('%');
        break;
      case 'equals':
        handleEquals();
        break;
      case 'copy-result': {
        const text = state.evaluated
          ? state.evaluatedDisplay.replace(/,/g, '')
          : (evaluateLivePreview(state.expr, { angleMode: state.angleMode, percentMode: 'miui' })?.value ?? '').toString();
        if (text && navigator.clipboard) {
          navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard'));
        }
        break;
      }
      case 'history':
        onOpenHistory();
        break;
      default:
        break;
    }
  });

  render();

  return {
    handleKeyboard,
    useHistoryItem,
    render,
  };
}

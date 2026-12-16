/**
 * Programmable Custom Formulas Converter View:
 *  - Formula Library (Multi-variable Formula Cards + 2-Way Custom Unit Pairs)
 *  - Interactive Runners (Multi-variable live inputs + MIUI 2-way converter keypad)
 *  - Formula Builder / Editor with real-time validation & preview
 *  - JSON Export / Import
 */

import { evaluateMultiFormula, evaluateUnitPair, validateFormulaDefinition } from '../engine/formula-engine.js';
import { formatIndianInput, formatNumber } from '../engine/math-engine.js';
import {
  DEFAULT_FORMULAS,
  deleteFormula,
  exportFormulasJSON,
  importFormulasJSON,
  loadFormulas,
  reorderArray,
  saveFormulas,
  upsertFormula,
} from '../formulas/custom-store.js';
import { applyIndianAmountFormatting, escapeHtml, renderSubViewHeader } from './dom-helpers.js';

export function createCustomFormulasView(container, { onBackToGrid, showToast, initialFormulaId = null }) {
  const ac = new AbortController();
  const state = {
    formulas: loadFormulas(),
    screen: 'list', // 'list' | 'run' | 'edit' | 'import'
    activeId: null,
    openedDirect: false,
    inputValues: {},
    unitPairDir: 'AtoB',
    unitPairInput: '1',
    draft: null,
    importText: '',
    importError: '',
  };

  function persist() {
    saveFormulas(state.formulas);
  }

  function getActiveFormula() {
    return state.formulas.find((f) => f.id === state.activeId) || null;
  }

  function openRun(id) {
    const f = state.formulas.find((item) => item.id === id);
    if (!f) return;
    state.activeId = id;
    state.screen = 'run';
    if (f.mode === 'unit_pair') {
      state.unitPairDir = 'AtoB';
      state.unitPairInput = '1';
    } else {
      const defaults = {};
      (f.inputs || []).forEach((inp) => {
        defaults[inp.key] = inp.defaultValue !== undefined ? String(inp.defaultValue) : '0';
      });
      state.inputValues = defaults;
    }
    render();
  }

  function openEditor(formula = null) {
    state.screen = 'edit';
    if (formula) {
      state.draft = JSON.parse(JSON.stringify(formula));
    } else {
      state.draft = {
        id: null,
        mode: 'multi',
        name: '',
        category: 'Custom',
        inputs: [{ key: 'x', label: 'Input X', unit: '', defaultValue: 1 }],
        outputs: [{ key: 'y', label: 'Result', unit: '', expr: 'x * 2' }],
        unitA: { name: 'Unit A', symbol: 'A' },
        unitB: { name: 'Unit B', symbol: 'B' },
        forwardExpr: 'x * 1',
        inverseExpr: 'x / 1',
      };
    }
    render();
  }

  function renderList() {
    const cards = state.formulas
      .map((f) => {
        const badge = f.mode === 'unit_pair' ? '2-Way Unit' : 'Formula';
        const preview =
          f.mode === 'unit_pair'
            ? `${f.unitA?.symbol || 'A'} ↔ ${f.unitB?.symbol || 'B'}  (${f.forwardExpr})`
            : (f.outputs || []).map((o) => `${o.key ? `${o.key} = ` : ''}${o.expr}`).join('  |  ');

        return `
          <div class="formula-item" data-open-id="${escapeHtml(f.id)}" style="cursor:pointer;">
            <div class="formula-item-head">
              <div>
                <div class="formula-title">${escapeHtml(f.name)}</div>
                <div class="formula-meta">${escapeHtml(preview)}</div>
              </div>
              <span class="formula-pill">${escapeHtml(badge)}</span>
            </div>
            <div style="display:flex;gap:8px;justify-content:flex-end;">
              <button class="btn btn-sm btn-secondary" data-edit-id="${escapeHtml(f.id)}">Edit</button>
              <button class="btn btn-sm btn-secondary" data-dup-id="${escapeHtml(f.id)}">Duplicate</button>
              <button class="btn btn-sm btn-danger" data-del-id="${escapeHtml(f.id)}">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      ${renderSubViewHeader({
        title: 'Custom Formulas',
        backAction: 'back-grid',
        rightHtml: `<button class="btn btn-sm btn-primary" data-cmd="new-formula">+ New</button>`,
      })}
      <div class="subview-body">
        <div class="status-banner">
          <span>Preprogram multi-variable formulas or 2-way unit converters.</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-sm btn-secondary" data-cmd="open-import">Import / Export JSON</button>
          <button class="btn btn-sm btn-secondary" data-cmd="reset-defaults">Reset Presets</button>
        </div>
        ${cards || '<div class="empty-state">No custom formulas yet. Tap <strong>+ New</strong> to create one.</div>'}
      </div>
    `;
  }

  function renderMultiFormulaOutputs(evalOut) {
    if (evalOut.error) {
      return `<div class="status-banner error">${escapeHtml(evalOut.error)}</div>`;
    }
    const useGrid = evalOut.results.length >= 4;
    const cards = evalOut.results
      .map(
        (res) => `
        <div class="result-hero" ${useGrid ? 'style="padding:12px;"' : ''}>
          <div class="result-hero-label">
            ${escapeHtml(res.label)} ${res.unit ? `(${escapeHtml(res.unit)})` : ''} · <code class="input-mono">${escapeHtml(res.expr)}</code>
          </div>
          <div class="result-hero-value" style="${!res.ok ? 'color:var(--danger);font-size:14px;' : useGrid ? 'font-size:21px;' : ''}">
            ${res.ok ? `${escapeHtml(res.formatted)}${res.unit ? ` ${escapeHtml(res.unit)}` : ''}` : escapeHtml(res.error)}
          </div>
        </div>
      `
      )
      .join('');
    return useGrid ? `<div class="stat-grid">${cards}</div>` : cards;
  }

  function renderRun() {
    const f = getActiveFormula();
    if (!f) {
      state.screen = 'list';
      return renderList();
    }

    if (f.mode === 'unit_pair') {
      const evalRes = evaluateUnitPair(f, state.unitPairDir, state.unitPairInput);
      const valA = state.unitPairDir === 'AtoB' ? state.unitPairInput : evalRes.ok ? evalRes.formatted : 'Error';
      const valB = state.unitPairDir === 'BtoA' ? state.unitPairInput : evalRes.ok ? evalRes.formatted : 'Error';

      return `
        ${renderSubViewHeader({
          title: f.name,
          backAction: 'back-list',
          rightHtml: `<button class="btn btn-sm btn-secondary" data-edit-id="${escapeHtml(f.id)}">Edit</button>`,
        })}
        <div class="subview-body">
          <div class="status-banner">
            <span class="input-mono">${state.unitPairDir === 'AtoB' ? `f(x) = ${escapeHtml(f.forwardExpr)}` : `g(x) = ${escapeHtml(f.inverseExpr)}`}</span>
          </div>
          <div class="unit-rows">
            <div class="unit-card ${state.unitPairDir === 'AtoB' ? 'active' : ''}" data-pair-dir="AtoB">
              <div class="unit-select-wrap">
                <span style="font-weight:600;font-size:15px;">${escapeHtml(f.unitA.symbol)}</span>
                <span class="unit-sub">${escapeHtml(f.unitA.name)}</span>
              </div>
              <div class="unit-value-box">${escapeHtml(valA)}</div>
            </div>
            <div class="unit-card ${state.unitPairDir === 'BtoA' ? 'active' : ''}" data-pair-dir="BtoA">
              <div class="unit-select-wrap">
                <span style="font-weight:600;font-size:15px;">${escapeHtml(f.unitB.symbol)}</span>
                <span class="unit-sub">${escapeHtml(f.unitB.name)}</span>
              </div>
              <div class="unit-value-box">${escapeHtml(valB)}</div>
            </div>
          </div>
          ${!evalRes.ok ? `<div class="status-banner error">${escapeHtml(evalRes.error)}</div>` : ''}
          <div class="converter-keypad">
            <button class="conv-key" data-ckey="7">7</button>
            <button class="conv-key" data-ckey="8">8</button>
            <button class="conv-key" data-ckey="9">9</button>
            <button class="conv-key fn" data-ckey="AC">AC</button>

            <button class="conv-key" data-ckey="4">4</button>
            <button class="conv-key" data-ckey="5">5</button>
            <button class="conv-key" data-ckey="6">6</button>
            <button class="conv-key fn" data-ckey="BS">⌫</button>

            <button class="conv-key" data-ckey="1">1</button>
            <button class="conv-key" data-ckey="2">2</button>
            <button class="conv-key" data-ckey="3">3</button>
            <button class="conv-key fn" data-ckey="NEG">+/-</button>

            <button class="conv-key" data-ckey="0">0</button>
            <button class="conv-key" data-ckey=".">.</button>
            <button class="conv-key fn" data-ckey="SWAP" style="grid-column: span 2;">Swap ⇅</button>
          </div>
        </div>
      `;
    }

    // Multi-variable formula card runner
    const evalOut = evaluateMultiFormula(f, state.inputValues);
    const inputsHTML = (f.inputs || [])
      .map(
        (inp) => `
        <div class="field-row">
          <label class="field-label">
            <span>${escapeHtml(inp.label || inp.key)} (<code class="input-mono">${escapeHtml(inp.key)}</code>)</span>
            <span>${escapeHtml(inp.unit || '')}</span>
          </label>
          <input class="input" type="text" inputmode="decimal" data-amount="true" data-allow-neg="true" data-var-input="${escapeHtml(inp.key)}" value="${escapeHtml(formatIndianInput(state.inputValues[inp.key] ?? inp.defaultValue ?? '0', true))}" />
        </div>
      `
      )
      .join('');

    const outputsHTML = renderMultiFormulaOutputs(evalOut);

    return `
      ${renderSubViewHeader({
        title: f.name,
        backAction: state.openedDirect ? 'back-grid' : 'back-list',
        rightHtml: `<button class="btn btn-sm btn-secondary" data-edit-id="${escapeHtml(f.id)}">Edit</button>`,
      })}
      <div class="subview-body">
        <div class="card">${inputsHTML}</div>
        <div id="multiFormulaResults" style="display:flex;flex-direction:column;gap:8px;">
          ${outputsHTML}
        </div>
      </div>
    `;
  }

  function renderEditor() {
    const d = state.draft;
    const validation = validateFormulaDefinition(d);

    let modeBody = '';
    if (d.mode === 'unit_pair') {
      const sampleRes = validation.valid ? evaluateUnitPair(d, 'AtoB', 10) : null;
      modeBody = `
        <div class="card">
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Unit A Name</label>
              <input class="input" data-draft="unitA.name" value="${escapeHtml(d.unitA?.name || '')}" placeholder="e.g. PSI" />
            </div>
            <div class="field-row">
              <label class="field-label">Symbol A</label>
              <input class="input" data-draft="unitA.symbol" value="${escapeHtml(d.unitA?.symbol || '')}" placeholder="psi" />
            </div>
          </div>
          <div class="field-row-inline">
            <div class="field-row">
              <label class="field-label">Unit B Name</label>
              <input class="input" data-draft="unitB.name" value="${escapeHtml(d.unitB?.name || '')}" placeholder="e.g. Bar" />
            </div>
            <div class="field-row">
              <label class="field-label">Symbol B</label>
              <input class="input" data-draft="unitB.symbol" value="${escapeHtml(d.unitB?.symbol || '')}" placeholder="bar" />
            </div>
          </div>
          <div class="field-row">
            <label class="field-label">Forward (A → B, use variable <code>x</code>)</label>
            <input class="input input-mono" data-draft="forwardExpr" value="${escapeHtml(d.forwardExpr || '')}" placeholder="x * 0.0689476" />
          </div>
          <div class="field-row">
            <label class="field-label">Inverse (B → A, use variable <code>x</code>)</label>
            <input class="input input-mono" data-draft="inverseExpr" value="${escapeHtml(d.inverseExpr || '')}" placeholder="x / 0.0689476" />
          </div>
          ${sampleRes && sampleRes.ok ? `<div class="status-banner success">Test preview: 10 ${escapeHtml(d.unitA.symbol)} = ${escapeHtml(sampleRes.formatted)} ${escapeHtml(d.unitB.symbol)}</div>` : ''}
        </div>
      `;
    } else {
      const inputsHTML = (d.inputs || [])
        .map(
          (inp, idx) => `
          <div class="card" style="padding:10px;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="field-label">Variable #${idx + 1}</span>
              ${d.inputs.length > 1 ? `<button class="btn btn-sm btn-danger" data-rm-input="${idx}">Remove</button>` : ''}
            </div>
            <div class="field-row-inline">
              <input class="input input-mono" data-inp="${idx}:key" value="${escapeHtml(inp.key)}" placeholder="Var name (e.g. r)" />
              <input class="input" data-inp="${idx}:label" value="${escapeHtml(inp.label)}" placeholder="Label (e.g. Radius)" />
            </div>
            <div class="field-row-inline">
              <input class="input" data-inp="${idx}:unit" value="${escapeHtml(inp.unit || '')}" placeholder="Unit (optional)" />
              <input class="input" type="number" step="any" data-inp="${idx}:defaultValue" value="${escapeHtml(inp.defaultValue ?? 0)}" placeholder="Default" />
            </div>
          </div>
        `
        )
        .join('');

      const outputsHTML = (d.outputs || [])
        .map(
          (out, idx) => `
          <div class="card formula-out-card" data-out-card="${idx}" style="padding:10px;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="display:flex;align-items:center;gap:4px;">
                ${d.outputs.length > 1 ? `<button type="button" class="drag-handle" data-drag-output="${idx}" title="Drag to reorder" aria-label="Drag output formula ${idx + 1} to reorder">⋮⋮</button>` : ''}
                <span class="field-label">Output Formula #${idx + 1}</span>
              </div>
              ${d.outputs.length > 1 ? `<button class="btn btn-sm btn-danger" data-rm-output="${idx}">Remove</button>` : ''}
            </div>
            <div class="field-row-inline">
              <input class="input" data-out="${idx}:label" value="${escapeHtml(out.label)}" placeholder="Result label" />
              <input class="input input-mono" data-out="${idx}:key" value="${escapeHtml(out.key || '')}" placeholder="Key (optional, e.g. V)" />
            </div>
            <div class="field-row-inline">
              <input class="input input-mono" data-out="${idx}:expr" value="${escapeHtml(out.expr)}" placeholder="Expression (e.g. I * R)" style="grid-column: span 2;" />
            </div>
            <input class="input" data-out="${idx}:unit" value="${escapeHtml(out.unit || '')}" placeholder="Output unit (optional)" />
          </div>
        `
        )
        .join('');

      const previewRes = validation.valid ? evaluateMultiFormula(d, {}) : null;

      modeBody = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="section-label" style="margin:0;">Input Variables</span>
          <button class="btn btn-sm btn-secondary" data-cmd="add-input">+ Variable</button>
        </div>
        ${inputsHTML}
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="section-label" style="margin:0;">Output Formulas</span>
          <button class="btn btn-sm btn-secondary" data-cmd="add-output">+ Formula</button>
        </div>
        <div id="draftOutputsList" style="display:flex;flex-direction:column;gap:8px;">${outputsHTML}</div>
        ${previewRes && previewRes.ok ? `<div class="status-banner success">Test preview (defaults): ${previewRes.results.map((r) => `${escapeHtml(r.label)} = ${escapeHtml(r.formatted)}`).join(' · ')}</div>` : ''}
      `;
    }

    return `
      ${renderSubViewHeader({
        title: d.id ? 'Edit Formula' : 'New Formula',
        backAction: 'back-list',
        rightHtml: `<button class="btn btn-sm btn-primary" data-cmd="save-draft">Save</button>`,
      })}
      <div class="subview-body">
        <div class="chip-row">
          <button class="chip ${d.mode === 'multi' ? 'active' : ''}" data-draft-mode="multi">Multi-Variable Formula</button>
          <button class="chip ${d.mode === 'unit_pair' ? 'active' : ''}" data-draft-mode="unit_pair">2-Way Unit Pair</button>
        </div>
        <div class="card">
          <div class="field-row">
            <label class="field-label">Formula Title</label>
            <input class="input" data-draft="name" value="${escapeHtml(d.name)}" placeholder="e.g. Cylinder Volume & Area" />
          </div>
        </div>
        ${modeBody}
        ${!validation.valid ? `<div class="status-banner error">${escapeHtml(validation.errors[0])}</div>` : ''}
        <div class="status-banner">
          <span>Functions: sin, cos, tan, sqrt, lg, ln, abs, round, min, max, pow, pi, e</span>
        </div>
      </div>
    `;
  }

  function renderImportExport() {
    const exported = exportFormulasJSON(state.formulas);
    return `
      ${renderSubViewHeader({ title: 'Import / Export Formulas', backAction: 'back-list' })}
      <div class="subview-body">
        <div class="card">
          <div class="field-label">Export Current Formulas</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-primary" data-cmd="download-json">Download .json</button>
            <button class="btn btn-sm btn-secondary" data-cmd="copy-json">Copy JSON</button>
          </div>
          <textarea class="input input-mono" rows="5" readonly>${escapeHtml(exported)}</textarea>
        </div>
        <div class="card">
          <div class="field-label">Import Formulas from JSON</div>
          <input type="file" id="importJsonFile" accept=".json,application/json" style="font-size:12px;" />
          <textarea class="input input-mono" id="importJsonText" rows="5" placeholder='Paste exported JSON here...'>${escapeHtml(state.importText)}</textarea>
          ${state.importError ? `<div class="status-banner error">${escapeHtml(state.importError)}</div>` : ''}
          <button class="btn btn-primary" data-cmd="apply-import">Import & Merge</button>
        </div>
      </div>
    `;
  }

  function render() {
    let html = '';
    if (state.screen === 'list') html = renderList();
    else if (state.screen === 'run') html = renderRun();
    else if (state.screen === 'edit') html = renderEditor();
    else if (state.screen === 'import') html = renderImportExport();
    container.innerHTML = `<div class="subview">${html}</div>`;
  }

  function handleUnitPairKeypad(key) {
    let cur = state.unitPairInput;
    if (key === 'AC') cur = '0';
    else if (key === 'BS') cur = cur.length <= 1 || (cur.length === 2 && cur.startsWith('-')) ? '0' : cur.slice(0, -1);
    else if (key === 'NEG') cur = cur.startsWith('-') ? cur.slice(1) : cur === '0' ? '0' : `-${cur}`;
    else if (key === 'SWAP') {
      const f = getActiveFormula();
      const res = evaluateUnitPair(f, state.unitPairDir, state.unitPairInput);
      state.unitPairDir = state.unitPairDir === 'AtoB' ? 'BtoA' : 'AtoB';
      if (res.ok) state.unitPairInput = String(res.value);
      render();
      return;
    } else if (key === '.') {
      if (!cur.includes('.')) cur += '.';
    } else {
      cur = cur === '0' ? key : `${cur}${key}`;
    }
    state.unitPairInput = cur;
    render();
  }

  container.addEventListener(
    'click',
    (e) => {
    const target = e.target.closest('[data-action], [data-cmd], [data-open-id], [data-edit-id], [data-dup-id], [data-del-id], [data-pair-dir], [data-ckey], [data-draft-mode], [data-rm-input], [data-rm-output]');
    if (!target) return;

    if (target.dataset.action === 'back-grid') {
      onBackToGrid();
      return;
    }
    if (target.dataset.action === 'back-list') {
      state.screen = 'list';
      render();
      return;
    }
    if (target.dataset.editId) {
      e.stopPropagation();
      const f = state.formulas.find((item) => item.id === target.dataset.editId);
      if (f) openEditor(f);
      return;
    }
    if (target.dataset.dupId) {
      e.stopPropagation();
      const f = state.formulas.find((item) => item.id === target.dataset.dupId);
      if (f) {
        const copy = JSON.parse(JSON.stringify(f));
        copy.id = null;
        copy.name = `${copy.name} (Copy)`;
        const res = upsertFormula(state.formulas, copy);
        if (res.ok) {
          state.formulas = res.formulas;
          persist();
          showToast('Formula duplicated');
          render();
        }
      }
      return;
    }
    if (target.dataset.delId) {
      e.stopPropagation();
      state.formulas = deleteFormula(state.formulas, target.dataset.delId);
      persist();
      showToast('Formula deleted');
      render();
      return;
    }
    if (target.dataset.openId) {
      openRun(target.dataset.openId);
      return;
    }
    if (target.dataset.pairDir) {
      const f = getActiveFormula();
      if (target.dataset.pairDir !== state.unitPairDir) {
        const res = evaluateUnitPair(f, state.unitPairDir, state.unitPairInput);
        state.unitPairDir = target.dataset.pairDir;
        if (res.ok) state.unitPairInput = String(res.value);
        render();
      }
      return;
    }
    if (target.dataset.ckey) {
      handleUnitPairKeypad(target.dataset.ckey);
      return;
    }
    if (target.dataset.draftMode) {
      state.draft.mode = target.dataset.draftMode;
      render();
      return;
    }
    if (target.dataset.rmInput !== undefined) {
      state.draft.inputs.splice(Number(target.dataset.rmInput), 1);
      render();
      return;
    }
    if (target.dataset.rmOutput !== undefined) {
      state.draft.outputs.splice(Number(target.dataset.rmOutput), 1);
      render();
      return;
    }

    switch (target.dataset.cmd) {
      case 'new-formula':
        openEditor(null);
        break;
      case 'open-import':
        state.screen = 'import';
        state.importError = '';
        render();
        break;
      case 'reset-defaults':
        state.formulas = JSON.parse(JSON.stringify(DEFAULT_FORMULAS));
        persist();
        showToast('Preset formulas restored');
        render();
        break;
      case 'add-input': {
        const idx = state.draft.inputs.length + 1;
        state.draft.inputs.push({ key: `v${idx}`, label: `Input ${idx}`, unit: '', defaultValue: 1 });
        render();
        break;
      }
      case 'add-output':
        state.draft.outputs.push({ key: '', label: `Output ${state.draft.outputs.length + 1}`, unit: '', expr: '' });
        render();
        break;
      case 'save-draft': {
        const res = upsertFormula(state.formulas, state.draft);
        if (!res.ok) {
          showToast(res.errors[0]);
          return;
        }
        state.formulas = res.formulas;
        persist();
        showToast('Formula saved');
        openRun(res.formula.id);
        break;
      }
      case 'download-json': {
        const blob = new Blob([exportFormulasJSON(state.formulas)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'miui-custom-formulas.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('JSON exported');
        break;
      }
      case 'copy-json':
        if (navigator.clipboard) {
          navigator.clipboard.writeText(exportFormulasJSON(state.formulas)).then(() => showToast('JSON copied'));
        }
        break;
      case 'apply-import': {
        const text = container.querySelector('#importJsonText')?.value || state.importText;
        const res = importFormulasJSON(text, state.formulas);
        if (!res.ok) {
          state.importError = res.error;
          render();
          return;
        }
        state.formulas = res.formulas;
        state.importText = '';
        state.importError = '';
        persist();
        showToast(`Imported ${res.importedCount} formula(s)`);
        state.screen = 'list';
        render();
        break;
      }
      default:
        break;
    }
  }, { signal: ac.signal });

  container.addEventListener(
    'input',
    (e) => {
    const el = e.target;
    if (el.dataset.varInput) {
      state.inputValues[el.dataset.varInput] =
        el.dataset.amount === 'true' ? applyIndianAmountFormatting(el, true) : el.value;
      const f = getActiveFormula();
      const resBox = container.querySelector('#multiFormulaResults');
      if (f && resBox) {
        resBox.innerHTML = renderMultiFormulaOutputs(evaluateMultiFormula(f, state.inputValues));
      }
      return;
    }

    if (el.id === 'importJsonText') {
      state.importText = el.value;
      return;
    }

    if (!state.draft) return;

    if (el.dataset.draft) {
      const path = el.dataset.draft.split('.');
      if (path.length === 2) {
        state.draft[path[0]] = state.draft[path[0]] || {};
        state.draft[path[0]][path[1]] = el.value;
      } else {
        state.draft[path[0]] = el.value;
      }
      updateDraftValidationBanner();
    } else if (el.dataset.inp) {
      const [idxStr, field] = el.dataset.inp.split(':');
      const idx = Number(idxStr);
      if (state.draft.inputs[idx]) {
        state.draft.inputs[idx][field] = field === 'defaultValue' ? el.value : el.value;
      }
      updateDraftValidationBanner();
    } else if (el.dataset.out) {
      const [idxStr, field] = el.dataset.out.split(':');
      const idx = Number(idxStr);
      if (state.draft.outputs[idx]) {
        state.draft.outputs[idx][field] = el.value;
      }
      updateDraftValidationBanner();
    }
  }, { signal: ac.signal });

  container.addEventListener(
    'change',
    (e) => {
      if (e.target && e.target.id === 'importJsonFile' && e.target.files?.[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          state.importText = String(reader.result || '');
          const area = container.querySelector('#importJsonText');
          if (area) area.value = state.importText;
        };
        reader.readAsText(e.target.files[0]);
      }
    },
    { signal: ac.signal }
  );

  container.addEventListener(
    'pointerdown',
    (e) => {
      const handle = e.target.closest('[data-drag-output]');
      if (!handle || !state.draft || state.screen !== 'edit') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const listEl = container.querySelector('#draftOutputsList');
      const card = handle.closest('[data-out-card]');
      if (!listEl || !card) return;

      e.preventDefault();
      try {
        handle.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }

      const startIdx = [...listEl.children].indexOf(card);
      let dragIdx = startIdx;
      card.classList.add('dragging');

      const onMove = (ev) => {
        while (card.previousElementSibling) {
          const prev = card.previousElementSibling;
          const prevRect = prev.getBoundingClientRect();
          if (ev.clientY >= prevRect.top + prevRect.height / 2) break;
          listEl.insertBefore(card, prev);
          state.draft.outputs = reorderArray(state.draft.outputs, dragIdx, dragIdx - 1);
          dragIdx -= 1;
        }
        while (card.nextElementSibling) {
          const next = card.nextElementSibling;
          const nextRect = next.getBoundingClientRect();
          if (ev.clientY <= nextRect.top + nextRect.height / 2) break;
          listEl.insertBefore(next, card);
          state.draft.outputs = reorderArray(state.draft.outputs, dragIdx, dragIdx + 1);
          dragIdx += 1;
        }
      };

      const onEnd = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        card.classList.remove('dragging');
        if (dragIdx !== startIdx) {
          render();
        }
      };

      window.addEventListener('pointermove', onMove, { signal: ac.signal });
      window.addEventListener('pointerup', onEnd, { signal: ac.signal });
      window.addEventListener('pointercancel', onEnd, { signal: ac.signal });
    },
    { signal: ac.signal }
  );

  function updateDraftValidationBanner() {
    const v = validateFormulaDefinition(state.draft);
    const existing = container.querySelector('.subview-body > .status-banner.error, .subview-body > .status-banner.success');
    const validationBanner = container.querySelector('#draftStatusBanner');
    // Re-render only status banner by finding last banner or refreshing on save if needed
    if (existing && !v.valid) {
      existing.className = 'status-banner error';
      existing.textContent = v.errors[0];
    } else if (existing && v.valid) {
      existing.className = 'status-banner success';
      existing.textContent = 'Formula syntax valid — ready to save';
    } else if (!existing && !v.valid && validationBanner) {
      validationBanner.textContent = v.errors[0];
    }
  }

  function handleBack() {
    if (state.screen === 'import') {
      state.screen = 'list';
      render();
      return true;
    }
    if (state.screen === 'edit') {
      if (state.activeId && state.formulas.some((f) => f.id === state.activeId)) {
        state.screen = 'run';
      } else {
        state.screen = 'list';
      }
      render();
      return true;
    }
    if (state.screen === 'run' && !state.openedDirect) {
      state.screen = 'list';
      render();
      return true;
    }
    return false;
  }

  if (initialFormulaId && state.formulas.some((f) => f.id === initialFormulaId)) {
    state.openedDirect = true;
    openRun(initialFormulaId);
  } else {
    render();
  }
  return { render, handleBack, destroy: () => ac.abort() };
}

/**
 * Programmable formula validator and evaluator built on top of math-engine.
 * Supports:
 *  1) Multi-variable formula cards with one or more output expressions (including chained outputs).
 *  2) Two-way custom unit converter pairs (A <-> B via forward/inverse formulas).
 */

import {
  CONSTANTS,
  KNOWN_FUNCTION_NAMES,
  RESERVED_NAMES,
  evaluateAST,
  formatNumber,
  parseExpressionAST,
} from './math-engine.js';

const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export function extractIdentifiers(ast) {
  const names = new Set();
  function walk(node) {
    if (!node) return;
    switch (node.type) {
      case 'ident': {
        const lower = node.name.toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
          names.add(node.name);
        }
        break;
      }
      case 'unary':
      case 'percent':
      case 'factorial':
        walk(node.arg);
        break;
      case 'binary':
        walk(node.left);
        walk(node.right);
        break;
      case 'call':
        node.args.forEach(walk);
        break;
      default:
        break;
    }
  }
  walk(ast);
  return [...names];
}

export function validateVariableName(name) {
  const trimmed = String(name ?? '').trim();
  if (!trimmed) return 'Variable name is required';
  if (!IDENT_RE.test(trimmed)) {
    return `Invalid identifier "${trimmed}" (use letters, digits, underscores; start with letter/_)`;
  }
  if (RESERVED_NAMES.has(trimmed.toLowerCase())) {
    return `"${trimmed}" is a reserved constant or function name`;
  }
  return null;
}

export function validateFormulaDefinition(formula) {
  const errors = [];
  if (!formula || typeof formula !== 'object') {
    return { valid: false, errors: ['Invalid formula object'] };
  }

  const name = String(formula.name ?? '').trim();
  if (!name) errors.push('Formula title is required');

  if (formula.mode === 'unit_pair') {
    const unitA = formula.unitA || {};
    const unitB = formula.unitB || {};
    if (!String(unitA.name ?? '').trim()) errors.push('Unit A name is required');
    if (!String(unitB.name ?? '').trim()) errors.push('Unit B name is required');

    for (const [label, expr] of [
      ['Forward formula (A -> B)', formula.forwardExpr],
      ['Inverse formula (B -> A)', formula.inverseExpr],
    ]) {
      if (!String(expr ?? '').trim()) {
        errors.push(`${label} is required`);
        continue;
      }
      try {
        const ast = parseExpressionAST(expr);
        const refs = extractIdentifiers(ast);
        const allowed = label.startsWith('Forward') ? new Set(['x']) : new Set(['x', 'y']);
        const bad = refs.filter((r) => !allowed.has(r));
        if (bad.length > 0) {
          errors.push(`${label}: only variable "x" is allowed (found: ${bad.join(', ')})`);
        }
      } catch (err) {
        errors.push(`${label}: ${err.message}`);
      }
    }
    return { valid: errors.length === 0, errors };
  }

  // Default: multi-variable formula card
  const inputs = Array.isArray(formula.inputs) ? formula.inputs : [];
  const outputs = Array.isArray(formula.outputs) ? formula.outputs : [];

  if (inputs.length === 0) errors.push('At least one input variable is required');
  if (outputs.length === 0) errors.push('At least one output expression is required');

  const availableVars = new Set();
  for (const inp of inputs) {
    const varErr = validateVariableName(inp.key);
    if (varErr) {
      errors.push(varErr);
    } else if (availableVars.has(inp.key)) {
      errors.push(`Duplicate input variable "${inp.key}"`);
    } else {
      availableVars.add(inp.key);
    }
  }

  outputs.forEach((out, idx) => {
    const label = String(out.label ?? '').trim() || `Output #${idx + 1}`;
    const expr = String(out.expr ?? '').trim();
    if (!expr) {
      errors.push(`${label}: expression is required`);
      return;
    }
    try {
      const ast = parseExpressionAST(expr);
      const refs = extractIdentifiers(ast);
      const missing = refs.filter((r) => !availableVars.has(r));
      if (missing.length > 0) {
        errors.push(`${label}: undefined variable(s): ${missing.join(', ')}`);
      }
    } catch (err) {
      errors.push(`${label}: ${err.message}`);
    }

    if (out.key && String(out.key).trim()) {
      const outKey = String(out.key).trim();
      const keyErr = validateVariableName(outKey);
      if (keyErr) {
        errors.push(`${label} key: ${keyErr}`);
      } else {
        availableVars.add(outKey);
      }
    }
  });

  return { valid: errors.length === 0, errors };
}

export function evaluateMultiFormula(formula, rawValues = {}, angleMode = 'deg') {
  const scope = {};
  const inputs = Array.isArray(formula.inputs) ? formula.inputs : [];
  for (const inp of inputs) {
    const raw = rawValues[inp.key] !== undefined ? rawValues[inp.key] : inp.defaultValue;
    const num = Number(raw);
    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(num)) {
      return {
        ok: false,
        results: [],
        error: `Enter a valid number for ${inp.label || inp.key}`,
      };
    }
    scope[inp.key] = num;
  }

  const results = [];
  const outputs = Array.isArray(formula.outputs) ? formula.outputs : [];
  for (let i = 0; i < outputs.length; i++) {
    const out = outputs[i];
    try {
      const ast = parseExpressionAST(out.expr);
      if (!ast) throw new Error('Empty expression');
      const value = evaluateAST(ast, {
        angleMode,
        percentMode: 'decimal',
        variables: scope,
      });
      if (out.key && IDENT_RE.test(out.key) && !KNOWN_FUNCTION_NAMES.has(out.key.toLowerCase())) {
        scope[out.key] = value;
      }
      results.push({
        label: out.label || `Result ${i + 1}`,
        unit: out.unit || '',
        expr: out.expr,
        ok: true,
        value,
        formatted: formatNumber(value),
      });
    } catch (err) {
      results.push({
        label: out.label || `Result ${i + 1}`,
        unit: out.unit || '',
        expr: out.expr,
        ok: false,
        error: err.message,
      });
    }
  }

  return {
    ok: results.every((r) => r.ok),
    results,
  };
}

export function evaluateUnitPair(formula, direction, rawInput, angleMode = 'deg') {
  const num = Number(rawInput);
  if (rawInput === '' || !Number.isFinite(num)) {
    return { ok: false, error: 'Enter a valid number' };
  }
  const expr = direction === 'AtoB' ? formula.forwardExpr : formula.inverseExpr;
  try {
    const ast = parseExpressionAST(expr);
    if (!ast) throw new Error('Empty expression');
    const vars = direction === 'AtoB' ? { x: num } : { x: num, y: num };
    const value = evaluateAST(ast, {
      angleMode,
      percentMode: 'decimal',
      variables: vars,
    });
    return { ok: true, value, formatted: formatNumber(value) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

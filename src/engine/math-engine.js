/**
 * Safe recursive-descent math expression tokenizer, parser, and evaluator.
 * Never uses eval() or Function().
 */

export const CONSTANTS = Object.freeze({
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
});

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function createFunctions(angleMode = 'deg') {
  const toRad = (v) => (angleMode === 'deg' ? v * DEG_TO_RAD : v);
  const fromRad = (v) => (angleMode === 'deg' ? v * RAD_TO_DEG : v);

  return {
    sin: { minArgs: 1, maxArgs: 1, fn: (x) => Math.sin(toRad(x)) },
    cos: { minArgs: 1, maxArgs: 1, fn: (x) => Math.cos(toRad(x)) },
    tan: {
      minArgs: 1,
      maxArgs: 1,
      fn: (x) => {
        const rad = toRad(x);
        if (Math.abs(Math.cos(rad)) < 1e-12) {
          throw new Error('Domain error');
        }
        return Math.tan(rad);
      },
    },
    asin: {
      minArgs: 1,
      maxArgs: 1,
      fn: (x) => {
        if (x < -1 || x > 1) throw new Error('Domain error');
        return fromRad(Math.asin(x));
      },
    },
    acos: {
      minArgs: 1,
      maxArgs: 1,
      fn: (x) => {
        if (x < -1 || x > 1) throw new Error('Domain error');
        return fromRad(Math.acos(x));
      },
    },
    atan: { minArgs: 1, maxArgs: 1, fn: (x) => fromRad(Math.atan(x)) },
    sinh: { minArgs: 1, maxArgs: 1, fn: (x) => Math.sinh(x) },
    cosh: { minArgs: 1, maxArgs: 1, fn: (x) => Math.cosh(x) },
    tanh: { minArgs: 1, maxArgs: 1, fn: (x) => Math.tanh(x) },
    sqrt: {
      minArgs: 1,
      maxArgs: 1,
      fn: (x) => {
        if (x < 0) throw new Error('Domain error');
        return Math.sqrt(x);
      },
    },
    cbrt: { minArgs: 1, maxArgs: 1, fn: (x) => Math.cbrt(x) },
    abs: { minArgs: 1, maxArgs: 1, fn: (x) => Math.abs(x) },
    lg: {
      minArgs: 1,
      maxArgs: 1,
      fn: (x) => {
        if (x <= 0) throw new Error('Domain error');
        return Math.log10(x);
      },
    },
    log10: {
      minArgs: 1,
      maxArgs: 1,
      fn: (x) => {
        if (x <= 0) throw new Error('Domain error');
        return Math.log10(x);
      },
    },
    ln: {
      minArgs: 1,
      maxArgs: 1,
      fn: (x) => {
        if (x <= 0) throw new Error('Domain error');
        return Math.log(x);
      },
    },
    log: {
      minArgs: 1,
      maxArgs: 2,
      fn: (x, base) => {
        if (x <= 0) throw new Error('Domain error');
        if (base === undefined) return Math.log(x);
        if (base <= 0 || base === 1) throw new Error('Domain error');
        return Math.log(x) / Math.log(base);
      },
    },
    exp: { minArgs: 1, maxArgs: 1, fn: (x) => Math.exp(x) },
    floor: { minArgs: 1, maxArgs: 1, fn: (x) => Math.floor(x) },
    ceil: { minArgs: 1, maxArgs: 1, fn: (x) => Math.ceil(x) },
    round: { minArgs: 1, maxArgs: 1, fn: (x) => Math.round(x) },
    pow: { minArgs: 2, maxArgs: 2, fn: (a, b) => Math.pow(a, b) },
    min: { minArgs: 1, maxArgs: Infinity, fn: (...args) => Math.min(...args) },
    max: { minArgs: 1, maxArgs: Infinity, fn: (...args) => Math.max(...args) },
    clamp: {
      minArgs: 3,
      maxArgs: 3,
      fn: (x, lo, hi) => Math.min(Math.max(x, lo), hi),
    },
  };
}

export const KNOWN_FUNCTION_NAMES = new Set(Object.keys(createFunctions('deg')));
export const RESERVED_NAMES = new Set([...Object.keys(CONSTANTS), ...KNOWN_FUNCTION_NAMES]);

export function normalizeExpression(raw) {
  return String(raw ?? '')
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt');
}

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

function isIdentStart(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isIdentPart(ch) {
  return isIdentStart(ch) || isDigit(ch);
}

export function tokenize(rawInput) {
  const input = normalizeExpression(rawInput);
  if (!input) return [];

  const rawTokens = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (isDigit(ch) || (ch === '.' && i + 1 < input.length && isDigit(input[i + 1]))) {
      let start = i;
      let hasDot = false;
      while (i < input.length && (isDigit(input[i]) || (!hasDot && input[i] === '.'))) {
        if (input[i] === '.') hasDot = true;
        i++;
      }
      // Scientific notation e.g. 1.5e-4
      if (i < input.length && (input[i] === 'e' || input[i] === 'E')) {
        let j = i + 1;
        if (j < input.length && (input[j] === '+' || input[j] === '-')) j++;
        if (j < input.length && isDigit(input[j])) {
          i = j;
          while (i < input.length && isDigit(input[i])) i++;
        }
      }
      const val = Number(input.slice(start, i));
      if (!Number.isFinite(val)) throw new Error('Format error');
      rawTokens.push({ type: 'number', value: val });
      continue;
    }

    if (isIdentStart(ch)) {
      let start = i;
      while (i < input.length && isIdentPart(input[i])) i++;
      rawTokens.push({ type: 'ident', value: input.slice(start, i) });
      continue;
    }

    if ('+-*/^%!(),'.includes(ch)) {
      rawTokens.push({ type: ch === '(' ? 'lparen' : ch === ')' ? 'rparen' : ch === ',' ? 'comma' : 'op', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected character "${ch}"`);
  }

  // Insert implicit multiplication tokens
  const tokens = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const cur = rawTokens[idx];
    if (idx > 0) {
      const prev = rawTokens[idx - 1];
      const prevProducesValue =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        prev.type === 'ident' ||
        (prev.type === 'op' && (prev.value === '%' || prev.value === '!'));

      const curStartsValue =
        cur.type === 'number' || cur.type === 'lparen' || cur.type === 'ident';

      const isFunctionCall =
        prev.type === 'ident' &&
        cur.type === 'lparen' &&
        KNOWN_FUNCTION_NAMES.has(prev.value.toLowerCase());

      if (prevProducesValue && curStartsValue && !isFunctionCall) {
        tokens.push({ type: 'op', value: '*' });
      }
    }
    tokens.push(cur);
  }

  return tokens;
}

export function parseTokens(tokens) {
  let pos = 0;

  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++] || null;

  function parseExpression() {
    return parseAdditive();
  }

  function parseAdditive() {
    let left = parseMultiplicative();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMultiplicative();
      left = { type: 'binary', op, left, right };
    }
    return left;
  }

  function parseMultiplicative() {
    let left = parseUnary();
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseUnary();
      left = { type: 'binary', op, left, right };
    }
    return left;
  }

  function parseUnary() {
    if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      return { type: 'unary', op, arg: parseUnary() };
    }
    return parsePower();
  }

  function parsePower() {
    const base = parsePostfix();
    if (peek() && peek().type === 'op' && peek().value === '^') {
      consume();
      const exponent = parseUnary(); // Right-associative, supports 2^-3
      return { type: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  }

  function parsePostfix() {
    let node = parsePrimary();
    while (peek() && peek().type === 'op' && (peek().value === '%' || peek().value === '!')) {
      const op = consume().value;
      node = { type: op === '%' ? 'percent' : 'factorial', arg: node };
    }
    return node;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error('Incomplete expression');

    if (tok.type === 'number') {
      consume();
      return { type: 'number', value: tok.value };
    }

    if (tok.type === 'ident') {
      consume();
      const lower = tok.value.toLowerCase();
      if (peek() && peek().type === 'lparen' && KNOWN_FUNCTION_NAMES.has(lower)) {
        consume(); // '('
        const args = [];
        if (peek() && peek().type !== 'rparen') {
          args.push(parseExpression());
          while (peek() && peek().type === 'comma') {
            consume();
            args.push(parseExpression());
          }
        }
        if (!peek() || peek().type !== 'rparen') {
          throw new Error('Missing closing parenthesis');
        }
        consume();
        return { type: 'call', name: lower, args };
      }
      return { type: 'ident', name: tok.value };
    }

    if (tok.type === 'lparen') {
      consume();
      if (peek() && peek().type === 'rparen') {
        throw new Error('Empty parentheses');
      }
      const expr = parseExpression();
      if (!peek() || peek().type !== 'rparen') {
        throw new Error('Missing closing parenthesis');
      }
      consume();
      return expr;
    }

    throw new Error('Format error');
  }

  const ast = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Format error');
  }
  return ast;
}

export function parseExpressionAST(rawInput) {
  const tokens = tokenize(rawInput);
  if (tokens.length === 0) return null;
  return parseTokens(tokens);
}

function factorial(n) {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('Domain error');
  }
  if (n > 170) {
    throw new Error('Overflow');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function evaluateAST(ast, options = {}) {
  const {
    angleMode = 'deg',
    percentMode = 'miui',
    variables = {},
  } = options;
  const fns = createFunctions(angleMode);

  function evalNode(node) {
    switch (node.type) {
      case 'number':
        return node.value;

      case 'ident': {
        const key = node.name;
        const lower = key.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(variables, key)) {
          const val = Number(variables[key]);
          if (!Number.isFinite(val)) throw new Error(`Invalid value for ${key}`);
          return val;
        }
        if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
          return CONSTANTS[lower];
        }
        throw new Error(`Unknown variable "${key}"`);
      }

      case 'unary': {
        const val = evalNode(node.arg);
        return node.op === '-' ? -val : val;
      }

      case 'percent':
        return evalNode(node.arg) / 100;

      case 'factorial':
        return factorial(evalNode(node.arg));

      case 'call': {
        const spec = fns[node.name];
        if (!spec) throw new Error(`Unknown function "${node.name}"`);
        if (node.args.length < spec.minArgs || node.args.length > spec.maxArgs) {
          throw new Error(`Invalid arguments for ${node.name}()`);
        }
        const args = node.args.map(evalNode);
        const res = spec.fn(...args);
        if (!Number.isFinite(res)) throw new Error('Domain error');
        return res;
      }

      case 'binary': {
        const left = evalNode(node.left);

        // MIUI percent behavior: 100 + 10% => 110, 100 - 10% => 90
        if (
          percentMode === 'miui' &&
          (node.op === '+' || node.op === '-') &&
          node.right.type === 'percent'
        ) {
          const pct = evalNode(node.right.arg) / 100;
          return node.op === '+' ? left + left * pct : left - left * pct;
        }

        const right = evalNode(node.right);
        switch (node.op) {
          case '+':
            return left + right;
          case '-':
            return left - right;
          case '*':
            return left * right;
          case '/':
            if (right === 0) throw new Error("Can't divide by 0");
            return left / right;
          case '^': {
            const res = Math.pow(left, right);
            if (!Number.isFinite(res)) throw new Error('Domain error');
            return res;
          }
          default:
            throw new Error(`Unknown operator "${node.op}"`);
        }
      }

      default:
        throw new Error('Invalid AST node');
    }
  }

  const raw = evalNode(ast);
  return cleanFloat(raw);
}

export function cleanFloat(num) {
  if (!Number.isFinite(num)) {
    throw new Error('Overflow');
  }
  if (Math.abs(num) < 1e-12) return 0;
  return Number(num.toPrecision(12));
}

function formatIndianIntPart(intPart) {
  const sign = intPart.startsWith('-') ? '-' : '';
  const digits = sign ? intPart.slice(1) : intPart;
  if (digits.length <= 3) return intPart;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}${rest},${last3}`;
}

function addCommas(numStr, grouping = 'standard') {
  const [intPart, decPart] = numStr.split('.');
  const formattedInt =
    grouping === 'indian'
      ? formatIndianIntPart(intPart)
      : intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

export function sanitizeDecimalInput(raw, allowNegative = false) {
  const str = String(raw ?? '').replace(/,/g, '');
  let out = '';
  let hasDot = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (ch === '.' && !hasDot) {
      hasDot = true;
      out += '.';
    } else if (allowNegative && ch === '-' && out === '' && i === 0) {
      out += '-';
    }
  }
  return out;
}

export function formatIndianInput(raw, allowNegative = false) {
  const clean = sanitizeDecimalInput(raw, allowNegative);
  if (!clean || clean === '-') return clean;
  const hasDot = clean.includes('.');
  const [intPart, decPart] = clean.split('.');
  const groupedInt = intPart === '' || intPart === '-' ? intPart : formatIndianIntPart(intPart);
  return hasDot ? `${groupedInt}.${decPart ?? ''}` : groupedInt;
}

export function formatNumber(num, maxDigits = 12) {
  if (!Number.isFinite(num)) return 'Error';
  const cleaned = cleanFloat(num);
  if (cleaned === 0) return '0';
  const abs = Math.abs(cleaned);
  if (abs >= 1e12 || abs < 1e-8) {
    return cleaned.toExponential(6).replace(/\.?0+e/, 'e');
  }
  const str = Number(cleaned.toPrecision(maxDigits)).toString();
  return addCommas(str, 'standard');
}

export function formatMaxDecimals(num, maxDecimals = 2, grouping = 'indian') {
  if (!Number.isFinite(num)) return 'Error';
  const cleaned = cleanFloat(num);
  if (Math.abs(cleaned) >= 1e12) {
    return formatNumber(cleaned);
  }
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round((cleaned + Math.sign(cleaned) * 1e-12) * factor) / factor;
  if (rounded === 0) return '0';
  return addCommas(rounded.toString(), grouping);
}

export function formatCurrency(num, symbol = '₹', maxDecimals = 2, grouping = 'indian') {
  const str = formatMaxDecimals(num, maxDecimals, grouping);
  if (str === 'Error') return str;
  const sym = String(symbol ?? '');
  const prefix = /^[A-Z]{2,}$/.test(sym) ? `${sym} ` : sym;
  return str.startsWith('-') ? `-${prefix}${str.slice(1)}` : `${prefix}${str}`;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function intToIndianWords(n) {
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 10000000);
  if (crore > 0) {
    parts.push(`${intToIndianWords(crore)} Crore`);
    n %= 10000000;
  }
  const lakh = Math.floor(n / 100000);
  if (lakh > 0) {
    parts.push(`${twoDigitsToWords(lakh)} Lakh`);
    n %= 100000;
  }
  const thousand = Math.floor(n / 1000);
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
    n %= 1000;
  }
  const hundred = Math.floor(n / 100);
  if (hundred > 0) {
    parts.push(`${ONES[hundred]} Hundred`);
    n %= 100;
  }
  if (n > 0) {
    parts.push(twoDigitsToWords(n));
  }
  return parts.join(' ');
}

export function numberToIndianWords(rawValue) {
  const str = String(rawValue ?? '').trim().replace(/,/g, '');
  if (!str) return '';
  const num = Number(str);
  if (!Number.isFinite(num) || num < 0 || num >= 1e14) return '';

  const [intStr, decStr] = str.split('.');
  const intVal = Math.floor(Number(intStr || '0'));
  if (!Number.isFinite(intVal)) return '';
  const intWords = intToIndianWords(intVal);

  if (decStr && /[1-9]/.test(decStr)) {
    const decWords = decStr
      .slice(0, 2)
      .split('')
      .map((d) => (d === '0' ? 'Zero' : ONES[Number(d)]))
      .join(' ');
    return `${intWords} Point ${decWords}`;
  }
  return intWords;
}

export function evaluateExpression(rawInput, options = {}) {
  const ast = parseExpressionAST(rawInput);
  if (!ast) return null;
  const value = evaluateAST(ast, options);
  return {
    value,
    formatted: formatNumber(value),
  };
}

/**
 * Strips trailing binary operators so live preview works mid-expression (e.g. "12 + 3 +").
 */
export function evaluateLivePreview(rawInput, options = {}) {
  let expr = normalizeExpression(rawInput);
  if (!expr) return null;

  // Auto-close unmatched open parentheses for live preview
  let trimmed = expr.replace(/[+\-*/^]+$/, '');
  if (!trimmed) return null;

  const openCount = (trimmed.match(/\(/g) || []).length;
  const closeCount = (trimmed.match(/\)/g) || []).length;
  if (openCount > closeCount) {
    trimmed += ')'.repeat(openCount - closeCount);
  }

  try {
    return evaluateExpression(trimmed, options);
  } catch {
    return null;
  }
}

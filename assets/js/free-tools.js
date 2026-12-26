'use strict';

const form = document.querySelector('#tool');
const output = document.querySelector('#result');
const fields = form.elements;

function cents(name) {
  const input = fields.namedItem(name);
  const value = input.value.trim();
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) {
    throw new Error('Enter amounts from 0 to 999999999.99 with up to two decimal places.');
  }
  return Math.round(Number(value) * 100);
}

function margin() {
  const cost = cents('cost');
  const price = cents('price');
  if (!price) throw new Error('Enter a selling price above zero.');
  const profit = price - cost;
  const markup = cost ? (100 * profit / cost).toFixed(2) + '%' : 'Undefined at zero cost';
  return [
    'Gross profit per unit: ' + (profit / 100).toFixed(2),
    'Gross margin: ' + (100 * profit / price).toFixed(2) + '%',
    'Markup on cost: ' + markup
  ].join('\n');
}

function breakEven() {
  const fixed = cents('fixed');
  const contribution = cents('price') - cents('cost');
  if (contribution <= 0) throw new Error('Price must exceed variable cost to cover fixed costs.');
  return 'Units to break even: ' + Math.ceil(fixed / contribution) +
    '\nContribution per unit: ' + (contribution / 100).toFixed(2);
}

function timestamp() {
  const raw = fields.value.value.trim();
  if (!/^-?\d+$/.test(raw)) throw new Error('Enter a whole Unix timestamp.');
  const ms = Number(raw) * Number(fields.unit.value);
  if (Math.abs(ms) > 8640000000000000) throw new Error('Timestamp outside the supported date range.');
  return new Date(ms).toISOString();
}

function base64() {
  const raw = fields.value.value;
  if (!raw.trim()) throw new Error('Enter text or a Base64 string.');
  if (fields.mode.value === 'encode') {
    const bytes = new TextEncoder().encode(raw);
    return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
  }
  try {
    const bytes = Uint8Array.from(atob(raw), ch => ch.charCodeAt(0));
    return new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes);
  } catch {
    throw new Error('Enter standard Base64 that decodes to UTF-8 text.');
  }
}

function formatJson() {
  const raw = fields.value.value.trim();
  try {
    JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON. Check double quotes, commas and matching brackets.');
  }
  // Reformat only whitespace so large IDs and duplicate keys survive intact.
  const compact = raw.replace(/"(?:[^"\\]|\\.)*"|\s+/g, token => token.startsWith('"') ? token : '');
  if (fields.mode.value === 'minify') return compact;
  let depth = 0;
  const newline = () => '\n' + '  '.repeat(depth);
  return compact.replace(/"(?:[^"\\]|\\.)*"|\[\]|\{\}|[\[\]{},:]/g, token => {
    if (token === '[' || token === '{') {
      if (++depth > 100) throw new Error('Use minify for JSON deeper than 100 levels.');
      return token + newline();
    }
    if (token === ']' || token === '}') {
      depth--;
      return newline() + token;
    }
    if (token === ',') return ',' + newline();
    if (token === ':') return ': ';
    return token;
  });
}

function count(name) {
  const raw = fields.namedItem(name).value.trim();
  if (!/^\d{1,9}$/.test(raw)) throw new Error('Enter whole customer counts up to 999,999,999.');
  return Number(raw);
}

// Round positive ratios to hundredths using integer arithmetic.
function hundredths(numerator, denominator) {
  const rounded = Math.round(numerator / denominator);
  return Math.floor(rounded / 100) + '.' + String(rounded % 100).padStart(2, '0');
}

function revenue() {
  const annualTotal = cents('monthly') * 12 + cents('annual');
  return 'Monthly recurring revenue: ' + hundredths(annualTotal, 12) +
    '\nAnnual recurring revenue: ' + hundredths(annualTotal, 1);
}

function churn() {
  const start = count('start');
  const lost = count('lost');
  if (!start) throw new Error('Start with at least one paying customer.');
  if (lost > start) throw new Error('Lost customers cannot exceed the starting count.');
  return 'Customer churn: ' + hundredths(lost * 10000, start) + '%' +
    '\nCustomers retained: ' + (start - lost);
}

function change() {
  const original = cents('original');
  const difference = cents('current') - original;
  if (!original) throw new Error('Percentage change is undefined from zero.');
  const direction = difference > 0 ? 'Increase' : difference < 0 ? 'Decrease' : 'No change';
  return direction + ': ' + hundredths(Math.abs(difference) * 10000, original) + '%' +
    '\nDifference: ' + (difference / 100).toFixed(2);
}

function byteCount() {
  const value = fields.namedItem('payload').value;
  const size = new TextEncoder().encode(value).length;
  return 'UTF-8 bytes: ' + size + '\nUnicode code points: ' + Array.from(value).length +
    '\nUTF-16 code units: ' + value.length;
}

function urlComponent() {
  const value = fields.namedItem('payload').value;
  const decode = fields.namedItem('direction').value === 'decode';
  const query = fields.namedItem('format').value === 'form';
  try {
    if (decode) return decodeURIComponent(query ? value.replace(/\+/g, ' ') : value);
    if (query) return new URLSearchParams([['v', value]]).toString().slice(2);
    return encodeURIComponent(value).replace(/[!'()*]/g, char =>
      '%' + char.charCodeAt(0).toString(16).toUpperCase());
  } catch {
    throw new Error('Check percent escapes and UTF-8 encoding.');
  }
}

const actions = {margin, breakEven, timestamp, base64, formatJson, revenue, churn, change, byteCount, urlComponent};
function clearResult() {
  output.textContent = '';
  output.classList.remove('error');
}
form.addEventListener('input', clearResult);
form.addEventListener('reset', clearResult);
form.addEventListener('submit', event => {
  event.preventDefault();
  clearResult();
  try {
    output.textContent = actions[form.dataset.tool]();
  } catch (error) {
    output.classList.add('error');
    output.textContent = error.message;
  }
});

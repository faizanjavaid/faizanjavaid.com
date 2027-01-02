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

function count(name, unit = 'customer') {
  const raw = fields.namedItem(name).value.trim();
  if (!/^\d{1,9}$/.test(raw)) throw new Error('Enter whole ' + unit + ' counts up to 999,999,999.');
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

function roas() {
  const spend = cents('spend');
  const sales = cents('sales');
  if (!spend) throw new Error('Ad spend must be greater than zero.');
  return 'Return on ad spend: ' + hundredths(sales * 100, spend) + '×' +
    '\nRevenue less ad spend: ' + ((sales - spend) / 100).toFixed(2);
}

function conversionRate() {
  const visits = count('visits', 'session');
  const converted = count('converted', 'session');
  if (!visits) throw new Error('Enter at least one session.');
  if (converted > visits) throw new Error('Converted sessions cannot exceed total sessions.');
  return 'Conversion rate: ' + hundredths(converted * 10000, visits) + '%' +
    '\nSessions without a conversion: ' + (visits - converted);
}

function discount() {
  const price = cents('price');
  const rate = cents('rate');
  if (rate > 10000) throw new Error('Discount cannot exceed 100%.');
  const sale = Math.round(price * (10000 - rate) / 10000);
  return 'Sale price: ' + hundredths(sale, 1) + '\nYou save: ' + hundredths(price - sale, 1);
}

function fileSize() {
  const raw = fields.namedItem('amount').value.trim();
  if (!/^\d{1,9}(?:\.\d{1,6})?$/.test(raw)) throw new Error('Enter a nonnegative size with up to nine whole digits and six decimal places.');
  const units = {B: 1, kB: 1000, KiB: 1024, MB: 1000000, MiB: 1048576, GB: 1000000000, GiB: 1073741824};
  const bytes = Number(raw) * units[fields.namedItem('scale').value];
  if (bytes > Number.MAX_SAFE_INTEGER) throw new Error('Choose a smaller size within the safe byte range.');
  return Object.entries(units).map(([unit, factor]) =>
    unit + ': ' + Number((bytes / factor).toPrecision(15))
  ).join('\n');
}

function hexColor() {
  let hex = fields.namedItem('colorCode').value.trim().replace(/^#/, '');
  if (!/^(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(hex)) throw new Error('Enter 3 or 6 hexadecimal digits, optionally starting with #.');
  if (hex.length === 3) hex = Array.from(hex, digit => digit + digit).join('');
  const channels = hex.match(/../g).map(pair => parseInt(pair, 16));
  return 'rgb(' + channels.join(', ') + ')\n#' + hex.toUpperCase();
}

function acquisitionCost() {
  const spend = cents('marketing') + cents('sales');
  const customers = count('customers');
  if (!customers) throw new Error('Cost per acquisition is undefined with zero new customers.');
  return 'Customer acquisition cost: ' + hundredths(spend, customers) +
    '\nTotal acquisition spend: ' + hundredths(spend, 1);
}

function vat() {
  const amount = cents('amount');
  const rate = cents('rate');
  if (rate > 10000) throw new Error('Enter a rate between 0 and 100%.');
  const included = fields.namedItem('basis').value === 'gross';
  const tax = Math.round(amount * rate / (included ? 10000 + rate : 10000));
  const net = included ? amount - tax : amount;
  return 'Net: ' + hundredths(net, 1) + '\nVAT: ' + hundredths(tax, 1) +
    '\nGross: ' + hundredths(net + tax, 1);
}

function dateDifference() {
  const start = fields.namedItem('first').valueAsNumber;
  const end = fields.namedItem('last').valueAsNumber;
  if (end < start) throw new Error('End date must be on or after the start date.');
  const days = (end - start) / 86400000;
  return 'Elapsed days: ' + days + '\nDays including both dates: ' + (days + 1) +
    '\nFull weeks: ' + Math.floor(days / 7) + '\nRemaining days: ' + days % 7;
}

function cssLength() {
  function size(name) {
    const raw = fields.namedItem(name).value.trim();
    if (!/^\d{1,6}(?:\.\d{1,6})?$/.test(raw)) throw new Error('Use up to six whole digits and six decimal places.');
    return Number(raw);
  }
  const root = size('rootSize');
  if (!root) throw new Error('Root font size must be above zero.');
  const amount = size('lengthValue');
  const pixels = fields.namedItem('unit').value === 'px' ? amount : amount * root;
  return 'Pixels: ' + Number(pixels.toPrecision(12)) + 'px\nRoot ems: ' +
    Number((pixels / root).toPrecision(12)) + 'rem';
}

function formatJsonArray(items) {
  const compact = fields.namedItem('jsonLayout')?.value === 'compact';
  return JSON.stringify(items, null, compact ? 0 : 2);
}

function csvToJson() {
  const csv = fields.namedItem('csv').value.replace(/^\uFEFF/, '');
  if (!csv.trim() || csv.length > 100000) throw new Error('Enter 1 to 100,000 characters of CSV.');
  const records = [];
  let headers;
  let cursor = 0;
  // Consume an entire quoted or plain field and its delimiter on each step.
  const field = /(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/y;
  while (cursor < csv.length) {
    const row = [];
    let delimiter;
    do {
      field.lastIndex = cursor;
      const match = field.exec(csv);
      if (!match) throw new Error('Check quotation marks in record ' + (records.length + 2) + '.');
      row.push(match[1] === undefined ? match[2] : match[1].replace(/""/g, '"'));
      if (row.length > 100) throw new Error('Use up to 100 columns.');
      delimiter = match[3];
      cursor = field.lastIndex;
    } while (delimiter === ',');
    if (!headers) {
      headers = row.map(name => name.trim());
      if (headers.includes('') || new Set(headers).size !== headers.length) {
        throw new Error('Give each column a unique, nonempty header.');
      }
    } else {
      if (row.length !== headers.length) throw new Error('Check the column count in record ' + (records.length + 2) + '.');
      if (records.length >= 1000) throw new Error('Use up to 1,000 data rows.');
      records.push(Object.fromEntries(headers.map((name, index) => [name, row[index]])));
    }
  }
  if (!records.length) throw new Error('Add a data row below the header.');
  return formatJsonArray(records);
}

function averageRevenue() {
  const accounts = count('accounts', 'account');
  if (!accounts) throw new Error('Enter at least one paying account.');
  return 'Monthly revenue per paying account: ' + hundredths(cents('mrr'), accounts);
}

function annualGrowth() {
  const initial = cents('initial');
  const finalValue = cents('ending');
  const years = count('years', 'year');
  if (!initial) throw new Error('Enter a starting value above zero.');
  if (years < 1 || years > 100) throw new Error('Enter 1 to 100 complete years.');
  const rate = Math.pow(finalValue / initial, 1 / years) - 1;
  return 'Compound annual growth rate: ' + Number((rate * 100).toFixed(4)) + '%';
}

function decimalHours() {
  const time = fields.namedItem('duration').value.trim();
  const match = /^(\d{1,6}):([0-5]\d)$/.exec(time);
  if (!match) throw new Error('Enter hours and two minute digits, such as 2:05.');
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return 'Decimal hours: ' + Number((minutes / 60).toFixed(6)) + '\nTotal minutes: ' + minutes;
}

function aspectRatio() {
  const width = count('sourceWidth', 'pixel');
  const height = count('sourceHeight', 'pixel');
  const target = count('targetWidth', 'pixel');
  if (!width || !height || !target) throw new Error('Each dimension must be at least one pixel.');
  let a = width;
  let b = height;
  while (b) [a, b] = [b, a % b];
  // Nine-digit dimensions can multiply beyond the safe integer range.
  const newHeight = Number((BigInt(target) * BigInt(height) + BigInt(Math.floor(width / 2))) / BigInt(width));
  if (!newHeight || newHeight > 999999999) throw new Error('Choose a width that produces a height between 1 and 999,999,999 pixels.');
  return 'Aspect ratio: ' + (width / a) + ':' + (height / a) +
    '\nResized dimensions: ' + target + ' × ' + newHeight + ' px';
}

function uniqueLines() {
  const lines = fields.namedItem('lines').value.split('\n');
  const ignoreCase = fields.namedItem('comparison').value === 'lower';
  const seen = new Set();
  const kept = [];
  let duplicates = 0;
  for (const line of lines) {
    const value = line.trim();
    if (!value) continue;
    const key = ignoreCase ? value.toLowerCase() : value;
    if (seen.has(key)) {
      duplicates++;
    } else {
      seen.add(key);
      kept.push(value);
    }
  }
  if (!kept.length) throw new Error('Enter at least one nonblank line.');
  return 'Unique lines: ' + kept.length + '\nDuplicates removed: ' + duplicates + '\n\n' + kept.join('\n');
}

function runway() {
  const balance = cents('balance');
  const burn = cents('expenses') - cents('inflow');
  if (burn <= 0) return 'No cash depletion at these rates.\nMonthly surplus: ' + hundredths(-burn, 1);
  return 'Monthly net burn: ' + hundredths(burn, 1) +
    '\nEstimated runway (months): ' + hundredths(balance * 100, burn) +
    '\nFull months covered: ' + Math.floor(balance / burn);
}

function billableRate() {
  const target = cents('income') + cents('overhead');
  const weeks = count('weeks', 'week');
  const hours = count('hours', 'hour');
  if (weeks < 1 || weeks > 52 || hours < 1 || hours > 168) {
    throw new Error('Use 1 to 52 working weeks and 1 to 168 billable hours per week.');
  }
  const total = weeks * hours;
  return 'Minimum hourly rate: ' + hundredths(Math.ceil(target / total), 1) +
    '\nAnnual billable hours: ' + total + '\nAnnual revenue needed: ' + hundredths(target, 1);
}

function weightedAverage() {
  const rows = fields.namedItem('pairs').value.split('\n').filter(line => line.trim());
  if (!rows.length || rows.length > 1000) throw new Error('Enter 1 to 1,000 nonempty rows.');
  let sum = 0;
  let total = 0;
  for (const [index, row] of rows.entries()) {
    const pair = /^\s*(-?\d{1,9}(?:\.\d{1,4})?)\s*,\s*(\d{1,9}(?:\.\d{1,4})?)\s*$/.exec(row);
    if (!pair) throw new Error('Check entry ' + (index + 1) + '. Use value,weight with a nonnegative weight.');
    const weight = Number(pair[2]);
    sum += Number(pair[1]) * weight;
    total += weight;
  }
  if (!total) throw new Error('At least one weight must be positive.');
  return 'Weighted average: ' + Number((sum / total).toFixed(4)) +
    '\nTotal weight: ' + Number(total.toFixed(4));
}

function colorContrast() {
  function luminance(name) {
    let hex = fields.namedItem(name).value.trim().replace(/^#/, '');
    if (!/^(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(hex)) throw new Error('Enter two opaque 3- or 6-digit HEX colors.');
    if (hex.length === 3) hex = Array.from(hex, digit => digit + digit).join('');
    const linear = hex.match(/../g).map(pair => {
      const channel = parseInt(pair, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  }
  const fg = luminance('foreground');
  const bg = luminance('background');
  const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  const verdict = threshold => ratio >= threshold ? 'Pass' : 'Fail';
  return 'Contrast: ' + ratio.toFixed(3) + ':1\nAA normal text: ' + verdict(4.5) +
    '\nAA large text: ' + verdict(3) + '\nAAA normal text: ' + verdict(7) +
    '\nAAA large text: ' + verdict(4.5);
}

function slugify() {
  const title = fields.namedItem('heading').value.trim();
  const separator = fields.namedItem('separator').value;
  const slug = title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, separator).replace(/^[-_]|[-_]$/g, '');
  if (!slug) throw new Error('Include at least one Latin letter or digit that converts to ASCII.');
  return slug;
}

function campaignUrl() {
  const raw = fields.namedItem('destination').value.trim();
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Enter a complete HTTP or HTTPS address.');
  }
  if (!/^https?:\/\/[^/\\\s]/i.test(raw) || url.username || url.password || /\s/.test(raw)) {
    throw new Error('Use an HTTP or HTTPS link without credentials or spaces.');
  }
  for (const key of ['source', 'medium', 'campaign', 'term', 'content']) {
    const value = fields.namedItem('tag_' + key).value.trim();
    if (!value && ['source', 'medium', 'campaign'].includes(key)) {
      throw new Error('Provide a source, medium and campaign name.');
    }
    if (value) url.searchParams.set('utm_' + key, value);
    else url.searchParams.delete('utm_' + key);
  }
  return url.href;
}

function payback() {
  const cost = cents('acquisition');
  const sales = cents('monthlySales');
  const service = cents('monthlyCost');
  const gross = sales - service;
  if (!cost) return 'Payback period: 0 months (no acquisition cost).';
  if (gross <= 0) throw new Error('Monthly revenue must exceed direct costs to recover the acquisition cost.');
  return 'Monthly gross profit: ' + hundredths(gross, 1) +
    '\nPayback period (months): ' + hundredths(cost * 100, gross) +
    '\nWhole billing periods needed: ' + Math.ceil(cost / gross);
}

function workingDays() {
  const start = fields.namedItem('startDate').valueAsNumber;
  const days = count('days', 'business day');
  if (days > 1000000) throw new Error('Use up to 1,000,000 working days.');
  const date = new Date(start);
  let remaining = days;
  // Consume a weekend start separately so five days from Saturday ends on Friday.
  if (remaining && [0, 6].includes(date.getUTCDay())) {
    date.setUTCDate(date.getUTCDate() + (date.getUTCDay() === 6 ? 2 : 1));
    remaining--;
  }
  const tail = remaining % 5;
  const weekend = date.getUTCDay() + tail > 5 ? 2 : 0;
  date.setUTCDate(date.getUTCDate() + Math.floor(remaining / 5) * 7 + tail + weekend);
  if (date.getUTCFullYear() > 9999) throw new Error('Choose a date that ends before year 10000.');
  return 'End date: ' + date.toISOString().slice(0, 10) +
    '\nElapsed calendar days: ' + (date.getTime() - start) / 86400000;
}

function unitPrice() {
  const priceA = cents('priceA');
  const priceB = cents('priceB');
  const unitsA = count('unitsA', 'unit');
  const unitsB = count('unitsB', 'unit');
  if (!unitsA || !unitsB) throw new Error('Both quantities must be positive.');
  // Compare exact fractions even when displayed unit prices round to the same value.
  const left = BigInt(priceA) * BigInt(unitsB);
  const right = BigInt(priceB) * BigInt(unitsA);
  const verdict = left === right ? 'Equal unit prices' : (left < right ? 'A' : 'B') + ' costs less per unit';
  return verdict + '\nA per unit: ' + (priceA / 100 / unitsA).toFixed(6) +
    '\nB per unit: ' + (priceB / 100 / unitsB).toFixed(6);
}

function escapeHtml() {
  const escapes = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'};
  return fields.namedItem('snippet').value.replace(/[&<>"']/g, character => escapes[character]);
}

function queryPairs() {
  const raw = fields.namedItem('queryText').value.trim();
  let query = raw.split('#')[0];
  if (/^https?:\/\//i.test(raw)) {
    try {
      query = new URL(raw).search.slice(1);
    } catch {
      throw new Error('Check the address or paste only the query string.');
    }
  } else {
    query = query.replace(/^\?/, '');
  }
  if (!query || !query.includes('=')) throw new Error('Include a query such as page=2.');
  const pairs = [];
  function decode(part) {
    try {
      return decodeURIComponent(part.replace(/\+/g, ' '));
    } catch {
      throw new Error('Check percent escapes and UTF-8 characters.');
    }
  }
  for (const entry of query.split('&')) {
    if (!entry) continue;
    const split = entry.indexOf('=');
    const key = split < 0 ? entry : entry.slice(0, split);
    const value = split < 0 ? '' : entry.slice(split + 1);
    pairs.push([decode(key), decode(value)]);
    if (pairs.length > 1000) throw new Error('Use at most 1,000 parameters.');
  }
  return JSON.stringify(pairs);
}

function lifetimeValue() {
  const revenue = cents('monthly');
  const direct = cents('serviceCost');
  const lost = cents('churnRate');
  if (lost < 1 || lost > 10000) throw new Error('Enter monthly churn from 0.01 to 100 percent.');
  if (direct > revenue) throw new Error('Direct cost must be at most monthly revenue.');
  return 'Expected lifetime in months: ' + hundredths(1000000, lost) +
    '\nEstimated lifetime gross profit: ' + hundredths((revenue - direct) * 10000, lost);
}

function orderValue() {
  const total = cents('orderTotal');
  const orders = count('orders', 'order');
  if (!orders) throw new Error('Enter at least one order.');
  return 'Average order value: ' + hundredths(total, orders);
}

function linesToJson() {
  const raw = fields.namedItem('plainLines').value;
  const values = raw.split('\n').filter(line => line.trim());
  if (!values.length) throw new Error('Enter at least one nonblank line.');
  if (values.length > 5000) throw new Error('Use up to 5,000 nonblank lines.');
  return formatJsonArray(values);
}

function clickCost() {
  const spend = cents('adCost');
  const clicks = count('clicks', 'click');
  if (!clicks) throw new Error('Enter at least one click.');
  return 'Average cost per click: ' + hundredths(spend, clicks) +
    '\nCost per 1,000 clicks: ' + hundredths(spend * 1000, clicks);
}

function retention() {
  const start = cents('startingMrr');
  const lost = cents('lostMrr') + cents('downgrades');
  const expansion = cents('upgrades');
  if (!start) throw new Error('Starting revenue must be positive.');
  if (lost > start) throw new Error('Lost revenue and downgrades exceed starting revenue.');
  const retained = start - lost;
  return 'Net revenue retention: ' + hundredths((retained + expansion) * 10000, start) +
    '%\nGross revenue retention: ' + hundredths(retained * 10000, start) +
    '%\nEnding cohort revenue: ' + hundredths(retained + expansion, 1);
}

function reorderPoint() {
  const daily = count('daily', 'daily sales');
  const days = count('leadDays', 'day');
  const safety = count('buffer', 'buffer');
  const demand = daily * days;
  if (!Number.isSafeInteger(demand + safety)) throw new Error('Use smaller quantities to keep the total within the safe integer range.');
  return 'Reorder point: ' + (demand + safety) + ' units\nExpected sales during lead time: ' + demand;
}

function clickRate() {
  const impressions = count('impressions', 'impression');
  const clicks = count('clicks', 'click');
  if (!impressions) throw new Error('Enter at least one impression.');
  if (clicks > impressions) throw new Error('Clicks cannot exceed impressions in this model.');
  return 'Click-through rate: ' + hundredths(clicks * 10000, impressions) + '%';
}

function fluidType() {
  const minWidth = count('minWidth', 'pixel');
  const maxWidth = count('maxWidth', 'pixel');
  const minSize = count('minFont', 'pixel');
  const maxSize = count('maxFont', 'pixel');
  const root = count('fontRoot', 'pixel');
  if ([minWidth, maxWidth, minSize, maxSize, root].some(n => !n || n > 10000)) {
    throw new Error('Enter whole pixel sizes from 1 to 10,000.');
  }
  if (minWidth >= maxWidth || minSize >= maxSize) throw new Error('Both maximums must exceed the corresponding minimums.');
  const slope = (maxSize - minSize) / (maxWidth - minWidth);
  const intercept = (minSize * maxWidth - maxSize * minWidth) / (maxWidth - minWidth);
  const rounded = value => Number(value.toFixed(9));
  return 'font-size: clamp(' + rounded(minSize / root) + 'rem, ' + rounded(intercept / root) +
    'rem + ' + rounded(100 * slope) + 'vw, ' + rounded(maxSize / root) + 'rem);';
}

function jsonToCsv() {
  const source = fields.namedItem('records').value;
  let records;
  try {
    records = JSON.parse(source);
  } catch {
    throw new Error('Enter valid JSON with double-quoted keys.');
  }
  if (!Array.isArray(records) || !records.length || records.length > 1000) {
    throw new Error('Enter a JSON array with 1 to 1,000 objects.');
  }
  const columns = new Set();
  for (const row of records) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Each row must be an object.');
    for (const key of Object.keys(row)) {
      if (!key.trim()) throw new Error('Use nonblank column names.');
      columns.add(key);
      if (columns.size > 100) throw new Error('Use at most 100 distinct columns.');
    }
  }
  if (!columns.size) throw new Error('Include at least one column.');
  function cell(value) {
    if (value == null) return '';
    if (typeof value === 'object') throw new Error('Flatten nested objects and arrays first.');
    if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER)) {
      throw new Error('Quote large numbers as strings to preserve digits.');
    }
    if (typeof value === 'string' && /^[\s\uFEFF]*[=+@-]/.test(value)) {
      throw new Error('Remove formula-like text starting with =, +, - or @ before exporting.');
    }
    const text = String(value);
    return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  }
  const keys = Array.from(columns);
  const csv = [keys.map(cell).join(',')];
  for (const row of records) {
    csv.push(keys.map(key => cell(Object.hasOwn(row, key) ? row[key] : null)).join(','));
  }
  return csv.join('\r\n');
}

function feeGrossUp() {
  const target = cents('targetNet');
  const fixed = cents('flatFee');
  const rate = cents('feePercent');
  if (rate >= 10000) throw new Error('Use a fee percentage below 100.');
  const fee = amount => fixed + Math.round(amount * rate / 10000);
  // Find the first cent that covers the target after rounding the fee.
  let low = target + fixed;
  let high = 99999999999;
  if (high - fee(high) < target) throw new Error('The charge would exceed 999999999.99.');
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (middle - fee(middle) >= target) high = middle;
    else low = middle + 1;
  }
  return 'Minimum charge: ' + hundredths(low, 1) + '\nProcessing fee: ' + hundredths(fee(low), 1) +
    '\nNet proceeds: ' + hundredths(low - fee(low), 1);
}

function downtimeBudget() {
  const days = count('windowDays', 'day');
  const raw = fields.namedItem('uptimeGoal').value.trim();
  if (!days || days > 366) throw new Error('Use a period of 1 to 366 days.');
  if (!/^\d{1,3}(?:\.\d{1,6})?$/.test(raw) || Number(raw) > 100) {
    throw new Error('Use 0 to 100 percent with up to six decimals.');
  }
  const gap = 100000000 - Math.round(Number(raw) * 1000000);
  const milliseconds = Math.floor(days * 86400000 * gap / 100000000);
  const hours = Math.floor(milliseconds / 3600000);
  const minutes = Math.floor(milliseconds / 60000) % 60;
  return 'Allowed downtime: ' + hours + 'h ' + minutes + 'm ' +
    ((milliseconds % 60000) / 1000).toFixed(3) + 's\nTotal milliseconds: ' + milliseconds;
}

function compareLists() {
  function entries(name) {
    const lines = fields.namedItem(name).value.split('\n').map(line => line.trim()).filter(Boolean);
    if (!lines.length || lines.length > 5000) throw new Error('Use 1 to 5,000 nonblank lines per list.');
    return new Set(lines);
  }
  const left = entries('listA');
  const right = entries('listB');
  function group(label, items) {
    return label + ' (' + items.length + ')' + (items.length ? '\n' + items.join('\n') : '');
  }
  return [
    group('Only in A', [...left].filter(item => !right.has(item))),
    group('Only in B', [...right].filter(item => !left.has(item))),
    group('In both', [...left].filter(item => right.has(item)))
  ].join('\n\n');
}

function inventoryTurns() {
  const salesCost = cents('goodsCost');
  const total = cents('openingStock') + cents('closingStock');
  const days = count('periodDays', 'day');
  if (!total) throw new Error('Average inventory must be positive.');
  if (!days || days > 366) throw new Error('Use a period of 1 to 366 days.');
  return 'Inventory turnover: ' + hundredths(salesCost * 200, total) + '×' +
    '\nDays per turn: ' + (salesCost ? hundredths(days * total * 50, salesCost) : 'Undefined with zero sales cost');
}

function identifierCases() {
  const raw = fields.namedItem('identifier').value.trim();
  if (!/^[a-zA-Z][a-zA-Z0-9 _-]{0,199}$/.test(raw)) {
    throw new Error('Start with an ASCII letter and use only letters, digits, spaces, underscores or hyphens.');
  }
  const words = raw.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[ _-]+/).filter(Boolean);
  const capitalized = words.map(word => word[0].toUpperCase() + word.slice(1));
  return 'camelCase: ' + words[0] + capitalized.slice(1).join('') +
    '\nPascalCase: ' + capitalized.join('') + '\nsnake_case: ' + words.join('_') +
    '\nCONSTANT_CASE: ' + words.join('_').toUpperCase();
}

function uploadLimits() {
  const size = count('perFile', 'MiB');
  const files = count('fileCount', 'file');
  const overhead = count('extraSpace', 'MiB');
  if (!size || !files || !overhead) throw new Error('Use positive sizes, file counts and extra space.');
  const total = size * files + overhead;
  if (total > 2047) throw new Error('Keep the full request at or below 2,047 MiB.');
  return 'File payload: ' + (size * files) + ' MiB\n' +
    'upload_max_filesize = ' + size + 'M\npost_max_size = ' + total + 'M\nmax_file_uploads = ' + files;
}

function pageOffset() {
  const total = count('rowCount', 'row');
  const size = count('pageSize', 'row');
  const page = count('pageNumber', 'page');
  if (!size || !page) throw new Error('Page size and page number must be positive.');
  const pages = Math.ceil(total / size);
  if (!total) return 'No rows to display. Total pages: 0';
  if (page > pages) throw new Error('Last available page: ' + pages);
  const skip = (page - 1) * size;
  return 'LIMIT ' + size + ' OFFSET ' + skip + '\nRows: ' + (skip + 1) +
    ' to ' + Math.min(skip + size, total) + '\nTotal pages: ' + pages;
}

function valueToCost() {
  const value = cents('grossValue');
  const cost = cents('customerCost');
  if (!cost) throw new Error('Enter a positive acquisition cost.');
  return 'LTV:CAC ratio: ' + hundredths(value * 100, cost) +
    ':1\nLifetime gross profit after acquisition: ' + ((value - cost) / 100).toFixed(2);
}

function salesOutstanding() {
  const receivables = cents('openInvoices');
  const credit = cents('creditSales');
  const days = count('periodDays', 'day');
  if (!credit) throw new Error('Enter positive net credit sales.');
  if (!days || days > 366) throw new Error('Use 1 to 366 days.');
  // Multiply in BigInt to retain cents for large balances over long periods.
  const scaled = BigInt(receivables) * BigInt(days) * 100n;
  const divisor = BigInt(credit);
  const rounded = (scaled + divisor / 2n) / divisor;
  return 'Days sales outstanding: ' + (rounded / 100n) + '.' +
    String(rounded % 100n).padStart(2, '0') + ' days';
}

function impressionCost() {
  const spend = cents('mediaSpend');
  const impressions = count('adViews', 'impression');
  if (!impressions) throw new Error('Enter at least one impression.');
  return 'Cost per 1,000 impressions: ' + hundredths(spend * 1000, impressions);
}

function queueTimeout() {
  const timeout = count('timeoutSeconds', 'second');
  const retry = count('retryAfter', 'second');
  if (!timeout || !retry) throw new Error('Use positive timeout and retry values.');
  if (timeout >= retry) {
    throw new Error('The timeout must be shorter than retry_after. The same job could run twice.');
  }
  const gap = retry - timeout;
  if (gap === 1) return 'Only 1 s before retry. Allow several seconds for the worker to exit.';
  return 'Time between timeout and retry: ' + gap +
    ' s\nAllow several seconds for the worker to exit before retry.';
}

function gridWidth() {
  const width = count('innerWidth', 'pixel');
  const columns = count('columns', 'column');
  const gap = count('gapWidth', 'pixel');
  if (!columns || !width) throw new Error('Use a positive width and column count.');
  const gaps = (columns - 1) * gap;
  if (gaps >= width) throw new Error('Column gaps leave no space for the tracks.');
  return 'Column width: ' + hundredths((width - gaps) * 100, columns) +
    ' px\nTotal gap width: ' + gaps + ' px';
}

function quickRatio() {
  const gains = cents('newMrr') + cents('expansionMrr');
  const losses = cents('churnMrr') + cents('contractionMrr');
  if (!losses) return 'Ratio undefined with zero losses. MRR gained: ' + (gains / 100).toFixed(2);
  return 'SaaS quick ratio: ' + hundredths(gains * 100, losses) +
    '\nNet MRR change: ' + ((gains - losses) / 100).toFixed(2);
}

function targetPrice() {
  const cost = cents('unitCost');
  const target = cents('targetMargin');
  if (!cost) throw new Error('Enter a positive unit cost.');
  if (target >= 10000) throw new Error('Target margin must be below 100%.');
  // Round up so the quoted price meets the requested margin.
  const price = Math.ceil(cost * 10000 / (10000 - target));
  return 'Minimum selling price: ' + (price / 100).toFixed(2) +
    '\nGross profit per unit: ' + ((price - cost) / 100).toFixed(2);
}

function leadCost() {
  const spend = cents('campaignSpend');
  const leads = count('leads', 'lead');
  if (!leads) throw new Error('Enter at least one lead.');
  return 'Cost per lead: ' + hundredths(spend, leads);
}

function laravelPaths() {
  const raw = fields.namedItem('payload').value;
  if (raw.length > 50000) throw new Error('Use up to 50,000 characters.');
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Enter valid JSON.');
  }
  if (!data || typeof data !== 'object' || !Object.keys(data).length) {
    throw new Error('Start with a nonempty JSON object or array.');
  }
  const paths = [];
  function visit(value, path) {
    if (path.length > 32) throw new Error('Use up to 32 levels.');
    if (value && typeof value === 'object' && Object.keys(value).length) {
      for (const [key, child] of Object.entries(value)) {
        if (!key.trim() || /[.*\\\x00-\x1f]/.test(key)) {
          throw new Error('Avoid blank keys, dots, asterisks, backslashes and control characters.');
        }
        visit(child, [...path, key]);
      }
      return;
    }
    if (paths.length >= 1000) throw new Error('Use up to 1,000 paths.');
    paths.push(path.join('.'));
  }
  visit(data, []);
  return paths.join('\n');
}

function pdoList() {
  const lines = fields.namedItem('bindings').value.split('\n').filter(line => line.trim());
  if (!lines.length || lines.length > 1000) throw new Error('Use 1 to 1,000 nonblank lines.');
  return 'IN (' + Array(lines.length).fill('?').join(', ') + ')\nBindings: ' + lines.length;
}

function annualSavings() {
  const year = cents('monthlyPrice') * 12;
  const annual = cents('annualPrice');
  if (!year) throw new Error('Enter a positive monthly price.');
  const difference = year - annual;
  return 'Annual plan per month: ' + hundredths(annual, 12) +
    (difference < 0 ? '\nExtra yearly cost: ' : '\nYearly savings: ') +
    (Math.abs(difference) / 100).toFixed(2) +
    ' (' + hundredths(Math.abs(difference) * 10000, year) + '%)';
}

function utilization() {
  const available = cents('availableHours');
  const billed = cents('billableHours');
  if (!available) throw new Error('Enter positive available hours.');
  if (billed > available) throw new Error('Billable hours exceed available hours.');
  return 'Billable utilization: ' + hundredths(billed * 10000, available) +
    '%\nNon-billable hours: ' + ((available - billed) / 100).toFixed(2);
}

function cartAbandonment() {
  const carts = count('createdCarts', 'cart');
  const purchases = count('convertedCarts', 'cart');
  if (!carts) throw new Error('Enter at least one cart.');
  if (purchases > carts) throw new Error('Completed carts exceed created carts.');
  const abandoned = carts - purchases;
  return 'Abandoned carts: ' + abandoned + '\nAbandonment rate: ' +
    hundredths(abandoned * 10000, carts) + '%';
}

function formCapacity() {
  const limit = count('inputLimit', 'variable');
  const fixed = count('fixedInputs', 'fixed field');
  const perRow = count('rowInputs', 'field');
  const rows = count('rowTotal', 'row');
  if (!limit || !perRow) throw new Error('Use a positive limit and at least one field per row.');
  const maxRows = Math.max(0, Math.floor((limit - fixed) / perRow));
  // A large row count times the fields per row can exceed Number precision.
  const total = BigInt(fixed) + BigInt(perRow) * BigInt(rows);
  const remaining = BigInt(limit) - total;
  return 'Submitted variables: ' + total + '\nMaximum complete rows: ' + maxRows +
    (remaining < 0n ? '\nOver limit by: ' + (-remaining) : '\nUnused slots: ' + remaining);
}

function imageCandidate() {
  const slot = count('slotWidth', 'pixel');
  const density = cents('pixelRatio');
  if (!slot || !density || density > 1000) throw new Error('Use a positive width and a pixel ratio from 0.01 to 10.');
  const sizes = fields.namedItem('widths').value.split(',').map(item => item.trim());
  if (sizes.length > 50 || sizes.some(item => !/^[1-9]\d{0,8}$/.test(item))) {
    throw new Error('Use 1 to 50 comma-separated positive whole widths without leading zeros.');
  }
  const target = Math.ceil(slot * density / 100);
  const widths = sizes.map(Number).sort((a, b) => a - b);
  const match = widths.find(width => width >= target);
  return 'Target width: ' + target + ' px\n' + (match
    ? 'Smallest suitable candidate: ' + match + 'w'
    : 'Largest candidate falls short by ' + (target - widths.at(-1)) + ' px.');
}

function ruleOfForty() {
  function percentage(name) {
    const raw = fields.namedItem(name).value.trim();
    if (!/^-?\d{1,4}(?:\.\d{1,2})?$/.test(raw)) {
      throw new Error('Enter signed percentages with up to four whole digits and two decimals.');
    }
    return Math.round(Number(raw) * 100);
  }
  const score = percentage('growthRate') + percentage('ebitdaMargin');
  const gap = score - 4000;
  const comparison = gap === 0 ? 'Exactly at 40' :
    (Math.abs(gap) / 100).toFixed(2) + ' points ' + (gap > 0 ? 'above' : 'below') + ' 40';
  return 'Rule of 40 score: ' + (score / 100).toFixed(2) + '%\n' + comparison;
}

function projectEstimate() {
  const low = cents('optimistic');
  const likely = cents('mostLikely');
  const high = cents('pessimistic');
  if (!high || low > likely || likely > high) {
    throw new Error('Keep estimates in ascending order and use a positive upper estimate.');
  }
  return 'Expected hours: ' + hundredths(low + 4 * likely + high, 6) +
    '\nEstimated standard deviation: ' + hundredths(high - low, 6) + ' hours';
}

function refundRates() {
  const orders = count('totalOrders', 'order');
  const refunded = count('refundedOrders', 'order');
  const sales = cents('grossSales');
  const refunds = cents('refundValue');
  if (!orders || !sales) throw new Error('Enter positive orders and sales.');
  if (refunded > orders || refunds > sales) throw new Error('Refunds exceed the original totals.');
  if (Boolean(refunded) !== Boolean(refunds)) throw new Error('Check both refund counts and amounts.');
  return 'Orders refunded: ' + hundredths(refunded * 10000, orders) +
    '%\nSales refunded: ' + hundredths(refunds * 10000, sales) +
    '%\nSales after refunds: ' + ((sales - refunds) / 100).toFixed(2);
}

function poolSize() {
  const memory = count('totalMemory', 'MiB');
  const reserve = count('reservedMemory', 'MiB');
  const worker = count('workerMemory', 'MiB');
  if (!worker || reserve >= memory) throw new Error('Use a positive worker size and reserve less than total memory.');
  const available = memory - reserve;
  const workers = Math.floor(available / worker);
  return 'Memory budget: ' + available + ' MiB\n' + (workers
    ? 'Worker capacity: ' + workers + '\nUnused memory: ' + (available % worker) + ' MiB'
    : 'No worker fits this budget.');
}

function batchTiming() {
  const requests = count('requests', 'request');
  const quota = count('quota', 'request');
  const seconds = count('windowSeconds', 'second');
  if (!requests || !quota || !seconds) throw new Error('Use positive requests, quota and window length.');
  const windows = Math.ceil(requests / quota);
  return 'Windows needed: ' + windows + '\nLast batch starts after ' +
    BigInt(windows - 1) * BigInt(seconds) + ' seconds\nRequests in last batch: ' +
    (requests - (windows - 1) * quota);
}

function trialTarget() {
  const goal = count('paidGoal', 'subscriber');
  const rate = cents('trialPercent');
  if (!rate || rate > 10000) throw new Error('Use a conversion rate from 0.01 to 100%.');
  return 'Trials needed: ' + Math.ceil(goal * 10000 / rate);
}

function minimumRoas() {
  const sales = cents('orderRevenue');
  const costs = cents('variableCosts');
  if (!sales || costs >= sales) throw new Error('Revenue must exceed variable costs.');
  const contribution = sales - costs;
  const minimum = Math.ceil(sales * 100 / contribution);
  return 'Maximum ad spend per order: ' + (contribution / 100).toFixed(2) +
    '\nBreak-even ROAS (rounded up): ' + (minimum / 100).toFixed(2) + '×';
}

function sellThrough() {
  const available = count('openingStock', 'unit') + count('stockReceived', 'unit');
  const sold = count('stockSold', 'unit');
  if (!available) throw new Error('Enter at least one available unit.');
  if (sold > available) throw new Error('Sold units exceed available stock.');
  return 'Sell-through: ' + hundredths(sold * 10000, available) +
    '%\nUnits remaining: ' + (available - sold);
}

function cronMinutes() {
  const step = count('minuteStep', 'minute');
  if (!step || step > 59) throw new Error('Enter a step from 1 to 59 minutes.');
  const marks = [];
  for (let minute = 0; minute < 60; minute += step) {
    marks.push(':' + String(minute).padStart(2, '0'));
  }
  const gap = 60 % step || step;
  return '*/' + step + ' * * * *\nMinutes each hour: ' + marks.join(', ') +
    '\nGap to next hour: ' + gap + ' min\nRuns per 24 hours: ' + marks.length * 24 +
    (gap === step ? '\nEven spacing.' : '\nUneven spacing at the hour boundary.');
}

function boxSizing() {
  const width = cents('declaredWidth');
  const padding = cents('sidePadding');
  const border = cents('sideBorder');
  const extra = 2 * (padding + border);
  const px = value => (value / 100).toFixed(2) + ' px';
  return 'content-box: ' + px(width + extra) + ' outer, ' + px(width) + ' content\n' +
    'border-box: ' + px(Math.max(width, extra)) + ' outer, ' +
    px(Math.max(0, width - extra)) + ' content';
}

function salesVelocity() {
  const deals = count('opportunities', 'deal');
  const value = cents('dealValue');
  const rate = cents('winPercent');
  const days = count('cycleDays', 'day');
  if (!days || rate > 10000) throw new Error('Use a positive cycle and a win rate up to 100%.');
  // Multiply before rounding to preserve fractional expected wins.
  const weighted = BigInt(deals) * BigInt(value) * BigInt(rate);
  const divisor = BigInt(days) * 10000n;
  const daily = (weighted + divisor / 2n) / divisor;
  return 'Expected wins: ' + hundredths(deals * rate, 100) +
    '\nRevenue per day: ' + (daily / 100n) + '.' + String(daily % 100n).padStart(2, '0');
}

function arrPerEmployee() {
  const arr = cents('recurringRevenue');
  const people = cents('equivalentStaff');
  if (!people) throw new Error('Enter a positive team size.');
  return 'ARR per FTE: ' + hundredths(arr * 100, people);
}

function channelPrice() {
  const retail = cents('retailPrice');
  const retailer = cents('retailMargin');
  const distributor = cents('distributionMargin');
  if (!retail || retailer >= 10000 || distributor >= 10000) {
    throw new Error('Use a positive retail price and margins below 100%.');
  }
  // Round down at each handoff to protect each buyer’s margin.
  const wholesale = Math.floor(retail * (10000 - retailer) / 10000);
  const supplier = Math.floor(wholesale * (10000 - distributor) / 10000);
  if (!supplier) throw new Error('No positive supplier price fits these margins at two decimals.');
  return 'Retailer pays at most: ' + (wholesale / 100).toFixed(2) +
    '\nDistributor pays supplier at most: ' + (supplier / 100).toFixed(2);
}

function indexBudget() {
  const limit = count('keyLimit', 'byte');
  const other = count('otherBytes', 'byte');
  const length = count('columnChars', 'character');
  if (!limit || !length) throw new Error('Use a positive byte limit and column length.');
  const used = other + length * 4;
  return 'Maximum utf8mb4 characters: ' + Math.max(0, Math.floor((limit - other) / 4)) +
    '\nEstimated key size: ' + used + ' bytes\n' +
    (used > limit ? 'Over budget by ' + (used - limit) : 'Bytes left: ' + (limit - used));
}

function staggerTime() {
  const items = count('itemTotal', 'element');
  const duration = count('durationMs', 'millisecond');
  const interval = count('staggerMs', 'millisecond');
  if (!items || items > 1000000) throw new Error('Enter 1 to 1,000,000 elements.');
  const delay = (items - 1) * interval;
  return 'Last animation starts: ' + delay + ' ms\nSequence ends: ' +
    (delay + duration) + ' ms';
}

function burnMultiple() {
  const burn = cents('netBurn');
  const growth = cents('endArr') - cents('startArr');
  if (growth <= 0) throw new Error('ARR must grow for a meaningful burn multiple.');
  return 'Net new ARR: ' + (growth / 100).toFixed(2) +
    '\nBurn multiple: ' + hundredths(burn * 100, growth) + '×';
}

function projectHours() {
  const budget = cents('fixedQuote');
  const expenses = cents('outsideCosts');
  const rate = cents('hourlyCost');
  if (!rate) throw new Error('Enter a positive hourly rate.');
  if (expenses > budget) throw new Error('Costs exceed the project fee.');
  const available = budget - expenses;
  const hours = Math.floor(available / rate);
  return 'Full hours available: ' + hours + '\nBudget left after full hours: ' +
    ((available % rate) / 100).toFixed(2);
}

function clickToOpen() {
  const opens = count('openedEmails', 'opener');
  const clicks = count('clickingReaders', 'reader');
  if (!opens) throw new Error('Enter at least one unique opener.');
  if (clicks > opens) throw new Error('Clicking readers exceed recorded openers.');
  return 'Click-to-open rate: ' + hundredths(clicks * 10000, opens) +
    '%\nOpeners without a click: ' + (opens - clicks);
}

function marketplaceCommission() {
  const subtotal = cents('sellerSubtotal');
  const discount = cents('sellerDiscount');
  const rate = cents('platformRate');
  if (!subtotal) throw new Error('Use a positive seller subtotal.');
  if (discount > subtotal) throw new Error('Discount exceeds the seller subtotal.');
  if (rate > 10000) throw new Error('Commission cannot exceed 100%.');

  const payment = subtotal - discount;
  const originalFee = Math.round(subtotal * rate / 10000);
  const discountedFee = Math.round(payment * rate / 10000);
  const money = value => (value / 100).toFixed(2);
  return [
    'Customer pays: ' + money(payment),
    'After discount: fee ' + money(discountedFee) + ', seller receives ' + money(payment - discountedFee),
    'Before discount: fee ' + money(originalFee) + ', seller receives ' + money(payment - originalFee),
    'Seller gains with discount applied first: ' + money(originalFee - discountedFee)
  ].join('\n');
}

const actions = {
  margin, breakEven, timestamp, base64, formatJson, revenue, churn, change, byteCount, urlComponent,
  roas, conversionRate, discount, fileSize, hexColor,
  acquisitionCost, vat, dateDifference, cssLength, csvToJson,
  averageRevenue, annualGrowth, decimalHours, aspectRatio, uniqueLines,
  runway, billableRate, weightedAverage, colorContrast, slugify,
  campaignUrl, payback, workingDays, unitPrice, escapeHtml,
  queryPairs, lifetimeValue, orderValue, linesToJson, clickCost,
  retention, reorderPoint, clickRate, fluidType, jsonToCsv,
  feeGrossUp, downtimeBudget, compareLists, inventoryTurns, identifierCases,
  uploadLimits, pageOffset, valueToCost, salesOutstanding, impressionCost,
  queueTimeout, gridWidth, quickRatio, targetPrice, leadCost,
  laravelPaths, pdoList, annualSavings, utilization, cartAbandonment,
  formCapacity, imageCandidate, ruleOfForty, projectEstimate, refundRates,
  poolSize, batchTiming, trialTarget, minimumRoas, sellThrough,
  cronMinutes, boxSizing, salesVelocity, arrPerEmployee, channelPrice,
  indexBudget, staggerTime, burnMultiple, projectHours, clickToOpen,
  marketplaceCommission
};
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

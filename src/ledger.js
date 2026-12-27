export const symbols = { INR: '\u20B9', USD: '$', GBP: '\u00A3', EUR: '\u20AC', JPY: '\u00A5', CAD: 'CA$', AUD: 'A$' };

export function currencyCode(symbol) {
  return Object.keys(symbols).find(code => symbols[code] === symbol);
}

export function resolveCurrency(storedSymbol, rows) {
  if (storedSymbol && storedSymbol !== '?') return storedSymbol;
  // Older ledgers used INR by default. Prefer an explicit transaction code.
  const code = rows.find(row => row.currencyCode)?.currencyCode ?? 'INR';
  return symbols[code];
}

export function splitMoney(amount, days, code) {
  const scale = code === 'JPY' ? 1 : 100;
  const units = Math.round(amount * scale);
  if (!Number.isSafeInteger(units) || units / scale !== amount ||
      !Number.isInteger(days) || days < 1 || days > 366 || units < days) {
    throw new Error('Invalid amount or duration');
  }
  return Array.from({ length: days }, (_, index) =>
    (Math.floor(units / days) + (index < units % days ? 1 : 0)) / scale);
}

export function validateRows(rows, code) {
  if (!Array.isArray(rows) || !Object.prototype.hasOwnProperty.call(symbols, code)) throw new Error('Invalid ledger');
  const ids = new Set();
  for (const row of rows) {
    if (typeof row.id !== 'string' || !row.id || ids.has(row.id) ||
        typeof row.name !== 'string' || !row.name.trim() ||
        !Number.isFinite(row.amount) || row.amount <= 0 ||
        typeof row.date !== 'string' || !Number.isFinite(Date.parse(row.date)) ||
        !['income', 'expense'].includes(row.type) || row.currencyCode !== code ||
        ['category', 'description', 'paymentMode', 'paymentApp'].some(key =>
          row[key] != null && typeof row[key] !== 'string')) throw new Error('Invalid transaction');
    ids.add(row.id);
  }
  return rows;
}

export function parseBackup(text, code) {
  const data = JSON.parse(text);
  if (data.version !== 1 || data.currencyCode !== code) throw new Error('Wrong backup format or currency');
  return validateRows(data.transactions, code);
}

export function csv(rows) {
  const fields = ['id', 'date', 'type', 'amount', 'currencyCode', 'name', 'category', 'paymentMode', 'paymentApp', 'description'];
  function quote(value) {
    const raw = String(value ?? '');
    const safe = /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw;
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  return [fields.join(','), ...rows.map(row => fields.map(key => quote(row[key])).join(','))].join('\r\n');
}

export function createQueue() {
  let tail = Promise.resolve();
  return operation => {
    const result = tail.then(operation);
    tail = result.catch(() => {});
    return result;
  };
}

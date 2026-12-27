import test from 'node:test';
import assert from 'node:assert/strict';
import { symbols, currencyCode, resolveCurrency, createQueue, splitMoney, parseBackup, csv } from '../src/ledger.js';

test('failed write leaves the ledger intact and permits retry', async () => {
  const enqueue = createQueue();
  let saved = [];
  const write = (id, fail) => enqueue(async () => {
    const next = [...saved, id];
    await Promise.resolve();
    if (fail) throw new Error('Storage full');
    saved = next;
  });
  await assert.rejects(write('a', true));
  assert.deepEqual(saved, []);
  await Promise.all([write('a'), write('b')]);
  assert.deepEqual(saved, ['a', 'b']);
});

test('split retains every minor unit', () => {
  assert.deepEqual(splitMoney(10, 3, 'USD'), [3.34, 3.33, 3.33]);
  assert.deepEqual(splitMoney(5, 2, 'JPY'), [3, 2]);
  assert.throws(() => splitMoney(1.5, 1, 'JPY'));
  assert.throws(() => splitMoney(0.01, 2, 'EUR'));
});

test('restore rejects duplicate ids, wrong currencies and invalid amounts', () => {
  const row = { id: '1', type: 'expense', currencyCode: 'CAD', amount: 2,
    date: '2026-12-27T12:00:00Z', name: '=1+1' };
  const backup = transactions => JSON.stringify({ version: 1, currencyCode: 'CAD', transactions });
  assert.deepEqual(parseBackup(backup([row]), 'CAD'), [row]);
  assert.throws(() => parseBackup(backup([row, row]), 'CAD'));
  assert.throws(() => parseBackup(backup([row]), 'USD'));
  assert.throws(() => parseBackup(backup([{ ...row, amount: -1 }]), 'CAD'));
  assert.ok(csv([row]).includes("'=1+1"));
});

test('currency options round-trip and recover damaged symbols', () => {
  for (const [code, symbol] of Object.entries(symbols)) {
    assert.notEqual(symbol, '?');
    assert.equal(currencyCode(symbol), code);
    assert.equal(resolveCurrency('?', [{ currencyCode: code }]), symbol);
  }
  assert.equal(resolveCurrency('?', []), '\u20B9');
});

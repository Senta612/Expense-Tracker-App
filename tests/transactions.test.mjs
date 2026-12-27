import test from 'node:test';
import assert from 'node:assert/strict';
import { transactionMatcher, yesterdayRange, previewExpense } from '../src/transactions.js';
import { splitMoney } from '../src/ledger.js';

test('yesterday spans the previous local calendar day across year, leap and DST boundaries', () => {
  for (const [now, expected] of [
    [new Date(2026, 0, 1, 8), new Date(2025, 11, 31)],
    [new Date(2024, 2, 1, 12), new Date(2024, 1, 29)],
    [new Date(2026, 2, 9, 12), new Date(2026, 2, 8)],
    [new Date(2026, 10, 2, 12), new Date(2026, 10, 1)],
  ]) {
    const { start, end } = yesterdayRange(now);
    assert.equal(start.getTime(), expected.getTime());
    assert.equal(end.getTime(), new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime());
  }
});

test('search matches all words across fields and supports older records', () => {
  const row = { name: 'Lunch', amount: 200, paymentMode: 'Cash', category: 'Food', description: 'Office' };
  assert.ok(transactionMatcher(' CASH  lunch ')(row));
  assert.ok(transactionMatcher('food 200 office')(row));
  assert.ok(transactionMatcher('paytm')({ paymentApp: 'Paytm' }));
  assert.ok(!transactionMatcher('cash taxi')(row));
  assert.ok(transactionMatcher('   ')({}));
  assert.ok(transactionMatcher('20')({ amount: 200 }));
});

test('preview adjusts the original only when it belongs to the budget period', () => {
  const start = new Date(2026, 0, 1);
  const end = new Date(2026, 1, 0, 23, 59, 59, 999);
  const original = { date: start.toISOString(), amount: 20 };
  assert.equal(previewExpense(10, original, start, [35], start, end), -5);
  assert.equal(previewExpense(10, original, new Date(2026, 1, 1), [35], start, end), 30);
  assert.equal(previewExpense(10, { date: new Date(2025, 11, 31), amount: 20 }, start, [35], start, end), -25);
  assert.equal(previewExpense(3, null, end, splitMoney(10, 3, 'USD'), start, end), -0.34);
});

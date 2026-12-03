const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../pricing.js');

test('basic example: 1000 for 5 months at 2.6%', () => {
  const r = P.calculate({ cost: 1000, months: 5 });
  assert.equal(r.sellingPrice, 1130);
  assert.equal(r.profit, 130);
  assert.ok(Math.abs(r.markupPct - 13) < 1e-9);
});

test('zero months or empty cost gives no profit and no markup', () => {
  assert.deepEqual(
    [P.calculate({ cost: 500, months: 0 }).profit, P.calculate({ cost: 500, months: 0 }).markupPct],
    [0, 0]
  );
  const r = P.calculate({ cost: 0, months: 12 });
  assert.equal(r.sellingPrice, 0);
  assert.equal(r.markupPct, 0);
});

test('negative / NaN-ish input is treated as zero', () => {
  const r = P.calculate({ cost: -10, months: -3 });
  assert.equal(r.sellingPrice, 0);
  assert.equal(P.calculate({ cost: NaN, months: NaN }).sellingPrice, 0);
});

test('rounds half up, free of float noise', () => {
  assert.equal(P.roundHalfUp(100.4999), 100);           // genuinely below .5 stays below
  assert.equal(P.roundHalfUp(1.005 * 100), 101);        // 100.49999999999999 from float math → .5 intent
  assert.equal(P.roundHalfUp(1282.4999), 1282);
  assert.equal(P.roundHalfUp(1282.5), 1283);
});

test('cost with sub-cent precision rounds to cents before pricing', () => {
  const r = P.calculate({ cost: 10.005, months: 0 });
  assert.equal(r.cost, 10.01);
  assert.equal(r.sellingPrice, 10.01);
});

test('profit always equals selling price minus cost, in exact units', () => {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 5000; i++) {
    const r = P.calculate({
      cost: Math.round(rnd() * 1e7) / 100,
      months: Math.floor(rnd() * 120),
      ratePct: Math.round(rnd() * 100) / 10,
    });
    assert.equal(r.units.profit, r.units.sellingPrice - r.units.cost);
    assert.ok(r.units.profit >= 0);
  }
});

test('custom rate and zero-decimal currencies (JPY)', () => {
  const r = P.calculate({ cost: 1000, months: 10, ratePct: 1.5, decimals: 0 });
  assert.equal(r.sellingPrice, 1150);
  const odd = P.calculate({ cost: 999, months: 1, ratePct: 2.6, decimals: 0 });
  assert.equal(odd.sellingPrice, 1025); // 1024.974 → 1025
  assert.equal(Number.isInteger(odd.profit), true);
});

test('largest allowed inputs stay finite and exact', () => {
  const r = P.calculate({ cost: P.MAX_COST, months: P.MAX_MONTHS, ratePct: P.MAX_RATE_PCT });
  assert.ok(Number.isSafeInteger(r.units.sellingPrice));
  assert.equal(r.units.profit, r.units.sellingPrice - r.units.cost);
});

test('parseCost / parseMonths', () => {
  assert.deepEqual(P.parseCost(''), { value: 0, clamped: false });
  assert.deepEqual(P.parseCost('abc'), { value: 0, clamped: false });
  assert.deepEqual(P.parseCost('-5'), { value: 0, clamped: false });
  assert.deepEqual(P.parseCost('12.5'), { value: 12.5, clamped: false });
  assert.deepEqual(P.parseCost('1e12'), { value: P.MAX_COST, clamped: true });
  assert.deepEqual(P.parseMonths('7.9'), { value: 7, clamped: false });
  assert.deepEqual(P.parseMonths('99999'), { value: P.MAX_MONTHS, clamped: true });
});

test('parseRate falls back to the default when blank or invalid', () => {
  assert.equal(P.parseRate('').value, P.DEFAULT_RATE_PCT);
  assert.equal(P.parseRate('x').value, P.DEFAULT_RATE_PCT);
  assert.equal(P.parseRate('3.25').value, 3.25);
  assert.deepEqual(P.parseRate('0'), { value: 0, clamped: false });
  assert.deepEqual(P.parseRate('500'), { value: P.MAX_RATE_PCT, clamped: true });
});

test('roundMoney rounds to the currency minor unit', () => {
  assert.equal(P.roundMoney(12.345, 2), 12.35);
  assert.equal(P.roundMoney(1.005, 2), 1.01);
  assert.equal(P.roundMoney(999.5, 0), 1000);
  assert.equal(P.roundMoney(0, 2), 0);
});

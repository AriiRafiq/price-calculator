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
  assert.deepEqual(P.parseCost('1000000000000'), { value: P.MAX_COST, clamped: true });
  assert.deepEqual(P.parseCost('1e3'), { value: 13, clamped: false }); // letters are ignored, not exponent notation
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

test('cleanNumberText accepts Kurdish / Arabic / Persian digits and separators', () => {
  assert.equal(P.cleanNumberText('١٢٣٫٥'), '123.5');            // Arabic-Indic digits + ٫
  assert.equal(P.cleanNumberText('۱۲۳.۵'), '123.5');            // Persian digits
  assert.equal(P.cleanNumberText('1٬250٫75'), '1250.75');       // Arabic thousands mark dropped
  assert.equal(P.cleanNumberText('1,250.5'), '1250.5');          // commas are grouping
  assert.equal(P.cleanNumberText(' 12 345 '), '12345');
  assert.equal(P.cleanNumberText('$12abc.3.4'), '12.34');        // only the first point is kept
  assert.equal(P.cleanNumberText('٧.٩', { integer: true }), '7'); // integers stop at the point
  assert.equal(P.cleanNumberText(''), '');
  assert.equal(P.cleanNumberText(null), '');
});

test('parsing understands Arabic-Indic digits end to end', () => {
  assert.deepEqual(P.parseCost('١٢٥٠'), { value: 1250, clamped: false });
  assert.deepEqual(P.parseCost('٩٫٥'), { value: 9.5, clamped: false });
  assert.deepEqual(P.parseMonths('١٢'), { value: 12, clamped: false });
  assert.equal(P.parseRate('٣٫٢').value, 3.2);
  assert.deepEqual(P.parseCost('-٥'), { value: 0, clamped: false });
  assert.deepEqual(P.parseCost('.'), { value: 0, clamped: false });
  assert.equal(P.parseRate('-1').value, P.DEFAULT_RATE_PCT);
});

test('calculate accepts fractional months and reproduces a typed price exactly', () => {
  // cost 1000, typed price 1150 → markup 15% → 15 / 2.6 months
  const months = P.monthsForMarkup(P.markupForPrice(1000, 1150), 2.6);
  assert.ok(Math.abs(months - 5.769230769) < 1e-8);
  const r = P.calculate({ cost: 1000, months, ratePct: 2.6 });
  assert.equal(r.sellingPrice, 1150);
  assert.equal(r.profit, 150);
  assert.ok(Math.abs(r.markupPct - 15) < 1e-9);
});

test('typed prices round-trip through months for many values', () => {
  let seed = 99;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 3000; i++) {
    const cost = Math.round((1 + rnd() * 5e5) * 100) / 100;
    const months = Math.floor(rnd() * 60) + 1;
    const rate = Math.round((0.5 + rnd() * 5) * 10) / 10;
    const price = P.calculate({ cost, months, ratePct: rate }).sellingPrice;
    const back = P.monthsForMarkup(P.markupForPrice(cost, price), rate);
    assert.equal(P.calculate({ cost, months: back, ratePct: rate }).sellingPrice, price,
      `cost ${cost} months ${months} rate ${rate}`);
  }
});

test('markupForPrice / monthsForMarkup edge cases', () => {
  assert.equal(P.markupForPrice(0, 100), null);
  assert.equal(P.markupForPrice(100, 80), 0);          // never negative
  assert.equal(P.markupForPrice(200, 250), 25);
  assert.equal(P.monthsForMarkup(13, 0), null);        // rate 0: cannot derive months
  assert.equal(P.monthsForMarkup(13, 2.6), 5);
  assert.equal(P.monthsForMarkup(1e9, 2.6), P.MAX_MONTHS); // capped
  assert.equal(P.monthsForMarkup(0, 2.6), 0);
});

test('planAmounts: the advance counts as a month — 17 months, 1,700 → 100 advance + 100 monthly', () => {
  assert.deepEqual(P.planAmounts({ price: 1700, months: 17, decimals: 2 }), { advance: 100, monthly: 100, anchor: null });
  assert.deepEqual(P.planAmounts({ price: 1130, months: 5, decimals: 2 }), { advance: 226, monthly: 226, anchor: null });
  assert.deepEqual(P.planAmounts({ price: 1200, months: 12, advance: null, monthly: null, decimals: 2 }), { advance: 100, monthly: 100, anchor: null });
});

test('planAmounts: uneven prices — monthly is price ÷ months, the advance absorbs the cents difference', () => {
  assert.deepEqual(P.planAmounts({ price: 1000, months: 3, decimals: 2 }), { advance: 333.34, monthly: 333.33, anchor: null });
  assert.deepEqual(P.planAmounts({ price: 1000, months: 7, decimals: 2 }), { advance: 142.84, monthly: 142.86, anchor: null });
  assert.deepEqual(P.planAmounts({ price: 1000, months: 3, decimals: 0 }), { advance: 334, monthly: 333, anchor: null });
});

test('planAmounts: a typed advance is kept and monthly = (price − advance) ÷ (months − 1)', () => {
  const r = P.planAmounts({ price: 1700, months: 17, advance: 500, monthly: 100, anchor: 'advance', decimals: 2 });
  assert.deepEqual(r, { advance: 500, monthly: 75, anchor: 'advance' }); // 1200 ÷ 16
  assert.equal(P.planAmounts({ price: 1130, months: 5, advance: 200, anchor: 'advance', decimals: 2 }).monthly, 232.5); // 930 ÷ 4
});

test('planAmounts: a typed monthly is kept and advance is the remainder', () => {
  const r = P.planAmounts({ price: 1700, months: 17, advance: 100, monthly: 80, anchor: 'monthly', decimals: 2 });
  assert.deepEqual(r, { advance: 420, monthly: 80, anchor: 'monthly' }); // 1700 − 80×16
  // the price changes later → advance follows, monthly stays
  assert.equal(P.planAmounts({ price: 2000, months: 17, monthly: 80, anchor: 'monthly', decimals: 2 }).advance, 720);
  // months change later → advance follows
  assert.equal(P.planAmounts({ price: 1700, months: 10, monthly: 80, anchor: 'monthly', decimals: 2 }).advance, 980);
});

test('planAmounts: impossible or empty cases fall back sensibly', () => {
  // monthly × (months − 1) exceeds the price → even split, anchor released
  assert.deepEqual(P.planAmounts({ price: 500, months: 5, monthly: 200, anchor: 'monthly', decimals: 2 }), { advance: 100, monthly: 100, anchor: null });
  // advance covers everything → monthly 0
  assert.equal(P.planAmounts({ price: 500, months: 5, advance: 500, anchor: 'advance', decimals: 2 }).monthly, 0);
  assert.equal(P.planAmounts({ price: 500, months: 5, advance: 900, anchor: 'advance', decimals: 2 }).monthly, 0);
  // one month = just the advance (typed values are ignored)
  assert.deepEqual(P.planAmounts({ price: 500, months: 1, advance: 50, monthly: 10, anchor: 'advance', decimals: 2 }), { advance: 500, monthly: 0, anchor: null });
  // no months or no price → nothing is invented; only hand-typed values survive
  assert.deepEqual(P.planAmounts({ price: 500, months: 0, advance: 50, monthly: 10, anchor: null, decimals: 2 }), { advance: null, monthly: null, anchor: null });
  assert.deepEqual(P.planAmounts({ price: 500, months: 0, advance: 50, monthly: 10, anchor: 'advance', decimals: 2 }), { advance: 50, monthly: null, anchor: 'advance' });
  assert.deepEqual(P.planAmounts({ price: 0, months: 6, decimals: 2 }), { advance: null, monthly: null, anchor: null });
});

test('advance + monthly × (months − 1) always equals the price exactly in the even split', () => {
  for (const [price, months] of [[1700, 17], [1130, 5], [999.99, 7], [12345.67, 36], [1, 3], [0.05, 4], [1e6 + 0.37, 1200]]) {
    const r = P.planAmounts({ price, months, decimals: 2 });
    const total = Math.round(r.advance * 100) + Math.round(r.monthly * 100) * (months - 1);
    assert.equal(total, Math.round(price * 100), `${price} / ${months}`);
    assert.ok(Math.abs(r.advance - r.monthly) <= months * 0.005 + 0.01, 'advance stays within the rounding difference of monthly');
  }
});

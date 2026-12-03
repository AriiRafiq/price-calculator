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

test('planAmounts: monthly = (price − advance) ÷ months, advance defaults to 0', () => {
  const base = { price: 1130, months: 5, decimals: 2 };
  assert.deepEqual(P.planAmounts({ ...base, advance: null, monthly: null }), { advance: null, monthly: 226, anchor: null });
  assert.deepEqual(P.planAmounts({ ...base, advance: 200, monthly: null, anchor: 'advance' }), { advance: 200, monthly: 186, anchor: 'advance' });
  assert.equal(P.planAmounts({ price: 1000, months: 3, advance: null, decimals: 2 }).monthly, 333.33);
  assert.equal(P.planAmounts({ price: 1000, months: 3, advance: null, decimals: 0 }).monthly, 333);
});

test('planAmounts: a typed monthly is kept and advance is the remainder', () => {
  const r = P.planAmounts({ price: 1130, months: 5, advance: null, monthly: 150, anchor: 'monthly', decimals: 2 });
  assert.deepEqual(r, { advance: 380, monthly: 150, anchor: 'monthly' });
  // price changes later → advance follows, monthly stays
  assert.equal(P.planAmounts({ price: 1300, months: 5, advance: 380, monthly: 150, anchor: 'monthly', decimals: 2 }).advance, 550);
  // months change → advance follows
  assert.equal(P.planAmounts({ price: 1130, months: 4, advance: 380, monthly: 150, anchor: 'monthly', decimals: 2 }).advance, 530);
});

test('planAmounts: impossible or empty cases fall back sensibly', () => {
  // monthly × months exceeds the price → even split, anchor released
  assert.deepEqual(P.planAmounts({ price: 500, months: 5, advance: null, monthly: 200, anchor: 'monthly', decimals: 2 }), { advance: null, monthly: 100, anchor: null });
  // advance covers everything → monthly 0
  assert.equal(P.planAmounts({ price: 500, months: 5, advance: 500, monthly: null, decimals: 2 }).monthly, 0);
  assert.equal(P.planAmounts({ price: 500, months: 5, advance: 900, monthly: null, decimals: 2 }).monthly, 0);
  // no months or no price → nothing to split
  assert.equal(P.planAmounts({ price: 500, months: 0, advance: 50, monthly: 10, decimals: 2 }).monthly, null);
  assert.equal(P.planAmounts({ price: 500, months: 0, advance: 50, monthly: 10, decimals: 2 }).advance, 50);
  assert.equal(P.planAmounts({ price: 0, months: 6, advance: null, monthly: null, decimals: 2 }).monthly, null);
});

test('advance + monthly × months always lands back on the price (to the cent per month)', () => {
  for (const [price, months, adv] of [[1130, 5, 200], [999.99, 7, 0], [12345.67, 36, 1000.5], [1, 3, null]]) {
    const r = P.planAmounts({ price, months, advance: adv, monthly: null, decimals: 2 });
    const total = (r.advance || 0) + r.monthly * months;
    assert.ok(Math.abs(total - price) <= 0.005 * months + 1e-9, `${price}/${months}`);
  }
});

/*
 * Pricing logic, kept free of any DOM access so it can be unit tested in Node.
 *
 *   Selling Price = Cost × (1 + rate × Months)
 *
 * All money is computed in integer minor units (cents, or whole yen, etc.) so
 * results are exact and the numbers shown on screen always add up:
 *   profit === sellingPrice − cost   (never off by a cent)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pricing = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_RATE_PCT = 2.6; // percent per month
  const MAX_COST = 1e9;         // keeps cost × multiplier well inside 2^53
  const MAX_MONTHS = 1200;      // 100 years
  const MAX_RATE_PCT = 100;

  // Round half up, immune to binary float noise (e.g. 1.005 * 100 = 100.49999…).
  function roundHalfUp(x) {
    return Math.round(Number(x.toFixed(6)));
  }

  /**
   * Parse raw input text. Blank / invalid / negative → 0.
   * Values above `max` are clamped and reported via `clamped`.
   * @returns {{ value: number, clamped: boolean }}
   */
  function parseNumber(raw, opts) {
    const o = opts || {};
    const max = o.max === undefined ? Infinity : o.max;
    const text = String(raw === undefined || raw === null ? '' : raw).trim();
    if (text === '') return { value: 0, clamped: false };
    let n = Number(text);
    if (!Number.isFinite(n) || n < 0) return { value: 0, clamped: false };
    if (o.integer) n = Math.floor(n);
    if (n > max) return { value: max, clamped: true };
    return { value: n, clamped: false };
  }

  const parseCost = (raw) => parseNumber(raw, { max: MAX_COST });
  const parseMonths = (raw) => parseNumber(raw, { max: MAX_MONTHS, integer: true });

  /** Blank or invalid → default rate. Result is clamped to 0…MAX_RATE_PCT. */
  function parseRate(raw) {
    const text = String(raw === undefined || raw === null ? '' : raw).trim();
    if (text === '') return { value: DEFAULT_RATE_PCT, clamped: false };
    const n = Number(text);
    if (!Number.isFinite(n) || n < 0) return { value: DEFAULT_RATE_PCT, clamped: false };
    if (n > MAX_RATE_PCT) return { value: MAX_RATE_PCT, clamped: true };
    return { value: n, clamped: false };
  }

  /** Round an amount to the currency's minor unit (decimals = 2 for USD, 0 for JPY). */
  function roundMoney(value, decimals) {
    const scale = Math.pow(10, decimals === undefined ? 2 : decimals);
    return roundHalfUp(value * scale) / scale;
  }

  /**
   * @param {{ cost: number, months: number, ratePct?: number, decimals?: number }} input
   *   decimals = currency minor-unit digits (2 for USD, 0 for JPY).
   * @returns amounts as numbers rounded to `decimals`, plus the integer units they came from.
   */
  function calculate(input) {
    const ratePct = input.ratePct === undefined ? DEFAULT_RATE_PCT : input.ratePct;
    const decimals = input.decimals === undefined ? 2 : input.decimals;
    const months = Math.max(0, Math.floor(input.months || 0));
    const cost = Math.max(0, input.cost || 0);

    const scale = Math.pow(10, decimals);
    const monthlyRate = ratePct / 100;

    const costUnits = roundHalfUp(cost * scale);
    const sellingUnits = roundHalfUp(costUnits * (1 + monthlyRate * months));
    const profitUnits = sellingUnits - costUnits;
    const markupPct = costUnits > 0 && months > 0 ? monthlyRate * months * 100 : 0;

    return {
      cost: costUnits / scale,
      sellingPrice: sellingUnits / scale,
      profit: profitUnits / scale,
      markupPct,
      units: { cost: costUnits, sellingPrice: sellingUnits, profit: profitUnits },
    };
  }

  return {
    DEFAULT_RATE_PCT, MAX_COST, MAX_MONTHS, MAX_RATE_PCT,
    roundHalfUp, roundMoney, parseNumber, parseCost, parseMonths, parseRate, calculate,
  };
});

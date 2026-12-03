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
   * Turn what a person typed into plain ASCII number text ("1234.5").
   * Understands Arabic-Indic (٠١٢…) and Persian (۰۱۲…) digits, the Arabic decimal
   * separator (٫) and treats commas / spaces / Arabic thousands marks (٬) as grouping to drop.
   * Anything else is removed, and only the first decimal point is kept.
   * With `integer: true` everything from the decimal point on is cut off.
   */
  function cleanNumberText(raw, opts) {
    const integer = !!(opts && opts.integer);
    let out = '';
    let seenPoint = false;
    for (const ch of String(raw === undefined || raw === null ? '' : raw)) {
      const code = ch.charCodeAt(0);
      let c = null;
      if (ch >= '0' && ch <= '9') c = ch;
      else if (code >= 0x0660 && code <= 0x0669) c = String(code - 0x0660); // Arabic-Indic
      else if (code >= 0x06f0 && code <= 0x06f9) c = String(code - 0x06f0); // Persian / Eastern
      else if (ch === '.' || ch === '\u066b') {                              // . or ٫
        if (integer) break;
        if (!seenPoint) { seenPoint = true; c = '.'; }
      }
      if (c !== null) out += c;
    }
    return out;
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
    if (text === '' || text.charAt(0) === '-') return { value: 0, clamped: false };
    const cleaned = cleanNumberText(text, { integer: o.integer });
    if (cleaned === '' || cleaned === '.') return { value: 0, clamped: false };
    let n = Number(cleaned);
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
    if (text === '' || text.charAt(0) === '-') return { value: DEFAULT_RATE_PCT, clamped: false };
    const cleaned = cleanNumberText(text);
    if (cleaned === '' || cleaned === '.') return { value: DEFAULT_RATE_PCT, clamped: false };
    const n = Number(cleaned);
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
   * Months implied by a profit markup: markup% = rate% × months, so months = markup% ÷ rate%.
   * Fractional on purpose (e.g. 10% at 2.6% → 3.846 months) so the typed markup / price is
   * reproduced exactly. Returns null when the rate is 0 (nothing to derive).
   */
  function monthsForMarkup(markupPct, ratePct) {
    if (!(ratePct > 0)) return null;
    return Math.min(MAX_MONTHS, Math.max(0, markupPct / ratePct));
  }

  /** Markup % of `price` over `cost`; null when there is no cost. Never negative. */
  function markupForPrice(cost, price) {
    if (!(cost > 0)) return null;
    return Math.max(0, ((price - cost) / cost) * 100);
  }

  /**
   * Splits the selling price into Advance and Monthly payments.
   * The advance counts as the FIRST month, so `months` payments in total:
   *      price = advance + monthly × (months − 1)
   * By default it is an even split: advance = monthly = price ÷ months (17 months, 1,700 → 100 + 100).
   * When the price does not divide evenly, monthly is price ÷ months rounded to the nearest cent and
   * the advance takes the leftover cents so the total is exact (1,000 over 3 months → 333.34 advance,
   * 333.33 monthly; over 7 months → 142.84 advance, 142.86 monthly).
   *
   * `anchor` is the one of the two that the person typed last and which must be kept:
   *   'advance' → advance stays, monthly = (price − advance) ÷ (months − 1)
   *   'monthly' → monthly stays, advance = price − monthly × (months − 1)
   *   null      → even split (both are filled in automatically)
   * advance / monthly are numbers or null (blank). Returns { advance, monthly, anchor }.
   */
  function planAmounts(input) {
    const decimals = input.decimals;
    const months = Math.max(0, Math.floor(input.months || 0));
    const price = input.price || 0;
    const advance = input.advance === undefined ? null : input.advance;
    const monthly = input.monthly === undefined ? null : input.monthly;
    const anchor = input.anchor || null;
    const instalments = months - 1; // payments after the advance

    // Nothing to split: only what was typed by hand survives
    if (months <= 0 || price <= 0) {
      return { advance: anchor === 'advance' ? advance : null, monthly: anchor === 'monthly' ? monthly : null, anchor };
    }
    // A single month is just the advance
    if (months === 1) return { advance: roundMoney(price, decimals), monthly: 0, anchor: null };

    if (anchor === 'monthly' && monthly !== null) {
      const rest = price - monthly * instalments;
      if (rest >= 0) return { advance: roundMoney(rest, decimals), monthly, anchor };
      // the typed monthly would overshoot the price → fall back to the even split below
    } else if (anchor === 'advance' && advance !== null) {
      if (advance >= price) return { advance, monthly: 0, anchor };
      return { advance, monthly: roundMoney((price - advance) / instalments, decimals), anchor };
    }

    const each = roundMoney(price / months, decimals);
    return { advance: roundMoney(price - each * instalments, decimals), monthly: each, anchor: null };
  }

  /**
   * @param {{ cost: number, months: number, ratePct?: number, decimals?: number }} input
   *   decimals = currency minor-unit digits (2 for USD, 0 for JPY).
   * @returns amounts as numbers rounded to `decimals`, plus the integer units they came from.
   */
  function calculate(input) {
    const ratePct = input.ratePct === undefined ? DEFAULT_RATE_PCT : input.ratePct;
    const decimals = input.decimals === undefined ? 2 : input.decimals;
    const months = Math.max(0, Number(input.months) || 0); // may be fractional (see monthsForMarkup)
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
    roundHalfUp, roundMoney, cleanNumberText, parseNumber,
    monthsForMarkup, markupForPrice, planAmounts, parseCost, parseMonths, parseRate, calculate,
  };
});

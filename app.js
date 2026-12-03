(function () {
  'use strict';

  const P = window.Pricing;
  const $ = (id) => document.getElementById(id);

  const SLIDER_MAX = 36;
  const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'HKD', 'IDR', 'INR', 'MYR', 'PHP', 'SGD', 'THB', 'AED'];
  const DEFAULT_CURRENCY = 'USD';
  const locale = navigator.language || 'en-US';

  const el = {
    cost: $('costInput'), months: $('monthsInput'), slider: $('monthsSlider'),
    rate: $('rateInput'), currency: $('currencySelect'), symbol: $('currencySymbol'),
    clearCost: $('clearCost'), costNote: $('costNote'), monthsNote: $('monthsNote'),
    price: $('sellingPriceBtn'), profit: $('totalProfitOutput'), markup: $('profitMarkupOutput'),
    badge: $('formulaBadge'), sr: $('srSummary'),
    copy: $('copyBtn'), share: $('shareBtn'), reset: $('resetBtn'),
    toast: $('toast'),
  };

  // ---------- Small helpers ----------
  let toastTimer;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 1800);
  }

  function haptic(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) { /* unsupported */ }
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      // Fallback for insecure contexts / older browsers
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
  }

  // ---------- Currency ----------
  let fmt;
  let decimals = 2;
  let currencyCode = DEFAULT_CURRENCY;

  function buildFormatter(code) {
    currencyCode = code;
    try {
      fmt = new Intl.NumberFormat(locale, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' });
    } catch (e) {
      fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: code });
    }
    decimals = fmt.resolvedOptions().maximumFractionDigits;
    const part = fmt.formatToParts(0).find((p) => p.type === 'currency');
    el.symbol.textContent = part ? part.value : code;
    // Make room for wide symbols such as "CHF" or "Rp"
    el.cost.style.paddingLeft = (20 + el.symbol.textContent.length * 12) + 'px';
  }

  function populateCurrencies() {
    let names;
    try { names = new Intl.DisplayNames([locale], { type: 'currency' }); } catch (e) { names = null; }
    el.currency.textContent = '';
    CURRENCIES.forEach((code) => {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = names ? `${code} – ${names.of(code)}` : code;
      el.currency.appendChild(opt);
    });
  }

  // ---------- Rendering ----------
  let last = null;
  let srTimer;

  function setNote(node, input, message) {
    node.hidden = !message;
    node.textContent = message || '';
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function rateLabel(ratePct) {
    return Number((ratePct / 100).toPrecision(10)).toString();
  }

  function summaryText(r, months, ratePct) {
    return [
      `Cost: ${fmt.format(r.cost)}`,
      `Months: ${months} (${Number(ratePct.toPrecision(10))}% per month)`,
      `Selling price: ${fmt.format(r.sellingPrice)}`,
      `Profit: ${fmt.format(r.profit)} (${r.markupPct.toFixed(1)}% markup)`,
    ].join('\n');
  }

  function recalculate() {
    const cost = P.parseCost(el.cost.value);
    const months = P.parseMonths(el.months.value);
    const rate = P.parseRate(el.rate.value);

    setNote(el.costNote, el.cost, cost.clamped ? `Capped at ${fmt.format(P.MAX_COST)}.` : '');
    setNote(el.monthsNote, el.months, months.clamped ? `Capped at ${P.MAX_MONTHS.toLocaleString(locale)} months.` : '');
    el.rate.setAttribute('aria-invalid', rate.clamped ? 'true' : 'false');

    const r = P.calculate({ cost: cost.value, months: months.value, ratePct: rate.value, decimals });
    last = { r, months: months.value, ratePct: rate.value };

    el.price.textContent = fmt.format(r.sellingPrice);
    el.profit.textContent = fmt.format(r.profit);
    el.markup.textContent = r.markupPct.toFixed(1) + '%';
    el.badge.textContent = `Selling Price = Cost × (1 + ${rateLabel(rate.value)} × Months)`;
    el.clearCost.hidden = el.cost.value === '';

    clearTimeout(srTimer);
    srTimer = setTimeout(() => {
      el.sr.textContent = `Selling price ${fmt.format(r.sellingPrice)}. Profit ${fmt.format(r.profit)}. Markup ${r.markupPct.toFixed(1)} percent.`;
    }, 500);
  }

  function syncSlider(months) {
    const v = Math.min(SLIDER_MAX, months);
    el.slider.value = String(v);
    el.slider.style.setProperty('--fill', (v / SLIDER_MAX) * 100 + '%');
    el.slider.setAttribute('aria-valuetext', `${months} ${months === 1 ? 'month' : 'months'}`);
  }

  // ---------- Events ----------
  el.cost.addEventListener('input', recalculate);
  el.rate.addEventListener('input', recalculate);

  el.months.addEventListener('input', () => {
    syncSlider(P.parseMonths(el.months.value).value);
    recalculate();
  });

  el.slider.addEventListener('input', () => {
    const v = parseInt(el.slider.value, 10) || 0;
    el.months.value = v > 0 ? String(v) : '';
    syncSlider(v);
    haptic(5);
    recalculate();
  });

  el.currency.addEventListener('change', () => {
    buildFormatter(el.currency.value);
    recalculate();
  });

  el.clearCost.addEventListener('click', () => {
    el.cost.value = '';
    recalculate();
    el.cost.focus();
  });

  el.price.addEventListener('click', async () => {
    const ok = await copyText(fmt.format(last.r.sellingPrice));
    haptic(12);
    toast(ok ? 'Selling price copied' : 'Could not copy');
  });

  el.copy.addEventListener('click', async () => {
    const ok = await copyText(summaryText(last.r, last.months, last.ratePct));
    haptic(12);
    toast(ok ? 'Summary copied' : 'Could not copy');
  });

  if (navigator.share) {
    el.share.hidden = false;
    el.share.addEventListener('click', () => {
      navigator.share({ title: 'Price calculation', text: summaryText(last.r, last.months, last.ratePct) })
        .catch(() => { /* user cancelled */ });
    });
  }

  el.reset.addEventListener('click', () => {
    clearCalculation();
    haptic(15);
    el.cost.focus();
  });

  // ---------- Reset ----------
  // Nothing is persisted: every load (and bfcache restore) starts from a blank slate.
  function clearCalculation() {
    el.cost.value = '';
    el.months.value = '';
    syncSlider(0);
    recalculate();
  }

  function resetAll() {
    el.rate.value = String(P.DEFAULT_RATE_PCT);
    el.currency.value = DEFAULT_CURRENCY;
    buildFormatter(DEFAULT_CURRENCY);
    clearCalculation();
  }

  populateCurrencies();
  resetAll();
  window.addEventListener('pageshow', (e) => { if (e.persisted) resetAll(); });

  // Home-screen shortcut ("New calculation") jumps straight to the cost field
  if (new URLSearchParams(location.search).get('shortcut') === 'new') el.cost.focus();

  window.PriceApp = { toast };
})();

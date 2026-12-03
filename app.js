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
    rate: $('rateInput'), currency: $('currencySelect'),
    advance: $('advanceInput'), monthly: $('monthlyInput'),
    advanceNote: $('advanceNote'), monthlyNote: $('monthlyNote'),
    clearCost: $('clearCost'), costNote: $('costNote'), monthsNote: $('monthsNote'),
    price: $('sellingPriceBtn'), profit: $('totalProfitOutput'), markup: $('profitMarkupOutput'),
    sr: $('srSummary'),
    menuBtn: $('menuBtn'), closeMenu: $('closeMenuBtn'), sidebar: $('sidebar'), backdrop: $('backdrop'),
    themeBtn: $('themeBtn'), sun: $('iconSun'), moon: $('iconMoon'),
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
    const symbol = part ? part.value : code;
    document.querySelectorAll('.currency-symbol').forEach((n) => { n.textContent = symbol; });
    // Make room for wide symbols such as "CHF" or "Rp"
    [el.cost, el.advance, el.monthly].forEach((input) => {
      input.style.paddingLeft = (20 + symbol.length * 12) + 'px';
    });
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

  // Optional amount field: null when left blank, otherwise the rounded amount.
  function readOptionalAmount(input, note) {
    const parsed = P.parseCost(input.value);
    setNote(note, input, parsed.clamped ? `Capped at ${fmt.format(P.MAX_COST)}.` : '');
    return input.value.trim() === '' ? null : P.roundMoney(parsed.value, decimals);
  }

  // The shared / copied summary holds only these lines (advance and monthly only when filled in).
  function summaryText() {
    const lines = [`Selling price: ${fmt.format(last.r.sellingPrice)}`];
    if (last.advance !== null) lines.push(`Advance: ${fmt.format(last.advance)}`);
    if (last.monthly !== null) lines.push(`Monthly: ${fmt.format(last.monthly)}`);
    return lines.join('\n');
  }

  function recalculate() {
    const cost = P.parseCost(el.cost.value);
    const months = P.parseMonths(el.months.value);
    const rate = P.parseRate(el.rate.value);

    setNote(el.costNote, el.cost, cost.clamped ? `Capped at ${fmt.format(P.MAX_COST)}.` : '');
    setNote(el.monthsNote, el.months, months.clamped ? `Capped at ${P.MAX_MONTHS.toLocaleString(locale)} months.` : '');
    el.rate.setAttribute('aria-invalid', rate.clamped ? 'true' : 'false');

    const r = P.calculate({ cost: cost.value, months: months.value, ratePct: rate.value, decimals });
    last = {
      r,
      advance: readOptionalAmount(el.advance, el.advanceNote),
      monthly: readOptionalAmount(el.monthly, el.monthlyNote),
    };

    el.price.textContent = fmt.format(r.sellingPrice);
    el.profit.textContent = fmt.format(r.profit);
    el.markup.textContent = r.markupPct.toFixed(1) + '%';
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
  el.advance.addEventListener('input', recalculate);
  el.monthly.addEventListener('input', recalculate);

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
    const ok = await copyText(summaryText());
    haptic(12);
    toast(ok ? 'Summary copied' : 'Could not copy');
  });

  if (navigator.share) {
    el.share.hidden = false;
    el.share.addEventListener('click', () => {
      navigator.share({ title: 'Price calculation', text: summaryText() })
        .catch(() => { /* user cancelled */ });
    });
  }

  el.reset.addEventListener('click', () => {
    clearCalculation();
    haptic(15);
    el.cost.focus();
  });

  // ---------- Sidebar ----------
  let sidebarOpen = false;

  function setSidebar(open) {
    sidebarOpen = open;
    el.sidebar.classList.toggle('open', open);
    el.backdrop.classList.toggle('open', open);
    el.sidebar.inert = !open;
    el.menuBtn.setAttribute('aria-expanded', String(open));
    el.menuBtn.setAttribute('aria-label', open ? 'Close settings menu' : 'Open settings menu');
    if (open) el.closeMenu.focus();
    else if (el.sidebar.contains(document.activeElement) || document.activeElement === document.body) el.menuBtn.focus();
  }

  el.menuBtn.addEventListener('click', () => setSidebar(!sidebarOpen));
  el.closeMenu.addEventListener('click', () => setSidebar(false));
  el.backdrop.addEventListener('click', () => setSidebar(false));

  document.addEventListener('keydown', (e) => {
    if (!sidebarOpen) return;
    if (e.key === 'Escape') { setSidebar(false); return; }
    if (e.key !== 'Tab') return;
    // Keep keyboard focus inside the open drawer
    const items = [...el.sidebar.querySelectorAll('button, input, select')].filter((n) => !n.hidden && !n.disabled);
    if (!items.length) return;
    const first = items[0], lastItem = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastItem.focus(); }
    else if (!e.shiftKey && document.activeElement === lastItem) { e.preventDefault(); first.focus(); }
  });

  // ---------- Theme ----------
  // Follows the device until the toggle is used. Deliberately not saved: a refresh starts over.
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const root = document.documentElement;

  function currentTheme() {
    return root.dataset.theme || (darkQuery.matches ? 'dark' : 'light');
  }

  function renderTheme() {
    const dark = currentTheme() === 'dark';
    // SVG elements have no `hidden` property, so toggle the attribute
    el.sun.toggleAttribute('hidden', !dark);   // sun = "switch to light"
    el.moon.toggleAttribute('hidden', dark);   // moon = "switch to dark"
    el.themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    if (themeMeta) themeMeta.setAttribute('content', getComputedStyle(root).getPropertyValue('--surface').trim());
  }

  el.themeBtn.addEventListener('click', () => {
    root.dataset.theme = currentTheme() === 'dark' ? 'light' : 'dark';
    renderTheme();
    haptic(8);
  });
  darkQuery.addEventListener('change', renderTheme);

  // ---------- Reset ----------
  // Nothing is persisted: every load (and bfcache restore) starts from a blank slate.
  function clearCalculation() {
    el.cost.value = '';
    el.months.value = '';
    el.advance.value = '';
    el.monthly.value = '';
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
  renderTheme();
  window.addEventListener('pageshow', (e) => { if (e.persisted) { setSidebar(false); resetAll(); } });

  // Home-screen shortcut ("New calculation") jumps straight to the cost field
  if (new URLSearchParams(location.search).get('shortcut') === 'new') el.cost.focus();

  window.PriceApp = { toast };
})();

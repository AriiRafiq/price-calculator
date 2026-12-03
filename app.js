(function () {
  'use strict';

  const P = window.Pricing;
  const I = window.I18N;
  const $ = (id) => document.getElementById(id);

  const SLIDER_MAX = 36;
  const CURRENCIES = ['USD', 'EUR', 'GBP', 'IQD', 'IRR', 'TRY', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'HKD', 'IDR', 'INR', 'MYR', 'PHP', 'SGD', 'THB', 'AED'];
  const DEFAULT_CURRENCY = 'USD';
  const THEME_KEY = 'theme';
  const LANG_KEY = 'lang';

  const root = document.documentElement;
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
    langBtn: $('langBtn'), langMenu: $('langMenu'),
    copy: $('copyBtn'), share: $('shareBtn'), reset: $('resetBtn'),
    toast: $('toast'),
  };

  // ---------- Language ----------
  // Kurdish Sorani (right-to-left) is the default; a language picked from the globe menu is remembered.
  function readSavedLang() {
    try {
      const v = localStorage.getItem(LANG_KEY);
      return v && I.LANGS[v] ? v : null;
    } catch (e) { return null; } // storage blocked: just don't remember
  }

  function saveLang(value) {
    try { localStorage.setItem(LANG_KEY, value); } catch (e) { /* not remembered */ }
  }

  let lang = readSavedLang() || I.DEFAULT_LANG;
  const t = (key, vars) => I.translate(lang, key, vars);

  function applyStaticText() {
    document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
    document.querySelectorAll('[data-i18n-attrs]').forEach((n) => {
      n.dataset.i18nAttrs.split(',').forEach((pair) => {
        const [attr, key] = pair.split(':').map((x) => x.trim());
        n.setAttribute(attr, t(key));
      });
    });
    document.title = t('title');
  }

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

  // Latin digits in every language, so results match what the number fields show.
  function numberLocale() {
    return lang === 'en' ? (navigator.language || 'en-US') + '-u-nu-latn' : 'en-US';
  }

  function buildFormatter(code) {
    currencyCode = code;
    const opts = { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' };
    try {
      fmt = new Intl.NumberFormat(numberLocale(), opts);
    } catch (e) {
      fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: code });
    }
    decimals = fmt.resolvedOptions().maximumFractionDigits;
    const part = fmt.formatToParts(0).find((p) => p.type === 'currency');
    const symbol = part ? part.value : code;
    document.querySelectorAll('.currency-symbol').forEach((n) => { n.textContent = symbol; });
    // Make room for wide symbols such as "CHF" or "Rp"
    [el.cost, el.advance, el.monthly].forEach((input) => {
      input.style.paddingInlineStart = (20 + symbol.length * 12) + 'px';
    });
  }

  // Currency names in the chosen language where the browser knows them, otherwise English.
  function currencyName(code) {
    const tags = lang === 'en' ? [navigator.language || 'en'] : [lang];
    for (const tag of [tags[0], 'en']) {
      try {
        const name = new Intl.DisplayNames([tag], { type: 'currency' }).of(code);
        if (name && name !== code) return name;
      } catch (e) { /* unsupported locale */ }
    }
    return '';
  }

  function populateCurrencies(selected) {
    el.currency.textContent = '';
    CURRENCIES.forEach((code) => {
      const opt = document.createElement('option');
      const name = currencyName(code);
      opt.value = code;
      opt.textContent = name ? `${code} – ${name}` : code;
      el.currency.appendChild(opt);
    });
    el.currency.value = selected || DEFAULT_CURRENCY;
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
    setNote(note, input, parsed.clamped ? t('cappedAt', { max: fmt.format(P.MAX_COST) }) : '');
    return input.value.trim() === '' ? null : P.roundMoney(parsed.value, decimals);
  }

  // The shared / copied summary holds only these lines (advance and monthly only when filled in).
  function summaryText() {
    const lines = [`${t('lineSelling')}: ${fmt.format(last.r.sellingPrice)}`];
    if (last.advance !== null) lines.push(`${t('lineAdvance')}: ${fmt.format(last.advance)}`);
    if (last.monthly !== null) lines.push(`${t('lineMonthly')}: ${fmt.format(last.monthly)}`);
    return lines.join('\n');
  }

  function recalculate() {
    const cost = P.parseCost(el.cost.value);
    const months = P.parseMonths(el.months.value);
    const rate = P.parseRate(el.rate.value);

    setNote(el.costNote, el.cost, cost.clamped ? t('cappedAt', { max: fmt.format(P.MAX_COST) }) : '');
    setNote(el.monthsNote, el.months, months.clamped ? t('cappedMonths', { max: P.MAX_MONTHS.toLocaleString('en-US') }) : '');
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
      el.sr.textContent = t('srSummary', {
        price: fmt.format(r.sellingPrice),
        profit: fmt.format(r.profit),
        markup: r.markupPct.toFixed(1),
      });
    }, 500);
  }

  function syncSlider(months) {
    const v = Math.min(SLIDER_MAX, months);
    el.slider.value = String(v);
    el.slider.style.setProperty('--fill', (v / SLIDER_MAX) * 100 + '%');
    el.slider.setAttribute('aria-valuetext', t(months === 1 ? 'monthOne' : 'monthOther', { n: months }));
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
    toast(ok ? t('copiedPrice') : t('copyFailed'));
  });

  el.copy.addEventListener('click', async () => {
    const ok = await copyText(summaryText());
    haptic(12);
    toast(ok ? t('copiedSummary') : t('copyFailed'));
  });

  if (navigator.share) {
    el.share.hidden = false;
    el.share.addEventListener('click', () => {
      navigator.share({ title: t('shareTitle'), text: summaryText() })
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

  function renderMenuLabel() {
    el.menuBtn.setAttribute('aria-label', t(sidebarOpen ? 'closeSettings' : 'openSettings'));
  }

  function setSidebar(open) {
    if (open) setLangMenu(false);
    sidebarOpen = open;
    el.sidebar.classList.toggle('open', open);
    el.backdrop.classList.toggle('open', open);
    el.sidebar.inert = !open;
    el.menuBtn.setAttribute('aria-expanded', String(open));
    renderMenuLabel();
    if (open) el.closeMenu.focus();
    else if (el.sidebar.contains(document.activeElement) || document.activeElement === document.body) el.menuBtn.focus();
  }

  el.menuBtn.addEventListener('click', () => setSidebar(!sidebarOpen));
  el.closeMenu.addEventListener('click', () => setSidebar(false));
  el.backdrop.addEventListener('click', () => setSidebar(false));

  // ---------- Language menu (globe) ----------
  let langMenuOpen = false;
  const langItems = () => [...el.langMenu.querySelectorAll('[data-lang]')];

  function setLangMenu(open, returnFocus) {
    langMenuOpen = open;
    el.langMenu.hidden = !open;
    el.langBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      const selected = langItems().find((b) => b.dataset.lang === lang) || langItems()[0];
      selected.focus();
    } else if (returnFocus) {
      el.langBtn.focus();
    }
  }

  function renderLangMenu() {
    langItems().forEach((b) => b.setAttribute('aria-checked', String(b.dataset.lang === lang)));
  }

  function setLanguage(next, persist) {
    if (!I.LANGS[next]) return;
    lang = next;
    if (persist) saveLang(next);
    root.lang = next;
    root.dir = I.LANGS[next].dir;
    applyStaticText();
    populateCurrencies(currencyCode);
    buildFormatter(currencyCode);
    syncSlider(P.parseMonths(el.months.value).value);
    renderMenuLabel();
    renderTheme();
    renderLangMenu();
    recalculate();
  }

  el.langBtn.addEventListener('click', () => setLangMenu(!langMenuOpen));
  langItems().forEach((b) => b.addEventListener('click', () => {
    setLanguage(b.dataset.lang, true);
    setLangMenu(false, true);
  }));
  document.addEventListener('click', (e) => {
    if (langMenuOpen && !el.langMenu.contains(e.target) && !el.langBtn.contains(e.target)) setLangMenu(false);
  });

  document.addEventListener('keydown', (e) => {
    if (langMenuOpen) {
      if (e.key === 'Escape') { e.preventDefault(); setLangMenu(false, true); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = langItems();
        const i = items.indexOf(document.activeElement);
        const step = e.key === 'ArrowDown' ? 1 : -1;
        items[(i + step + items.length) % items.length].focus();
      } else if (e.key === 'Tab') {
        setLangMenu(false);
      }
      return;
    }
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
  // Follows the device until the toggle is used; after that the choice is remembered in localStorage.
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function readSavedTheme() {
    try {
      const v = localStorage.getItem(THEME_KEY);
      return v === 'dark' || v === 'light' ? v : null;
    } catch (e) { return null; } // storage blocked (private mode etc.): just don't remember
  }

  function saveTheme(value) {
    try { localStorage.setItem(THEME_KEY, value); } catch (e) { /* not remembered */ }
  }

  function currentTheme() {
    return root.dataset.theme || (darkQuery.matches ? 'dark' : 'light');
  }

  function renderTheme() {
    const dark = currentTheme() === 'dark';
    // SVG elements have no `hidden` property, so toggle the attribute
    el.sun.toggleAttribute('hidden', !dark);   // sun = "switch to light"
    el.moon.toggleAttribute('hidden', dark);   // moon = "switch to dark"
    el.themeBtn.setAttribute('aria-label', t(dark ? 'switchToLight' : 'switchToDark'));
    if (themeMeta) themeMeta.setAttribute('content', getComputedStyle(root).getPropertyValue('--surface').trim());
  }

  el.themeBtn.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    saveTheme(next);
    renderTheme();
    haptic(8);
  });
  darkQuery.addEventListener('change', renderTheme);

  // Keep several open tabs in step
  window.addEventListener('storage', (e) => {
    if (e.key === LANG_KEY) {
      setLanguage(readSavedLang() || I.DEFAULT_LANG, false);
    } else if (e.key === THEME_KEY) {
      const v = readSavedTheme();
      if (v) root.dataset.theme = v; else delete root.dataset.theme;
      renderTheme();
    }
  });

  // ---------- Reset ----------
  // The calculation is never persisted: every load (and bfcache restore) starts from a blank slate.
  // Only the theme and language are remembered.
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
    populateCurrencies(DEFAULT_CURRENCY);
    buildFormatter(DEFAULT_CURRENCY);
    clearCalculation();
  }

  // Saved theme (the inline <head> script usually applied it already; this covers blocked inline scripts)
  const savedTheme = readSavedTheme();
  if (savedTheme) root.dataset.theme = savedTheme;

  root.lang = lang;
  root.dir = I.LANGS[lang].dir;
  applyStaticText();
  resetAll();
  renderMenuLabel();
  renderTheme();
  renderLangMenu();
  window.addEventListener('pageshow', (e) => { if (e.persisted) { setSidebar(false); setLangMenu(false); resetAll(); } });

  // Home-screen shortcut ("New calculation") jumps straight to the cost field
  if (new URLSearchParams(location.search).get('shortcut') === 'new') el.cost.focus();

  window.PriceApp = { toast, t };
})();

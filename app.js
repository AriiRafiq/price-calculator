(function () {
  'use strict';

  const P = window.Pricing;
  const I = window.I18N;
  const $ = (id) => document.getElementById(id);

  const SLIDER_MAX = 36;
  const THEME_KEY = 'theme';
  const LANG_KEY = 'lang';

  const root = document.documentElement;
  const el = {
    cost: $('costInput'), months: $('monthsInput'), slider: $('monthsSlider'),
    rate: $('rateInput'),
    advance: $('advanceInput'), monthly: $('monthlyInput'),
    advanceNote: $('advanceNote'), monthlyNote: $('monthlyNote'),
    clearCost: $('clearCost'), costNote: $('costNote'), monthsNote: $('monthsNote'),
    price: $('sellingPriceBtn'), profit: $('totalProfitOutput'), markup: $('profitMarkupOutput'),
    sr: $('srSummary'),
    menuBtn: $('menuBtn'), closeMenu: $('closeMenuBtn'), sidebar: $('sidebar'), backdrop: $('backdrop'),
    themeBtn: $('themeBtn'), sun: $('iconSun'), moon: $('iconMoon'),
    langBtn: $('langBtn'), langMenu: $('langMenu'),
    copy: $('copyBtn'), share: $('shareBtn'), reset: $('resetBtn'),
    toast: $('toast'), toastText: $('toastText'), toastAction: $('toastAction'),
    chips: [...document.querySelectorAll('#monthChips .chip')], suggest: $('suggestMonthly'),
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
  // `action` = { label, run }: adds a button (e.g. Undo) and keeps the toast up a little longer.
  function toast(message, action) {
    el.toastText.textContent = message;
    el.toastAction.hidden = !action;
    el.toastAction.onclick = action ? () => { el.toast.classList.remove('show'); action.run(); } : null;
    if (action) el.toastAction.textContent = action.label;
    el.toast.classList.toggle('has-action', !!action);
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), action ? 5000 : 1800);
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

  // ---------- Money ----------
  // US dollars only, always shown with Latin digits (e.g. $1,130.00) in both languages.
  const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const decimals = 2;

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

    el.chips.forEach((chip) => {
      const n = Number(chip.dataset.months);
      chip.setAttribute('aria-label', t('monthOther', { n }));
      chip.setAttribute('aria-pressed', String(months.value === n));
    });

    // Suggested monthly instalment, offered only while Monthly is empty
    const suggestion = last.monthly === null
      ? P.suggestMonthly({ sellingPrice: r.sellingPrice, advance: last.advance || 0, months: months.value, decimals })
      : null;
    el.suggest.hidden = suggestion === null;
    if (suggestion !== null) {
      el.suggest.dataset.amount = String(suggestion);
      el.suggest.textContent = t('suggestedMonthly', { amount: fmt.format(suggestion) });
    }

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
  // The fields are text inputs (number fields reject Kurdish/Arabic digits). Whatever is typed or
  // pasted is normalised to plain ASCII digits and a single decimal point as you go.
  function sanitize(input, integer) {
    const raw = input.value;
    const clean = P.cleanNumberText(raw, { integer });
    if (clean === raw) return;
    const fromEnd = raw.length - (input.selectionStart === null ? raw.length : input.selectionStart);
    input.value = clean;
    const pos = Math.max(0, clean.length - fromEnd);
    try { input.setSelectionRange(pos, pos); } catch (e) { /* not supported */ }
  }

  [el.cost, el.rate, el.advance, el.monthly].forEach((input) => {
    input.addEventListener('input', () => { sanitize(input, false); recalculate(); });
  });

  // Enter closes the on-screen keyboard
  [el.cost, el.months, el.rate, el.advance, el.monthly].forEach((input) => {
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  });

  el.months.addEventListener('input', () => {
    sanitize(el.months, true);
    syncSlider(P.parseMonths(el.months.value).value);
    recalculate();
  });

  el.chips.forEach((chip) => chip.addEventListener('click', () => {
    const n = Number(chip.dataset.months);
    el.months.value = String(n);
    syncSlider(n);
    haptic(8);
    recalculate();
  }));

  el.suggest.addEventListener('click', () => {
    el.monthly.value = el.suggest.dataset.amount;
    haptic(8);
    recalculate();
  });

  el.slider.addEventListener('input', () => {
    const v = parseInt(el.slider.value, 10) || 0;
    el.months.value = v > 0 ? String(v) : '';
    syncSlider(v);
    haptic(5);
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
    const fields = [el.cost, el.months, el.advance, el.monthly];
    const snapshot = fields.map((f) => f.value);
    const hadData = snapshot.some((v) => v !== '');
    clearCalculation();
    haptic(15);
    el.cost.focus();
    if (!hadData) return;
    toast(t('cleared'), {
      label: t('undo'),
      run: () => {
        fields.forEach((f, i) => { f.value = snapshot[i]; });
        syncSlider(P.parseMonths(el.months.value).value);
        recalculate();
      },
    });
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

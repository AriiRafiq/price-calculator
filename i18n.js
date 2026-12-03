/*
 * UI translations. Kurdish Sorani (ckb, right-to-left) is the default language.
 * Plain data + a tiny `translate` helper, kept DOM-free so it can be unit tested in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.I18N = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_LANG = 'ckb';

  // `name` is always shown in its own language, in the language menu.
  const LANGS = {
    ckb: { dir: 'rtl', name: 'کوردی (سۆرانی)' },
    en: { dir: 'ltr', name: 'English' },
  };

  const messages = {
    en: {
      title: 'Price Calculator',
      sellingPrice: 'Selling Price',
      tapToCopy: 'Tap the price to copy it',
      totalProfit: 'Total Profit',
      profitMarkup: 'Profit Markup',
      summaryBtn: 'Summary',
      copySummary: 'Copy summary',
      share: 'Share',
      reset: 'Reset',
      cost: 'Cost',
      months: 'Months',
      monthsSlider: 'Months slider',
      sliderHint: 'The slider covers 0–36 months. Type any value up to 1,200.',
      tickMin: '0 mos',
      tickMax: '36 mos',
      planTitle: 'Payment Plan',
      planHint: 'Edit any field and the others update to match. The advance counts as the first month.',
      needCost: 'Enter a cost first.',
      needRate: 'Set a monthly rate above 0 in Settings.',
      advance: 'Advance',
      monthly: 'Monthly',
      settings: 'Settings',
      monthlyRate: 'Monthly rate',
      rateHint: 'Percent added per month. Leave blank to use 2.6%.',
      language: 'Language',
      installApp: 'Install app',
      offline: 'Offline',
      switchToLight: 'Switch to light mode',
      switchToDark: 'Switch to dark mode',
      openSettings: 'Open settings menu',
      closeSettings: 'Close settings menu',
      clearCost: 'Clear cost',
      copiedPrice: 'Selling price copied',
      copiedSummary: 'Summary copied',
      copyFailed: 'Could not copy',
      readyOffline: 'Ready to work offline',
      appInstalled: 'App installed',
      updateAvailable: 'A new version is available.',
      reload: 'Reload',
      later: 'Later',
      cappedAt: 'Capped at {max}.',
      cappedMonths: 'Capped at {max} months.',
      monthOne: '{n} month',
      monthOther: '{n} months',
      srSummary: 'Selling price {price}. Profit {profit}. Markup {markup} percent.',
      cleared: 'Cleared',
      undo: 'Undo',
      shareTitle: 'Price calculation',
      lineSelling: 'Selling price',
      lineAdvance: 'Advance',
      lineMonthly: 'Monthly',
    },

    // Kurdish Sorani (Arabic script). Numbers stay in Latin digits to match the input fields.
    ckb: {
      title: 'ژمێرەری نرخ',
      sellingPrice: 'نرخی فرۆشتن',
      tapToCopy: 'کرتە لە نرخەکە بکە بۆ کۆپیکردن',
      totalProfit: 'کۆی قازانج',
      profitMarkup: 'ڕێژەی قازانج',
      summaryBtn: 'پوختە',
      copySummary: 'کۆپیکردنی پوختە',
      share: 'هاوبەشکردن',
      reset: 'پاککردنەوە',
      cost: 'تێچوو',
      months: 'مانگ',
      monthsSlider: 'لایدەری مانگ',
      sliderHint: 'لایدەرەکە 0 تا 36 مانگ دەگرێتەوە. دەتوانیت هەر ژمارەیەک تا 1,200 بنووسیت.',
      tickMin: '0 مانگ',
      tickMax: '36 مانگ',
      planTitle: 'پلانی پارەدان',
      planHint: 'هەر خانەیەک بگۆڕە، ئەوانی تر خۆیان نوێ دەبنەوە. پێشەکی وەک مانگی یەکەم هەژمار دەکرێت.',
      needCost: 'سەرەتا تێچوو بنووسە.',
      needRate: 'لە ڕێکخستنەکان ڕێژەی مانگانە بکە بە سەروو 0.',
      advance: 'پێشەکی',
      monthly: 'مانگانە',
      settings: 'ڕێکخستنەکان',
      monthlyRate: 'ڕێژەی مانگانە',
      rateHint: 'ڕێژەی سەدی زیادکراو بۆ هەر مانگێک. بەتاڵی بهێڵەرەوە بۆ بەکارهێنانی 2.6%.',
      language: 'زمان',
      installApp: 'دامەزراندنی ئەپ',
      offline: 'ئۆفلاین',
      switchToLight: 'گۆڕین بۆ دۆخی ڕووناک',
      switchToDark: 'گۆڕین بۆ دۆخی تاریک',
      openSettings: 'کردنەوەی ڕێکخستنەکان',
      closeSettings: 'داخستنی ڕێکخستنەکان',
      clearCost: 'پاککردنەوەی تێچوو',
      copiedPrice: 'نرخی فرۆشتن کۆپی کرا',
      copiedSummary: 'پوختە کۆپی کرا',
      copyFailed: 'کۆپیکردن سەرکەوتوو نەبوو',
      readyOffline: 'ئامادەیە بۆ کارکردن بەبێ ئینتەرنێت',
      appInstalled: 'ئەپەکە دامەزرا',
      updateAvailable: 'وەشانێکی نوێ بەردەستە.',
      reload: 'نوێکردنەوە',
      later: 'دواتر',
      cappedAt: 'زۆرترین بڕ: {max}',
      cappedMonths: 'زۆرترین: {max} مانگ',
      monthOne: '{n} مانگ',
      monthOther: '{n} مانگ',
      srSummary: 'نرخی فرۆشتن {price}. قازانج {profit}. ڕێژەی قازانج {markup} لە سەد.',
      cleared: 'پاک کرایەوە',
      undo: 'گەڕاندنەوە',
      shareTitle: 'ژمێرەری نرخ',
      lineSelling: 'نرخی فرۆشتن',
      lineAdvance: 'پێشەکی',
      lineMonthly: 'مانگانە',
    },
  };

  /** Look up `key` in `lang` (falling back to English) and fill {placeholders}. */
  function translate(lang, key, vars) {
    const table = messages[lang] || messages[DEFAULT_LANG];
    let text = table[key];
    if (text === undefined) text = messages.en[key];
    if (text === undefined) return key;
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, (m, name) => (vars[name] === undefined ? m : String(vars[name])));
    }
    return text;
  }

  return { DEFAULT_LANG, LANGS, messages, translate };
});

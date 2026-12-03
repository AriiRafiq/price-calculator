const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I = require('../i18n.js');

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('Kurdish Sorani is the default language and is right-to-left', () => {
  assert.equal(I.DEFAULT_LANG, 'ckb');
  assert.equal(I.LANGS.ckb.dir, 'rtl');
  assert.equal(I.LANGS.en.dir, 'ltr');
});

test('both languages define exactly the same keys', () => {
  assert.deepEqual(Object.keys(I.messages.ckb).sort(), Object.keys(I.messages.en).sort());
});

test('no translation is empty, and placeholders match English', () => {
  for (const lang of Object.keys(I.messages)) {
    for (const [key, text] of Object.entries(I.messages[lang])) {
      assert.ok(text.trim().length > 0, `${lang}.${key} is empty`);
      assert.deepEqual(placeholders(text), placeholders(I.messages.en[key]), `${lang}.${key} placeholders`);
    }
  }
});

test('Kurdish strings are actually translated (Arabic script), not copied English', () => {
  const exempt = new Set(['rateHint', 'sliderHint', 'tickMin', 'tickMax', 'cappedAt', 'monthOne', 'monthOther']);
  for (const [key, text] of Object.entries(I.messages.ckb)) {
    assert.match(text, /[؀-ۿ]/, `ckb.${key} has no Arabic-script text`);
    if (!exempt.has(key)) assert.notEqual(text, I.messages.en[key], `ckb.${key} equals English`);
  }
});

test('translate fills placeholders and falls back safely', () => {
  assert.equal(I.translate('en', 'cappedMonths', { max: '1,200' }), 'Capped at 1,200 months.');
  assert.ok(I.translate('ckb', 'monthOther', { n: 5 }).includes('5'));
  assert.equal(I.translate('xx', 'cost'), I.messages.ckb.cost); // unknown language → default
  assert.equal(I.translate('en', 'doesNotExist'), 'doesNotExist');
  assert.equal(I.translate('en', 'cappedAt', {}), 'Capped at {max}.'); // missing var left visible
});

test('every data-i18n key used in index.html exists in the dictionary', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const keys = new Set();
  for (const m of html.matchAll(/data-i18n="([^"]+)"/g)) keys.add(m[1]);
  for (const m of html.matchAll(/data-i18n-attrs="([^"]+)"/g)) {
    m[1].split(',').forEach((pair) => keys.add(pair.split(':')[1].trim()));
  }
  assert.ok(keys.size > 20);
  for (const k of keys) assert.ok(k in I.messages.en, `index.html uses unknown key "${k}"`);
});

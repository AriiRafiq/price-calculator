# Price Calculator

Installable, offline-capable selling price calculator.

```
Selling Price = Cost × (1 + rate × Months)      (default rate: 2.6% per month)
```

Nothing you enter is saved: the calculation and rate reset when you refresh or reopen the app.
The only things remembered (in `localStorage`) are your **light/dark theme** and your **language** choice.

## Features

- Live selling price, total profit and markup; amounts are computed in exact minor units, so profit is always price − cost
- Months field plus a 0–36 slider (type up to 1,200)
- Amount fields are text inputs that accept Kurdish/Arabic/Persian digits (٠١٢٣…) and separators and convert them to plain digits as you type (number fields would reject them)
- **Payment Plan** card with four linked fields: Selling Price, Profit Markup, Advance, Monthly
  - The card is driven by the Cost / Months card above: changing the cost, months, slider or rate rewrites all four plan fields (Selling Price and Profit Markup start as the result)
  - Editing a plan field only changes this card — never the cost, months, slider or result above. Selling Price ↔ Profit Markup update each other (markup needs a cost), and both feed Advance and Monthly
  - The advance counts as the first month, so by default Advance = Monthly = price ÷ months (17 months at $1,700 → $100 advance + $100 monthly; when it doesn't divide evenly, Advance absorbs the cents so the total is exact). Under the hood `price = advance + monthly × (months − 1)`. Edit Advance and Monthly follows; edit Monthly and Advance becomes the remainder. Whichever you typed last is kept while you keep editing the plan
  - Nothing you type into Advance or Monthly changes the Selling Price. Summary / Share use the plan's Selling Price
- Top navbar with a settings menu (monthly rate) in a slide-out sidebar, a language menu (globe icon) and a dark/light mode toggle
- **Kurdish Sorani (default, right-to-left) and English** (your choice is remembered); Latin digits are used in both so results match the input fields
- Tap the price to copy it; Summary / Share contain only the selling price, plus Advance (when above zero) and Monthly; one-tap reset with Undo
- Installable PWA with offline support, an in-app install button and an "update available" prompt
- Light and dark themes (follows the device), reduced-motion support, screen-reader announcements

## Project layout

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css` | Markup and styling |
| `pricing.js` | Pure pricing logic (unit tested) |
| `i18n.js` | Translations (Kurdish Sorani, English) |
| `app.js` | UI behaviour (sidebar, language menu, theme toggle, copy/share) |
| `pwa.js` | Service worker registration, install button, update prompt, offline pill |
| `sw.js` | Service worker (precache, offline) |
| `manifest.webmanifest` | App manifest (icons, shortcut, screenshots) |
| `icons/`, `screenshots/` | Generated from the SVG sources by `npm run assets` |
| `scripts/stamp-version.js` | Stamps the service worker cache version |
| `tests/` | Unit tests |

## Adding or editing translations

All UI text lives in `i18n.js`. Add a key to **both** `en` and `ckb`, then use it in `index.html` with
`data-i18n="key"` (text) or `data-i18n-attrs="aria-label:key,title:key"` (attributes), or in JS with `t('key')`.
`npm test` fails if the two languages drift apart or if the HTML references a missing key.

## Development

```sh
npm test                      # unit tests (Node 18+, no dependencies)
python3 -m http.server 8000   # or any static server, then open http://localhost:8000
```

Service workers only run on HTTPS or `localhost`. In git, `sw.js` keeps `CACHE_VERSION = 'dev'`,
which makes it bypass the cache so edits show up immediately.

### Regenerating icons and screenshots

```sh
npm i -D playwright && npx playwright install chromium
npm run assets
```

## Deploying (GitHub Pages)

`.github/workflows/pages.yml` runs the tests on every push and pull request, and on pushes to `main`
it stamps the cache version, then publishes to GitHub Pages. One-time setup: in the repository,
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

The cache version is a hash of the precached files, so installed copies are offered an update
exactly when something changed. If you deploy somewhere else, run `npm run stamp` (or
`node scripts/stamp-version.js <dir>`) on the files you publish, otherwise the app will not
serve from the cache.

#!/usr/bin/env node
// Regenerates PNG icons from icons/*.svg and the store screenshots from the running app.
// Needs Playwright:  npm i -D playwright && npx playwright install chromium
//   npm run assets
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  let f = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (f.endsWith(path.sep)) f += 'index.html';
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();

  // ----- Icons -----
  const page = await browser.newPage();
  const icons = [
    ['icon.svg', 'icon-192.png', 192, true],
    ['icon.svg', 'icon-512.png', 512, true],
    ['icon-maskable.svg', 'icon-maskable-192.png', 192, false],
    ['icon-maskable.svg', 'icon-maskable-512.png', 512, false],
    ['icon-maskable.svg', 'apple-touch-icon.png', 180, false], // iOS applies its own mask
  ];
  for (const [src, out, size, transparent] of icons) {
    await page.setViewportSize({ width: size, height: size });
    await page.goto(`${base}/icons/${src}`);
    await page.evaluate((s) => { const svg = document.documentElement; svg.setAttribute('width', s); svg.setAttribute('height', s); }, size);
    await page.screenshot({ path: path.join(root, 'icons', out), omitBackground: transparent });
    console.log('icons/' + out);
  }
  await page.close();

  // ----- Screenshots -----
  const shots = [
    ['narrow.png', { width: 360, height: 640 }, 1.5],
    ['wide.png', { width: 1280, height: 720 }, 1],
  ];
  for (const [out, viewport, dsf] of shots) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf, serviceWorkers: 'block', colorScheme: 'dark' });
    const p = await ctx.newPage();
    await p.goto(`${base}/index.html`);
    await p.fill('#costInput', '1250');
    await p.fill('#monthsInput', '12');
    await p.dispatchEvent('#monthsInput', 'input');
    await p.fill('#advanceInput', '200');
    await p.fill('#monthlyInput', '95.50');
    await p.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
    await p.screenshot({ path: path.join(root, 'screenshots', out) });
    console.log('screenshots/' + out);
    await ctx.close();
  }

  await browser.close();
  server.close();
})();

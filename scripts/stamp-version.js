#!/usr/bin/env node
// Stamps CACHE_VERSION in sw.js with a hash of every precached file (and sw.js itself).
// The version only changes when the app really changes, so installed copies are
// told about an update exactly when there is one.
//
//   node scripts/stamp-version.js [dir]     (dir defaults to the repo root)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dir = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const swPath = path.join(dir, 'sw.js');
const VERSION_RE = /const CACHE_VERSION = '[^']*';/;

const sw = fs.readFileSync(swPath, 'utf8');
const block = sw.match(/const ASSETS = \[([\s\S]*?)\];/);
if (!block) throw new Error('Could not find ASSETS in sw.js');
const assets = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

const hash = crypto.createHash('sha256');
hash.update(sw.replace(VERSION_RE, '')); // sw.js itself, ignoring the version line
for (const asset of [...assets].sort()) {
  const rel = asset === './' ? 'index.html' : asset.replace(/^\.\//, '');
  hash.update(rel);
  hash.update(fs.readFileSync(path.join(dir, rel)));
}
const version = hash.digest('hex').slice(0, 10);

fs.writeFileSync(swPath, sw.replace(VERSION_RE, `const CACHE_VERSION = '${version}';`));
console.log(`sw.js CACHE_VERSION = ${version}`);

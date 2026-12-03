// CACHE_VERSION is stamped automatically from a hash of the cached files
// (`npm run stamp`, also run by the deploy workflow). Leave it as 'dev' in git:
// while it is 'dev' this worker never serves from cache, so local edits show up immediately.
const CACHE_VERSION = 'dev';
const CACHE_NAME = `price-calculator-${CACHE_VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './pricing.js',
  './i18n.js',
  './app.js',
  './pwa.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  // `cache: 'reload'` bypasses the HTTP cache so a new version never precaches old files.
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
  // No skipWaiting() here: the page asks for it when the user taps "Reload".
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (CACHE_VERSION === 'dev') return; // development: always use the network

  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // The whole app is one versioned bundle, so serve it from the cache for consistency.
  // ignoreSearch lets "index.html?shortcut=new" hit the cached page.
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return fetch(req);
    })
  );
});

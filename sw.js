const CACHE_NAME = 'miui-calc-v35';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/tokens.css',
  './styles/app.css',
  './src/app.js',
  './src/engine/math-engine.js',
  './src/engine/formula-engine.js',
  './src/converters/unit-definitions.js',
  './src/converters/currency.js',
  './src/converters/life-calculators.js',
  './src/converters/finance-calculators.js',
  './src/formulas/custom-store.js',
  './src/ui/dom-helpers.js',
  './src/ui/calculator-view.js',
  './src/ui/converter-view.js',
  './src/ui/finance-view.js',
  './src/ui/custom-formulas-view.js',
  './src/ui/swp-chart.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          APP_SHELL.map((url) =>
            fetch(url, { cache: 'reload' }).then((res) => {
              if (!res.ok) throw new Error(`Failed to cache ${url}`);
              return cache.put(url, res);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Network-first with HTTP revalidation so GitHub Pages updates appear promptly while offline works from cache.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(event.request.url, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

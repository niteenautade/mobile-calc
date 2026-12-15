const CACHE_NAME = 'miui-calc-v12';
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
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

// Network-first for same-origin app assets so updates appear immediately, falling back to cache offline.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(event.request)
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

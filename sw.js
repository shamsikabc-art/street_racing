'use strict';
// A new complete shell replaces the old one only after successful precache.
const SCOPE = self.registration.scope;
const base = new URL(SCOPE);
const url = path => new URL(path, SCOPE).href;
const namespace = '7vik-shell::' + SCOPE + '::';
const cacheName = namespace + 'v62-pwa-06561775fd8612';
const start = url('index.html');
const files = [
  'index.html', 'manifest.webmanifest', 'pwa-register.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'
];
const staticAssets = new Set(files.slice(1).map(url));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // addAll is atomic. Do not mask partial or failed deploys.
    await cache.addAll(files.map(path => new Request(url(path), {
      cache: 'reload', credentials: 'same-origin', redirect: 'error'
    })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys())
      .filter(name => name.startsWith(namespace) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Range')) return;
  const target = new URL(request.url);
  if (target.origin !== base.origin) return;
  const clean = new URL(target.pathname, target.origin).href;
  const isStart = request.mode === 'navigate' &&
    (clean === SCOPE || clean === start);
  // Never cache game data, authentication, payment or other API responses.
  if (!isStart && !staticAssets.has(clean)) return;
  event.respondWith((async () => {
    try {
      const cache = await caches.open(cacheName);
      const shell = await cache.match(isStart ? start : clean);
      if (shell) return shell;
    } catch (error) {
      // If storage is disabled or cleared, keep serving the online game.
    }
    return fetch(request);
  })());
});


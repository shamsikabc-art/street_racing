'use strict';
const base = new URL(self.registration.scope);
const files = ["index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "maskable-512.png", "supabase.js", "online-config.js?v=street-entry-2", "local-arena-google.mjs?v=1-public-account-cloud-pw6","recovery-ui.mjs?v=code-2-pw6","recovery.mjs?v=code-2-pw6","password-login.mjs?v=1","hybrid-cloud-save.mjs?v=1", "google-auth.mjs", "online-api.mjs?v=cup-car-v62", "arena-board.mjs?v=1-arena-week-reset-v1", "arena-responsive.mjs?v=rules-v62", "arena-controller-v39.mjs?v=rules-v62", "arena-stream-v39.mjs", "arena-perf-v39.mjs", "v62-inline-images-01.js", "v62-inline-images-02.js", "v62-inline-images-03.js", "v62-inline-images-04.js", "v62-inline-images-05.js", "v62-inline-images-06.js", "v62-inline-images-07.js", "v62-inline-images-08.js", "v62-inline-images-09.js", "v62-inline-images-10.js", "v62-inline-images-11.js", "v62-inline-images-12.js", "v62-inline-images-13.js", "v62-inline-images-14.js", "v62-inline-images-15.js", "v62-inline-images-16.js", "v62-inline-images-17.js", "v62-inline-images-18.js", "v62-inline-images-19.js", "v62-inline-images-20.js", "v62-inline-images-21.js", "v62-inline-images-22.js", "v62-inline-images-23.js", "v62-inline-images-24.js", "v62-inline-images-25.js", "v62-inline-images-26.js", "v62-inline-images-27.js", "v62-inline-images-28.js", "v62-inline-images-29.js"];
const start = new URL('index.html',base).href;
const namespace = '7vik-shell::' + base.href + '::';
const cache = namespace + '908aa76a7c2818de';
const assets = new Set(files.filter(file => file !== 'index.html').map(file => new URL(file,base).href));
self.addEventListener('install', event => event.waitUntil((async () => {
  const box = await caches.open(cache);
  await box.addAll(files.map(file => new Request(new URL(file,base), {cache:'reload',credentials:'same-origin',redirect:'error'})));
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(n => n !== cache && (n.startsWith(namespace) ||
    (base.pathname === '/street_racing/' && n==='7vik-racing-pwa-v1'))).map(n=>caches.delete(n)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method!=='GET'||req.headers.has('Range'))return;
  const url = new URL(req.url);
  // No login callback, runtime query or cross-origin response is cached.
  // Non-navigation module requests may use only the exact build-time version aliases.
  if(url.origin!==base.origin||url.hash||(url.search&&(req.mode==='navigate'||!assets.has(url.href))))return;
  const navigate = req.mode==='navigate' && (url.href===base.href||url.href===start);
  if(!navigate&&!assets.has(url.href))return;
  // Serve a version-consistent, immutable shell; an unavailable cache falls back to the network.
  event.respondWith((async () => {
    try {
      const match = await (await caches.open(cache)).match(navigate?start:url.href);
      if(match)return match;
    } catch {}
    return fetch(req);
  })());
});

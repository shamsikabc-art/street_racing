'use strict';
const base = new URL(self.registration.scope);
const files = ["admin-shell.mjs", "arena-board.mjs", "arena-client.mjs", "arena-controller-v39.mjs", "arena-perf-v39.mjs", "arena-responsive.mjs", "arena-stream-v39.mjs", "bank-admin.mjs", "bank-exchange.mjs", "car-bodies.mjs", "car-masks.mjs", "catalog.mjs", "checkpoint.mjs", "closed-auth.mjs", "cloud-quests.mjs", "cups.mjs", "custom-cups.mjs", "daily-v62.mjs", "dakar.mjs", "design.mjs", "diagnostics.mjs", "fuel-admin.mjs", "fuel-api.mjs", "google-auth.mjs", "icon-180.png", "icon-192.png", "icon-512.png", "maskable-512.png", "index.html", "link-session.mjs", "live-quests.mjs", "mail.mjs", "manifest.webmanifest", "online-api.mjs", "online-config.js", "online-main.mjs", "online-tank.mjs", "password-login.mjs", "promo.mjs", "pwa-register.js", "quest-controls.mjs", "race-settings.mjs", "race-speed.mjs", "recovery-ui.mjs", "recovery.mjs", "store-economy.mjs", "street-parts.mjs", "style-v62.mjs", "support.mjs", "telegram-auth.mjs", "tuning.mjs", "v62-accounts.mjs", "supabase.js", "vip-case.mjs", "visual-options.mjs", "weekly.mjs", "world-chat.mjs", "admin-shell.mjs?v=1-advanced-1-vip-case-1-exact-v62-1-original-profile-1-original-sections-1-shared-save-1", "arena-board.mjs?v=1", "arena-client.mjs?v=arena-gold-2-district-1-dakar-1-meter-1-cup-1-arena-prize-1-v62-race", "bank-admin.mjs?v=owner-google-1-v62-admin-advanced-1-vip-case-1-exact-v62-1-original-profile-shell-1-original-sections-1-shared-save-1", "bank-exchange.mjs?v=1", "car-bodies.mjs?v=1", "car-masks.mjs?v=1-bodies-1", "catalog.mjs?v=catalog-1-v62-admin-shared-save-1", "closed-auth.mjs?v=1", "cups.mjs?v=1-custom-feed-1", "custom-cups.mjs?v=1", "daily-v62.mjs?v=daily-v62-1", "dakar.mjs?v=1", "design.mjs?v=design-1-v62-admin-shared-save-1", "diagnostics.mjs?v=1", "fuel-admin.mjs?v=1-original-sections-1-shared-save-1", "fuel-api.mjs?v=1-pack-admin", "live-quests.mjs?v=live-quests-2", "mail.mjs?v=2-bundle-rim", "online-config.js?v=street-entry-2", "online-main.mjs?v=v62-integrated-c85fb63293de6b4a", "online-tank.mjs?v=1-pack-admin", "promo.mjs?v=promo-1-v62-admin", "quest-controls.mjs?v=1-v62-admin-shared-save-1", "race-settings.mjs?v=shared-1-dakar-scene-1-v62-admin-shared-save-1", "race-speed.mjs?v=1-shared-save-1", "recovery-ui.mjs?v=code-1", "recovery.mjs?v=code-1", "store-economy.mjs?v=1", "street-parts.mjs?v=1", "style-v62.mjs?v=1", "support.mjs?v=1", "tuning.mjs?v=shared-tuning1-v62-admin-shared-save-1", "v62-accounts.mjs?v=1-original-profile-1", "vip-case.mjs?v=1-original-sections-1-shared-save-1", "visual-options.mjs?v=1-shared-save-1", "weekly.mjs?v=weekly-1", "world-chat.mjs?v=world-chat-1"];
const start = new URL('index.html',base).href;
const namespace = '7vik-shell::' + base.href + '::';
const cache = namespace + '200d0687c1c0a954';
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

// Offline support for Dustline Rally. Change VERSION when any file changes.
const PREFIX = 'dustline-', VERSION = PREFIX + '31d9329937';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@400;500;600;700&family=Saira+Extra+Condensed:ital,wght@0,600;0,800;0,900&family=Silkscreen&display=swap';

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  await cache.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
  try { // fonts are nice to have: a failure here must not block installation
    const res = await fetch(FONT_CSS);
    if (res.ok) {
      const css = await res.clone().text();
      await cache.put(FONT_CSS, res);
      await cache.addAll([...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]));
    }
  } catch (err) { /* offline fonts fall back to system fonts */ }
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const own = url.origin === location.origin && url.href.startsWith(self.registration.scope);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!own && !font) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (req.mode === 'navigate') { // newest page when online, saved page when offline
      try {
        const res = await fetch(req);
        if (res.ok) return res;
        return (await cache.match('index.html')) || res;
      } catch (err) { return (await cache.match('index.html')) || Response.error(); }
    }
    const hit = await cache.match(req, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) e.waitUntil(cache.put(req, res.clone()));
    return res;
  })());
});

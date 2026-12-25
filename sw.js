// Whiteboard offline shell.
const SW_VERSION = 'v20261225-192500';
const CACHE_NAME = 'whiteboard-shell-' + SW_VERSION;
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('whiteboard-shell-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  const isNav = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  const isStaticAsset = /\.(webmanifest|png|webp|jpg|jpeg|svg|ico|txt)$/i.test(url.pathname);
  if (!isNav && !isStaticAsset) return;

  // Navigations and the app shell are always network-first so a phone never
  // keeps an older index.html after a deploy. Cache is only the offline fallback.
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          const shellCopy = isNav ? res.clone() : null;
          const rootCopy = isNav ? res.clone() : null;
          caches.open(CACHE_NAME).then((cache) => {
            const writes = [cache.put(req, copy)];
            if (isNav) {
              writes.push(cache.put('./index.html', shellCopy));
              writes.push(cache.put('./', rootCopy));
            }
            return Promise.all(writes);
          }).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((cached) => cached || (isNav ? caches.match('./index.html') : undefined))),
  );
});

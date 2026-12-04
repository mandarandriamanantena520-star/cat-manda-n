importScripts('./version.js?v=5.7');

const APP_VERSION = String(self.APP_VERSION || 'V5.7');
const CACHE_NAME = 'cat-manda-' + APP_VERSION.toLowerCase().replace(/[^a-z0-9._-]/g, '-') ;
const DEXIE_URL = 'https://cdn.jsdelivr.net/npm/dexie@3.2.4/dist/dexie.min.js';
const SUPABASE_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
const SUPABASE_FALLBACK_URL = 'https://unpkg.com/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
const EXTERNAL_LIBS = [DEXIE_URL, SUPABASE_URL, SUPABASE_FALLBACK_URL];

const ASSETS = [
  './', './index.html', './style.css', './theme-pro.css', './theme-bred.css',
  './app.js', './operations.js', './i18n.js', './about.js', './jauge.js',
  './icons.js', './chef.js', './pdf.js', './messenger.js', './notifs.js',
  './son_1.m4a', './img-login-1.jpg', './img-login-2.jpg', './img-login-3.jpg',
  './profil.js', './config.js', './version.js', './icon-192.png', './icon-512.png',
  './logo-cat.png', './sync.js', './dexie-lite.js', './manifest.json'
];

async function cacheExternal(cache, url) {
  // Reuse an older cached copy first so an update can remain installable offline.
  try {
    const old = await caches.match(url);
    if (old) { await cache.put(url, old.clone()); return; }
  } catch (_) {}
  try {
    const response = await fetch(url, { cache: 'reload' });
    if (response && (response.ok || response.type === 'opaque')) await cache.put(url, response);
  } catch (_) {
    // Optional CDN asset: never let a temporary CDN failure block the local app cache.
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Local application files are mandatory; a missing file should be visible at install.
    await cache.addAll(ASSETS);
    // Cache external runtime dependencies while online; they are needed to restore the
    // remembered session and to synchronize when the app is opened without a connection.
    await Promise.all(EXTERNAL_LIBS.map(url => cacheExternal(cache, url)));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('cat-manda-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isExternalLib = EXTERNAL_LIBS.includes(url.href);

  // Only intercept the app's own files and the exact CDN libraries listed above.
  // Supabase API calls, Gmail/Google API calls and other network traffic stay online-only.
  if (url.origin !== self.location.origin && !isExternalLib) return;

  if (isExternalLib) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) {
        // Refresh the cached library in the background when online.
        fetch(request).then(response => {
          if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
        }).catch(() => {});
        return cached;
      }
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === 'opaque')) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        return new Response('Dépendance non disponible hors ligne.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put('./index.html', response.clone()).catch(() => {});
        }
        return response;
      } catch (_) {
        return (await caches.match(request, { ignoreSearch: true })) ||
          (await caches.match('./index.html')) ||
          new Response('Application indisponible : ouvrez-la une première fois avec Internet pour préparer le mode hors ligne.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  // Local CSS/JS/images: cache-first, then refresh cache from the network.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) {
      fetch(request).then(response => {
        if (response && response.ok) cache.put(request, response.clone());
      }).catch(() => {});
      return cached;
    }
    try {
      const response = await fetch(request);
      if (response && response.ok) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      return new Response('Fichier non disponible hors ligne.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const kind = event.notification.data && event.notification.data.kind;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    if (list.length) {
      const client = list[0];
      if (client.focus) client.focus();
      client.postMessage({ type: 'notif-click', kind });
      return;
    }
    return self.clients.openWindow('./index.html');
  }));
});

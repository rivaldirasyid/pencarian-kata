// ════════════════════════════════════════════════════════════════════════════
//  SERVICE WORKER — Pencarian Kata PWA
//  Strategi:
//    • App shell (HTML, manifest, sw.js)  → Cache First
//    • File CSV (.csv)                    → Network Only (selalu fresh)
//    • Google Fonts & aset eksternal      → Stale-While-Revalidate
// ════════════════════════════════════════════════════════════════════════════

const CACHE_NAME  = 'pencarian-kata-v1';
const SHELL_URLS  = [
  './index.html',
  './manifest.json'
];

// ── Install: pre-cache app shell ──────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL_URLS))
  );
  self.skipWaiting();
});

// ── Activate: hapus cache lama ────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ── Fetch: routing strategi ───────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // 1. CSV → selalu dari network, tidak pernah cache
  if (url.pathname.endsWith('.csv')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // 2. Google Fonts & eksternal → stale-while-revalidate
  if (url.origin !== self.location.origin) {
    event.respondWith(staleWhileRevalidate(event.request));
    return;
  }

  // 3. App shell & aset lokal → cache first, fallback network
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(res => {
        // Simpan ke cache kalau response ok
        if (res && res.status === 200 && res.type !== 'opaque') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return res;
      });
    })
  );
});

async function staleWhileRevalidate(request) {
  const cache  = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request).then(res => {
    if (res && res.status === 200) cache.put(request, res.clone());
    return res;
  }).catch(() => cached);
  return cached || fetchPromise;
}

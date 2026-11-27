// Blue World — Service Worker (PWA)
// Estratégias:
//   • App shell (index.html, ícones, manifest) → cache-first
//   • Módulos/JS/CSS do Vite → stale-while-revalidate
//   • Imagens/áudio → cache-first com limite de tamanho
//   • API (/api/*)        → network-first com fallback offline
//   • Navegação offline   → devolve o index.html em cache

const VERSION = 'v9';
const CACHE_SHELL = `blue-world-shell-${VERSION}`;
const CACHE_ASSETS = `blue-world-assets-${VERSION}`;
const CACHE_API = `blue-world-api-${VERSION}`;
const MAX_API_ENTRIES = 60;

const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_SHELL && k !== CACHE_ASSETS && k !== CACHE_API)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

/** Limpa entradas antigas de uma cache */
async function trimCache(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  // ——— API: network-first, com cache de emergência ———
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && sameOrigin) {
            const clone = res.clone();
            caches.open(CACHE_API).then((c) => {
              c.put(req, clone);
              trimCache(CACHE_API, MAX_API_ENTRIES);
            });
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) =>
            cached ||
            new Response(
              JSON.stringify({ offline: true, error: 'Sem ligação ao servidor Blue World.' }),
              { status: 503, headers: { 'Content-Type': 'application/json' } }
            )
          )
        )
    );
    return;
  }

  // ——— Navegação: app shell (offline-first) ———
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_SHELL).then((c) => c.put('/index.html', clone));
          return res;
        })
        .catch(() => caches.match('/index.html').then((c) => c || caches.match('/')))
    );
    return;
  }

  // ——— Recursos estáticos: stale-while-revalidate ———
  if (sameOrigin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              const clone = res.clone();
              caches.open(CACHE_ASSETS).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // ——— Externos (fonte, CDN): cache-first simples ———
  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req)
          .then((res) => {
            if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
              const clone = res.clone();
              caches.open(CACHE_ASSETS).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => new Response('', { status: 504 }))
    )
  );
});

// ——— Mensagens do cliente ———
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  if (data.type === 'CLEAR_CACHE') {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
});

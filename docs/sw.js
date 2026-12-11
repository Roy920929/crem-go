/**
 * CREM Go! — Offline-First Service Worker
 * 快取完整 App Shell（含 ./icon.png），確保富士山山區、地下室或離線時仍可秒開查行程與 MapCode
 */

const CACHE_NAME = 'crem-go-cache-v10';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './data.js',
  './weather.js',
  './sync.js',
  './calendar.js',
  './ai-planner.js',
  './manifest.json',
  './icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Firebase Firestore、Open-Meteo、Google Apps Script 與 Gemini API 一律走網路不快取
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('api.open-meteo.com') ||
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('script.googleusercontent.com') ||
    url.hostname.includes('generativelanguage.googleapis.com')
  ) {
    return;
  }

  // 同源 App Shell：Stale-While-Revalidate，離線時直接讀快取
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((resp) => {
            if (resp && resp.status === 200) {
              const copy = resp.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return resp;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // 外部靜態資源（Google Fonts / Leaflet CDN / OSM Tiles）：Cache-First + 背景更新
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((resp) => {
          if (resp && (resp.status === 200 || resp.type === 'opaque')) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return resp;
        })
        .catch(() => new Response('', { status: 503, statusText: 'Offline' }));
    })
  );
});

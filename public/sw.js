const CACHE_NAME = 'quickchat-offline-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.add(OFFLINE_URL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('quickchat-offline-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

// Keep private chats, API responses and shared photos out of the offline cache.
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin || /^\/(api|uploads|socket\.io)(\/|$)/.test(url.pathname)) return;
  event.respondWith(fetch(request).catch(() => caches.open(CACHE_NAME).then(cache => cache.match(OFFLINE_URL))));
});

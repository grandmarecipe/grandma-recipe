/* Minimal service worker for PWA installability. Does not cache API or ads. */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  // Network-only; presence of this worker is enough for install prompts.
  event.respondWith(fetch(event.request));
});

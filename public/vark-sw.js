/* global self, caches */
const version = "vark-public-v1";
const offline = "/vark-offline.html";
const assets = [offline, "/vark-offline.js", "/vark-192.png", "/vark-512.png", "/voice/pcm-capture.js"];
const allowedAssets = new Set(assets);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(assets)));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("vark-public-") && key !== version).map(key => caches.delete(key)),
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && url.pathname !== offline) {
    event.respondWith(fetch(request).then(async response => {
      if (response.status === 502 || response.status === 503 || response.status === 504) {
        return (await (await caches.open(version)).match(offline)) ?? response;
      }
      return response;
    }).catch(async () => (await (await caches.open(version)).match(offline)) ?? Response.error()));
    return;
  }
  if (!url.search && allowedAssets.has(url.pathname)) {
    event.respondWith(caches.open(version).then(async cache => (await cache.match(request)) ?? fetch(request)));
  }
});

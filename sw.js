const CACHE_PREFIX = "atlas-reklam-";
const CACHE_NAME = CACHE_PREFIX + "v3";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./tailwind.css",
  "./fonts/inter-latin-wght-normal.woff2",
  "./fonts/inter-latin-ext-wght-normal.woff2",
];
const ASSET_URLS = ASSETS.map((path) => new URL(path, self.location).href);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Eski sürümlerin önbelleklerini sil.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Yalnızca panelin kendi dosyaları: önce ağ, internet yoksa önbellek.
// Diğer istekler (API, dış siteler, POST) tarayıcıya bırakılır.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = request.url.split(/[?#]/)[0];
  if (request.method !== "GET" || !ASSET_URLS.includes(url)) return;
  event.respondWith(networkFirst(event, url));
});

async function networkFirst(event, url) {
  try {
    const response = await fetch(event.request);
    if (response.ok && !response.redirected) {
      const copy = response.clone();
      event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.put(url, copy))
      );
    }
    return response;
  } catch (error) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(url);
    if (cached) return cached;
    throw error;
  }
}

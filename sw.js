const CACHE_PREFIX = "atlas-reklam-";
// Yeni sürümde bu numarayı ve panel.html / tasarim.js içindeki ?v= numaralarını birlikte artır.
const CACHE_NAME = CACHE_PREFIX + "v38";
const ASSETS = [
  "./panel.html",
  "./manifest.json",
  "./tailwind.css",
  "./tema.js",
  "./neon.js",
  "./simge/simge-192.png",
  "./fonts.css",
  "./tasarim.js",
  "./hareket.js",
  "./ortak.js",
  "./teklif.js",
  "./pdf.js",
  "./kayit.js",
  "./takip.js",
  "./hesap.js",
  "./masaustu.css",
  "./sahne3d.js",
  "./fonts/inter-latin-wght-normal.woff2",
  "./fonts/inter-latin-ext-wght-normal.woff2",
  "./fonts/pacifico-latin-ext-400-normal.woff2",
  "./fonts/pacifico-latin-400-normal.woff2",
  "./fonts/sacramento-latin-ext-400-normal.woff2",
  "./fonts/sacramento-latin-400-normal.woff2",
  "./fonts/dancing-script-latin-ext-700-normal.woff2",
  "./fonts/dancing-script-latin-700-normal.woff2",
  "./fonts/lobster-latin-ext-400-normal.woff2",
  "./fonts/lobster-latin-400-normal.woff2",
  "./fonts/great-vibes-latin-ext-400-normal.woff2",
  "./fonts/great-vibes-latin-400-normal.woff2",
  "./fonts/comfortaa-latin-ext-700-normal.woff2",
  "./fonts/comfortaa-latin-700-normal.woff2",
  "./fonts/tilt-neon-latin-ext-400-normal.woff2",
  "./fonts/tilt-neon-latin-400-normal.woff2",
  "./fonts/righteous-latin-ext-400-normal.woff2",
  "./fonts/righteous-latin-400-normal.woff2",
  "./fonts/montserrat-latin-ext-800-normal.woff2",
  "./fonts/montserrat-latin-800-normal.woff2",
  "./fonts/bebas-neue-latin-ext-400-normal.woff2",
  "./fonts/bebas-neue-latin-400-normal.woff2",
  "./fonts/anton-latin-ext-400-normal.woff2",
  "./fonts/anton-latin-400-normal.woff2",
  "./fonts/oswald-latin-ext-700-normal.woff2",
  "./fonts/oswald-latin-700-normal.woff2",
  "./fonts/playfair-display-latin-ext-700-normal.woff2",
  "./fonts/playfair-display-latin-700-normal.woff2",
  "./fonts/archivo-black-latin-ext-400-normal.woff2",
  "./fonts/archivo-black-latin-400-normal.woff2",
  "./fonts/poppins-latin-ext-800-normal.woff2",
  "./fonts/poppins-latin-800-normal.woff2",
  "./fonts/cinzel-latin-ext-800-normal.woff2",
  "./fonts/cinzel-latin-800-normal.woff2",
  "./fonts/abril-fatface-latin-ext-400-normal.woff2",
  "./fonts/abril-fatface-latin-400-normal.woff2",
  "./fonts/bungee-latin-ext-400-normal.woff2",
  "./fonts/bungee-latin-400-normal.woff2",
  "./fonts/audiowide-latin-ext-400-normal.woff2",
  "./fonts/audiowide-latin-400-normal.woff2",
  "./fonts/kaushan-script-latin-ext-400-normal.woff2",
  "./fonts/kaushan-script-latin-400-normal.woff2",
  "./hazir.js",
  "./sosyal.js",
  "./stok.js",
  "./rapor.js",
  "./galeri/hazir/kutu-1.webp",
  "./galeri/hazir/kutu-2.webp",
  "./galeri/hazir/kutu-3.webp",
  "./galeri/hazir/kutu-4.webp",
  "./galeri/hazir/kutu-5.webp",
  "./galeri/hazir/kutu-6.webp",
  "./galeri/hazir/kutu-7.webp",
  "./galeri/hazir/kutu-8.webp",
  "./galeri/hazir/folyo-1.webp",
  "./galeri/hazir/folyo-2.webp",
  "./galeri/hazir/folyo-3.webp",
  "./galeri/hazir/folyo-4.webp",
  "./galeri/hazir/folyo-5.webp",
  "./galeri/hazir/folyo-6.webp",
  "./galeri/hazir/folyo-7.webp",
  "./galeri/hazir/folyo-8.webp",
  "./galeri/hazir/isikli-1.webp",
  "./galeri/hazir/isikli-2.webp",
  "./galeri/hazir/isikli-3.webp",
  "./galeri/hazir/isikli-4.webp",
  "./galeri/hazir/isikli-5.webp",
  "./galeri/hazir/isikli-6.webp",
  "./galeri/hazir/totem-1.webp",
  "./galeri/hazir/totem-2.webp",
  "./galeri/hazir/totem-3.webp",
  "./galeri/hazir/totem-4.webp",
  "./galeri/hazir/arac-1.webp",
  "./galeri/hazir/arac-2.webp",
  "./galeri/hazir/arac-3.webp",
  "./galeri/hazir/arac-4.webp",
  "./galeri/hazir/arac-5.webp",
  "./galeri/hazir/arac-6.webp",
  "./galeri/hazir/arac-7.webp",
  "./galeri/hazir/arac-8.webp",
  "./galeri/hazir/arac-9.webp",
  "./galeri/hazir/arac-10.webp",
  "./galeri/hazir/arac-11.webp",
  "./galeri/hazir/arac-12.webp",
];
const ASSET_URLS = ASSETS.map((path) => new URL(path, self.location).href);

// Panelin iki adresi vardır (/panel ve /panel.html), ikisi de aynı dosyadır.
const PANEL = new URL("./panel", self.location).href;

// Doku fotoğrafları büyüktür ve değişmez: ilk kullanımda saklanır, sonra önbellekten gelir.
// Ayrı önbellekte durur ki her güncellemede yeniden inmesin; dosyalar değişirse numarayı artır.
const PHOTO_CACHE = CACHE_PREFIX + "doku-1";
const PHOTO_DIR = new URL("./doku/", self.location).href;
// Lazer çizim motoru, ortak kayıt motoru ve yazı tipleri: ilk kullanımda saklanır, her sürümde yenilenir.
const CUT_DIRS = ["./kesim/", "./motor/", "./fonts/cizim/"].map((path) => new URL(path, self.location).href);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.all(ASSETS.map(async (path) => {
        const response = await fetch(new Request(path, { cache: "reload" }));
        if (!response.ok) throw new Error(path);
        await cache.put(path, plain(response));
      })))
      .then(() => self.skipWaiting())
  );
});

// Bazı sunucular panel.html adresini "/panel" adresine yönlendirir. Tarayıcı yönlendirilmiş cevabı sayfa olarak kabul etmez, düz kopyası verilir.
function plain(response) {
  return response.redirected ? new Response(response.body, { status: response.status, headers: response.headers }) : response;
}

// Eski sürümlerin önbelleklerini sil.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME && name !== PHOTO_CACHE)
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
  const path = request.url.split(/[?#]/)[0], url = path === PANEL ? PANEL + ".html" : path;
  if (request.method !== "GET") return;
  if (url.startsWith(PHOTO_DIR)) return event.respondWith(cacheFirst(event, url, PHOTO_CACHE));
  if (CUT_DIRS.some((dir) => url.startsWith(dir))) return event.respondWith(cacheFirst(event, url, CACHE_NAME));
  if (!ASSET_URLS.includes(url)) return;
  event.respondWith(networkFirst(event, url));
});

async function networkFirst(event, url) {
  try {
    // no-cache: eski sayfa ile yeni stil karışmasın diye her seferinde sunucuya sorulur.
    const got = await fetch(event.request.url, { cache: "no-cache" }), here = new URL(got.url || url).origin === self.location.origin; // başka siteye yönlenen cevap (otel interneti giriş sayfası gibi) saklanmaz
    const response = here ? plain(got) : got;
    if (response.ok && here) {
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

async function cacheFirst(event, url, name) {
  const cache = await caches.open(name);
  const cached = await cache.match(url);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(cache.put(url, response.clone()));
  return response;
}

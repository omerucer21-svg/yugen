/* Yugen: siteyi telefona yüklenebilir ve internetsiz açılabilir yapar.
   Sayfa ve config.js her açılışta önce internetten alınır (değişiklikler hemen görünür);
   fotoğraflar ve yazı tipleri ilk görüldükten sonra telefonda saklanır. */
const CACHE = "yugen-v1";
const CORE = [
  "./",
  "config.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "assets/favicon.svg",
  "assets/paris-panorama.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function save(request, response) {
  if (response && (response.ok || response.type === "opaque")) {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const sameSite = url.origin === self.location.origin;
  const fonts = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (!sameSite && !fonts) return;

  // The page itself and the settings file: internet first, saved copy when offline.
  if (sameSite && request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => save(request, response))
        .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match("./")))
    );
    return;
  }
  if (sameSite && url.pathname.endsWith("/config.js")) {
    event.respondWith(
      fetch(url.pathname, { cache: "no-cache" })
        .then((response) => save("config.js", response))
        .catch(() => caches.match("config.js"))
    );
    return;
  }

  // Photos, icons and fonts: saved copy first, refreshed in the background.
  event.respondWith(
    caches.match(request).then((hit) => {
      const fresh = fetch(request).then((response) => save(request, response)).catch(() => hit);
      return hit || fresh;
    })
  );
});

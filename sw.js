/* MediGuideKenya PWA service worker — staging preview build */
const VERSION = "mgk-preview-v2";
const CORE = `${VERSION}-core`;
const RUNTIME = `${VERSION}-runtime`;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./script.js",
  "./pwa.css",
  "./pwa.js",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png",
  "./favicon-32.png",
  "./og-image.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CORE).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheable(response) {
  return response && (response.ok || response.type === "opaque");
}

/* Same-origin static assets: cache-first, refresh in background. */
async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME);
  const cached = await cache.match(request);
  const network = fetch(request).then((res) => {
    if (cacheable(res)) cache.put(request, res.clone());
    return res;
  }).catch(() => null);
  return cached || (await network) || Response.error();
}

/* Page navigations: network first so content stays fresh, fall back to the cached app shell offline. */
async function handleNavigation(request) {
  try {
    const fresh = await fetch(request);
    const cache = await caches.open(RUNTIME);
    if (cacheable(fresh)) cache.put(request, fresh.clone());
    return fresh;
  } catch (e) {
    const cache = await caches.match(request);
    if (cache) return cache;
    const shell = await caches.match("./index.html");
    if (shell) return shell;
    return new Response(
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;background:#0b3544;color:#fff;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h1>You\'re offline</h1><p>MediGuideKenya will reconnect automatically.</p></div></body>',
      { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 }
    );
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }
  if (url.origin === self.location.origin) {
    if (CORE_ASSETS.includes(url.pathname) || url.pathname === "/" || /\.(png|css|js|webmanifest)$/.test(url.pathname)) {
      event.respondWith(staleWhileRevalidate(request));
    }
    return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(staleWhileRevalidate(request));
  }
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
  if (event.data === "GET_VERSION") event.source && event.source.postMessage({ type: "VERSION", version: VERSION });
});

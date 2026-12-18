const CACHE_NAME = "cbl-season-3-v47-20261212-player-stats";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/season3-site.css",
  "./assets/season3-release.css?v=20261122-release",
  "./assets/season3-home.css?v=20261110-preseason",
  "./assets/pwa.css?v=20261126-push-v3",
  "./assets/season3-site.js",
  "./assets/season3-data.js?v=20261014-main1",
  "./assets/season3-data.js?v=20261122-release",
  "./assets/season3-home-data.js?v=20261130-results",
  "./assets/season3-schedule-data.js?v=20261201-schedule",
  "./assets/season3-results-data.js?v=20261212-player-stats",
  "./assets/content.js?v=20261130-results",
  "./assets/reports/weekly-current.webp?v=2026-12-12-ee0b4730b4",
  "./assets/pwa.js?v=20261126-push-v3",
  "./數據統計.html",
  "./assets/player-data-center.css?v=20261122-release",
  "./assets/player-data-contrast.css?v=20261122-release",
  "./assets/season3-site.css?v=20261122-release",
  "./assets/season3-site.js?v=20261122-release",
  "./assets/player-data-shell.js?v=20261207-team-filter",
  "./assets/data/player-stats.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const path = decodeURIComponent(url.pathname);
  if (path.endsWith("/admin.html") || path.endsWith("/content-admin.html") || path.endsWith("/push-monitor.html") || path.endsWith("/賽程戰績表.html")) return;
  if (url.origin !== self.location.origin) return;

  // Homepage content is edited in the admin panel and must never be served
  // from the offline cache after an update.
  if (path.includes("/.netlify/functions/")) {
    event.respondWith(fetch(new Request(event.request, { cache: "no-store" })));
    return;
  }

  const isDocument = event.request.mode === "navigate" || event.request.destination === "document" || path.endsWith(".html");
  const isFreshAsset = event.request.destination === "style" || event.request.destination === "script" || path.endsWith(".css") || path.endsWith(".js") || path.endsWith(".json") || path.endsWith(".webmanifest");
  const isUnversionedScheduleImage = !url.searchParams.has("v") && (
    path.endsWith("/assets/season3-first-half-schedule-20261109.webp") ||
    path.endsWith("/assets/season3-opening-schedule-20261121.webp")
  );
  if (isDocument || isFreshAsset || isUnversionedScheduleImage) {
    event.respondWith(networkFirst(event.request, isDocument));
    return;
  }

  event.respondWith(caches.match(event.request).then((cached) => {
    if (cached) return cached;
    return fetch(event.request).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    });
  }));
});

async function networkFirst(request, allowNavigationFallback) {
  try {
    const freshRequest = new Request(request, { cache: "no-store" });
    const response = await fetch(freshRequest);
    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (_) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (allowNavigationFallback) {
      const fallback = await caches.match("./index.html");
      if (fallback) return fallback;
    }
    return Response.error();
  }
}

self.addEventListener("push", (event) => {
  let data = { title: "CBL 最新消息", body: "有新的球隊消息，點擊查看。", url: "./index.html" };
  try { data = { ...data, ...(event.data ? event.data.json() : {}) }; } catch (_) {}
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: "./assets/season3-main-logo.webp",
    badge: "./assets/season3-main-logo.webp",
    tag: typeof data.tag === "string" ? data.tag : undefined,
    data: { url: data.url, restrictToSite: typeof data.tag === "string" && data.tag.startsWith("cbl-") }
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let destination = new URL("./index.html", self.location.origin);
  try {
    const requested = new URL(event.notification.data?.url || "./index.html", self.location.origin);
    const webLink = requested.protocol === "https:" || requested.protocol === "http:";
    if (webLink && (!event.notification.data?.restrictToSite || requested.origin === self.location.origin)) destination = requested;
  } catch (_) {}
  event.waitUntil(clients.openWindow(destination.href));
});

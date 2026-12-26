/* Offline support. Network first, so a new version shows up right away; the saved copy is used when offline or when the site answers with an error. */
const CACHE = "timebank-v12.19";
const ASSETS = [
  "./", "./index.html", "./css/styles.css?v=12.19", "./js/calc.js?v=12.19", "./js/ask.js?v=12.19", "./js/brands.js?v=12.19", "./js/bot.js?v=12.19", "./js/commute.js?v=12.19", "./js/fun.js?v=12.19", "./js/app.js?v=12.19", "./js/stubscan.js?v=12.19",
  "./fonts/nunito-latin.woff2", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
];

// 12.16: the pay stub reader (vendor/) only downloads when someone scans a stub. Its files never change (the folder name has
// the version), so they're kept in their own cache, served from it, and survive app updates.
const OCR_CACHE = "timely-ocr-7.0.0";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((a) => c.add(a).catch(() => null)))));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => (k.startsWith("timebank-") && k !== CACHE) || (k.startsWith("timely-ocr-") && k !== OCR_CACHE)).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.indexOf("/vendor/") >= 0) {
    e.respondWith(caches.open(OCR_CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((x) => x || fetch(e.request).then((r) => {
      if (r.status === 200) c.put(e.request, r.clone()).catch(() => null);
      return r;
    }))));
    return;
  }
  e.respondWith(
    fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" })
      .then((r) => {
        if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }
        // The site answered with an error (say it's briefly down or moving): keep using the saved copy if there is one.
        return caches.match(e.request, { ignoreSearch: e.request.mode === "navigate" }).then((x) => x || r);
      })
      .catch(() => caches.match(e.request).then((x) => x || caches.match("./index.html")))
  );
});
// Tapping a Timely notification opens (or focuses) the site.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => (cs.length ? cs[0].focus() : self.clients.openWindow("./"))));
});
// The number on the home-screen icon. The app sets it while open; each notification adds one while it's closed.
const BADGE_KEY = new Request(self.registration.scope + "__badge");
let badgeN = null;
async function badgeGet() {
  if (badgeN != null) return badgeN;
  try { const r = await caches.match(BADGE_KEY); badgeN = r ? +(await r.text()) || 0 : 0; } catch (_) { badgeN = 0; }
  return badgeN;
}
async function badgeStore(n) {
  badgeN = n;
  try { const c = await caches.open("timely-badge"); await c.put(BADGE_KEY, new Response(String(n))); } catch (_) { /* no storage */ }
}
// The open app tells the worker its number (the app sets the icon itself).
self.addEventListener("message", (e) => { if (e.data && typeof e.data.badge === "number") e.waitUntil(badgeStore(e.data.badge)); });
// Reminders sent by Timely's server arrive here, even when the site is closed.
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || "Timely", {
      body: d.body || "You have a reminder.", icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: d.id || "timely", renotify: !d.quiet, silent: !!d.quiet,
    }),
  ]).then(() => badgeGet()).then(async (n) => {
    await badgeStore(n + 1);
    try { if ("setAppBadge" in self.navigator) await self.navigator.setAppBadge(n + 1); } catch (_) { /* not supported */ }
  }));
});

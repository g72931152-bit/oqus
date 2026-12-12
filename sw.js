const CACHE = "oqus-offline-v2";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add("offline.html")).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

const unavailable = () =>
  caches.match("offline.html").then(r =>
    r ? new Response(r.body, { status: 503, statusText: "Service Unavailable", headers: r.headers }) : Response.error()
  );

self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith((async () => {
    try {
      const res = (await e.preloadResponse) || (await fetch(e.request));
      return res.status >= 500 ? unavailable() : res;
    } catch (error) {
      return unavailable();
    }
  })());
});

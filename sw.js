const CACHE = "oqus-offline-v2";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add("offline.html")).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const unavailable = () =>
  caches.match("offline.html").then(r =>
    r ? new Response(r.body, { status: 503, statusText: "Service Unavailable", headers: r.headers }) : Response.error()
  );

self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).then(r => (r.status >= 500 ? unavailable() : r)).catch(unavailable));
});

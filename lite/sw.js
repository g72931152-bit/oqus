/* Офлайн-режим: сохраняет приложение в памяти устройства. */
var APP = "iskra-app-v1", LIB = "iskra-lib-v1";
var FILES = ["./", "app.js", "base.js", "smart.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(APP).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("iskra-app-") === 0 && k !== APP; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  var lib = url.hostname === "cdn.jsdelivr.net";
  var own = url.origin === self.location.origin && url.href.indexOf(self.registration.scope) === 0;
  if (!lib && !own) return;
  e.respondWith(caches.open(lib ? LIB : APP).then(function (cache) {
    return cache.match(req, { ignoreSearch: own }).then(function (hit) {
      if (hit && lib) return hit;
      var fresh = fetch(req).then(function (res) {
        if (res.ok && !res.redirected) cache.put(req, res.clone());
        return res;
      });
      if (!hit) return fresh;
      /* Отдаём сохранённое сразу, а новую версию подтягиваем в фоне */
      e.waitUntil(fresh.catch(function () {}));
      return hit;
    });
  }));
});

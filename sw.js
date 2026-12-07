/* Service worker do app: abre o catálogo mesmo com internet fraca.
   Arquivos do site: busca a versão nova na internet e guarda uma cópia; sem internet, usa a cópia.
   Pedidos, estoque e fotos do CatálogoPro não passam por aqui (sempre ao vivo). */
var CACHE = "alento-app-v1";
var BASICOS = ["./", "index.html", "styles.css", "config.js", "produtos-base.js", "estoque.js", "comum.js", "app.js", "catalogo.js", "logo.jpg", "manifest.webmanifest"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(BASICOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(function (resp) {
    if (resp.ok) { var copia = resp.clone(); caches.open(CACHE).then(function (c) { c.put(r, copia); }); }
    return resp;
  }).catch(function () {
    return caches.match(r, { ignoreSearch: r.mode === "navigate" }).then(function (m) { return m || caches.match("index.html"); });
  }));
});

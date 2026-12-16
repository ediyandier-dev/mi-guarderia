/* Service worker: carga sin conexión de la app y notificaciones push.
 * Solo guarda en caché los archivos de la app (nunca datos ni fotos de los niños). */
const VERSION = "mg-v1";
const SHELL = [
  "./",
  "index.html",
  "config.js",
  "manifest.webmanifest",
  "css/app.css",
  "icons/icon.svg",
  "icons/icon-192.png",
  "js/app.js",
  "js/ui.js",
  "js/data.js",
  "js/demo-seed.js",
  "js/push.js",
  "js/firma.js",
  "js/comun.js",
  "js/views/inicio.js",
  "js/views/avisos.js",
  "js/views/calendario.js",
  "js/views/peque.js",
  "js/views/clase.js",
  "js/views/mas.js",
  "js/views/gestion.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Red primero para los archivos propios (así siempre ves la última versión);
// si no hay conexión, se usa la copia guardada.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("index.html")))
  );
});

// Notificación push recibida del servidor
self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (_) { data = { body: e.data && e.data.text() }; }
  const title = data.title || "Guardería";
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "Tienes una novedad.",
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      tag: data.tag || "general",
      data: { url: data.url || "./" },
    })
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope)) { c.navigate(target); return c.focus(); }
      }
      return self.clients.openWindow(target);
    })
  );
});

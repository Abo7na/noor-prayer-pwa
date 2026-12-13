const CACHE = "zad-almuslim-pwa-v11";
const CORE = ["./", "./index.html", "./style.css", "./app.js", "./manifest.json", "./icon.svg", "./icon-maskable.svg"];
const OPTIONAL = ["./adhan-yasser-aldosari.mp3"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then(async (cache) => {
    await cache.addAll(CORE);
    await Promise.all(OPTIONAL.map((url) => cache.add(url).catch(() => null)));
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => /^(noor-pwa-|zad-almuslim-pwa-)/.test(key) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    try {
      const response = await fetch(event.request);
      if (response.ok) {
        try {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        } catch {
          // A cache write failure must not turn a successful network response into an error.
        }
      }
      return response;
    } catch (error) {
      if (event.request.mode === "navigate") {
        return (await caches.match("./index.html")) || Response.error();
      }
      throw error;
    }
  })());
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type:"window", includeUncontrolled:true }).then((windows) => {
    for (const client of windows) if ("focus" in client) return client.focus();
    return self.clients.openWindow("./");
  }));
});

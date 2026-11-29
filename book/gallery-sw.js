/* Book catalogue cache. Network policy for other museum routes is unchanged. */
const scope = new URL(self.registration.scope);
const prefix = "cop-gallery:" + scope.pathname + ":";
const cacheName = prefix + "v1";
const catalogue = new URL("gallery-data/", scope);
let writes = Promise.resolve();

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || !url.href.startsWith(catalogue.href)) return;
  const file = url.pathname.slice(catalogue.pathname.length);
  const index = file === "index.json" && !url.search;
  if (!index && !(/^(?:\d+|filters)\.json$/.test(file) && /^\?v=[a-f0-9]{16}$/.test(url.search))) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName).catch(() => null);
    const cached = await cache?.match(request).catch(() => null);
    if (!index && cached) return cached;
    try {
      const response = await fetch(request, index ? { cache: "no-cache" } : {});
      if (cache && response.ok && (response.headers.get("content-type") || "").includes("json")) {
        const metadata = await response.clone().json().catch(() => null);
        const expected = index ? metadata?.version : url.searchParams.get("v");
        if (!/^[a-f0-9]{16}$/.test(expected || "") || metadata?.version !== expected) return response;
        const copy = response.clone();
        writes = writes.then(async () => {
          await cache.put(request, copy);
          const keys = (await cache.keys()).filter(key => !key.url.endsWith("/index.json"));
          for (const old of keys.slice(0, Math.max(0, keys.length - 24))) await cache.delete(old);
        }).catch(() => {});
        await writes;
      }
      return response;
    } catch (error) {
      if (cached) return cached;
      throw error;
    }
  })());
});

"use strict";

const CACHE = "stoic-quotes-v3";
const PRECACHE_URLS = [
  "./",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./icon.svg",
  "./favicon-32x32.png",
];

function isCacheable(response) {
  return response.ok && response.status === 200 && response.type === "basic";
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/sw.js")) return;

  const rootUrl = new URL("./", self.registration.scope).href;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (isCacheable(response)) {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE).then((cache) => {
              const writes = [cache.put(request, copy.clone())];
              if (request.mode === "navigate" && request.url !== rootUrl) {
                writes.push(cache.put(rootUrl, copy));
              }
              return Promise.all(writes);
            }),
          );
        }
        return response;
      })
      .catch(() =>
        caches
          .match(request)
          .then((hit) =>
            hit || (request.mode === "navigate" ? caches.match(rootUrl) : null),
          )
          .then(
            (hit) =>
              hit ||
              new Response(request.mode === "navigate" ? "Offline" : "", {
                status: 503,
                statusText: "Service Unavailable",
                headers:
                  request.mode === "navigate"
                    ? { "Content-Type": "text/plain; charset=utf-8" }
                    : undefined,
              }),
          ),
      ),
  );
});

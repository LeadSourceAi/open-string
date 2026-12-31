const CACHE = "open-string-shell-v3";
const NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

function sampleUrls() {
  const urls = [];
  for (let midi = 36; midi <= 88; midi += 1) {
    const name = `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
    urls.push(`/samples/guitar/${name}.mp3`);
  }
  return urls;
}

function sameOrigin(url) {
  return url.origin === self.location.origin;
}

function cacheable(response) {
  return Boolean(response && response.ok && response.type === "basic");
}

function sensitiveNavigation(url) {
  return url.searchParams.has("code") || url.searchParams.has("state") || url.searchParams.has("error");
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(["/", "/manifest.webmanifest", "/icons/icon-192.png", ...sampleUrls()]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (!sameOrigin(url)) return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/samples/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, url));
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (cacheable(response)) {
    const cache = await caches.open(CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request, url) {
  try {
    const response = await fetch(request);
    if (cacheable(response) && !sensitiveNavigation(url)) {
      const cache = await caches.open(CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(request)) || (await caches.match("/"));
  }
}

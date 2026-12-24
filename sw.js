const cachePrefix = 'legend-cup-web-';
const cacheName = cachePrefix + 'pwa-v53';
const appRoot = new URL('./', self.location.href);
const entry = new URL('index.html', appRoot).href;
const assets = ["apple-touch-icon.png", "favicon-16.png", "favicon-32.png", "favicon-48.png", "favicon.ico", "icon-192.png", "icon-512.png", "manifest.json", "manifest.webmanifest", "maskable-512.png"];
const assetUrls = new Set(assets.map(path => new URL(path, appRoot).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const response = await fetch(new Request(entry, {cache: 'reload'}));
    if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) {
      throw new Error('Legend Cup could not be cached');
    }
    await cache.put(entry, response);
    await cache.addAll([...assetUrls].map(url => new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== appRoot.origin) return;
  const navigation = request.mode === 'navigate' &&
    (url.pathname === appRoot.pathname || url.pathname === new URL(entry).pathname);
  if (!navigation && !assetUrls.has(url.href)) return;
  // Installation already caches the versioned application. A warm start
  // should never wait for GitHub Pages or the network to respond.
  const key = navigation ? entry : request;
  event.respondWith((async () => {
    let cache;
    try {
      cache = await caches.open(cacheName);
      const cached = await cache.match(key);
      if (cached) return cached;
    } catch (error) {
      // Storage may be unavailable in a restricted or low-space profile.
      // The online application must still be usable.
      console.warn('Legend Cup cache unavailable', error);
    }
    const response = await fetch(request);
    if (cache && response.ok && (!navigation || response.headers.get('Content-Type')?.includes('text/html'))) {
      // Do not delay delivery of the document while storing its large body.
      event.waitUntil(cache.put(key, response.clone()).catch(error =>
        console.warn('Legend Cup cache write failed', error)));
    }
    return response;
  })());
});

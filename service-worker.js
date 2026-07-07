const CACHE_NAME = 'jurocerto-v1';
const SCOPE_URL = new URL(self.registration.scope);

const APP_SHELL = [
  '',
  'index.html',
  'style.css',
  'app.js',
  'finance.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
].map((path) => new URL(path, SCOPE_URL).toString());

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(request, response) {
  if (response && response.ok) {
    caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
  }
  return response;
}

// HTML/CSS/JS mudam a cada deploy: network-first, sem depender de bump manual
// do CACHE_NAME, para que atualizações cheguem assim que publicadas. Cai para
// o cache (offline) só se a rede falhar.
const CODE_EXTENSIONS = /\.(?:html?|js|css)$/i;

function isCodeRequest(request) {
  if (request.mode === 'navigate') return true;
  const path = new URL(request.url).pathname;
  return CODE_EXTENSIONS.test(path);
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (new URL(event.request.url).origin !== self.location.origin) return;

  if (isCodeRequest(event.request)) {
    event.respondWith(
      fetch(event.request)
        .then((response) => put(event.request, response))
        .catch(() => caches.match(event.request).then((cached) =>
          cached || caches.match(new URL('index.html', SCOPE_URL).toString())
        ))
    );
    return;
  }

  // Ícones e manifest raramente mudam: cache-first para uso offline instantâneo.
  event.respondWith(
    caches.match(event.request).then((cached) =>
      cached || fetch(event.request).then((response) => put(event.request, response))
    )
  );
});

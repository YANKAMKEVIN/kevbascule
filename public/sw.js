// Service worker : réseau d'abord (une nouvelle version s'affiche dès qu'elle est en ligne), repli hors ligne.
// À la construction, PRECACHE reçoit la liste des fichiers du jeu et CACHE un nom propre à la version
// (vite.config.ts) : tout le jeu, décors des 8 mondes compris, est disponible hors ligne dès la première visite.
// ignoreVary : le code est demandé en mode « crossorigin » (en-tête Origin) mais mis en cache sans.
const CACHE = 'bascule-dev';
const PRECACHE = [];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bascule-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => undefined);
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((r) => r || Response.error())),
  );
});

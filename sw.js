// Service worker : l'appli s'ouvre même sans réseau.
// Change VERSION à chaque mise à jour pour que les téléphones récupèrent la nouvelle version.
const VERSION = 'dkr-v5';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/config.js',
  './js/data.js',
  './js/store.js',
  './js/stats.js',
  './js/ui.js',
  './js/charts.js',
  './js/views/auth.js',
  './js/views/home.js',
  './js/views/session.js',
  './js/views/history.js',
  './js/views/progress.js',
  './js/views/exercise.js',
  './js/views/weight.js',
  './js/views/settings.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/barlow-condensed-500.woff2',
  './fonts/barlow-condensed-600.woff2',
  './fonts/barlow-condensed-700.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Les appels à Supabase passent toujours par le réseau
  if (url.hostname.endsWith('supabase.co')) return;

  // Bibliothèque Supabase (CDN) : cache d'abord
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      })),
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Fichiers de l'appli : réseau d'abord (pour avoir les mises à jour),
  // mais si le réseau est lent ou absent (salle de sport), on sert le cache.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached || caches.match('./index.html'));
      if (!cached) return network;
      const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), 2500));
      return Promise.race([network, timeout]);
    }),
  );
});

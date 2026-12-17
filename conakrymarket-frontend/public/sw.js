// Service worker de l'application installable : seule la page « hors connexion » est gardée en mémoire.
// Rien d'autre n'est mis en cache, pour ne jamais afficher un prix ou un stock périmé.
const CACHE = 'cm-hors-ligne-v1';
const HORS_LIGNE = '/hors-ligne.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(HORS_LIGNE, { cache: 'reload' }))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

// Seules les ouvertures de page passent ici ; en cas d'échec réseau, la page « hors connexion » s'affiche.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(HORS_LIGNE)));
});

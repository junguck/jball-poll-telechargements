// Jball-poll : le jeu reste jouable hors connexion (parties contre l'ordinateur, entraînement, trickshots).
// Seuls les fichiers du jeu sont mis en cache ; les appels au serveur (autre origine) ne passent jamais par ici.
const CACHE = 'jball-poll-0.9.1';
const FILES = ['./', 'index.html', 'jball-shell.css', 'jball-gfx.js', 'jball-shell.js', 'jball-poll.js?v=0.9.1',
  'defis.json?v=0.9.1', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('jball-poll-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // la page elle-même : réseau d'abord (nouvelle version), cache si hors ligne
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put('index.html', copy));
      return r;
    }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});

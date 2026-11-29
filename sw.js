const C = 'sillon-v5', IC = 'sillon-icon';
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== IC).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
/* l'icône choisie dans Sillon (Toi > L'appli) : la page la range dans le cache IC, on la sert d'ici à Chrome.
   Pas encore choisie, ou cache vidé : les icônes de base.
   La page et config.js sont toujours redemandés au serveur (réponse légère s'ils n'ont pas changé) :
   une nouvelle version mise en ligne arrive dès l'ouverture suivante. Hors connexion, la copie gardée prend le relais. */
const PERSO = /\/(icon-perso-(?:192|512|512-maskable|180|64)\.png|manifest-perso\.webmanifest)$/;
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const pm = u.pathname.match(PERSO);
  if (pm) { e.respondWith(caches.open(IC).then(c => c.match('./' + pm[1])).then(r => r || fetch(pm[1].endsWith('.webmanifest') ? './manifest.webmanifest' : './icon-512.png'))); return; }
  const fresh = e.request.mode === 'navigate' || /\/(index\.html|config\.js)?$/.test(u.pathname);
  const req = fresh ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : e.request;
  e.respondWith(fetch(req).then(r => {
    if (r.redirected && e.request.mode === 'navigate') return Response.redirect(r.url, 302);
    if (r.ok && !u.search) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
});

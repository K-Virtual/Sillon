const C = 'sillon-v8', IC = 'sillon-icon', ATTENTE = 2500;
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== IC).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
/* l'icône choisie dans Sillon (Toi > L'appli) : la page la range dans le cache IC, on la sert d'ici à Chrome.
   Pas encore choisie, ou cache vidé : les icônes de base.
   La page et config.js sont toujours redemandés au serveur (réponse légère s'ils n'ont pas changé) :
   une nouvelle version mise en ligne arrive dès l'ouverture suivante.
   Hors connexion, serveur en panne ou réseau trop lent (2,5 s sans réponse, dans le métro par exemple) : la copie gardée s'ouvre,
   et ce qui finit par arriver est rangé pour la prochaine fois. */
const PERSO = /\/(icon-perso-(?:192|512|512-maskable|180|64)\.png|manifest-perso\.webmanifest)$/;
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  /* un film se lit par morceaux : le navigateur s'en occupe mieux tout seul */
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return;
  const pm = u.pathname.match(PERSO);
  if (pm) { e.respondWith(caches.open(IC).then(c => c.match('./' + pm[1])).then(r => r || fetch(pm[1].endsWith('.webmanifest') ? './manifest.webmanifest' : './icon-512.png'))); return; }
  const page = e.request.mode === 'navigate', fresh = page || /\/(index\.html|config\.js)?$/.test(u.pathname);
  const req = fresh ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : e.request;
  const net = fetch(req).then(r => {
    if (r.redirected && page) return Response.redirect(r.url, 302);
    if (r.ok && !u.search) { const cp = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, cp)).catch(() => {})); }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  /* une page inconnue ouvre Sillon ; un fichier inconnu, lui, reste introuvable */
  const copie = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || (page ? caches.match('./index.html') : undefined));
  /* les images et les polices des thèmes : la copie gardée tout de suite, la neuve pour la prochaine fois */
  if (/\.(webp|woff2)$/.test(u.pathname)) { e.respondWith(copie().then(c => c || net)); return; }
  const vite = net.catch(() => null), lent = new Promise(ok => { if (fresh) setTimeout(ok, ATTENTE); });
  e.respondWith(Promise.race([vite, lent]).then(r => r && r.status < 500 ? r : copie().then(c => c || r || net)));
});

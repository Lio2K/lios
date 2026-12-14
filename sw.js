/* LiOS · service worker: guarda la cara en caché para abrir sin cobertura. Solo mismo origen y GET:
   las llamadas a Supabase (otro origen) no pasan por aquí, así que ni sesión ni datos se cachean. */
const V = 'lios-v1';
const CARA = ['./', 'index.html', 'hoy.css', 'aro.js', 'datos.js', 'app.js', 'config.js', 'vendor/supabase.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CARA)).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)) } return r })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});

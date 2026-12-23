importScripts('secciones/lista.js');
const V = 'lios-v54';
const CARA = ['./', 'index.html', 'lios.css', 'datos.js', 'dia.js', 'hojas.js', 'app.js', 'vendor/archivo-400.woff2', 'vendor/archivo-600.woff2', 'led.js', 'campo.js', 'v5.css', 'loi.svg', 'config.js', 'vendor/supabase.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'ejercicios/indice.json', 'kai/avatar-96.webp', 'kai/avatar-256.webp'].concat(['sonrisa', 'serio', 'guino', 'sorpresa', 'esceptico'].flatMap(c => ['kai/cara-' + c + '-96.webp', 'kai/cara-' + c + '-256.webp'])).concat(LIOS_SECCIONES_ARCHIVOS).concat(['secciones/kai_chat.js', 'secciones/kai_chat.css', 'secciones/reloj.js', 'secciones/reloj.css', 'cuerpo.js', 'cuerpo.css', 'sonido.js', 'nativo.js']).filter((u, i, a) => a.indexOf(u) === i);
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CARA.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true }).then(guardado => guardado || fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r && r.ok) { const k = r.clone(); e.waitUntil(c.put(e.request, k).catch(() => {})) } return r;
  }).catch(x => { if (e.request.mode === 'navigate') return c.match('index.html'); throw x }))));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {} } catch (_) {}
  const texto = typeof d.texto === 'string' ? d.texto.slice(0, 500) : 'Tienes un recordatorio';
  e.waitUntil(self.registration.showNotification('LiOS', { body: texto, icon: 'icono-192.png', badge: 'icono-192.png', tag: typeof d.id === 'string' ? d.id : undefined, data: { url: './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});

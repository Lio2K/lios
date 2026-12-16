/* LiOS · service worker: guarda la cara en caché para abrir sin cobertura. Solo mismo origen y GET:
   las llamadas a Supabase (otro origen) no pasan por aquí, así que ni sesión ni datos se cachean. */
importScripts('secciones/lista.js'); // define LIOS_SECCIONES_ARCHIVOS: añadir una sección no obliga a editar este fichero
const V = 'lios-v23'; // v23 (#2208): KINGDOM como sala de control (sala, equipo y calidad; app.js, dia.js, led.js, lios.css, index.html). v22 (#2070): diseño v3, fase 2 (HOY como panel de instrumentos, hábitos con interruptores e iconos Lucide, agenda, salud en cian, kingdom con Loi en LED, hojas y acceso; loi.svg en la caché). v21 (#2069): diseño v3, fase 1 (base común en lios.css, led.js, letra Archivo en vendor/ y la sección entrenador entera). v20: dibujos de línea de Everkinetic (CC BY-SA 4.0) en el catálogo (_estilo linea en ejercicios/indice.json). // v19 (#2052): el entreno en vivo ya no repinta con animación al tocar + o − (hoja de ajuste en su sitio, clase .entra solo al abrir), el nombre no se repite en la hoja y estilo t-linea para los dibujos de Everkinetic (sección entrenador). v18 (#2047): «mi semana» en Kai (sección entrenador), correr en HOY (dia.js, datos.js, app.js) e icono i-correr (index.html). v17 (#1941): días L M X J V S D en el editor de rutinas (sección entrenador). v16 (#1935): Kai de la maqueta lios2 en plano (sección entrenador, index.html, app.js, dia.js, datos.js, lios.css). v15 (#1925): Kai cambia de cara según su estado (kai/cara-<expresión>-96.webp y -256.webp; dia.js, app.js, index.html, lios.css). v14 (#1924): cara de Kai (kai/avatar-96.webp y avatar-256.webp) en el consejo de HOY, en Kai y en la pestaña kai (index.html, lios.css). v13 (#1914): horario del dueño (lios.horario) en HOY y hoja de ajustes (index.html, app.js, dia.js, datos.js, lios.css). v12 (#1912): HOY, SALUD y KINGDOM de la maqueta lios2, en plano: fuera escena.js, plano.js y three.js; index.html, app.js, dia.js, datos.js, lios.css y la sección salud. v11 (#1905): foto del ejercicio en la sección del Entrenador y ejercicios/indice.json en la cara; las fotos del bucket privado son de otro origen (URL firmada) y no se cachean aquí. v10 (#1889): Kai con la barra 3D (index.html, app.js, escena.js, lios.css y la sección del entrenador). v9 (#1883): consejo de Kai en HOY y Kai (index.html, app.js, datos.js, dia.js, lios.css). v8 (#1882): armazón 3D (lios.css, escena.js, plano.js, dia.js, three.js y la letra Anybody en vendor/)
const CARA = ['./', 'index.html', 'lios.css', 'datos.js', 'dia.js', 'app.js', 'vendor/anybody.woff2', 'vendor/archivo-400.woff2', 'vendor/archivo-600.woff2', 'led.js', 'loi.svg', 'config.js', 'vendor/supabase.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'ejercicios/indice.json', 'kai/avatar-96.webp', 'kai/avatar-256.webp'].concat(['sonrisa', 'serio', 'guino', 'sorpresa', 'esceptico'].flatMap(c => ['kai/cara-' + c + '-96.webp', 'kai/cara-' + c + '-256.webp'])).concat(LIOS_SECCIONES_ARCHIVOS);
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CARA.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)) } return r })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
/* Web Push (recordatorios): la Edge Function manda {titulo, texto, id}. Solo se muestra lo recibido; sin red ni caché. */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {} } catch (_) {}
  const texto = typeof d.texto === 'string' ? d.texto.slice(0, 500) : 'Tienes un recordatorio';
  e.waitUntil(self.registration.showNotification('LiOS', { body: texto, icon: 'icono-192.png', badge: 'icono-192.png', tag: typeof d.id === 'string' ? d.id : undefined, data: { url: './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});

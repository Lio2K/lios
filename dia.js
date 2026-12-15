/* LiOS · el día de HOY con datos reales (#1882). Puro, sin DOM: lo prueba prueba_dia.js.
   Cuentas del aro = cosas de hoy con hora: recordatorios cuya próxima vez cae hoy y apuntes de hoy (subidos o aún en la cola, sin repetir) que llevan hora de hoy («a las 16:30»).
   Lo que no tiene hora no es cuenta: va a «apuntado hoy». Lo «Solo yo» está cifrado: ni cuenta ni texto, solo «apunte solo tuyo». */
var LiosDia = (function () {
  var REP = { ninguna: 'una vez', diaria: 'cada día', semanal: 'cada semana', mensual: 'cada mes' };
  var hhmm = function (h) { var m = Math.round(h * 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  var horas = function (d) { return d.getHours() + d.getMinutes() / 60 };
  var mismoDia = function (a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate() };
  var min = function (t) { return String(t || '').toLowerCase() };
  function cuentas(o) {
    var hoy = o.ahora, l = [], destino = o.destino;
    (o.recordatorios || []).forEach(function (r) {
      var d = new Date(r.proxima_at); if (isNaN(d) || !mismoDia(d, hoy)) return;
      l.push({ h: horas(d), d: .5, col: '--papel', t: min(r.texto), m: 'recordatorio · ' + (REP[r.repeticion] || 'una vez'), k: 'rec', id: r.id });
    });
    var vistos = {};
    (o.cola || []).concat(o.apuntes || []).forEach(function (a) {
      if (a.solo_yo || !destino || vistos[a.id]) return; vistos[a.id] = 1; var c = new Date(a.creado); if (isNaN(c) || !mismoDia(c, hoy)) return;
      var d = destino(a.texto); if (d.h == null) return;
      l.push({ h: d.h, d: 1, col: '--papel', t: min(d.titulo), m: 'calendario · hoy', k: 'cal', id: a.id });
    });
    return l.filter(function (c) { return c.h >= 0 && c.h < 24 }).sort(function (a, b) { return a.h - b.h });
  }
  /* lo que dice el centro del aro a la hora h (sin cuenta elegida) */
  function centro(l, h) {
    var dentro = l.filter(function (c) { return c.h <= h && h < c.h + c.d })[0], sig = l.filter(function (c) { return c.h > h + 1 / 120 })[0], que;
    if (!l.length) que = 'día libre';
    else if (dentro) que = 'ahora, ' + dentro.t;
    else if (!sig) que = 'libre el resto del día';
    else { var m = Math.round((sig.h - h) * 60); que = 'libre ' + (m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0')) }
    var mas = sig ? 'luego, ' + sig.t + ' a las ' + hhmm(sig.h) : l.length ? 'nada más con hora hoy' : 'suelta algo con hora y cae aquí';
    return { hora: hhmm(h), que: que, mas: mas };
  }
  var quedan = function (l, h) { return l.filter(function (c) { return c.h > h }) };
  /* antetítulo: «mar 15 dic · quedan 3» (en minúscula y con un solo espacio, ronda 5 del Crítico) */
  function cabecera(d, n) {
    var s = d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    return { fecha: s, quedan: n };
  }
  /* filas de «apuntado hoy»: lo subido y lo que espera en la cola, sin repetir, lo último arriba. Todo en minúscula, como el aro (ronda 5, pendiente 2) */
  function apuntado(o) {
    var vistos = {}, l = [], hoy = o.ahora, destino = o.destino;
    (o.cola || []).map(function (f) { return Object.assign({ espera: true }, f) }).concat(o.apuntes || []).forEach(function (a) {
      if (vistos[a.id]) return; vistos[a.id] = 1; var c = new Date(a.creado); if (isNaN(c) || !mismoDia(c, hoy)) return;
      if (a.solo_yo) return l.push({ id: a.id, k: 'yo', t: 'apunte solo tuyo', s: 'cifrado · loi no lo lee', hora: hhmm(horas(c)), c: c, espera: !!a.espera });
      var d = destino ? destino(a.texto) : { k: 'not', titulo: a.texto, donde: 'Notas · sin ordenar' };
      l.push({ id: a.id, k: d.k, t: min(d.titulo), s: min(d.donde) + (a.espera ? ' · sin subir' : ''), hora: hhmm(horas(c)), c: c, espera: !!a.espera });
    });
    return l.sort(function (a, b) { return b.c - a.c });
  }
  /* dos puntos de paso del vuelo de soltar (al 38 % y al 70 %) en coordenadas de pantalla: rodea el aro por fuera, primero por debajo y luego
     por el lado de la hora de destino, sin cruzar nunca el centro donde están las cifras (ronda 5 del Crítico, pendiente 4).
     z = centro y radio del aro en pantalla; b = sitio de la cuenta; o = {w, h} de la chapa entera y w7 = su ancho al 70 %; W = ancho de la pantalla */
  function vuelo(z, b, o, W) {
    var ab = Math.atan2(b.y - z.y, b.x - z.x), lado = Math.cos(ab) >= 0 ? 1 : -1, q1 = Math.PI / 2 - lado * .35, d = ab - q1;
    while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI;
    var q2 = q1 + d * .6, R1 = z.radio + o.h * .9, R2 = z.radio + o.h * .8;
    var cl = function (x, m) { var lo = m + 14, hi = W - m - 14; return lo > hi ? W / 2 : Math.max(lo, Math.min(hi, x)) };
    return [{ x: cl(z.x + Math.cos(q1) * R1, o.w * .56), y: z.y + Math.sin(q1) * R1 }, { x: cl(z.x + Math.cos(q2) * R2, o.w7 / 2), y: z.y + Math.sin(q2) * R2 }];
  }
  /* consejo de Kai (lios.kai_hoy, KAI_PROTOCOLO.md: dia AAAA-MM-DD y consejo de 200 letras como mucho) que sale en HOY y en Kai.
     Solo el del día de hoy: el de ayer guardado en el móvil no se enseña. Sin consejo, null (no se inventa). */
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  function kai(f, d) {
    if (!f || f.dia !== iso(d) || typeof f.consejo !== 'string') return null;
    var c = f.consejo.replace(/\s+/g, ' ').trim().slice(0, 200); return c || null;
  }
  return { kai: kai, iso: iso, vuelo: vuelo, cuentas: cuentas, centro: centro, quedan: quedan, cabecera: cabecera, apuntado: apuntado, hhmm: hhmm, horas: horas, REP: REP };
})();

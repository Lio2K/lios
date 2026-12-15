/* LiOS · HOY y KINGDOM con datos reales, sin DOM (maqueta lios2 aprobada en #1897, pasada a la app en #1912). Lo prueba prueba_dia.js.
   Arco del día: de la hora de levantarse a la de acostarse (HORARIO_DUENO.md); marcas = recordatorios de hoy, apuntes con hora de hoy,
   comidas (apuntadas a su hora; entre semana, las que faltan a la hora del dueño) y el entreno. Lo «Solo yo» está cifrado: ni marca ni texto. */
var LiosDia = (function () {
  var REP = { ninguna: 'una vez', diaria: 'cada día', semanal: 'cada semana', mensual: 'cada mes' };
  var hhmm = function (h) { var m = Math.round(h * 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  var hm = function (h) { var m = Math.round(h * 60); return Math.floor(m / 60) % 24 + ':' + String(m % 60).padStart(2, '0') };
  var horas = function (d) { return d.getHours() + d.getMinutes() / 60 };
  var mismoDia = function (a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate() };
  var min = function (t) { return String(t || '').toLowerCase() };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  /* «en 40 min», «en 2 h», «en 2 h 10» */
  function falta(m) { m = Math.max(0, Math.round(m)); return m < 60 ? 'en ' + m + ' min' : 'en ' + Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '') }
  /* antetítulo: «martes 15 de diciembre» */
  function fecha(d) { return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/,/g, '').replace(/\s+/g, ' ').trim().toLowerCase() }

  /* cosas de hoy con hora: recordatorios cuya próxima vez cae hoy y apuntes de hoy (subidos o en la cola, sin repetir) con hora de hoy */
  function cuentas(o) {
    var hoy = o.ahora, l = [], destino = o.destino;
    (o.recordatorios || []).forEach(function (r) {
      var d = new Date(r.proxima_at); if (isNaN(d) || !mismoDia(d, hoy)) return;
      l.push({ h: horas(d), t: min(r.texto), k: 'rec', id: r.id });
    });
    var vistos = {};
    (o.cola || []).concat(o.apuntes || []).forEach(function (a) {
      if (a.solo_yo || !destino || vistos[a.id]) return; vistos[a.id] = 1; var c = new Date(a.creado); if (isNaN(c) || !mismoDia(c, hoy)) return;
      var d = destino(a.texto); if (d.h == null) return;
      l.push({ h: d.h, t: min(d.titulo), k: 'cal', id: a.id });
    });
    return l.filter(function (c) { return c.h >= 0 && c.h < 24 }).sort(function (a, b) { return a.h - b.h });
  }

  /* tramo del arco. Entre semana 05:00-20:30 (HORARIO_DUENO.md). Sábado y domingo: desde que se despertó (sueño de esta noche) o las 08:00, hasta las 23:00 */
  function rango(d, sueno) {
    var dow = d.getDay();
    if (dow > 0 && dow < 6) return { de: 5, a: 20.5, finde: false };
    var de = 8;
    if (sueno && sueno.noche === iso(d) && sueno.despertar) { var w = new Date(sueno.despertar); if (!isNaN(w) && mismoDia(w, d)) de = horas(w) }
    return { de: Math.min(de, 13), a: 23, finde: true };
  }
  /* comidas: la franja y su hora típica entre semana (HORARIO_DUENO.md: desayuno antes de las 06:20, comida 15:30-16:30, cena 19:15-20:00) */
  var FRANJAS = ['desayuno', 'comida', 'merienda', 'cena'], ICONO = { desayuno: 'taza', comida: 'cubiertos', merienda: 'manzana', cena: 'cuenco' }, HORA_COMIDA = { desayuno: 5.75, comida: 16, cena: 19.5 };
  /* marcas del arco: {h, ic, k, t, pend}. o = {ahora, rango, cuentas, hechos (recordatorios marcados hoy), comidas [{franja, momento}], entreno} */
  function marcas(o) {
    var l = [], hoy = o.ahora, r = o.rango, laborable = !r.finde;
    (o.cuentas || []).forEach(function (c) { l.push({ h: c.h, ic: c.k === 'rec' ? 'campana' : 'cal', k: c.k, t: c.t, pend: true }) });
    (o.hechos || []).forEach(function (x) { l.push({ h: x.h, ic: 'campana', k: 'rec', t: min(x.t), pend: false }) });
    var hechas = {};
    (o.comidas || []).forEach(function (c) { var m = new Date(c.momento); if (isNaN(m) || !mismoDia(m, hoy) || hechas[c.franja]) return; hechas[c.franja] = 1; l.push({ h: horas(m), ic: ICONO[c.franja] || 'cubiertos', k: 'comida', t: c.franja, pend: false }) });
    if (laborable) Object.keys(HORA_COMIDA).forEach(function (f) { if (!hechas[f]) l.push({ h: HORA_COMIDA[f], ic: ICONO[f], k: 'comida', t: f, pend: true }) });
    var e = o.entreno; if (e && e.hora != null) l.push({ h: e.hora, ic: 'pesa', k: 'entreno', t: e.nombre, pend: !e.hecho });
    return l.filter(function (m) { return m.h >= r.de && m.h <= r.a }).sort(function (a, b) { return a.h - b.h });
  }
  /* lo siguiente que queda y cuánto falta (lo de la marca: recordatorio, comida o entreno) */
  function siguiente(ms, h) { var s = ms.filter(function (m) { return m.pend && m.h > h })[0]; return s ? { t: s.t, h: s.h, falta: falta((s.h - h) * 60) } : null }
  /* parte del arco ya pasada, de 0 a 1 */
  function hecho(r, h) { return Math.max(0, Math.min(1, (h - r.de) / (r.a - r.de))) }

  /* recordatorios de HOY: los activos cuya próxima vez cae hoy y los marcados hoy en este móvil (tachados). Lo más pronto arriba. */
  function recsHoy(recs, hechos, ahora) {
    var ya = {}, l = [];
    (hechos || []).forEach(function (x) { ya[x.id] = 1; l.push({ id: x.id, t: x.t, h: x.h, hecho: true }) });
    (recs || []).forEach(function (r) { var d = new Date(r.proxima_at); if (ya[r.id] || isNaN(d) || !mismoDia(d, ahora)) return; l.push({ id: r.id, t: String(r.texto), h: horas(d), hecho: false, rep: r.repeticion, proxima_at: r.proxima_at }) });
    return l.sort(function (a, b) { return a.h - b.h });
  }
  /* los que caben en HOY sin scroll: primero los pendientes, luego los hechos; en orden de hora */
  function recsVisibles(l, n) { var p = l.filter(function (x) { return !x.hecho }), h = l.filter(function (x) { return x.hecho }); return p.concat(h).slice(0, n).sort(function (a, b) { return a.h - b.h }) }
  /* siguiente vez de un recordatorio que se repite, estrictamente después de `ahora` y al menos un paso tras la actual (como lios.proxima_vez:
     el día 31 sigue siendo 31 donde cabe). 'ninguna' → null (marcar = desactivar). */
  function siguienteVez(p, rep, ahora) {
    var d = new Date(p); if (isNaN(d) || !REP[rep] || rep === 'ninguna') return null;
    var x, n = 0;
    do {
      n++;
      if (rep === 'diaria') { x = new Date(d); x.setDate(d.getDate() + n) }
      else if (rep === 'semanal') { x = new Date(d); x.setDate(d.getDate() + 7 * n) }
      else { x = new Date(d.getFullYear(), d.getMonth() + n, 1, d.getHours(), d.getMinutes()); x.setDate(Math.min(d.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())) }
    } while (x <= ahora && n < 2000);
    return x;
  }

  /* entreno de hoy (lios.rutinas, rutina_ejercicios y sesiones; la rutina de lios.kai_hoy si Kai la eligió). Misma rotación que el Entrenador.
     Hora: entre semana a las 17:30 (HORARIO_DUENO.md); el fin de semana sin hora. Sin rutinas: null (no se inventa). */
  function entreno(o) {
    var act = (o.rutinas || []).filter(function (r) { return r.activa !== false }).sort(function (a, b) { return String(a.creado || a.nombre).localeCompare(String(b.creado || b.nombre)) });
    if (!act.length) return null;
    var hoy = iso(o.ahora), porId = function (id) { return act.filter(function (r) { return r.id === id })[0] };
    var ses = (o.sesiones || []).slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) }), deHoy = ses.filter(function (s) { return s.fecha === hoy && s.rutina_id && porId(s.rutina_id) })[0];
    var r = deHoy ? porId(deHoy.rutina_id) : porId(o.kaiRutina);
    if (!r) { var ult = ses.filter(function (s) { return s.rutina_id })[0], i = ult ? act.map(function (x) { return x.id }).indexOf(ult.rutina_id) : -1; r = act[(i + 1) % act.length] }
    var its = (o.items || []).filter(function (x) { return x.rutina_id === r.id }), series = its.reduce(function (a, x) { return a + (+x.series_obj || 0) }, 0);
    var dow = o.ahora.getDay();
    return { id: r.id, nombre: min(r.nombre), ejercicios: its.length, min: series ? Math.max(10, Math.round(series * 2.5 / 5) * 5) : 0, hora: dow > 0 && dow < 6 ? 17.5 : null, hecho: !!deHoy };
  }
  /* textos de la tarjeta del entreno */
  function entrenoTxt(e, h) {
    if (!e) return { ante: 'kai', dato: 'sin rutina', s: 'crea tu primera rutina en kai' };
    var ante = e.hecho ? 'hecho hoy' : e.hora == null ? 'hoy toca' : h < e.hora ? 'a las ' + hm(e.hora) + ' · ' + falta((e.hora - h) * 60) : h < e.hora + 1.25 ? 'ahora · a las ' + hm(e.hora) : 'hoy toca';
    var s = e.ejercicios ? e.ejercicios + (e.ejercicios === 1 ? ' ejercicio' : ' ejercicios') + (e.min ? ' · unos ' + e.min + ' min' : '') : 'sin ejercicios aún';
    return { ante: ante, dato: e.nombre, s: s };
  }

  /* consejo de Kai (lios.kai_hoy): solo el de hoy, limpio y ≤200 letras; sin consejo, null (no se inventa) */
  function kai(f, d) {
    if (!f || f.dia !== iso(d) || typeof f.consejo !== 'string') return null;
    var c = f.consejo.replace(/\s+/g, ' ').trim().slice(0, 200); return c || null;
  }

  /* KINGDOM en frases, de lios.kingdom_vista (lo sube sync/sincronizar.py). Con una vista vieja (sin `ahora`) se usa la lista de tareas. */
  var usd = function (n) { return Math.round(n) + ' $' };
  function kingdom(d, ahora) {
    if (!d || !d.vista || typeof d.vista !== 'object') return null;
    var v = d.vista, act = new Date(d.actualizado), tareas = Array.isArray(v.tareas) ? v.tareas : [];
    var lleva = function (desde) { var t = new Date(desde); if (isNaN(t)) return ''; var m = Math.max(0, Math.round((ahora - t) / 60000)); return m < 60 ? 'lleva ' + m + ' min' : 'lleva ' + Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '') };
    var curso = Array.isArray(v.ahora) ? v.ahora.map(function (x) { return { t: String(x.t || ''), s: [x.s, lleva(x.desde)].filter(Boolean).join(' · '), ic: String(x.ic || 'lapiz') } })
      : tareas.filter(function (x) { return x.estado === 'en_curso' }).map(function (x) { return { t: 'Trabajando en ' + x.edificio, s: x.rol, ic: 'lapiz' } });
    var esperan = (Array.isArray(v.esperan) ? v.esperan : []).map(function (x) { return { t: String(x.t || ''), s: String(x.s || ''), d: String(x.d || '') } }).filter(function (x) { return x.t });
    if (!Array.isArray(v.esperan) && v.pendientes_dueno > 0) esperan.push({ t: v.pendientes_dueno + (v.pendientes_dueno === 1 ? ' aviso sin leer' : ' avisos sin leer'), s: 'en el chat de Loi', d: 'Ábrelos en el Kingdom, en el PC.' });
    var n = curso.length, cola = +v.cola || 0, hecho = (Array.isArray(v.hecho) ? v.hecho : []).map(function (x) { return { t: String(x.t || ''), h: String(x.h || '') } });
    var r = { ante: cola ? 'tu equipo · ' + cola + ' más esperando turno' : 'tu equipo', calma: !n, estado: n ? n + (n === 1 ? ' cosa en marcha' : ' cosas en marcha') : 'todo terminado',
      ahora: curso.slice(0, 4), esperan: esperan.slice(0, 4), hechas: +v.hechas_hoy || 0, hecho: hecho.slice(0, 8), gasto: null,
      visto: isNaN(act) ? '' : (mismoDia(act, ahora) ? 'datos del PC de las ' + hhmm(horas(act)) : 'datos del PC del ' + act.getDate() + '/' + (act.getMonth() + 1)) };
    r.calmaTxt = r.hechas ? 'Hoy se han terminado ' + r.hechas + (r.hechas === 1 ? ' cosa' : ' cosas') + (esperan.length ? '.' : ' y no te espera nada.') + ' Si quieres algo nuevo, pídeselo a Loi.' : 'Si quieres algo nuevo, pídeselo a Loi.';
    var g = v.gasto || {}, gs = +g.semana_usd, tope = +g.limite_semana_usd;
    if (g.semana_usd != null && tope > 0) {
      var ini = new Date(g.inicio), fin = new Date(g.fin), frac = !isNaN(ini) && !isNaN(fin) && fin > ini && !isNaN(act) ? Math.max(0, Math.min(1, (act - ini) / (fin - ini))) : null;
      var normal = frac == null ? null : tope * frac, bien = normal == null || gs <= normal;
      r.gasto = { cifra: usd(gs), tope: 'de ' + usd(tope), pct: 'esta semana · ' + Math.round(gs / tope * 100) + ' % del tope', g: Math.min(100, gs / tope * 100), h: frac == null ? null : frac * 100,
        fuerte: bien ? 'Vas bien,' : 'Vas por encima,', frase: (normal == null ? 'sin saber aún lo normal a hoy.' : bien ? 'por debajo de lo normal.' : 'más que lo normal a hoy.') + (frac > .05 ? ' A este ritmo cierras la semana en unos ' + usd(Math.round(gs / frac / 10) * 10) + '.' : '') };
    }
    return r;
  }

  return { kai: kai, iso: iso, cuentas: cuentas, rango: rango, marcas: marcas, siguiente: siguiente, hecho: hecho, falta: falta, fecha: fecha, recsHoy: recsHoy, recsVisibles: recsVisibles,
    siguienteVez: siguienteVez, entreno: entreno, entrenoTxt: entrenoTxt, kingdom: kingdom, FRANJAS: FRANJAS, ICONO: ICONO, hhmm: hhmm, hm: hm, horas: horas, REP: REP };
})();

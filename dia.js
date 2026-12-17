/* LiOS · HOY y KINGDOM con datos reales, sin DOM (maqueta lios2 aprobada en #1897, pasada a la app en #1912). Lo prueba prueba_dia.js.
   Arco del día: de despertar a dormir de lios.horario (#1914; de serie, HORARIO_DUENO.md); marcas = recordatorios de hoy, apuntes con hora de hoy,
   comidas (apuntadas a su hora; entre semana, las que faltan a la hora del dueño), el entreno y los hitos (trabajo, gimnasio). Lo «Solo yo» está cifrado: ni marca ni texto. */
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

  /* horario del dueño (lios.horario, #1914): una fila por tipo de día; precargado con HORARIO_DUENO.md. Horas en decimal; null = sin hora fija.
     Este de serie es el mismo que precarga la migración 20261215400000_lios_horario.sql (se usa sin red o sin la tabla). */
  var CAMPOS = ['despertar', 'salir', 'trabajo_ini', 'trabajo_fin', 'comida', 'gimnasio', 'dormir'];
  var HORARIO = { laborable: { despertar: 5, salir: 6 + 20 / 60, trabajo_ini: 7, trabajo_fin: 15, comida: 15.5, gimnasio: 17.5, dormir: 20.5 },
    finde: { despertar: 8, salir: null, trabajo_ini: null, trabajo_fin: null, comida: null, gimnasio: null, dormir: 23 } };
  var aHoras = function (t) { if (typeof t === 'number') return t; var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] + +m[2] / 60 : null };
  var aTexto = function (h) { return h == null ? '' : hhmm(h) };
  var tipo = function (d) { var w = d.getDay(); return w > 0 && w < 6 ? 'laborable' : 'finde' };
  /* filas de lios.horario ({tipo, despertar: '05:00:00', ...}) → {laborable, finde}; lo que falte, del de serie (despertar y dormir siempre tienen hora) */
  function horario(filas) {
    var r = {};
    ['laborable', 'finde'].forEach(function (k) {
      var f = (filas || []).filter(function (x) { return x && x.tipo === k })[0], o = {};
      CAMPOS.forEach(function (c) { o[c] = f && c in f ? aHoras(f[c]) : HORARIO[k][c] });
      if (o.despertar == null) o.despertar = HORARIO[k].despertar; if (o.dormir == null) o.dormir = HORARIO[k].dormir;
      r[k] = o;
    });
    /* 17/12 (página «día»): la rutina en bloques va en la fila 'laborable' (lios.horario.bloques); sin la columna o vacía, null */
    var lab = (filas || []).filter(function (x) { return x && x.tipo === 'laborable' })[0];
    r.bloques = lab && Array.isArray(lab.bloques) ? lab.bloques : null;
    return r;
  }
  /* tramo del arco: de despertar a dormir del horario. Sábado y domingo: desde que se despertó (sueño de esta noche) si lo hay */
  function rango(d, sueno, hor) {
    var x = (hor || HORARIO)[tipo(d)];
    if (tipo(d) === 'laborable') return { de: x.despertar, a: x.dormir, finde: false };
    var de = x.despertar;
    if (sueno && sueno.noche === iso(d) && sueno.despertar) { var w = new Date(sueno.despertar); if (!isNaN(w) && mismoDia(w, d)) de = horas(w) }
    return { de: Math.min(de, 13), a: x.dormir, finde: true };
  }
  /* hitos fijos del día en el arco: trabajo y gimnasio (el gimnasio solo si no hay entreno con hora, que ya lo marca) */
  function hitos(d, hor) {
    var x = (hor || HORARIO)[tipo(d)], l = [];
    if (x.trabajo_ini != null) l.push({ h: x.trabajo_ini, ic: 'trabajo', k: 'hito', t: 'trabajo' + (x.trabajo_fin != null ? ' hasta las ' + hm(x.trabajo_fin) : ''), pend: true });
    if (x.gimnasio != null) l.push({ h: x.gimnasio, ic: 'pesa', k: 'gym', t: 'gimnasio', pend: true });
    return l;
  }
  /* hora de cada comida para las marcas que faltan (solo con horario: el finde sin comida fija no se inventa) */
  function horasComida(d, hor) {
    var x = (hor || HORARIO)[tipo(d)]; if (x.comida == null) return null;
    return { desayuno: x.salir != null ? x.salir - .5 : x.despertar + .5, comida: x.comida + .5, cena: x.gimnasio != null ? x.gimnasio + 2 : x.dormir - 1 };
  }
  /* la acción de comida de HOY según la hora: desayuno, comida o cena (cortes a medio camino entre las horas del horario) */
  function franja(d, hor) {
    var x = (hor || HORARIO)[tipo(d)], h = horas(d), co = x.comida != null ? x.comida : 14;
    var c1 = (x.despertar + co) / 2, c2 = x.gimnasio != null ? x.gimnasio + 1 : (co + x.dormir) / 2;
    return h < c1 ? 'desayuno' : h < c2 ? 'comida' : 'cena';
  }
  /* ¿horas de silencio? De dormir (del día de hoy) a despertar (del día de hoy). La Edge Function `avisar` hace lo mismo en el servidor */
  function silencio(hor, d) {
    var x = (hor || HORARIO)[tipo(d)], h = horas(d), de = x.despertar, a = x.dormir;
    return a > de ? (h >= a || h < de) : (h >= a && h < de);
  }
  /* comidas: la franja y su hora típica entre semana (HORARIO_DUENO.md: desayuno antes de las 06:20, comida 15:30-16:30, cena 19:15-20:00) */
  var FRANJAS = ['desayuno', 'comida', 'merienda', 'cena'], ICONO = { desayuno: 'taza', comida: 'cubiertos', merienda: 'manzana', cena: 'cuenco' }, HORA_COMIDA = { desayuno: 5.75, comida: 16, cena: 19.5 };
  /* marcas del arco: {h, ic, k, t, pend}. o = {ahora, rango, cuentas, hechos (recordatorios marcados hoy), comidas [{franja, momento}], entreno,
     horas (horasComida; sin ella, las de serie entre semana), hitos (trabajo y gimnasio)} */
  function marcas(o) {
    var l = [], hoy = o.ahora, r = o.rango, laborable = !r.finde;
    (o.cuentas || []).forEach(function (c) { l.push({ h: c.h, ic: c.k === 'rec' ? 'campana' : 'cal', k: c.k, t: c.t, pend: true }) });
    (o.hechos || []).forEach(function (x) { l.push({ h: x.h, ic: 'campana', k: 'rec', t: min(x.t), pend: false }) });
    var hechas = {};
    (o.comidas || []).forEach(function (c) { var m = new Date(c.momento); if (isNaN(m) || !mismoDia(m, hoy) || hechas[c.franja]) return; hechas[c.franja] = 1; l.push({ h: horas(m), ic: ICONO[c.franja] || 'cubiertos', k: 'comida', t: c.franja, pend: false }) });
    var hc = o.horas === undefined ? (laborable ? HORA_COMIDA : null) : o.horas;
    if (hc) Object.keys(hc).forEach(function (f) { if (!hechas[f] && hc[f] != null) l.push({ h: hc[f], ic: ICONO[f], k: 'comida', t: f, pend: true }) });
    var e = o.entreno; if (e && e.hora != null) l.push({ h: e.hora, ic: e.correr ? 'correr' : 'pesa', k: 'entreno', t: e.nombre, pend: !e.hecho });
    (o.hitos || []).forEach(function (x) { if (x.k === 'gym' && e && (e.hora != null || e.descanso)) return; l.push(x) });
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
    (recs || []).forEach(function (r) { var d = new Date(r.proxima_at); if (ya[r.id] || isNaN(d) || !mismoDia(d, ahora)) return; l.push({ id: r.id, t: String(r.texto), h: horas(d), hecho: false, rep: r.repeticion, proxima_at: r.proxima_at, dias: r.dias || null }) });
    return l.sort(function (a, b) { return a.h - b.h });
  }
  /* los que caben en HOY sin scroll: primero los pendientes, luego los hechos; en orden de hora */
  function recsVisibles(l, n) { var p = l.filter(function (x) { return !x.hecho }), h = l.filter(function (x) { return x.hecho }); return p.concat(h).slice(0, n).sort(function (a, b) { return a.h - b.h }) }
  /* siguiente vez de un recordatorio que se repite, estrictamente después de `ahora` y al menos un paso tras la actual (como lios.proxima_vez:
     el día 31 sigue siendo 31 donde cabe). 'ninguna' → null (marcar = desactivar). `dias` (lios.recordatorios.dias, 0 = domingo): solo esos días. */
  function siguienteVez(p, rep, ahora, dias) {
    var d = new Date(p); if (isNaN(d) || !REP[rep] || rep === 'ninguna') return null;
    var x, n = 0, vale = function (y) { return !Array.isArray(dias) || !dias.length || dias.indexOf(y.getDay()) >= 0 };
    do {
      n++;
      if (rep === 'diaria') { x = new Date(d); x.setDate(d.getDate() + n) }
      else if (rep === 'semanal') { x = new Date(d); x.setDate(d.getDate() + 7 * n) }
      else { x = new Date(d.getFullYear(), d.getMonth() + n, 1, d.getHours(), d.getMinutes()); x.setDate(Math.min(d.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())) }
    } while ((x <= ahora || !vale(x)) && n < 2000);
    return x;
  }

  /* entreno de hoy (lios.rutinas, rutina_ejercicios y sesiones; la rutina de lios.kai_hoy si Kai la eligió). Por días o, sin días, la misma rotación que el Entrenador.
     Hora: la del gimnasio de lios.horario (entre semana 17:30); el fin de semana sin hora. Sin rutinas: null (no se inventa). */
  /* «Correr» (#2047): rutina con tipo = 'correr' o, sin la migración lios_correr, la que se llama «Correr» (como LiosEntrenador.esCorrer) */
  function esCorrer(r) { return !!r && (r.tipo === 'correr' || (String(r.nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() === 'correr')) }
  function entreno(o) {
    var act = (o.rutinas || []).filter(function (r) { return r.activa !== false }).sort(function (a, b) { return String(a.creado || a.nombre).localeCompare(String(b.creado || b.nombre)) });
    if (!act.length) return null;
    var hoy = iso(o.ahora), porId = function (id) { return act.filter(function (r) { return r.id === id })[0] };
    var ses = (o.sesiones || []).slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) }), deHoy = ses.filter(function (s) { return s.fecha === hoy && s.rutina_id && porId(s.rutina_id) })[0];
    var r = deHoy ? porId(deHoy.rutina_id) : porId(o.kaiRutina);
    /* #1935: si alguna rutina tiene días (lios.rutinas.dias, 0 = domingo), manda el día; sin ninguna ese día, descanso (el miércoles del dueño) */
    var conDias = act.filter(function (x) { return Array.isArray(x.dias) && x.dias.length });
    if (!r && conDias.length) { r = conDias.filter(function (x) { return x.dias.map(Number).indexOf(o.ahora.getDay()) >= 0 })[0]; if (!r) return { id: null, descanso: true, nombre: 'descanso', ejercicios: 0, min: 0, hora: null, hecho: false } }
    if (!r) { var pes = act.filter(function (x) { return !esCorrer(x) }); if (!pes.length) return null; var ult = ses.filter(function (s) { return s.rutina_id })[0], i = ult ? pes.map(function (x) { return x.id }).indexOf(ult.rutina_id) : -1; r = pes[(i + 1) % pes.length] }
    var its = (o.items || []).filter(function (x) { return x.rutina_id === r.id }), series = its.reduce(function (a, x) { return a + (+x.series_obj || 0) }, 0);
    var gym = (o.horario || HORARIO)[tipo(o.ahora)].gimnasio;
    if (esCorrer(r)) return { id: r.id, correr: true, nombre: 'correr', ejercicios: 0, min: 0, hora: gym == null ? null : gym, hecho: false };   // #2047: «Mi semana» en Kai
    return { id: r.id, nombre: min(r.nombre), ejercicios: its.length, min: series ? Math.max(10, Math.round(series * 2.5 / 5) * 5) : 0, hora: gym == null ? null : gym, hecho: !!deHoy };
  }
  /* textos de la tarjeta del entreno */
  function entrenoTxt(e, h) {
    if (!e) return { ante: 'kai', dato: 'sin rutina', s: 'crea tu primera rutina en kai' };
    if (e.descanso) return { ante: 'hoy', dato: 'descanso', s: 'toca recuperar; entreno libre en kai' };
    if (e.correr) return { ante: e.hora == null || h >= e.hora + 1.25 ? 'hoy toca' : h < e.hora ? 'a las ' + hm(e.hora) + ' · ' + falta((e.hora - h) * 60) : 'ahora · a las ' + hm(e.hora), dato: 'correr', s: 'sin pesas hoy' };
    var ante = e.hecho ? 'hecho hoy' : e.hora == null ? 'hoy toca' : h < e.hora ? 'a las ' + hm(e.hora) + ' · ' + falta((e.hora - h) * 60) : h < e.hora + 1.25 ? 'ahora · a las ' + hm(e.hora) : 'hoy toca';
    var s = e.ejercicios ? e.ejercicios + (e.ejercicios === 1 ? ' ejercicio' : ' ejercicios') + (e.min ? ' · unos ' + e.min + ' min' : '') : 'sin ejercicios aún';
    return { ante: ante, dato: e.nombre, s: s };
  }

  /* consejo de Kai (lios.kai_hoy): solo el de hoy, limpio y ≤200 letras; sin consejo, null (no se inventa) */
  function kai(f, d) {
    if (!f || f.dia !== iso(d) || typeof f.consejo !== 'string') return null;
    var c = f.consejo.replace(/\s+/g, ' ').trim().slice(0, 200); return c || null;
  }

  /* cara de Kai según su estado (#1925; reglas de diseno/kai/LEEME.md). Pura: sin estado o sin datos, sonrisa.
     Orden: sorpresa (récord grande o racha ≥ 7) > guiño (récord o serie mejor que la previa) > serio (descanso, recuperación < 40 o entreno saltado)
     > escéptico (dormiste < 6 h o series por debajo de la previa) > sonrisa. Devuelve el nombre de kai/cara-<nombre>-96.webp. */
  var CARAS = ['sonrisa', 'serio', 'guino', 'sorpresa', 'esceptico'];
  function caraDeKai(e) {
    if (!e || typeof e !== 'object') return 'sonrisa';
    var n = function (x) { return typeof x === 'number' && isFinite(x) ? x : null };
    if (e.recordGrande === true || n(e.racha) >= 7) return 'sorpresa';
    if (e.record === true || e.mejorQuePrevia === true) return 'guino';
    if (e.descanso === true || e.saltado === true || (n(e.recuperacion) != null && e.recuperacion < 40)) return 'serio';
    if ((n(e.suenoH) != null && e.suenoH < 6) || e.peorQuePrevia === true) return 'esceptico';
    return 'sonrisa';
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
    salaDeControl(r, v, tareas, act, ahora);
    r.detalle = detalle(v.detalle, ahora); r.plan = plan(v.plan, ahora);
    return r;
  }

  /* v23 (#2208), sala de control: tablero de salidas, rack del equipo y calidad. Lee los campos nuevos si el PC ya los sube
     (salidas, equipo, calidad: ver diseno/KINGDOM_SALA.md) y, si no, saca lo que puede de los de siempre (ahora, tareas, hecho).
     Nunca inventa: lo que falta se queda en null y la pantalla lo dice. */
  var ROL = { disenador: 'diseño', 'critico-diseno': 'crítico', mejora: 'mejora', guardia: 'guardia', 'guardia-jefe': 'guardia jefe', 'guardia-desempate': 'desempate',
    lider: 'líder', director: 'Loi', calidad: 'calidad', qa: 'QA', investigador: 'investigación', bibliotecario: 'biblioteca', 'verificador-biblioteca': 'biblioteca',
    cronista: 'cronista', auditor: 'auditor', finanzas: 'finanzas', marketing: 'marketing', tribunal: 'tribunal', tester: 'tester', revisor: 'revisor', evaluador: 'evaluador', claude: 'general' };
  var rolTxt = function (x) { x = String(x || ''); return ROL[x] || (/^[a-z-]{1,24}$/.test(x) ? x.replace(/-/g, ' ') : 'equipo') };
  function salaDeControl(r, v, tareas, act, ahora) {
    var min = isNaN(act) ? null : Math.max(0, Math.round((ahora - act) / 60000));
    r.minutos = min; r.viejo = min == null || min > 15;
    r.desde = isNaN(act) ? '' : mismoDia(act, ahora) ? 'las ' + hhmm(horas(act)) : (mismoDia(act, new Date(ahora - 864e5)) ? 'ayer a las ' + hhmm(horas(act)) : 'el ' + act.getDate() + '/' + (act.getMonth() + 1));
    var hm = function (s) { var t = new Date(s); return isNaN(t) ? '' : hhmm(horas(t)) };
    var cola = +v.cola || 0;
    r.cola = cola;
    /* tablero: en curso, en cola y hechas, como un panel de salidas */
    if (Array.isArray(v.salidas)) r.salidas = v.salidas.filter(function (x) { return x && x.t }).slice(0, 8).map(function (x) {
      var e = ['curso', 'cola', 'hecha'].indexOf(x.estado) >= 0 ? x.estado : 'cola'; return { h: String(x.h || ''), t: String(x.t).slice(0, 48), rol: rolTxt(x.rol), e: e } });
    else {
      var s = (Array.isArray(v.ahora) ? v.ahora : []).map(function (x) { return { h: hm(x.desde), t: String(x.t || ''), rol: String(x.s || '').split(' · ')[0] || 'equipo', e: 'curso' } });
      tareas.filter(function (x) { return x.estado === 'pendiente' }).slice(-3).reverse().forEach(function (x) { s.push({ h: '', t: 'Siguiente en ' + (x.edificio && x.edificio !== '?' ? x.edificio : 'el Kingdom'), rol: rolTxt(x.rol), e: 'cola' }) });
      (Array.isArray(v.hecho) ? v.hecho : []).slice(0, 3).forEach(function (x) { s.push({ h: String(x.h || ''), t: String(x.t || ''), rol: '', e: 'hecha' }) });
      r.salidas = s.filter(function (x) { return x.t }).slice(0, 8);
    }
    /* equipo: un módulo por rol con lo que lleva hoy; sin el campo nuevo, se cuenta en las últimas tareas que sube el PC */
    var eq = {};
    if (Array.isArray(v.equipo)) { v.equipo.forEach(function (x) { if (x && x.rol) eq[x.rol] = { curso: +x.curso || 0, cola: +x.cola || 0, hechas: +x.hoy || 0 } }); r.equipoDe = 'hoy' }
    else { tareas.forEach(function (x) { var q = eq[x.rol] = eq[x.rol] || { curso: 0, cola: 0, hechas: 0 }; if (x.estado === 'en_curso') q.curso++; else if (x.estado === 'pendiente') q.cola++; else if (x.estado === 'hecha') q.hechas++ });
      r.equipoDe = tareas.length ? (tareas.length === 1 ? 'última tarea' : 'últimas ' + tareas.length + ' tareas') : '' }
    var nombres = {};
    r.equipo = Object.keys(eq).filter(function (k) { return k && k !== '?' }).map(function (k) { var q = eq[k], n = rolTxt(k); return { rol: n, curso: q.curso, cola: q.cola, hechas: q.hechas } })
      .filter(function (x) { if (nombres[x.rol]) { var o = nombres[x.rol]; o.curso += x.curso; o.cola += x.cola; o.hechas += x.hechas; return false } nombres[x.rol] = x; return true })
      .sort(function (a, b) { return b.curso - a.curso || b.cola - a.cola || b.hechas - a.hechas }).slice(0, 10);
    /* Crítico #2208 r1: el módulo activo dice en qué trabaja (la primera salida en curso de su rol), no «trabajando ahora» */
    r.equipo.forEach(function (m) { var s = m.curso ? r.salidas.filter(function (x) { return x.e === 'curso' && x.rol === m.rol })[0] : null; m.tarea = s ? s.t : '' });
    /* calidad: nota del Crítico frente al listón y frenos de hoy. Sin el campo, null (la pantalla dice que el PC aún no lo sube) */
    var c = v.calidad && typeof v.calidad === 'object' ? v.calidad : null;
    r.calidad = c ? {
      entregas: (Array.isArray(c.entregas) ? c.entregas : []).filter(function (x) { return x && x.t }).slice(0, 5).map(function (x) {
        var n = +x.nota, l = +x.liston; return { t: String(x.t).slice(0, 48), h: String(x.h || ''), rol: rolTxt(x.rol), nota: isFinite(n) && x.nota != null ? n : null, liston: isFinite(l) && l > 0 ? l : null,
          ok: x.ok === true ? true : x.ok === false ? false : (isFinite(n) && isFinite(l) && x.nota != null ? n >= l : null) } }),
      frenosHoy: +c.frenos_hoy || 0,
      frenos: (Array.isArray(c.frenos) ? c.frenos : []).filter(function (x) { return x && x.tipo }).slice(0, 3).map(function (x) { return { h: String(x.h || ''), rol: rolTxt(x.rol), tipo: String(x.tipo).slice(0, 32) } })
    } : null;
  }

  /* 17/12, «al kingdom le falta mucha info»: detalle (qué hace cada rol ahora, desde cuándo y en qué proyecto; la cola; las 5 últimas
     terminadas con su línea de resultado; los proyectos activos) y uso del plan frente al tope del 90 %. Lo sube sync/sincronizar.py
     (detalle_kingdom). Sin el campo, null: la pantalla dice «sin dato», nunca inventa. */
  var txt = function (x, n) { x = x == null ? '' : String(x).replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x };
  function cuandoTxt(s, ahora) {
    var t = new Date(s); if (!s || isNaN(t)) return '';
    return mismoDia(t, ahora) ? hhmm(horas(t)) : mismoDia(t, new Date(ahora - 864e5)) ? 'ayer ' + hhmm(horas(t)) : t.getDate() + '/' + (t.getMonth() + 1) + ' ' + hhmm(horas(t));
  }
  function llevaTxt(s, ahora) {
    var t = new Date(s); if (!s || isNaN(t)) return '';
    var m = Math.max(0, Math.round((ahora - t) / 60000));
    return m < 60 ? m + ' min' : m < 1440 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '') : Math.floor(m / 1440) + ' d';
  }
  function detalle(d, ahora) {
    if (!d || typeof d !== 'object') return null;
    var lista = function (a, n) { return (Array.isArray(a) ? a : []).filter(function (x) { return x && x.t }).slice(0, n) };
    var base = function (x) { return { rol: rolTxt(x.rol), t: txt(x.t, 80), p: txt(x.p, 40) } };
    return {
      curso: lista(d.curso, 8).map(function (x) { var b = base(x); b.desde = cuandoTxt(x.desde, ahora); b.lleva = llevaTxt(x.desde, ahora); return b }),
      cola: lista(d.cola, 5).map(base),
      ultimas: lista(d.ultimas, 5).map(function (x) { var b = base(x); b.h = cuandoTxt(x.fin, ahora); b.r = txt(x.r, 120); return b }),
      proyectos: (Array.isArray(d.proyectos) ? d.proyectos : []).filter(function (x) { return x && x.p }).slice(0, 6).map(function (x) {
        return { p: txt(x.p, 40), estado: txt(x.estado, 40), sig: txt(x.sig, 140), curso: +x.curso || 0, cola: +x.cola || 0, alta: x.alta === true } })
    };
  }
  function plan(p, ahora) {
    if (!p || typeof p !== 'object') return null;
    var pct = typeof p.pct === 'number' && isFinite(p.pct) && p.pct >= 0 && p.pct <= 100 ? p.pct : null;
    var tope = typeof p.tope === 'number' && p.tope > 0 && p.tope <= 100 ? p.tope : 90;
    var re = new Date(p.reinicio), de = new Date(p.de);
    return { pct: pct, tope: tope, queda: pct == null ? null : Math.max(0, Math.round((tope - pct) * 10) / 10), pasa: pct != null && pct >= tope,
      reinicio: isNaN(re) ? '' : DIAS[re.getDay()] + ' ' + re.getDate() + ' · ' + hhmm(horas(re)),
      hoy: txt(p.hoy, 140), de: isNaN(de) || !p.de ? '' : (mismoDia(de, ahora) ? 'de las ' + hhmm(horas(de)) : 'del ' + de.getDate() + '/' + (de.getMonth() + 1)) };
  }

  /* «lun, mar, jue y vie» para los recordatorios con días */
  var DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  function diasTxt(d) { if (!Array.isArray(d) || !d.length || d.length === 7) return ''; var l = d.slice().sort(function (a, b) { return (a || 7) - (b || 7) }).map(function (x) { return DIAS[x] }); return l.length === 1 ? l[0] : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] }

  return { esCorrer: esCorrer, horario: horario, HORARIO: HORARIO, CAMPOS: CAMPOS, aHoras: aHoras, aTexto: aTexto, tipo: tipo, hitos: hitos, horasComida: horasComida, franja: franja, silencio: silencio, diasTxt: diasTxt,
    kai: kai, caraDeKai: caraDeKai, CARAS: CARAS, iso: iso, cuentas: cuentas, rango: rango, marcas: marcas, siguiente: siguiente, hecho: hecho, falta: falta, fecha: fecha, recsHoy: recsHoy, recsVisibles: recsVisibles,
    siguienteVez: siguienteVez, entreno: entreno, entrenoTxt: entrenoTxt, kingdom: kingdom, kingdomDetalle: detalle, kingdomPlan: plan, FRANJAS: FRANJAS, ICONO: ICONO, hhmm: hhmm, hm: hm, horas: horas, REP: REP };
})();

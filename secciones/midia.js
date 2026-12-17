/* LiOS · página «día» (17/12, DIA_17DIC.md): su rutina, sus hábitos y su agenda en UNA página (antes eran «rutina» en ajustes, hábitos y agenda).
   Arriba, lo de ahora y lo siguiente; debajo, la línea de hoy (rutina + recordatorios + apuntes con hora), los hábitos de hoy y el calendario
   (17/12: 4 semanas; tocar un día lo abre en bloques de tiempo, con lo que pasó si ya pasó: entreno, reloj, sueño y hábitos).
   LiosJornada = lógica pura (sin DOM; la prueba prueba_jornada.js). La rutina son bloques {id, t, ic, de, a, dias, k}: horas en decimal, `a` null = un
   momento suelto, `dias` 0 = domingo, `k` = el campo de lios.horario que alimenta (salir, trabajo, comida, gimnasio) para que HOY, la comida por hora
   y la hora del entreno sigan saliendo de ahí. Se guardan en lios.horario.bloques (fila 'laborable'; migración 20261217160000) y en el móvil. */
var LiosJornada = (function () {
  var LAB = [1, 2, 3, 4, 5];
  /* iconos que se pueden elegir: símbolo de index.html y canal de color (el de la app: ámbar lo que toca hacer —trabajo, avisos, agenda—, kai naranja, salud azul, hábitos verde) */
  var ICONOS = {
    trabajo: ['i-trabajo', 'c-age'], ir: ['l-footprints', 'c-age'], casa: ['l-house', 'c-age'], cubiertos: ['i-cubiertos', 'c-sal'], taza: ['i-taza', 'c-sal'],
    cuenco: ['i-cuenco', 'c-sal'], pesa: ['i-pesa', 'c-kai'], correr: ['i-correr', 'c-kai'], libro: ['l-book-open', 'c-hab'], mente: ['l-brain', 'c-hab'],
    cafe: ['l-coffee', 'c-hab'], libre: ['l-sparkles', 'c-hab'], pluma: ['l-pen-line', 'c-hab'], cama: ['l-bed', 'c-sal'], sol: ['i-sol', 'c-sal'], luna: ['i-luna', 'c-sal'], cardio: ['i-crono', 'c-kai']
  };
  var FIJOS = ['sol', 'luna', 'cardio'];   // iconos que pone la app (no se eligen en el editor)
  var CLAVES = ['salir', 'trabajo', 'comida', 'gimnasio'];
  var hhmm = function (h) { var m = Math.round(h * 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  var aHoras = function (t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] + +m[2] / 60 : null };
  var horas = function (d) { return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 };
  var redondea = function (h) { return Math.round(h * 12) / 12 };   // a 5 minutos
  var num = function (x) { return typeof x === 'number' && isFinite(x) };
  /* «45 min», «1 h», «8 h», «1 h 15» */
  function dur(min) { min = Math.max(0, Math.round(min)); return min < 60 ? min + ' min' : Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + String(min % 60).padStart(2, '0') : '') }
  function bloque(id, t, ic, de, a, dias, k) { return { id: id, t: t, ic: ic, de: de, a: a, dias: dias.slice(), k: k || null } }

  /* la rutina de serie sale de lo que ya había en lios.horario (HORARIO_DUENO.md): sale 06:20, trabaja 7-15, come 15:30, gimnasio 17:30 (lun, mar, jue y vie:
     el miércoles descansa) y ducha y cena. El finde, libre: ningún bloque. */
  function deSerie(hor) {
    var x = (hor && hor.laborable) || {}, l = [];
    if (num(x.salir)) l.push(bloque('salir', 'salgo de casa', 'ir', x.salir, num(x.trabajo_ini) && x.trabajo_ini > x.salir ? x.trabajo_ini : null, LAB, 'salir'));
    if (num(x.trabajo_ini)) l.push(bloque('trabajo', 'trabajo', 'trabajo', x.trabajo_ini, num(x.trabajo_fin) && x.trabajo_fin > x.trabajo_ini ? x.trabajo_fin : null, LAB, 'trabajo'));
    if (num(x.comida)) l.push(bloque('comida', 'como en casa', 'cubiertos', x.comida, Math.min(24, x.comida + 1), LAB, 'comida'));
    if (num(x.gimnasio)) {
      l.push(bloque('gimnasio', 'gimnasio', 'pesa', x.gimnasio, Math.min(24, x.gimnasio + 1.25), [1, 2, 4, 5], 'gimnasio'));
      if (num(x.dormir) && x.gimnasio + 2.5 <= x.dormir) l.push(bloque('cena', 'ducha y cena', 'cuenco', x.gimnasio + 1.75, x.gimnasio + 2.5, LAB, null));
    }
    return l;
  }
  /* deja la lista sana: nombre corto, icono conocido, horas dentro del día (a > de), días 0-6 sin repetir, clave conocida; ordenada por hora */
  function limpia(l) {
    var ids = {}, r = [];
    (Array.isArray(l) ? l : []).slice(0, 40).forEach(function (b, i) {
      if (!b || typeof b !== 'object') return;
      var de = num(b.de) ? redondea(Math.max(0, Math.min(23.917, b.de))) : null; if (de == null) return;
      var a = num(b.a) ? redondea(Math.min(24, b.a)) : null; if (a != null && a <= de) a = null;
      var dias = (Array.isArray(b.dias) ? b.dias : LAB).map(Number).filter(function (x, j, s) { return x >= 0 && x <= 6 && x % 1 === 0 && s.indexOf(x) === j }).sort();
      if (!dias.length) return;
      var id = /^[a-z0-9-]{1,24}$/.test(b.id || '') && !ids[b.id] ? b.id : 'b' + i + '-' + Math.round(de * 12); while (ids[id]) id += 'x'; ids[id] = 1;
      var t = String(b.t == null ? '' : b.t).replace(/\s+/g, ' ').trim().slice(0, 40) || 'bloque';
      r.push({ id: id, t: t, ic: ICONOS[b.ic] ? b.ic : 'libre', de: de, a: a, dias: dias, k: CLAVES.indexOf(b.k) >= 0 ? b.k : null });
    });
    return r.sort(function (x, y) { return x.de - y.de || String(x.id).localeCompare(String(y.id)) });
  }
  var delDia = function (l, d) { var w = typeof d === 'number' ? d : d.getDay(); return limpia(l).filter(function (b) { return b.dias.indexOf(w) >= 0 }) };
  /* campos de lios.horario que salen de los bloques con clave (el primero que cae entre semana); sin bloque, null */
  function legado(l) {
    var r = { salir: null, trabajo_ini: null, trabajo_fin: null, comida: null, gimnasio: null };
    limpia(l).forEach(function (b) {
      if (!b.k || !b.dias.some(function (w) { return LAB.indexOf(w) >= 0 })) return;
      if (b.k === 'trabajo') { if (r.trabajo_ini == null) { r.trabajo_ini = b.de; r.trabajo_fin = b.a } }
      else if (r[b.k] == null) r[b.k] = b.de;
    });
    return r;
  }
  /* la línea de un día: me levanto, bloques, recordatorios (marcables), apuntes con hora y a dormir. o = {bloques, rango {de, a}, ahora, recs, notas}
     Cada cosa: {k, de, a, t, ic, canal, estado: 'pasado' | 'ahora' | 'luego', p (0-1, lo hecho del bloque de ahora)}
     Calendario (17/12): o.dia = el día que se pinta (sin él, hoy); un día pasado va entero 'pasado' y uno futuro, 'luego'. o.extra = entrenos y
     actividades del reloj {k, de, a, t, ic, s, hecho}; o.kai = lo que toca en el bloque del gimnasio; o.sueno = {de, cama, horas} reales del reloj. */
  function linea(o) {
    var dia = o.dia || o.ahora, rel = relativo(dia, o.ahora), h = rel === 'hoy' ? horas(o.ahora) : rel === 'pasado' ? 99 : -1, r = o.rango, l = [], su = o.sueno || {};
    var pas = rel === 'pasado';
    l.push({ k: 'despertar', de: num(su.de) ? su.de : r.de, a: null, t: pas ? 'me levanté' : 'me levanto', ic: 'sol', s: num(su.horas) ? 'dormiste ' + dur(su.horas * 60) : null, o: 0 });
    delDia(o.bloques, dia).forEach(function (b) { l.push({ k: 'bloque', id: b.id, de: b.de, a: b.a, t: b.t, ic: b.ic, clave: b.k, kai: b.k === 'gimnasio' ? o.kai || null : null, o: 1 }) });
    (o.extra || []).forEach(function (x) { if (num(x.de)) l.push({ k: x.k || 'entreno', de: x.de, a: num(x.a) && x.a > x.de ? x.a : null, t: String(x.t || ''), ic: ICONOS[x.ic] ? x.ic : 'pesa', s: x.s || null, hecho: !!x.hecho, sinHora: !!x.sinHora, o: 1.5 }) });
    (o.recs || []).forEach(function (x) { if (num(x.h)) l.push({ k: 'rec', de: x.h, a: null, t: String(x.t), ic: 'campana', hecho: !!x.hecho, ref: x, o: 2 }) });
    (o.notas || []).forEach(function (x) { if (num(x.h)) l.push({ k: 'nota', de: x.h, a: null, t: String(x.t), ic: 'cal', o: 2 }) });
    l.push({ k: 'dormir', de: num(su.cama) ? su.cama : r.a, a: null, t: 'a dormir', ic: 'luna', o: 3 });
    l.sort(function (x, y) { return x.de - y.de || x.o - y.o });
    l.forEach(function (x) {
      x.canal = x.k === 'rec' || x.k === 'nota' ? 'c-age' : (ICONOS[x.ic] || ICONOS.libre)[1];
      var fin = x.a != null ? x.a : x.de;
      x.estado = x.a != null && x.de <= h && h < x.a ? 'ahora' : fin <= h ? 'pasado' : 'luego';
      if (x.estado === 'ahora') x.p = (h - x.de) / (x.a - x.de);
    });
    return l;
  }
  var isoDe = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  /* 'pasado', 'hoy' o 'futuro' (por fecha, no por hora) */
  function relativo(d, ahora) { var a = isoDe(d), b = isoDe(ahora); return a === b ? 'hoy' : a < b ? 'pasado' : 'futuro' }
  /* fechas del calendario: semanas enteras, lunes primero, desde el lunes de hace `atras` semanas hasta el domingo que cubre hoy + `adelante` días */
  function semanas(ahora, atras, adelante) {
    var hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()), ini = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (hoy.getDay() + 6) % 7 - 7 * (atras || 0));
    var tope = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + (adelante || 0)), fin = new Date(tope.getFullYear(), tope.getMonth(), tope.getDate() + (7 - tope.getDay()) % 7), r = [];
    for (var d = ini; d <= fin; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) r.push(d);
    return r;
  }
  /* un día del calendario, entero: la línea en bloques de tiempo y el resumen para su casilla.
     o = {d, ahora, bloques, rango, recs [{h, t, hecho}], notas, plan (LiosDia.entreno de ese día: {nombre, correr, descanso, hora}), sesiones [{t, de, a, series, correr}]
     (entrenos de LiOS ese día), acts [{t, de, a, ic, s, fuerza}] (reloj), sueno {de, cama, horas}, habs {n, total}}.
     Pasado: lo que pasó (entrenos, reloj, sueño, hábitos). Hoy y futuro: lo que toca (rutina, entreno del plan en el gimnasio, recordatorios). */
  function dia(o) {
    var d = o.d, rel = relativo(d, o.ahora), finde = d.getDay() === 0 || d.getDay() === 6, bl = delDia(o.bloques, d), ext = [], ses = o.sesiones || [], plan = o.plan, kai = null;
    var acts = (o.acts || []).filter(function (a) { return !(a.fuerza && ses.length) });   // la fuerza del reloj ya es el entreno de LiOS
    ses.forEach(function (s) { ext.push({ k: 'entreno', de: s.de, a: s.a, t: s.t || 'entreno', ic: s.correr ? 'correr' : 'pesa', s: s.series ? s.series + ' series' : 'hecho', hecho: true }) });
    acts.forEach(function (a) { ext.push({ k: 'act', de: a.de, a: a.a, t: a.t, ic: a.ic || 'cardio', s: a.s || null, hecho: true }) });
    var gym = bl.some(function (b) { return b.k === 'gimnasio' }), hecho = ses.length > 0 || acts.some(function (a) { return a.ic !== 'cardio' || a.fuerza });
    if (plan && !hecho && rel !== 'pasado') {
      if (plan.descanso) kai = 'descanso';
      else {
        kai = plan.correr ? 'correr' : plan.nombre;
        if (!gym) ext.push({ k: 'entreno', de: num(plan.hora) ? plan.hora : Math.max(o.rango.de + 2, 10), t: plan.correr ? 'correr' : plan.nombre, ic: plan.correr ? 'correr' : 'pesa', s: 'toca', sinHora: !num(plan.hora) });
      }
    }
    var l = linea({ bloques: o.bloques, rango: o.rango, ahora: o.ahora, dia: d, recs: o.recs, notas: o.notas, extra: ext, kai: kai, sueno: rel === 'futuro' ? null : o.sueno });
    var ent = ses.length ? { ic: ses[0].correr ? 'correr' : 'pesa', t: ses[0].t || 'entreno', hecho: true } : acts.length ? { ic: acts[0].ic || 'cardio', t: acts[0].t, hecho: true }
      : plan && plan.descanso ? { ic: 'luna', t: 'descanso', descanso: true } : plan && rel !== 'pasado' ? { ic: plan.correr ? 'correr' : 'pesa', t: plan.correr ? 'correr' : plan.nombre, hecho: false }
      : plan && rel === 'pasado' ? { ic: plan.correr ? 'correr' : 'pesa', t: plan.correr ? 'correr' : plan.nombre, falta: true } : null;
    return { d: d, iso: isoDe(d), rel: rel, finde: finde, linea: l,
      resumen: { ent: ent, recs: (o.recs || []).length + (o.notas || []).length, habs: o.habs && o.habs.total ? o.habs : null, sueno: rel !== 'futuro' && o.sueno && num(o.sueno.horas) ? o.sueno.horas : null,
        trabajo: bl.some(function (b) { return b.k === 'trabajo' }), libre: !bl.length } };
  }
  /* lo de ahora y lo siguiente (tarjeta de arriba). modo: 'bloque' (dentro de uno), 'libre' (entre dos cosas), 'temprano' (antes de levantarse), 'noche' (tras acostarse).
     sig = lo siguiente que queda (un recordatorio hecho no cuenta). desde/hasta y p = el tramo de la barra; queda y falta en minutos. */
  function momento(l, ahora) {
    var h = horas(ahora), ac = l.filter(function (x) { return x.estado === 'ahora' })[0] || null;
    var sig = l.filter(function (x) { return x.de > h && !(x.k === 'rec' && x.hecho) && x !== ac })[0] || null;
    var dsp = l.filter(function (x) { return x.k === 'despertar' })[0], dor = l.filter(function (x) { return x.k === 'dormir' })[0];
    if (ac) return { modo: 'bloque', actual: ac, sig: sig, desde: ac.de, hasta: ac.a, p: ac.p, queda: (ac.a - h) * 60, falta: sig ? (sig.de - h) * 60 : null };
    if (dsp && h < dsp.de) return { modo: 'temprano', actual: null, sig: sig, desde: 0, hasta: dsp.de, p: h / dsp.de, queda: (dsp.de - h) * 60, falta: sig ? (sig.de - h) * 60 : null };
    if (dor && h >= dor.de) return { modo: 'noche', actual: null, sig: null, desde: dor.de, hasta: 24, p: (h - dor.de) / Math.max(.01, 24 - dor.de), queda: (24 - h) * 60, falta: null };
    var antes = l.filter(function (x) { return (x.a != null ? x.a : x.de) <= h && x.k !== 'rec' && x.k !== 'nota' }).pop(), de = antes ? (antes.a != null ? antes.a : antes.de) : 0;
    var hasta = sig ? sig.de : dor ? dor.de : 24;
    return { modo: 'libre', actual: null, sig: sig, desde: de, hasta: hasta, p: hasta > de ? (h - de) / (hasta - de) : 0, queda: (hasta - h) * 60, falta: sig ? (sig.de - h) * 60 : null };
  }
  /* editar: cambiar campos, mover N minutos (dentro del día), quitar y añadir uno nuevo detrás del último de ese día */
  function cambia(l, id, c) { return limpia(limpia(l).map(function (b) { return b.id === id ? Object.assign({}, b, c) : b })) }
  function mueve(l, id, min) {
    return limpia(limpia(l).map(function (b) {
      if (b.id !== id) return b; var d = min / 60, lar = b.a != null ? b.a - b.de : 0, de = Math.max(0, Math.min(24 - Math.max(lar, 1 / 12), b.de + d));
      return Object.assign({}, b, { de: de, a: b.a != null ? de + lar : null });
    }));
  }
  var quita = function (l, id) { return limpia(l).filter(function (b) { return b.id !== id }) };
  function nuevo(l, dia, id, rango) {
    var del = delDia(l, dia), u = del[del.length - 1], de = u ? (u.a != null ? u.a : u.de + .5) : rango ? Math.max(rango.de + 1, 9) : 9;
    if (rango && de >= rango.a) de = Math.max(0, rango.a - 1); de = Math.min(23, redondea(de));
    var b = { id: id, t: 'nuevo bloque', ic: 'libre', de: de, a: Math.min(24, de + 1), dias: [dia], k: null };
    return { lista: limpia(limpia(l).concat([b])), id: id };
  }
  /* los próximos n días (desde mañana) con lo que tienen: dia(d) da [{h, t, k}] (LiosApp.dia). Finde = sábado o domingo */
  function proximos(desde, n, dia) {
    var r = [];
    for (var i = 1; i <= n; i++) { var d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + i); r.push({ d: d, i: i, finde: d.getDay() === 0 || d.getDay() === 6, cosas: (dia ? dia(d) : []).slice().sort(function (x, y) { return x.h - y.h }) }) }
    return r;
  }
  return { ICONOS: ICONOS, FIJOS: FIJOS, CLAVES: CLAVES, relativo: relativo, semanas: semanas, dia: dia, LAB: LAB, deSerie: deSerie, limpia: limpia, delDia: delDia, legado: legado, linea: linea, momento: momento, cambia: cambia, mueve: mueve, quita: quita, nuevo: nuevo, proximos: proximos, dur: dur, hhmm: hhmm, aHoras: aHoras };
})();
if (typeof module !== 'undefined') module.exports = LiosJornada;

/* ── la página. Lee lo de HOY por window.LiosApp (app.js): rango, recordatorios marcables, apuntes con hora, entreno, rutina y horario; los hábitos con
      LiosHabitos (secciones/habitos.js, en este móvil). Se repinta con cada cambio de HOY (cada minuto) sin volver a animar la entrada. ── */
if (typeof LiosSecciones !== 'undefined') LiosSecciones.registra({ id: 'midia', titulo: 'Día', icono: 'dia', monta: function (el) {
  var J = LiosJornada, d = el.ownerDocument, W = typeof window !== 'undefined' ? window : {}, A = W.LiosApp, D = W.LiosDia, NS = 'http://www.w3.org/2000/svg';
  if (!A || !D) return;   // sin la app (pruebas de node) no hay nada que pintar
  var quieto = function () { return d.documentElement.classList.contains('quieto') };
  var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n };
  var ico = function (sym, cls) { var s = d.createElementNS(NS, 'svg'), u = d.createElementNS(NS, 'use'); s.setAttribute('class', 'i' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + sym); s.appendChild(u); return s };
  var icoDe = function (k) { return ico((J.ICONOS[k] || J.ICONOS.libre)[0]) };
  var boton = function (cls, txt, fn, hijos) { var b = h('button', cls, txt, hijos); b.type = 'button'; if (fn) b.onclick = fn; return b };
  var cuenta = function (m) { m = Math.max(0, Math.round(m)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') };
  var may = function (t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1) };
  var hm = J.hhmm, DL = ['D', 'L', 'M', 'X', 'J', 'V', 'S'], ORDEN = [1, 2, 3, 4, 5, 6, 0];
  var bloques = function () { var b = A.rutina(); return Array.isArray(b) ? J.limpia(b) : J.deSerie(A.horario()) };
  var verAntes = false, editaHab = false;

  var cab = h('header', 'dj-cab'), hero = h('section', 'dj-ahora'), suenoN = h('div', 'cu-n'), linea = h('ol', 'dj-linea'), hab = h('div', 'dj-habs'), cal = h('div', 'dj-cal'), calMes = h('span', 'mono d');
  var nHab = h('span', 'mono d'), bEdHab = boton('dj-txt', 'editar', function () { editaHab = !editaHab; pintaHab() });
  var tit = function (txt, ...der) { return h('div', 'dj-tit', null, [h('i', 'pip'), h('h2', null, txt)].concat(der)) };
  var mas = boton('dj-txt', null, function () { A.apunta() }, [ico('i-mas'), h('span', null, 'apuntar')]); mas.setAttribute('aria-label', 'Apuntar algo para tu agenda');
  var raiz = h('div', 'dj' + (quieto() ? '' : ' entra'), null, [cab, hero, suenoN,
    tit('tu día', boton('dj-txt', 'editar rutina', function () { abreEditor() })), linea,
    tit('hábitos de hoy', nHab, bEdHab), hab,
    tit('calendario', calMes, mas), cal]);
  el.appendChild(raiz); if (!quieto()) setTimeout(function () { raiz.classList.remove('entra') }, 1200);

  /* cabecera: el día de la semana en grande (Anybody, como Kai) y debajo la fecha y el tipo de día */
  function pintaCab(ah) {
    var finde = ah.getDay() === 0 || ah.getDay() === 6; cab.textContent = '';
    cab.append(h('h1', 'dj-h1', may(ah.toLocaleDateString('es-ES', { weekday: 'long' }))),
      h('p', 'dj-sub', null, [h('span', null, ah.getDate() + ' de ' + ah.toLocaleDateString('es-ES', { month: 'long' })), h('span', 'dj-tipo' + (finde ? ' finde' : ''), finde ? 'fin de semana' : 'entre semana')]));
  }
  /* lo de ahora: el bloque en el que estás (o libre, o a dormir), cuánto queda en una regla de 24 LED y lo siguiente en cuenta atrás */
  function pintaAhora(l, ah) {
    var m = J.momento(l, ah), hh = ah.getHours() + ah.getMinutes() / 60, a = m.actual, e = A.entreno();
    var maniana = new Date(ah.getFullYear(), ah.getMonth(), ah.getDate() + 1), sigDe = A.rango(maniana).de;
    var t = a ? a.t : m.modo === 'libre' ? 'libre' : m.modo === 'temprano' ? 'descansa' : 'a dormir', ic = a ? a.ic : m.modo === 'libre' ? 'libre' : 'luna', canal = a ? a.canal : m.modo === 'libre' ? 'c-hab' : 'c-sal';
    var sub = m.modo === 'bloque' ? (a.a != null ? 'quedan ' + J.dur(m.queda) + ' · hasta las ' + hm(a.a) : '') : m.modo === 'libre' ? (m.sig ? 'tiempo tuyo hasta las ' + hm(m.sig.de) : 'nada más hoy') :
      m.modo === 'temprano' ? 'te levantas a las ' + hm(m.hasta) : 'mañana en pie a las ' + hm(sigDe);
    if (a && a.clave === 'gimnasio' && e && e.nombre && !e.descanso) sub = (e.correr ? 'hoy toca correr' : 'hoy: ' + e.nombre) + ' · ' + sub;
    hero.className = 'dj-ahora ' + canal + ' m-' + m.modo; hero.textContent = '';
    var reg = h('div', 'dj-regla'), on = Math.round(Math.max(0, Math.min(1, m.p || 0)) * 24); reg.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 24; i++) reg.appendChild(h('i', i < on ? 'on' : i === on ? 'cab' : null));
    var chip = h('span', 'dj-chip', null, [icoDe(ic)]);
    hero.append(h('div', 'dj-a-ante', null, [h('i', 'pip late rojo'), h('span', 'mono', 'ahora · ' + hm(hh)), m.modo === 'bloque' && a.a != null ? h('span', 'mono d', hm(a.de) + '–' + hm(a.a)) : null]),
      h('div', 'dj-a-t', null, [chip, h('div', null, null, [h('p', 'dj-a-n', may(t)), sub ? h('p', 'dj-a-s', sub) : null])]), reg);
    pintaReloj(l, ah, hh, m);
    var s = m.sig;
    if (s) {
      var led = W.LiosLed.pon(h('span', 'led brilla'), cuenta(m.falta), null, 'en ' + J.dur(m.falta));
      var ts = s.k === 'dormir' ? 'a dormir' : s.k === 'despertar' ? 'me levanto' : s.t;
      if (s.clave === 'gimnasio' && e && e.nombre && !e.descanso) ts += ' · ' + (e.correr ? 'correr' : e.nombre);
      hero.append(h('div', 'dj-a-sig ' + s.canal, null, [h('div', 'dj-a-q', null, [h('span', 'mono', 'luego · ' + hm(s.de)), h('p', null, null, [ico(s.k === 'rec' ? 'i-campana' : s.k === 'nota' ? 'i-cal' : (J.ICONOS[s.ic] || J.ICONOS.libre)[0]), h('b', null, may(ts))])]), led]));
    }
  }
  /* el reloj (17/12, cuerpo.js): batería y pasos de hoy en la placa de AHORA; y, si las últimas noches van cortas, un aviso suave para dormir a su hora
     (desde las 14:00 o ya de noche) */
  function pintaReloj(l, ah, hh, m) {
    var C = W.LiosCuerpo, g = C && C.datos(), hoy = D.iso(ah); suenoN.textContent = ''; suenoN.hidden = true;
    if (!g) return;
    var ya = C.ahora(g, hoy);
    if (ya) {
      var bb = ya.bb != null ? h('span', 'bat', null, [d.createTextNode('batería'), h('span', 'cu-bb', null, [h('i')]), h('b', null, String(ya.bb))]) : null;
      if (bb) bb.querySelector('.cu-bb i').style.setProperty('--p', ya.bb + '%');
      var ps = ya.pasos != null ? h('span', 'pasos' + (ya.pasos >= C.META_PASOS ? ' ok' : ''), null, [h('i'), h('b', null, C.miles(ya.pasos)), d.createTextNode('pasos')]) : null;
      var fila = h('div', 'cu-m', null, [bb, ps]); fila.setAttribute('aria-label', (ya.bb != null ? 'Batería ' + ya.bb + '. ' : '') + (ya.pasos != null ? ya.pasos + ' pasos hoy' : ''));
      hero.appendChild(fila);
    }
    var poco = C.duermesPoco(g, hoy), dor = l.filter(function (x) { return x.k === 'dormir' })[0];
    if (poco && dor && (hh >= 14 || m.modo === 'noche') && hh < dor.de + 1) {
      suenoN.hidden = false;
      suenoN.appendChild(h('p', 'cu-dormir', null, [ico('i-luna'), h('span', null, null, [d.createTextNode('Tus últimas ' + poco.noches + ' noches: '), h('b', null, C.durac(poco.media)), d.createTextNode(' de media. Hoy, a la cama a las ' + hm(dor.de) + '; mañana lo notas.')])]));
    }
  }
  /* la línea de hoy: lo pasado se pliega en una fila (salvo un aviso sin marcar, que sigue a la vista); el bloque de ahora lleva su barra; la raya roja marca el momento si estás entre dos cosas */
  function pintaLinea(l, ah) {
    var hh = ah.getHours() + ah.getMinutes() / 60, e = A.entreno(), pend = function (x) { return x.k === 'rec' && !x.hecho }, pas = l.filter(function (x) { return x.estado === 'pasado' && !pend(x) }), hayAhora = l.some(function (x) { return x.estado === 'ahora' }), puesto = hayAhora;
    linea.textContent = '';
    if (pas.length > 1 && !verAntes) {
      var b = boton('dj-antes', null, function () { verAntes = true; pintaLinea(l, ah) }, [h('span', 'mono', 'antes'), h('span', null, pas.length + ' cosas hechas · ' + pas.slice(0, 3).map(function (x) { return x.t }).join(', ') + (pas.length > 3 ? '…' : '')), ico('i-chev')]);
      b.setAttribute('aria-label', 'Ver lo de antes: ' + pas.length + ' cosas'); linea.appendChild(h('li', 'dj-f plegado', null, [h('span', 'dj-h mono', hm(pas[0].de)), h('span', 'dj-nodo', null, [h('span', 'dj-chip')]), b]));
    }
    l.forEach(function (x) {
      if (x.estado === 'pasado' && !pend(x) && pas.length > 1 && !verAntes) return;
      if (!puesto && x.estado === 'luego') { puesto = true; linea.appendChild(ya(hh)) }
      var li = h('li', 'dj-f ' + x.estado + ' ' + x.canal + ' k-' + x.k), nodo = h('span', 'dj-nodo', null, [h('span', 'dj-chip', null, [x.k === 'rec' ? ico('i-campana') : x.k === 'nota' ? ico('i-cal') : icoDe(x.ic)])]);
      li.appendChild(h('span', 'dj-h mono', hm(x.de))); li.appendChild(nodo);
      if (x.k === 'rec') {
        var r = boton('dj-c dj-rec', null, null, [h('span', 'tic', null, [ico('i-ok')]), h('span', 't', x.t), x.hecho ? h('span', 'mono', 'hecho') : x.estado === 'pasado' ? h('span', 'mono tarde', 'pendiente') : null]);
        r.setAttribute('role', 'checkbox'); r.setAttribute('aria-checked', String(x.hecho)); r.onclick = function () { A.alternaRec(x.ref, r) }; li.appendChild(r);
      } else {
        var su = x.k === 'bloque' && x.a != null ? (x.estado === 'ahora' ? 'quedan ' + J.dur((x.a - hh) * 60) : 'hasta las ' + hm(x.a) + ' · ' + J.dur((x.a - x.de) * 60)) : x.k === 'nota' ? 'en tu agenda' : x.k === 'despertar' ? (x.estado === 'pasado' ? 'buenos días' : 'arriba') : x.k === 'dormir' ? 'a la cama' : '';
        var c = h('div', 'dj-c', null, [h('b', null, may(x.t)), su ? h('span', 's', su) : null]);
        if (x.clave === 'gimnasio' && e && e.nombre && !e.descanso) c.appendChild(h('span', 'dj-kai', null, [h('i', 'pip'), d.createTextNode(e.correr ? 'kai: hoy toca correr' : 'kai: ' + e.nombre + (e.ejercicios ? ' · ' + e.ejercicios + ' ejercicios' : ''))]));
        if (x.estado === 'ahora') { var p = h('span', 'dj-p', null, [h('i')]); p.firstChild.style.setProperty('--p', (Math.max(0, Math.min(1, x.p)) * 100).toFixed(1) + '%'); c.appendChild(p) }
        li.appendChild(c);
      }
      linea.appendChild(li);
    });
    if (!puesto) linea.appendChild(ya(hh));
  }
  function ya(hh) { var x = h('li', 'dj-ya', null, [h('span', 'mono', hm(hh)), h('span', 'dj-nodo', null, [h('i')]), h('span', 'dj-raya')]); x.setAttribute('aria-label', 'ahora, ' + hm(hh)); return x }

  /* hábitos de hoy: losetas que se encienden de un toque (verde, con su racha); «editar» deja quitar y añadir de la lista corta */
  var LK = 'lios-habitos', leeH = function () { try { return W.LiosHabitos.limpia(JSON.parse(localStorage.getItem(LK))) } catch (x) { return W.LiosHabitos.limpia(null) } };
  var guardaH = function (e) { try { localStorage.setItem(LK, JSON.stringify(e)) } catch (x) {} if (W.LiosHabitos && W.LiosHabitos.sube) W.LiosHabitos.sube() };
  function cuentaHab(e) { var hl = e.hechos[W.LiosHabitos.iso(new Date())] || [], n = e.lista.filter(function (y) { return hl.indexOf(y.id) >= 0 }).length; nHab.textContent = e.lista.length ? n + ' de ' + e.lista.length : ''; return n }
  function pintaHab() {
    var HB = W.LiosHabitos; hab.textContent = ''; if (!HB) return;
    var e = leeH(), hoy = new Date(), hl = e.hechos[HB.iso(hoy)] || []; cuentaHab(e);
    bEdHab.hidden = !e.lista.length; bEdHab.textContent = editaHab ? 'listo' : 'editar'; hab.classList.toggle('edita', editaHab);
    e.lista.forEach(function (x) {
      var on = hl.indexOf(x.id) >= 0, ra = HB.racha(e, x.id, hoy), sx = x.propio && HB.subtitulo ? HB.subtitulo(x) : x.s, rt = h('span', 'mono', ra ? 'racha ' + ra : sx);
      var b = boton('dj-hb' + (editaHab ? ' quitar' : ''), null, null, [h('span', 'dj-hi', null, [ico('l-' + x.ic)]), h('span', 'dj-hn', null, [h('b', null, x.n), rt]), h('i', 'dj-hl'), editaHab ? ico('i-lapiz', 'dj-hx') : null]);
      /* 17/12: en «editar», tocar un hábito abre su editor (nombre, límite, días, color… y borrar) */
      if (editaHab) { b.setAttribute('aria-label', 'Editar ' + x.n); b.onclick = function () { if (W.LiosHabitosEditor) W.LiosHabitosEditor(x, pintaHab) } }
      else {
        b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', x.n + (ra ? ', racha de ' + ra : ''));
        b.onclick = function () {
          var e2 = HB.alterna(leeH(), x.id, new Date()), si = HB.hecho(e2, x.id, new Date()), r2 = HB.racha(e2, x.id, new Date()); guardaH(e2);
          b.setAttribute('aria-pressed', String(si)); rt.textContent = r2 ? 'racha ' + r2 : sx; var n = cuentaHab(e2); if (si && W.LiosSonido) W.LiosSonido.toca('habito');
          if (!quieto()) { b.classList.remove('sube'); void b.offsetWidth; b.classList.add('sube') } if (navigator.vibrate && !quieto()) navigator.vibrate(si ? 12 : 6);
          if (si && n === e2.lista.length) A.aviso('día completo · ' + n + ' de ' + n);
        };
      }
      if (HB.COLORES && HB.COLORES[x.color] && b.style && b.style.setProperty) { b.style.setProperty('--c-hab', HB.COLORES[x.color]); b.style.setProperty('--c', HB.COLORES[x.color]) }   // color propio (CSSOM)
      hab.appendChild(b);
    });
    if (editaHab || !e.lista.length) {
      var cr = boton('dj-hb nuevo crea', null, function () { if (W.LiosHabitosEditor) W.LiosHabitosEditor(null, pintaHab) }, [h('span', 'dj-hi', null, [ico('l-sparkles')]), h('span', 'dj-hn', null, [h('b', null, 'Crear el tuyo'), h('span', 'mono', 'p. ej. máx. 3 h de pantalla')]), ico('i-mas', 'dj-hx')]);
      cr.setAttribute('aria-label', 'Crear un hábito'); hab.appendChild(cr);
      HB.CATALOGO.filter(function (c) { return !e.lista.some(function (x) { return x.id === c.id }) }).forEach(function (c) {
        var b = boton('dj-hb nuevo', null, function () { guardaH(HB.anade(leeH(), c.id)); pintaHab() }, [h('span', 'dj-hi', null, [ico('l-' + c.ic)]), h('span', 'dj-hn', null, [h('b', null, c.n), h('span', 'mono', c.s)]), ico('i-mas', 'dj-hx')]);
        b.setAttribute('aria-label', 'Añadir ' + c.n); hab.appendChild(b);
      });
      if (!e.lista.length) nHab.textContent = 'elige los tuyos';
    }
  }
  /* ── calendario (17/12): la semana pasada, esta y las que cubren los próximos 14 días, lunes primero. Cada casilla: el número, el entreno
        (hecho, por hacer, saltado o descanso), un punto si hay avisos, y abajo dos rayitas: sueño (azul, del reloj) y hábitos (verde).
        Tocar un día abre la hoja con ese día en bloques de tiempo. ── */
  var leeLS = function (k) { try { return JSON.parse(localStorage.getItem(k)) } catch (x) { return null } };
  var hDe = function (s, dd) { var t = new Date(s); return isNaN(t) || D.iso(t) !== D.iso(dd) ? null : t.getHours() + t.getMinutes() / 60 };
  var masDias = function (dd, n) { return new Date(dd.getFullYear(), dd.getMonth(), dd.getDate() + n) };
  /* lo que sabe la app de un día, en la forma de LiosJornada.dia */
  function datosDia(dd, ah) {
    var iso = D.iso(dd), hoy = iso === D.iso(ah), hor = A.horario(), g = A.garmin ? A.garmin() : null, C = W.LiosCuerpo, ent = (A.ent && A.ent()) || {}, cache = leeLS('lios-ent-cache') || {};
    var noches = g && Array.isArray(g.noches) ? g.noches : [], n0 = noches.filter(function (x) { return x.noche === iso })[0], n1 = noches.filter(function (x) { return x.noche === D.iso(masDias(dd, 1)) })[0];
    var sueno = n0 || n1 ? { de: n0 ? hDe(n0.despertar, dd) : null, horas: n0 ? n0.horas : null, cama: n1 ? hDe(n1.dormir, dd) : null } : null;
    var rango = hoy ? A.rango(dd) : D.rango(dd, n0 ? { noche: n0.noche, despertar: n0.despertar } : null, hor);
    var recs = hoy ? A.recsHoy() : (A.dia(dd) || []).filter(function (x) { return x.k === 'rec' }).map(function (x) { return { h: x.h, t: x.t } });
    var notas = hoy ? ((A.hoy() || {}).ms || []).filter(function (x) { return x.k === 'cal' }).map(function (x) { return { h: x.h, t: x.t } }) : [];
    var rut = (ent.rutinas && ent.rutinas.length ? ent.rutinas : cache.rutinas) || [], porDias = rut.some(function (r) { return Array.isArray(r.dias) && r.dias.length });
    var plan = hoy ? A.entreno() : (dd > ah || porDias) ? D.entreno({ rutinas: rut, items: (ent.items && ent.items.length ? ent.items : cache.items) || [], sesiones: [], kaiRutina: null, ahora: new Date(dd.getFullYear(), dd.getMonth(), dd.getDate(), 6), horario: hor }) : null;
    var vistas = {}, gym = hor[D.tipo(dd)].gimnasio;
    var ses = (ent.sesiones || []).concat(cache.sesiones || []).filter(function (x) { var k = x.id || x.fecha + x.rutina_id; if (!x || x.fecha !== iso || x.notas === 'descartado' || vistas[k]) return false; vistas[k] = 1; return true }).map(function (x) {
      var r = rut.filter(function (y) { return y.id === x.rutina_id })[0], de = hDe(x.inicio, dd), a = hDe(x.fin, dd);
      return { t: r ? String(r.nombre).toLowerCase() : 'entreno libre', de: de != null ? de : gym != null ? gym : 17.5, a: a, correr: r ? D.esCorrer(r) : false, series: x.id ? (cache.series || []).filter(function (y) { return y.sesion_id === x.id }).length : 0 };
    });
    var acts = g && C && Array.isArray(g.acts) ? g.acts.filter(function (x) { return x.fecha === iso }).map(function (x) {
      var de = hDe(x.inicio, dd), corre = /running/.test(x.tipo), fz = x.tipo === 'strength_training';
      return { t: C.nombre(x.tipo).toLowerCase(), de: de != null ? de : 12, a: de != null && x.dur ? de + x.dur / 3600 : null, ic: corre ? 'correr' : fz ? 'pesa' : 'cardio', fuerza: fz,
        s: x.dist >= 100 ? (Math.round(x.dist / 100) / 10 + ' km').replace('.', ',') : de == null && x.dur ? J.dur(x.dur / 60) : null };
    }) : [];
    var HB = W.LiosHabitos, eh = HB ? HB.limpia(leeLS('lios-habitos')) : null, habs = null;
    if (eh) { var tocan = eh.lista.filter(function (x) { return HB.toca(x, dd) }), hl = eh.hechos[iso] || []; habs = { total: tocan.length, n: dd > ah && !hoy ? null : tocan.filter(function (x) { return hl.indexOf(x.id) >= 0 }).length } }
    return J.dia({ d: dd, ahora: ah, bloques: bloques(), rango: rango, recs: recs, notas: notas, plan: plan, sesiones: ses, acts: acts, sueno: sueno, habs: habs });
  }
  var MES = function (dd) { return dd.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '') };
  function pintaCal(ah) {
    cal.textContent = '';
    var fs = J.semanas(ah, 1, 14), cab = h('div', 'dj-cal-s'); cab.setAttribute('aria-hidden', 'true');
    ORDEN.forEach(function (w) { cab.appendChild(h('span', 'mono' + (w === 0 || w === 6 ? ' finde' : ''), DL[w])) });
    var rej = h('div', 'dj-cal-r'); rej.setAttribute('role', 'grid'); rej.setAttribute('aria-label', 'Calendario');
    fs.forEach(function (dd) {
      var x = datosDia(dd, ah), r = x.resumen, b = boton('dj-cd ' + x.rel + (x.finde ? ' finde' : '') + (r.trabajo ? ' curro' : '') + (dd.getDate() === 1 ? ' m1' : ''), null, function () { abreDia(dd) });
      b.appendChild(h('b', null, String(dd.getDate())));
      if (dd.getDate() === 1) b.appendChild(h('span', 'mes mono', MES(dd)));
      if (r.recs) b.appendChild(h('i', 'av'));
      var e = r.ent; if (e) b.appendChild(h('span', 'en' + (e.hecho ? ' hecho' : '') + (e.falta ? ' falta' : '') + (e.descanso ? ' desc' : ''), null, [icoDe(e.ic)]));
      if (x.rel !== 'futuro') {
        var rs = h('span', 'rs'), su = h('i', 'su'), hb = h('i', 'hb');
        if (r.sueno != null) su.style.setProperty('--p', Math.round(Math.min(1, r.sueno / 8) * 100) + '%'); else su.classList.add('nada');
        if (r.habs && r.habs.n != null) hb.style.setProperty('--p', Math.round(r.habs.n / r.habs.total * 100) + '%'); else hb.classList.add('nada');
        rs.append(su, hb); b.appendChild(rs);
      }
      var etq = [dd.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }), x.rel === 'hoy' ? 'hoy' : null,
        e ? (e.descanso ? 'descanso' : (e.hecho ? 'hecho: ' : e.falta ? 'sin hacer: ' : 'toca: ') + e.t) : null, r.recs ? r.recs + (r.recs === 1 ? ' aviso' : ' avisos') : null,
        r.sueno != null ? 'dormiste ' + J.dur(r.sueno * 60) : null, r.habs && r.habs.n != null ? 'hábitos ' + r.habs.n + ' de ' + r.habs.total : null].filter(Boolean).join(', ');
      b.setAttribute('aria-label', etq); if (x.rel === 'hoy') b.setAttribute('aria-current', 'date');
      rej.appendChild(b);
    });
    calMes.textContent = MES(fs[0]) === MES(fs[fs.length - 1]) ? MES(fs[0]) : MES(fs[0]) + ' – ' + MES(fs[fs.length - 1]);
    cal.append(cab, rej);
  }

  /* ── un día en detalle (hoja #h-dia, se crea aquí y se abre con LiosApp.abreHoja): cabecera con ‹ › para pasar de día, el resumen
        (entreno, sueño, hábitos, avisos) y la línea del día en bloques de tiempo, de levantarse a dormir. ── */
  var diaVer = null, hojaDia = null;
  function hojaDelDia() {
    if (hojaDia) return hojaDia;
    hojaDia = h('section', 'hojaf alta'); hojaDia.id = 'h-dia'; hojaDia.setAttribute('role', 'dialog'); hojaDia.setAttribute('aria-labelledby', 'h-dia-t'); hojaDia.inert = true;
    var x = boton('hoja-x', null, function () { A.cierraHoja() }, [ico('i-x')]); x.setAttribute('aria-label', 'Cerrar');   // el ✕ de las hojas (app.js lo pone solo a las de index.html)
    hojaDia.append(x, h('i', 'tirador'), h('div', 'hd-caja'));
    var ref = d.getElementById('h-rutina') || d.getElementById('velo'); (ref ? ref.parentNode : d.body).appendChild(hojaDia);
    return hojaDia;
  }
  function abreDia(dd) { diaVer = dd; pintaDia(); A.abreHoja('#h-dia') }
  W.LiosDiaVer = abreDia;
  function pintaDia() {
    var c = hojaDelDia().querySelector('.hd-caja'), ah = new Date(), x = datosDia(diaVer, ah), r = x.resumen, dd = diaVer; c.textContent = '';
    var dif = Math.round((new Date(dd.getFullYear(), dd.getMonth(), dd.getDate()) - new Date(ah.getFullYear(), ah.getMonth(), ah.getDate())) / 864e5);
    var cuando = dif === 0 ? 'hoy' : dif === 1 ? 'mañana' : dif === -1 ? 'ayer' : dif > 0 ? 'en ' + dif + ' días' : 'hace ' + -dif + ' días';
    var t = h('h3', 'hd-t', dd.getDate() + ' ' + MES(dd)); t.id = 'h-dia-t'; t.setAttribute('aria-label', dd.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));
    var ant = boton('tecla redondo hd-fl', null, function () { diaVer = masDias(diaVer, -1); pintaDia() }, [ico('i-atras')]), sig = boton('tecla redondo hd-fl sig', null, function () { diaVer = masDias(diaVer, 1); pintaDia() }, [ico('i-atras')]);
    ant.setAttribute('aria-label', 'Día anterior'); sig.setAttribute('aria-label', 'Día siguiente');
    c.append(h('div', 'hd-cab', null, [ant, h('div', 'hd-tt', null, [t, h('p', 'mono', dd.toLocaleDateString('es-ES', { weekday: 'long' }) + ' · ' + cuando + (x.finde ? ' · finde' : ''))]), sig]));
    /* resumen en fichas */
    var fi = h('div', 'hd-fichas'), ficha = function (canal, ic, n, s) { fi.appendChild(h('div', 'hd-fi ' + canal, null, [ico(ic), h('b', null, n), h('span', 'mono', s)])) }, e = r.ent;
    if (e) ficha('c-kai' + (e.hecho ? ' on' : ''), (J.ICONOS[e.ic] || J.ICONOS.libre)[0], may(e.t), e.descanso ? 'descanso' : e.hecho ? 'hecho' : e.falta ? 'sin hacer' : 'toca');
    if (r.sueno != null) ficha('c-sal on', 'i-luna', J.dur(r.sueno * 60), 'sueño');
    if (r.habs) ficha('c-hab' + (r.habs.n ? ' on' : ''), 'i-hab', r.habs.n == null ? String(r.habs.total) : r.habs.n + '/' + r.habs.total, 'hábitos');
    if (r.recs) ficha('c-age on', 'i-campana', String(r.recs), r.recs === 1 ? 'aviso' : 'avisos');
    if (fi.childNodes.length) c.appendChild(fi);
    /* la línea en bloques: altura según lo que dura (un tope para que el trabajo no ocupe la pantalla) */
    var ol = h('ol', 'dj-linea hd-linea' + (x.rel === 'pasado' ? ' ya' : ''));
    x.linea.forEach(function (it) {
      var li = h('li', 'dj-f ' + it.estado + ' ' + it.canal + ' k-' + it.k + (it.hecho ? ' hecho' : '')), chip = h('span', 'dj-chip', null, [it.k === 'rec' ? ico('i-campana') : it.k === 'nota' ? ico('i-cal') : icoDe(it.ic)]);
      li.append(h('span', 'dj-h mono', it.sinHora ? '—' : hm(it.de)), h('span', 'dj-nodo', null, [chip]));
      var su = it.k === 'despertar' ? it.s : it.k === 'dormir' ? (x.rel === 'pasado' ? '' : 'a la cama') : it.k === 'rec' ? (it.hecho ? 'hecho' : 'aviso') : it.k === 'nota' ? 'en tu agenda'
        : (it.a != null ? hm(it.de) + '–' + hm(it.a) + ' · ' + J.dur((it.a - it.de) * 60) : '') + (it.s ? (it.a != null ? ' · ' : '') + it.s : '');
      var cu = h('div', 'dj-c', null, [h('b', null, may(it.t)), su ? h('span', 's', su) : null]);
      if (it.kai) cu.appendChild(h('span', 'dj-kai', null, [h('i', 'pip'), d.createTextNode(it.kai === 'descanso' ? 'kai: descanso' : 'kai: ' + it.kai)]));
      if (it.hecho && (it.k === 'entreno' || it.k === 'act')) cu.appendChild(h('span', 'hd-ok mono', null, [ico('i-ok'), d.createTextNode('hecho')]));
      if (it.a != null) li.style.setProperty('--dur', String(Math.min(6, it.a - it.de)));
      li.appendChild(cu); ol.appendChild(li);
    });
    c.appendChild(ol);
    if (x.rel === 'hoy') c.appendChild(h('p', 'hd-nota', 'Hoy en directo, arriba en «tu día».'));
    c.appendChild(boton('tecla ancha hd-cierra', 'cerrar', function () { A.cierraHoja() }));
    c.scrollTop = 0; hojaDia.scrollTop = 0;
  }
  function dibuja() {
    var ah = new Date(), r = A.rango(ah), notas = ((A.hoy() || {}).ms || []).filter(function (x) { return x.k === 'cal' }).map(function (x) { return { h: x.h, t: x.t } });
    var l = J.linea({ bloques: bloques(), rango: r, ahora: ah, recs: A.recsHoy(), notas: notas });
    pintaCab(ah); pintaAhora(l, ah); pintaLinea(l, ah); pintaCal(ah);
  }
  dibuja(); pintaHab();
  if (!W.LiosHabitos) LiosSecciones.cargar('habitos').then(function () { pintaHab(); dibuja() }).catch(function () {});
  if (W.addEventListener) W.addEventListener('lios-garmin', function () { dibuja() });   // sueño y actividades del reloj en el calendario
  A.alCambiar(function () { var k = new Date().toDateString(); if (el.dataset.dia && el.dataset.dia !== k) { verAntes = false; pintaHab() } el.dataset.dia = k; dibuja() });

  /* ── editor de la rutina (hoja #h-rutina): eliges el día (L a D), tocas un bloque y cambias nombre, icono, horas (o lo mueves de 15 en 15),
        días o lo quitas; «añadir bloque» pone uno nuevo detrás del último de ese día. Cada cambio se guarda solo (en el móvil siempre; en la nube con red). ── */
  var diaSel = new Date().getDay(), abierto = null, lista = null, borra = null;
  function guarda(l, txt) {
    lista = J.limpia(l); pintaEditor(); dibuja();
    A.guardaRutina(lista, J.legado(lista)).then(function (r) { A.aviso((txt || 'guardado') + (r === 'nube' ? '' : ' en el móvil')) });
  }
  function abreEditor() { lista = bloques(); abierto = null; borra = null; diaSel = new Date().getDay(); pintaEditor(); A.abreHoja('#h-rutina') }
  W.LiosDiaEditor = abreEditor;
  function pintaEditor() {
    var c = d.getElementById('rut-caja'); if (!c) return; c.textContent = '';
    var finde = diaSel === 0 || diaSel === 6, tipo = finde ? 'finde' : 'laborable', hor = A.horario()[tipo], del = J.delDia(lista, diaSel);
    var dias = h('div', 'rt-dias'); dias.setAttribute('role', 'tablist'); dias.setAttribute('aria-label', 'Día de la semana');
    ORDEN.forEach(function (w) {
      var n = J.delDia(lista, w).length, b = boton('rt-d' + (w === 0 || w === 6 ? ' finde' : '') + (w === new Date().getDay() ? ' hoy' : ''), null, function () { diaSel = w; abierto = null; pintaEditor() }, [h('b', null, DL[w]), h('span', 'rt-pts', null, Array.from({ length: Math.min(5, n) }, function () { return h('i') }))]);
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(w === diaSel)); b.setAttribute('aria-label', ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][w] + ', ' + (n ? n + (n === 1 ? ' bloque' : ' bloques') : 'libre')); dias.appendChild(b);
    });
    var ul = h('ul', 'rt-lista');
    ul.appendChild(fija(tipo, 'despertar', 'sol', 'me levanto', hor.despertar));
    del.forEach(function (b) { ul.appendChild(filaB(b)) });
    if (!del.length) ul.appendChild(h('li', 'rt-libre', null, [ico('l-sparkles'), h('p', null, finde ? 'Día libre. Si quieres, añade algo; si no, nada te molesta.' : 'Sin bloques este día.')]));
    ul.appendChild(fija(tipo, 'dormir', 'luna', 'me acuesto', hor.dormir));
    var nb = boton('tecla ancha rt-nuevo', null, function () { var n = J.nuevo(lista, diaSel, 'b' + Date.now().toString(36), A.rango(new Date())); abierto = n.id; guarda(n.lista, 'bloque añadido'); setTimeout(function () { var i = d.querySelector('#rut-caja .rt-ed input'); if (i) { i.focus(); i.select() } }, 60) }, [ico('i-mas'), h('span', null, 'añadir bloque')]);
    var ok = boton('tecla ancha rt-listo', 'listo', function () { A.cierraHoja() });
    c.append(h('p', 's', 'Toca un bloque para cambiarlo. Cada bloque dice qué días va: así el miércoles puede ser distinto y el finde, libre.'), dias,
      h('p', 'rt-tipo mono', null, [h('i', 'pip'), d.createTextNode(['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][diaSel] + ' · ' + (finde ? 'fin de semana' : 'entre semana'))]), ul, nb, ok);
  }
  function fija(tipo, campo, ic, txt, v) {
    var i = h('input', 'campo hora'); i.type = 'time'; i.step = 300; i.required = true; i.value = J.hhmm(v); i.setAttribute('aria-label', txt + (tipo === 'finde' ? ' el fin de semana' : ' entre semana'));
    i.onchange = function () {
      var x = J.aHoras(i.value); if (x == null) { i.value = J.hhmm(v); return }
      A.guardaHora(tipo, campo, x).then(function () { A.aviso('guardado · ' + (tipo === 'finde' ? 'el finde' : 'entre semana')); dibuja() }).catch(function () { i.value = J.hhmm(v); A.aviso('sin red: no se ha guardado') });
    };
    return h('li', 'rt-f fija c-sal', null, [h('span', 'dj-chip', null, [ico('i-' + ic)]), h('div', 'rt-n', null, [h('b', null, txt), h('span', 'mono', tipo === 'finde' ? 'sáb y dom' : 'lun a vie')]), i]);
  }
  function filaB(b) {
    var ab = abierto === b.id, canal = (J.ICONOS[b.ic] || J.ICONOS.libre)[1], li = h('li', 'rt-f ' + canal + (ab ? ' abierto' : ''));
    var cabB = boton('rt-cab', null, function () { abierto = ab ? null : b.id; borra = null; pintaEditor() }, [h('span', 'dj-chip', null, [icoDe(b.ic)]), h('div', 'rt-n', null, [h('b', null, may(b.t)), h('span', 'mono', J.hhmm(b.de) + (b.a != null ? ' – ' + J.hhmm(b.a) : '') + (b.dias.length < 7 && b.dias.join() !== '1,2,3,4,5' ? ' · ' + b.dias.slice().sort(function (x, y) { return (x || 7) - (y || 7) }).map(function (w) { return DL[w] }).join(' ') : ''))]), ico('i-chev', 'rt-chev')]);
    cabB.setAttribute('aria-expanded', String(ab)); li.appendChild(cabB);
    if (!ab) return li;
    var ed = h('div', 'rt-ed'), nom = h('input', 'campo'); nom.type = 'text'; nom.maxLength = 40; nom.value = b.t; nom.setAttribute('aria-label', 'Nombre del bloque'); nom.autocomplete = 'off';
    nom.onchange = function () { if (nom.value.trim()) guarda(J.cambia(lista, b.id, { t: nom.value }), 'nombre cambiado'); else nom.value = b.t };
    nom.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); nom.blur() } };
    var ics = h('div', 'rt-ics'); ics.setAttribute('role', 'group'); ics.setAttribute('aria-label', 'Icono');
    Object.keys(J.ICONOS).filter(function (k) { return J.FIJOS.indexOf(k) < 0 }).forEach(function (k) { var x = boton('rt-ic ' + J.ICONOS[k][1], null, function () { guarda(J.cambia(lista, b.id, { ic: k })) }, [icoDe(k)]); x.setAttribute('aria-pressed', String(k === b.ic)); x.setAttribute('aria-label', 'icono ' + k); ics.appendChild(x) });
    var de = h('input', 'campo hora'), a = h('input', 'campo hora'); de.type = a.type = 'time'; de.step = a.step = 300; de.value = J.hhmm(b.de); a.value = b.a != null ? J.hhmm(b.a) : ''; de.required = true;
    de.setAttribute('aria-label', 'Empieza'); a.setAttribute('aria-label', 'Acaba (vacío = un momento)');
    de.onchange = function () { var x = J.aHoras(de.value); if (x == null) { de.value = J.hhmm(b.de); return } var lar = b.a != null ? b.a - b.de : null; guarda(J.cambia(lista, b.id, { de: x, a: lar != null ? Math.min(24, x + lar) : null }), 'hora cambiada') };
    a.onchange = function () { var x = J.aHoras(a.value); guarda(J.cambia(lista, b.id, { a: x }), 'hora cambiada') };
    var mv = h('div', 'rt-mueve', null, [boton('rt-m', '−15 min', function () { guarda(J.mueve(lista, b.id, -15), 'movido') }), boton('rt-m', '+15 min', function () { guarda(J.mueve(lista, b.id, 15), 'movido') })]);
    var ds = h('div', 'rt-ds'); ds.setAttribute('role', 'group'); ds.setAttribute('aria-label', 'Qué días');
    ORDEN.forEach(function (w) {
      var on = b.dias.indexOf(w) >= 0, x = boton('rt-dd' + (w === 0 || w === 6 ? ' finde' : ''), DL[w], function () {
        var nd = on ? b.dias.filter(function (y) { return y !== w }) : b.dias.concat([w]); if (!nd.length) { A.aviso('al menos un día'); return }
        if (on && w === diaSel) abierto = null; guarda(J.cambia(lista, b.id, { dias: nd }), on ? 'quitado ese día' : 'añadido ese día');
      });
      x.setAttribute('aria-pressed', String(on)); ds.appendChild(x);
    });
    var q = boton('rt-quita', borra === b.id ? '¿seguro? toca otra vez' : 'quitar bloque', function () { if (borra !== b.id) { borra = b.id; pintaEditor(); return } borra = null; abierto = null; guarda(J.quita(lista, b.id), 'bloque quitado') });
    ed.append(nom, ics, h('div', 'rt-horas', null, [h('label', null, null, [h('span', 'mono', 'empieza'), de]), h('label', null, null, [h('span', 'mono', 'acaba'), a])]), mv, h('p', 'mono rt-l', 'qué días'), ds, q);
    li.appendChild(ed); setTimeout(function () { var x = ics.querySelector('[aria-pressed=true]'); if (x) ics.scrollLeft = Math.max(0, x.offsetLeft - ics.clientWidth / 2 + x.offsetWidth / 2) }, 0); return li;
  }
} });

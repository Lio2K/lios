var LiosCuerpo = (function () {
  var CLAVE = 'lios-reloj';
  function metas() {
    var W = typeof window !== 'undefined' ? window : {}, m = (W.LiosPrivado && W.LiosPrivado.dame('metas')) || {}, v = function (x, a, b, s) { return typeof x === 'number' && x >= a && x <= b ? x : s };
    return { pasos: v(m.pasos, 500, 60000, 10000), sueno: v(m.sueno, 4, 12, 8) };
  }
  function reloj() {
    var W = typeof window !== 'undefined' ? window : {}, r = (W.LiosPrivado && W.LiosPrivado.dame('reloj')) || {}, o = function (x) { return x && typeof x === 'object' ? x : {} }, l = function (x) { return Array.isArray(x) ? x.filter(Array.isArray) : [] };
    var e = Array.isArray(r.estres) && r.estres.length === 2 ? r.estres : [34, 67], tx = o(r.textos);
    return { campos: o(r.campos), estados: o(r.estados), tipos: o(r.tipos), patrones: l(r.patrones), actividad: l(r.actividad), nivel: l(r.nivel), detalle: l(r.detalle), palabra: typeof r.palabra === 'string' && r.palabra ? r.palabra : 'energía',
      txt: function (k, s, n) { return String(typeof tx[k] === 'string' ? tx[k] : s).replace('{n}', n) },
      estres: function (n) { return n < e[0] ? 'tranquilo' : n < e[1] ? 'algo de estrés' : 'mucho estrés' } };
  }
  var mayus = function (t) { return t.charAt(0).toUpperCase() + t.slice(1) };
  var CARDIO = ['carrera', 'bici', 'cardio'];
  function clase(t, R) { var x = R.tipos[t]; if (x) return x[0]; if (t === 'fuerza' || CARDIO.indexOf(t) >= 0) return t; x = R.patrones.filter(function (p) { return new RegExp(p[0]).test(t) })[0]; return x ? x[1] : 'otra' }
  function nombre(t, R) { var x = (R || reloj()).tipos[t]; return x ? x[1] : mayus(String(t || 'actividad').replace(/_/g, ' ')) }
  var num = function (x) { return typeof x === 'number' && isFinite(x) ? x : (typeof x === 'string' && x !== '' && isFinite(+x) ? +x : null) };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var dia0 = function (s) { return new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) };
  var suma = function (s, n) { var d = dia0(s); d.setDate(d.getDate() + n); return iso(d) };
  var media = function (l) { return l.length ? l.reduce(function (a, b) { return a + b }, 0) / l.length : null };
  var desv = function (l) { var m = media(l); return l.length > 1 ? Math.sqrt(l.reduce(function (a, b) { return a + (b - m) * (b - m) }, 0) / (l.length - 1)) : 0 };
  var r1 = function (x) { return Math.round(x * 10) / 10 };

  function durac(h) { if (num(h) == null) return '–'; var m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') }
  function mmss(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
  function minutos(s) { var m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') }
  var miles = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') };
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], DC = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  function cuando(f, hoy) {
    var dd = Math.round((dia0(hoy) - dia0(f)) / 864e5), x = dia0(f);
    return dd <= 0 ? 'hoy' : dd === 1 ? 'ayer' : dd < 7 ? 'el ' + DIAS[x.getDay()] : x.getDate() + '/' + (x.getMonth() + 1);
  }

  var suyo = function (o, x, k) { return num(o[k] != null ? o[k] : x[k]) };
  function actividad(o, x, l) {
    var v = null, s = '';
    l.forEach(function (p, i) { var n = suyo(o, x, p[0]); if (n == null) return; v = (v || 0) + n * (num(p[1]) || 1); if (!s) s = i ? '' : String(p[2] || ''); if (i && n) s = n + ' ' + (p[2] || '') });
    return v == null ? null : { v: v, s: s };
  }
  function limpia(g) {
    g = g || {}; var R = reloj(), de = function (x, k) { return num(x[k] != null ? x[k] : x[R.campos[k]]) };
    var dias = (Array.isArray(g.dias) ? g.dias : []).filter(function (x) { return x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.fecha).slice(0, 10)) }).map(function (x) {
      var o = x.datos && typeof x.datos === 'object' ? x.datos : {};
      var es = R.estados[o.hrv_estado];
      return { fecha: String(x.fecha).slice(0, 10), hrv: num(x.hrv), fc: num(x.fc_reposo), pasos: num(x.pasos), estres: num(x.estres), en: de(x, 'energia'),
        enAhora: de(o, 'energia_ahora'), nivel: R.nivel.map(function (p) { return { t: String(p[0]), v: suyo(o, x, p[1]) } }),
        detalle: R.detalle.map(function (p) { return { t: String(p[0]), v: suyo(o, x, p[1]), signo: p[2] || '', s: p[3] || null } }).filter(function (y) { return y.v != null }),
        act: actividad(o, x, R.actividad), hrvSemana: num(o.hrv_semana), hrvEstado: Array.isArray(es) ? { t: String(es[0]), malo: !!es[1] } : null };
    }).sort(function (a, b) { return a.fecha.localeCompare(b.fecha) });
    var noches = (Array.isArray(g.noches) ? g.noches : []).filter(function (x) { return x && /^\d{4}-\d{2}-\d{2}/.test(String(x.noche)) && num(x.horas) != null }).map(function (x) {
      var f = x.fases && typeof x.fases === 'object' ? x.fases : {};
      return { noche: String(x.noche).slice(0, 10), horas: num(x.horas), pun: num(x.puntuacion), dormir: x.dormir || null, despertar: x.despertar || null,
        fases: { profundo: num(f.profundo), ligero: num(f.ligero), rem: num(f.rem), despierto: num(f.despierto) } };
    }).sort(function (a, b) { return a.noche.localeCompare(b.noche) });
    var acts = (Array.isArray(g.acts) ? g.acts : []).filter(function (x) { return x && x.id != null && /^\d{4}-\d{2}-\d{2}/.test(String(x.fecha)) }).map(function (x) {
      var o = x.datos && typeof x.datos === 'object' ? x.datos : {};
      return { id: String(x.id), fecha: String(x.fecha).slice(0, 10), inicio: x.inicio || null, tipo: clase(String(x.tipo || ''), R), nombre: nombre(x.tipo, R), dist: num(x.distancia_m) || 0, dur: num(x.duracion_s) || 0,
        fc: num(x.fc_media), kcal: num(o.kcal) };
    }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha) || String(b.inicio || '').localeCompare(String(a.inicio || '')) });
    return { dias: dias, noches: noches, acts: acts, t: g.t || null, limpio: true };
  }
  var deDia = function (G, f) { return G.dias.filter(function (x) { return x.fecha === f })[0] || null };
  var deNoche = function (G, f) { return G.noches.filter(function (x) { return x.noche === f })[0] || null };

  function base(lista, f, campo, n) {
    n = n || 7; var desde = suma(f, -n), l = [];
    lista.forEach(function (x) { var k = x.fecha || x.noche; if (k >= desde && k < f && num(x[campo]) != null) l.push(x[campo]) });
    return l.length >= 3 ? { m: r1(media(l)), sd: r1(desv(l)), n: l.length } : null;
  }

  var VERED = {
    apretar: { t: 'Día para apretar', s: 'Si toca entreno, ve a por más peso.', sens: 4, c: 'c-hab' },
    normal: { t: 'Entrena normal', s: 'Lo que tengas planeado, sin forzar récords.', sens: 3, c: 'c-hoy' },
    suave: { t: 'Suave hoy', s: 'Menos peso y buena técnica, o descansa.', sens: 2, c: 'c-sal' }
  };
  function listo(g, ahora) {
    var G = g && g.limpio ? g : limpia(g), hoy = iso(ahora || new Date()), ayer = suma(hoy, -1);
    var f = deDia(G, hoy) || deNoche(G, hoy) ? hoy : deDia(G, ayer) || deNoche(G, ayer) ? ayer : null;
    if (!f) return null;
    var dd = deDia(G, f), no = deNoche(G, f), sen = {};
    if (no) {
      var hs = no.horas, p = no.pun, s = hs < 5.5 ? -2 : ((p != null ? p < 60 : hs < 6.5) || hs < 6) ? -1 : ((p != null ? p >= 80 : hs >= 7.5) && hs >= 7) ? 1 : 0;
      sen.sueno = { horas: hs, pun: p, fases: no.fases, dormir: no.dormir, despertar: no.despertar, s: s,
        txt: s <= -2 || hs < 6 ? 'Dormiste solo ' + durac(hs) : s < 0 ? 'Sueño flojo: ' + durac(hs) + (p != null ? ', nota ' + p : '') : s > 0 ? 'Dormiste bien: ' + durac(hs) + (p != null ? ', nota ' + p : '') : 'Sueño correcto: ' + durac(hs) + (p != null ? ', nota ' + p : '') };
    }
    if (dd && dd.hrv != null) {
      var b = base(G.dias, f, 'hrv', 7), bm = b ? b.m : dd.hrvSemana, pct = bm ? (dd.hrv - bm) / bm : null, e = dd.hrvEstado;
      var sh = pct == null ? 0 : pct <= -0.2 ? -2 : pct <= -0.1 ? -1 : pct >= 0.05 ? 1 : 0;
      if (e && e.malo) sh = Math.min(sh, -1);
      var pp = pct == null ? null : Math.round(pct * 100);
      sen.hrv = { v: dd.hrv, base: bm || null, sd: b ? b.sd : null, pct: pp, estado: e, s: sh,
        txt: sh < 0 ? (pp != null && pp < 0 ? 'Tu HRV está un ' + Math.abs(pp) + ' % por debajo de lo normal para ti' : 'Tu HRV está baja según el reloj') : sh > 0 ? 'Tu HRV está por encima de tu media (+' + pp + ' %)' : 'HRV en tu línea' };
    }
    if (dd && dd.fc != null) {
      var bf = base(G.dias, f, 'fc', 7), dif = bf ? Math.round(dd.fc - bf.m) : null, sf = dif == null ? 0 : dif >= 8 ? -2 : dif >= 5 ? -1 : dif <= -3 ? 1 : 0;
      sen.fc = { v: dd.fc, base: bf ? bf.m : null, dif: dif, s: sf,
        txt: sf < 0 ? 'Pulso en reposo ' + dif + ' más alto de lo habitual' : sf > 0 ? 'Pulso en reposo bajo (' + dd.fc + ')' : 'Pulso en reposo normal (' + dd.fc + ')' };
    }
    if (dd && dd.en != null) {
      var se = dd.en < 35 ? -2 : dd.en < 50 ? -1 : dd.en >= 80 ? 1 : 0, R = reloj(), P = mayus(R.palabra);
      sen.en = { max: dd.en, ahora: f === hoy ? dd.enAhora : null, s: se, palabra: R.palabra, txt: se < 0 ? R.txt('baja', P + ' baja ({n})', dd.en) : se > 0 ? R.txt('alta', P + ' alta ({n})', dd.en) : R.txt('media', P + ' media ({n})', dd.en) };
    }
    var l = Object.keys(sen).map(function (k) { return sen[k] });
    if (!l.length) return null;
    var tot = l.reduce(function (a, x) { return a + x.s }, 0), peor = Math.min.apply(null, l.map(function (x) { return x.s }));
    var v = peor <= -2 || tot <= -2 ? 'suave' : tot >= 2 && peor >= 0 ? 'apretar' : 'normal';
    var orden = l.slice().sort(function (a, b) { return v === 'apretar' ? b.s - a.s : a.s - b.s });
    var razones = (v === 'suave' ? orden.filter(function (x) { return x.s < 0 }) : v === 'apretar' ? orden.filter(function (x) { return x.s > 0 }) :
      orden.filter(function (x) { return x.s < 0 }).concat(l.filter(function (x) { return x.s > 0 }))).slice(0, 2).map(function (x) { return x.txt });
    if (!razones.length) razones = [l.length >= 2 ? 'Sueño, HRV y pulso en tu línea' : l[0].txt];
    return { v: v, titulo: VERED[v].t, consejo: VERED[v].s, sens: VERED[v].sens, canal: VERED[v].c, razones: razones, sen: sen, total: tot, fecha: f, viejo: f !== hoy, n: l.length };
  }

  function tramo(G, hoy, n) {
    var r = []; for (var i = n - 1; i >= 0; i--) { var f = suma(hoy, -i); r.push({ fecha: f, dia: deDia(G, f), noche: deNoche(G, f) }) }
    return r;
  }
  function bandaHrv(G, hoy, n) {
    return tramo(G, hoy, n).map(function (x) {
      var b = base(G.dias, x.fecha, 'hrv', 7), w = b ? Math.max(b.sd, b.m * 0.04) : null;
      return { fecha: x.fecha, v: x.dia ? x.dia.hrv : null, base: b ? b.m : null, lo: b ? r1(b.m - w) : null, hi: b ? r1(b.m + w) : null };
    });
  }
  function duermesPoco(G, hoy) {
    var desde = suma(hoy, -5), l = G.noches.filter(function (x) { return x.noche > desde && x.noche <= hoy }).map(function (x) { return x.horas });
    if (l.length < 3) return null; var m = media(l);
    return m < metas().sueno ? { media: r1(m), noches: l.length } : null;
  }
  function ahora(G, hoy) { var x = deDia(G, hoy); return x && (x.enAhora != null || x.pasos != null) ? { en: x.enAhora, pasos: x.pasos, palabra: reloj().palabra } : null }

  var esCarrera = function (t) { return t === 'carrera' }, esCardio = function (t) { return CARDIO.indexOf(t) >= 0 };
  var ritmoS = function (a) { return a.dist >= 500 && a.dur > 0 ? a.dur / (a.dist / 1000) : null };
  function empareja(sesiones, acts) {
    var r = {}, usadas = {}, fz = (acts || []).filter(function (a) { return a.tipo === 'fuerza' });
    (sesiones || []).slice().sort(function (a, b) { return String(a.inicio || '').localeCompare(String(b.inicio || '')) }).forEach(function (s) {
      if (!s || !s.fecha) return;
      var t0 = s.inicio ? Date.parse(s.inicio) : NaN, mejor = null, dm = Infinity;
      fz.forEach(function (a) { if (a.fecha !== s.fecha || usadas[a.id]) return; var ta = a.inicio ? Date.parse(a.inicio) : NaN, d = isNaN(t0) || isNaN(ta) ? 1e12 : Math.abs(ta - t0); if (d < dm) { dm = d; mejor = a } });
      if (mejor) { usadas[mejor.id] = 1; r[s.id] = mejor }
    });
    return r;
  }
  function cardio(acts) {
    return (acts || []).filter(function (a) { return esCardio(a.tipo) }).map(function (a) {
      var rs = ritmoS(a);
      return { id: a.id, fecha: a.fecha, tipo: a.tipo, nombre: a.nombre, carrera: esCarrera(a.tipo), km: a.dist >= 100 ? Math.round(a.dist / 10) / 100 : null, dur: a.dur, fc: a.fc, kcal: a.kcal, ritmo: rs, ritmoTxt: rs && esCarrera(a.tipo) ? mmss(rs) + ' /km' : null };
    });
  }
  function ritmos(acts) {
    var l = (acts || []).filter(function (a) { return esCarrera(a.tipo) && ritmoS(a) }).map(function (a) { return { fecha: a.fecha, s: Math.round(ritmoS(a)), km: Math.round(a.dist / 10) / 100 } }).sort(function (a, b) { return a.fecha.localeCompare(b.fecha) });
    var ult = l.slice(-3), ant = l.slice(-6, -3), dif = ult.length && ant.length ? Math.round(media(ult.map(function (x) { return x.s })) - media(ant.map(function (x) { return x.s }))) : null;
    return { lista: l, dif: dif, txt: dif == null ? (l.length ? 'Ritmo de la última: ' + mmss(l[l.length - 1].s) + ' /km' : null) : Math.abs(dif) < 5 ? 'Ritmo estable' : dif < 0 ? mmss(-dif) + ' /km más rápido que antes' : mmss(dif) + ' /km más lento que antes' };
  }

  var LS = typeof localStorage !== 'undefined' ? localStorage : null;
  function datos() { try { var P = typeof window !== 'undefined' && window.LiosPrivado, g = P && P.reloj ? P.reloj() : LS && JSON.parse(LS.getItem(CLAVE)); return g ? limpia(g) : null } catch (e) { return null } }

  var NS = 'http://www.w3.org/2000/svg';
  function ui(d) {
    var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n };
    var sv = function (tag, at, cls) { var n = d.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, String(at[k])) }); if (cls) n.setAttribute('class', cls); return n };
    var pon = function (n, k, v) { if (n.style && n.style.setProperty) n.style.setProperty(k, v); return n };
    var FASES = [['profundo', 'profundo'], ['ligero', 'ligero'], ['rem', 'REM'], ['despierto', 'despierto']];
    function fases(f, leyenda) {
      var tot = FASES.reduce(function (a, x) { return a + (f && f[x[0]] || 0) }, 0), b = h('div', 'cu-fases');
      b.setAttribute('role', 'img');
      b.setAttribute('aria-label', tot ? FASES.map(function (x) { return x[1] + ' ' + minutos(f[x[0]] || 0) }).join(', ') : 'sin fases');
      FASES.forEach(function (x) { var v = f && f[x[0]] || 0; if (v) b.appendChild(pon(h('i', 'f-' + x[0]), '--w', (v / tot * 100).toFixed(2) + '%')) });
      if (!leyenda) return b;
      var lg = h('div', 'cu-ley'); FASES.forEach(function (x) { var v = f && f[x[0]]; if (v != null) lg.appendChild(h('span', 'f-' + x[0], null, [h('i'), h('b', null, minutos(v)), d.createTextNode(' ' + x[1])])) });
      return h('div', null, null, [b, lg]);
    }
    function linea(pts, o) {
      o = o || {}; var W = 320, H = o.alto || 96, pad = 8, vs = [];
      pts.forEach(function (p) { [p.v, p.lo, p.hi, p.base].forEach(function (x) { if (num(x) != null) vs.push(x) }) }); if (o.ref != null) vs.push(o.ref);
      var mn = vs.length ? Math.min.apply(null, vs) : 0, mx = vs.length ? Math.max.apply(null, vs) : 1; if (mx - mn < (o.min || 4)) { var c = (mx + mn) / 2; mn = c - (o.min || 4) / 2; mx = c + (o.min || 4) / 2 }
      var X = function (i) { return pts.length < 2 ? W / 2 : pad + i / (pts.length - 1) * (W - 2 * pad) }, Y = function (v) { return (pad + (1 - (v - mn) / (mx - mn)) * (H - 2 * pad)).toFixed(1) };
      var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' }, 'cu-linea' + (o.cls ? ' ' + o.cls : ''));
      var bp = pts.map(function (p, i) { return p.lo != null ? X(i).toFixed(1) + ',' + Y(p.hi) : null }), bq = pts.map(function (p, i) { return p.lo != null ? X(i).toFixed(1) + ',' + Y(p.lo) : null }).reverse();
      if (bp.filter(Boolean).length > 1) s.appendChild(sv('polygon', { points: bp.filter(Boolean).concat(bq.filter(Boolean)).join(' ') }, 'banda'));
      if (o.ref != null) s.appendChild(sv('line', { x1: 0, x2: W, y1: Y(o.ref), y2: Y(o.ref) }, 'ref'));
      var tr = [], cur = [];
      pts.forEach(function (p, i) { if (num(p.v) == null) { if (cur.length) tr.push(cur); cur = []; return } cur.push(X(i).toFixed(1) + ',' + Y(p.v)) }); if (cur.length) tr.push(cur);
      tr.forEach(function (t) { if (t.length > 1) s.appendChild(sv('polyline', { points: t.join(' ') }, 'tr')) });
      var ult = -1; pts.forEach(function (p, i) { if (num(p.v) != null) ult = i });
      pts.forEach(function (p, i) { if (num(p.v) != null) s.appendChild(sv('circle', { cx: X(i).toFixed(1), cy: Y(p.v), r: i === ult ? 4.5 : 2.2 }, i === ult ? 'pt ult' : 'pt')) });
      return s;
    }
    function tarjeta(el, r) {
      el.textContent = ''; el.hidden = !r; if (!r) return;
      el.className = 'cu-hoy ' + r.canal + ' v-' + r.v + (r.viejo ? ' viejo' : '');
      var S = r.sen, lect = h('div', 'cu-lect');
      var celda = function (et, v, un, sub, cls, extra) { return h('div', 'cu-l' + (cls ? ' ' + cls : ''), null, [h('span', 'mono', et), h('b', null, null, [d.createTextNode(v), un ? h('small', null, un) : null]), extra || null, sub ? h('span', 'cu-s', sub) : null]) };
      lect.appendChild(S.sueno ? celda('sueño', S.sueno.pun != null ? String(S.sueno.pun) : durac(S.sueno.horas), S.sueno.pun != null ? '/100' : null, S.sueno.pun != null ? durac(S.sueno.horas) : null, 's' + S.sueno.s, fases(S.sueno.fases)) : celda('sueño', '–', null, 'sin datos', 'nada'));
      lect.appendChild(S.hrv ? celda('hrv', String(Math.round(S.hrv.v)), 'ms', S.hrv.pct != null ? (S.hrv.pct > 0 ? '+' : S.hrv.pct < 0 ? '−' : '') + Math.abs(S.hrv.pct) + ' %' : 'sin media', 's' + S.hrv.s) : celda('hrv', '–', null, 'sin datos', 'nada'));
      lect.appendChild(S.fc ? celda('pulso', String(S.fc.v), 'ppm', S.fc.dif != null ? (S.fc.dif > 0 ? '+' : S.fc.dif < 0 ? '−' : '±') + Math.abs(S.fc.dif) + ' ppm' : 'en reposo', 's' + S.fc.s) : celda('pulso', '–', null, 'sin datos', 'nada'));
      var env = S.en ? (S.en.ahora != null ? S.en.ahora : S.en.max) : null, R = reloj(), rot = R.palabra;
      var bar = S.en ? pon(h('span', 'cu-en', null, [h('i')]), '--p', env + '%') : null;
      lect.appendChild(S.en ? celda(rot, String(env), null, S.en.ahora != null ? R.txt('max_hoy', 'hoy', S.en.max) : R.txt('max', 'hoy', S.en.max), 's' + S.en.s, bar) : celda(rot, '–', null, 'sin datos', 'nada'));
      el.append(h('div', 'cu-ante', null, [h('i', 'pip'), h('span', 'mono', '¿cómo estás hoy?'), h('span', 'mono d', r.viejo ? 'datos de ayer' : 'reloj · anoche')]),
        h('div', 'cu-ver', null, [h('div', null, null, [h('p', 'cu-t', r.titulo), h('p', 'cu-r', r.razones.join(' · '))])]), lect);
      el.setAttribute('aria-label', '¿Cómo estás hoy? ' + r.titulo + '. ' + r.razones.join('. ') + '. Abre salud');
    }
    return { fases: fases, linea: linea, tarjeta: tarjeta, h: h, sv: sv, pon: pon };
  }

  function salud(d, G, ahoraD, est, repinta) {
    G = G && G.limpio ? G : limpia(G);
    var U = ui(d), h = U.h, pon = U.pon, hoy = iso(ahoraD || new Date()), raiz = h('div', 'cu-salud'), M = metas(), R = reloj();
    var losa = function (cls, hijos) { return h('section', 'sal-losa cu-losa' + (cls ? ' ' + cls : ''), null, hijos) };
    var tit = function (t, dato, cls) { return h('div', 'sal-tit', null, [h('h2', null, t), dato != null ? h('span', cls || null, dato) : null]) };
    var r = listo(G, ahoraD), tr = tramo(G, hoy, 28);
    if (!G.dias.length && !G.noches.length) return null;
    if (r) {
      var lis = h('ul', 'cu-sen');
      [['sueno', 'sueño'], ['hrv', 'HRV'], ['fc', 'pulso en reposo'], ['en', R.palabra]].forEach(function (k) {
        var x = r.sen[k[0]]; if (!x) return;
        lis.appendChild(h('li', 's' + x.s, null, [h('i', 'pip'), h('span', null, x.txt)]));
      });
      raiz.appendChild(losa('cu-veredicto ' + r.canal, [tit('hoy · kai dice', r.viejo ? 'datos de ayer' : null), h('p', 'cu-t', r.titulo), h('p', 'sal-s', r.consejo), lis]));
    }
    var conDatos = tr.filter(function (x) { return x.noche || x.dia }), sel = est.dia && tr.some(function (x) { return x.fecha === est.dia }) ? est.dia : conDatos.length ? conDatos[conDatos.length - 1].fecha : hoy;
    var X = tr.filter(function (x) { return x.fecha === sel })[0];
    var barras = h('div', 'cu-dias'); barras.setAttribute('role', 'group'); barras.setAttribute('aria-label', 'Sueño de las últimas 4 semanas: toca una noche');
    tr.forEach(function (x) {
      var n = x.noche, b = h('button', 'cu-d' + (x.fecha === sel ? ' on' : '') + (n ? '' : ' vacio') + (n && n.pun != null ? (n.pun >= 80 ? ' q3' : n.pun >= 60 ? ' q2' : ' q1') : ''));
      b.type = 'button'; b.setAttribute('aria-pressed', x.fecha === sel ? 'true' : 'false');
      b.setAttribute('aria-label', cuando(x.fecha, hoy) + ': ' + (n ? durac(n.horas) + (n.pun != null ? ', nota ' + n.pun : '') : 'sin datos'));
      b.appendChild(pon(h('i'), '--h', n ? Math.max(6, Math.min(100, (n.horas - 4) / 5 * 100)).toFixed(1) + '%' : '4%'));
      b.addEventListener('click', function () { est.dia = x.fecha; repinta() });
      barras.appendChild(b);
    });
    var m7 = tr.slice(-7).filter(function (x) { return x.noche }), ms = m7.length ? media(m7.map(function (x) { return x.noche.horas })) : null;
    var eje = h('div', 'cu-eje mono', null, [h('span', null, '4 sem'), h('span', null, '- - - ' + String(M.sueno).replace('.', ',') + ' h'), h('span', null, 'hoy')]);
    raiz.appendChild(losa('cu-suenos', [tit('sueño · 4 semanas', ms != null ? 'media 7 días ' + durac(ms) : null), h('div', 'cu-dias-c', null, [pon(h('i', 'cu-meta'), '--m', ((M.sueno - 4) / 5 * 100).toFixed(0) + '%'), barras]), eje]));
    var det = h('div', 'cu-det'), n0 = X && X.noche, d0 = X && X.dia;
    var fila = function (et, v, s) { return h('div', 'cu-df', null, [h('span', 'mono', et), h('b', null, v), s ? h('span', 'cu-s', s) : null]) };
    var hora = function (t) { var x = t ? new Date(t) : null; return x && !isNaN(x) ? String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0') : null };
    if (n0) det.appendChild(h('div', 'cu-dn', null, [h('p', 'cu-dt', null, [h('b', null, durac(n0.horas)), n0.pun != null ? h('span', 'cu-nota', null, [d.createTextNode('nota '), h('b', null, String(n0.pun))]) : null,
      hora(n0.dormir) && hora(n0.despertar) ? h('span', 'cu-s', hora(n0.dormir) + ' → ' + hora(n0.despertar)) : null]), U.fases(n0.fases, true)]));
    var g = h('div', 'cu-dg');
    if (d0) {
      if (d0.hrv != null) g.appendChild(fila('hrv', Math.round(d0.hrv) + ' ms', d0.hrvEstado ? d0.hrvEstado.t : null));
      if (d0.fc != null) g.appendChild(fila('pulso', d0.fc + ' ppm', 'en reposo'));
      if (d0.pasos != null) g.appendChild(fila('pasos', miles(d0.pasos), d0.pasos >= M.pasos ? 'meta hecha' : 'meta ' + miles(M.pasos)));
      if (d0.estres != null) g.appendChild(fila('estrés', String(d0.estres), R.estres(d0.estres)));
      if (d0.en != null) g.appendChild(fila(R.palabra, (d0.nivel.length && d0.nivel[0].v != null ? d0.nivel[0].v + '–' : '') + d0.en, sel === hoy && d0.enAhora != null ? 'ahora ' + d0.enAhora : R.txt('rango', 'del día')));
      if (d0.act) g.appendChild(fila(R.txt('actividad', 'actividad'), d0.act.v + ' min', d0.act.s));
    }
    if (g.childNodes.length) det.appendChild(g);
    var acts = G.acts.filter(function (a) { return a.fecha === sel });
    acts.forEach(function (a) { det.appendChild(h('p', 'cu-act', null, [h('i', 'pip'), h('b', null, a.nombre), h('span', 'cu-s', [minutos(a.dur), a.dist >= 100 ? (Math.round(a.dist / 10) / 100 + ' km').replace('.', ',') : null, a.fc ? a.fc + ' ppm' : null, a.kcal ? a.kcal + ' kcal' : null].filter(Boolean).join(' · '))])) });
    if (!det.childNodes.length) det.appendChild(h('p', 'sal-s', 'Ese día el reloj no mandó nada.'));
    var x0 = dia0(sel);
    raiz.appendChild(losa('cu-dia', [tit(sel === hoy ? 'hoy' : DIAS[x0.getDay()] + ' ' + x0.getDate() + '/' + (x0.getMonth() + 1), /^(ayer|el )/.test(cuando(sel, hoy)) ? cuando(sel, hoy) : null), det]));
    var bh = bandaHrv(G, hoy, 28), uh = bh.filter(function (x) { return x.v != null }).pop();
    if (uh) raiz.appendChild(losa('cu-hrv', [tit('hrv · tu banda normal', Math.round(uh.v) + ' ms', 'sal-dato'), U.linea(bh, { alto: 100, min: 10 }),
      h('p', 'sal-s', uh.base != null ? (uh.v < uh.lo ? 'Por debajo de tu banda: el cuerpo pide calma.' : uh.v > uh.hi ? 'Por encima de tu banda: buena recuperación.' : 'Dentro de tu banda: todo en orden.') + ' Banda ' + Math.round(uh.lo) + '–' + Math.round(uh.hi) + ' ms.' : 'Con una semana más de datos sale tu banda.')]));
    var pf = tr.map(function (x) { return { v: x.dia ? x.dia.fc : null } }), uf = pf.filter(function (x) { return x.v != null }), bf = base(G.dias, suma(hoy, 1), 'fc', 28);
    if (uf.length) raiz.appendChild(losa('cu-fc', [tit('pulso en reposo', uf[uf.length - 1].v + ' ppm', 'sal-dato'), U.linea(pf, { alto: 80, min: 8, ref: bf ? bf.m : null, cls: 'rojo' }),
      h('p', 'sal-s', bf ? 'Tu media del mes: ' + Math.round(bf.m) + ' ppm. Si sube 5 o más de golpe, algo pesa (sueño, estrés o un catarro).' : 'Más bajo suele ser mejor forma.')]));
    var dh = deDia(G, hoy);
    if (dh && (dh.en != null || dh.estres != null)) {
      var nv = dh.nivel.length ? dh.nivel : [{ v: null }, { v: null }], niv = h('div', 'cu-nivel'); pon(niv, '--a', (nv[0].v || 0) + '%'); pon(niv, '--b', (dh.en != null ? dh.en : 0) + '%'); pon(niv, '--n', (dh.enAhora != null ? dh.enAhora : dh.en || 0) + '%');
      niv.append(h('i', 'rango'), h('i', 'ahora'));
      var bes = h('div', 'cu-eje mono', null, nv.map(function (y, i) { return h('span', null, y.v != null ? y.t + ' ' + y.v : i === 0 ? '0' : i === nv.length - 1 ? '100' : '') }));
      raiz.appendChild(losa('cu-hoy-b', [tit(R.palabra + ' y estrés · hoy', dh.enAhora != null ? 'ahora ' + dh.enAhora : null, 'sal-dato'), niv, bes,
        h('div', 'cu-dg', null, dh.detalle.map(function (y) { return fila(y.t, y.signo + y.v, y.s) }).concat(dh.estres != null ? [fila('estrés medio', String(dh.estres), R.estres(dh.estres))] : []))]));
    }
    return raiz;
  }

  function tendencia(G, manual, entrenos, hoy) {
    G = G ? (G.limpio ? G : limpia(G)) : { dias: [], noches: [], acts: [] }; manual = manual || {}; var M = metas();
    var horasDe = function (f) { var n = deNoche(G, f); return n ? n.horas : num(manual[f]) };
    var noches = []; for (var i = 6; i >= 0; i--) { var f = suma(hoy, -i); noches.push({ f: f, letra: DC[dia0(f).getDay()], h: horasDe(f), hoy: !i }) }
    var con = noches.filter(function (x) { return x.h != null }), med = con.length ? media(con.map(function (x) { return x.h })) : null;
    var ult = con.length ? con[con.length - 1] : null, nG = ult ? deNoche(G, ult.f) : null;
    var anoche = ult ? { f: ult.f, h: ult.h, hoy: ult.hoy, reloj: !!nG, dormir: nG && nG.dormir, despertar: nG && nG.despertar, dif: con.length >= 2 ? ult.h - media(con.slice(0, -1).map(function (x) { return x.h })) : null } : null;
    var ultimoDe = function (k) { for (var j = 0; j < 2; j++) { var d = deDia(G, suma(hoy, -j)); if (d && d[k] != null) return { v: d[k], f: d.fecha, hoy: !j, d: d } } return null };
    var p = ultimoDe('pasos'), fc = ultimoDe('fc'), enA = ultimoDe('enAhora'), en = enA || ultimoDe('en');
    var serieFc = []; for (var k = 6; k >= 0; k--) { var dd = deDia(G, suma(hoy, -k)); serieFc.push(dd ? dd.fc : null) }
    var fcBase = base(G.dias, hoy, 'fc', 28);
    var lunes = suma(hoy, -((dia0(hoy).getDay() + 6) % 7)), ent = {}; (entrenos || []).forEach(function (f) { ent[String(f).slice(0, 10)] = 1 }); G.acts.forEach(function (a) { ent[a.fecha] = 1 });
    var fila = function (k, et, f) { var l = []; for (var j = 0; j < 7; j++) { var x = suma(lunes, j), fut = x > hoy; l.push({ f: x, letra: DC[dia0(x).getDay()], fut: fut, hoy: x === hoy, v: fut ? null : f(x) }) } return { k: k, et: et, dias: l } };
    var lim = function (v) { return v == null ? null : Math.max(0, Math.min(1, v)) };
    var hayReloj = G.dias.length > 0 || G.noches.length > 0;
    var rej = [fila('sueno', 'sueño', function (x) { var hh = horasDe(x); return hh == null ? null : lim((hh - 4) / (M.sueno + 1 - 4)) }),
      fila('pasos', 'pasos', function (x) { var d = deDia(G, x); return d && d.pasos != null ? lim(d.pasos / M.pasos) : null }),
      fila('energia', 'energía', function (x) { var d = deDia(G, x); return d && d.en != null ? lim(d.en / 100) : null }),
      fila('entreno', 'entreno', function (x) { return ent[x] ? 1 : x < hoy ? 0 : null })];
    return { noches: noches, media: med, meta: M.sueno, anoche: anoche, reloj: hayReloj,
      pasos: p ? { v: p.v, hoy: p.hoy, meta: M.pasos } : null,
      fc: fc ? { v: fc.v, hoy: fc.hoy, serie: serieFc, base: fcBase ? fcBase.m : null } : null,
      energia: en ? { v: en.v, hoy: en.hoy, ahora: !!enA } : null, rej: rej };
  }

  return { tendencia: tendencia, metas: metas, CLAVE: CLAVE, limpia: limpia, base: base, listo: listo, tramo: tramo, bandaHrv: bandaHrv, duermesPoco: duermesPoco, ahora: ahora,
    empareja: empareja, cardio: cardio, ritmos: ritmos, nombre: nombre, esCardio: esCardio, datos: datos, ui: ui, salud: salud,
    durac: durac, mmss: mmss, minutos: minutos, miles: miles, iso: iso, suma: suma, VERED: VERED };
})();

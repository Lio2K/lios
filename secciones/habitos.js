/* LiOS · sección Hábitos (diseño v3, #2070): interruptores de palanca con LED verde y la racha de cada hábito en un contador de rodillos.
   Los hábitos los elige el dueño de una lista corta (no se inventa ninguno) y viven en este móvil (localStorage `lios-habitos`:
   { lista: [{ id, n, s, ic }], hechos: { 'AAAA-MM-DD': [id…] } }), como la caché del entreno. Sin red no pasa nada: no sube a ningún sitio.
   17/12: hábitos PROPIOS (nombre, icono, color, días, objetivo) y de LÍMITE («máx. 3 h de pantalla», «sin pantallas desde las 20:00»):
   x = { id, n, s, ic, color?, dias? [0..6, 0 = domingo; sin días = todos], tipo? 'hacer'|'limite', regla? {clase, …}, objetivo? {n, u}, propio? }.
   La regla la lee la app de Android del dueño (bloqueo real con desbloqueo de emergencia): las definiciones y lo hecho de 14 días se
   suben a lios.habitos y lios.habitos_dias (migración 20261217210000; esquema en HABITOS_REGLAS.md) con LiosHabitos.sube; lo que rellene
   el móvil (origen 'movil') vuelve con LiosHabitos.baja. Sin red ni sesión no pasa nada: todo sigue en este móvil.
   Iconos de línea de Lucide (ISC, vendor/LICENSE-lucide): los de hábitos NO van en matriz de puntos (GUSTO LiOS-V3). Prueba: node prueba_habitos.js */
var LiosHabitos = (function () {
  /* lo que se puede elegir: nombre, cuándo y su icono de Lucide (símbolo l-* de index.html) */
  var CATALOGO = [
    { id: 'agua', n: 'Beber 2 litros', s: 'todo el día', ic: 'droplet' }, { id: 'leer', n: 'Leer 20 minutos', s: 'antes de dormir', ic: 'book-open' },
    { id: 'estirar', n: 'Estirar 10 min', s: 'después de entrenar', ic: 'person-standing' }, { id: 'proteina', n: 'Proteína', s: '3 tomas', ic: 'beef' },
    { id: 'ingles', n: 'Inglés 15 min', s: 'un rato al día', ic: 'languages' }, { id: 'pantalla', n: 'Pantalla fuera', s: 'antes de dormir', ic: 'monitor-off' },
    { id: 'pasos', n: 'Caminar 8000 pasos', s: 'durante el día', ic: 'footprints' }, { id: 'respirar', n: 'Respirar 5 min', s: 'para bajar el ritmo', ic: 'brain' },
    { id: 'vitaminas', n: 'Vitaminas', s: 'con el desayuno', ic: 'pill' }, { id: 'madrugar', n: 'Levantarme a mi hora', s: 'sin posponer', ic: 'sun' }];
  /* lo que se puede elegir en el editor: iconos de Lucide que ya están en index.html y colores (sin marrón; el rojo LED es el último) */
  var ICONOS = ['droplet', 'book-open', 'person-standing', 'beef', 'languages', 'monitor-off', 'moon', 'footprints', 'pill', 'dumbbell', 'brain', 'sun', 'apple', 'coffee', 'glass-water', 'salad', 'pen-line', 'sparkles', 'bed', 'house'];
  var COLORES = { verde: '#36E39B', cian: '#3CC8FF', azul: '#5B8CFF', violeta: '#B58CFF', ambar: '#FFD23F', naranja: '#FF7A1A', rojo: '#FF2A1F' };
  var CLASES = { pantalla_max: 'tiempo máximo de pantalla', pantalla_desde: 'sin pantallas desde una hora' };
  var DC = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  var hhmm = function (t) { return typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : null };
  var horasTxt = function (m) { var h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min' };
  /* la frase pequeña bajo el nombre: la regla, el objetivo o los días */
  function subtitulo(x) {
    var r = x.regla, dias = x.dias && x.dias.length && x.dias.length < 7 ? [1, 2, 3, 4, 5, 6, 0].filter(function (k) { return x.dias.indexOf(k) >= 0 }).map(function (k) { return DC[k] }).join(' ') : '';
    var base = x.tipo === 'limite' && r ? 'límite · ' + (r.clase === 'pantalla_max' ? horasTxt(r.minutos) + ' de pantalla' : 'de ' + r.desde + ' a ' + r.hasta)
      : x.objetivo ? x.objetivo.n + (x.objetivo.u ? ' ' + x.objetivo.u : '') : (x.s || 'cada día');
    return base + (dias ? ' · ' + dias : '');
  }
  /* valida lo del editor: devuelve { x } (hábito listo) o { error } */
  function valida(f, uuid) {
    f = f || {}; var n = String(f.n == null ? '' : f.n).replace(/\s+/g, ' ').trim();
    if (n.length < 2 || n.length > 40) return { error: 'Ponle un nombre (2 a 40 letras).' };
    var x = { id: /^[a-z0-9-]{1,40}$/.test(f.id || '') ? f.id : 'p-' + String(uuid ? uuid() : Date.now().toString(36)).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12), n: n,
      ic: ICONOS.indexOf(f.ic) >= 0 ? f.ic : 'sparkles', color: COLORES[f.color] ? f.color : 'verde', propio: true, tipo: f.tipo === 'limite' ? 'limite' : 'hacer' };
    var d = Array.isArray(f.dias) ? [0, 1, 2, 3, 4, 5, 6].filter(function (k) { return f.dias.map(Number).indexOf(k) >= 0 }) : [];
    if (Array.isArray(f.dias) && !d.length) return { error: 'Elige al menos un día.' };
    if (d.length && d.length < 7) x.dias = d;
    if (x.tipo === 'limite') {
      var r = f.regla || {};
      if (r.clase === 'pantalla_max') { var m = Math.round(Number(r.minutos)); if (!(m >= 15 && m <= 960)) return { error: 'El máximo va de 15 min a 16 h.' }; x.regla = { clase: 'pantalla_max', minutos: m } }
      else if (r.clase === 'pantalla_desde') { var de = hhmm(r.desde), ha = hhmm(r.hasta || '06:00'); if (!de || !ha || de === ha) return { error: 'Pon la hora de empezar y la de acabar.' }; x.regla = { clase: 'pantalla_desde', desde: de, hasta: ha } }
      else return { error: 'Elige qué límite es.' };
      x.regla.emergencia = true;   // siempre se puede desbloquear para una emergencia (lo hace la app de Android)
    } else if (f.objetivo && f.objetivo.n !== '' && f.objetivo.n != null) {
      var on = Number(String(f.objetivo.n).replace(',', '.')); if (!(on > 0 && on <= 100000)) return { error: 'El objetivo tiene que ser un número.' };
      x.objetivo = { n: Math.round(on * 100) / 100, u: String(f.objetivo.u || '').replace(/\s+/g, ' ').trim().slice(0, 16) };
    }
    x.s = subtitulo(x);
    return { x: x };
  }
  /* crea o reescribe (mismo id) un hábito propio; nunca duplica */
  function guardaHabito(e, x) { var ya = e.lista.some(function (y) { return y.id === x.id }); return { lista: ya ? e.lista.map(function (y) { return y.id === x.id ? x : y }) : e.lista.concat([x]), hechos: e.hechos } }
  var toca = function (x, d) { return !x || !x.dias || !x.dias.length || x.dias.indexOf(d.getDay()) >= 0 };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var mas = function (d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x };
  function limpia(e) { e = e && typeof e === 'object' ? e : {}; return { lista: Array.isArray(e.lista) ? e.lista.filter(function (x) { return x && x.id }) : [], hechos: e.hechos && typeof e.hechos === 'object' ? e.hechos : {} } }
  var hecho = function (e, id, d) { return (e.hechos[iso(d)] || []).indexOf(id) >= 0 };
  /* racha: días seguidos hechos hasta hoy; si hoy aún no, cuenta hasta ayer (no se rompe a media mañana). Los días que no tocan
     (hábito de L-V, por ejemplo) ni suman ni la rompen. */
  function racha(e, id, hoy) {
    var x = e.lista.filter(function (y) { return y.id === id })[0], d = hecho(e, id, hoy) ? hoy : mas(hoy, -1), n = 0;
    for (var i = 0; i < 1000; i++) { if (hecho(e, id, d)) n++; else if (toca(x, d)) break; d = mas(d, -1) }
    return n;
  }
  /* marca o desmarca hoy; devuelve un estado nuevo (no toca el de entrada). Guarda como mucho 60 días. */
  function alterna(e, id, hoy) {
    var k = iso(hoy), h = Object.assign({}, e.hechos), l = (h[k] || []).slice(), i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id); h[k] = l;
    var corte = iso(mas(hoy, -60)); Object.keys(h).forEach(function (x) { if (x < corte) delete h[x] });
    return { lista: e.lista, hechos: h };
  }
  /* de lunes a domingo: cuántos hábitos de la lista se hicieron cada día (null = día futuro) */
  function semana(e, hoy) {
    var lunes = mas(hoy, -((hoy.getDay() + 6) % 7)), ids = e.lista.map(function (x) { return x.id }), r = [];
    for (var i = 0; i < 7; i++) { var d = mas(lunes, i); r.push(iso(d) > iso(hoy) ? null : (e.hechos[iso(d)] || []).filter(function (x) { return ids.indexOf(x) >= 0 }).length) }
    return r;
  }
  function anade(e, id) { var c = CATALOGO.filter(function (x) { return x.id === id })[0]; if (!c || e.lista.some(function (x) { return x.id === id })) return e; return { lista: e.lista.concat([Object.assign({}, c)]), hechos: e.hechos } }
  function quita(e, id) { return { lista: e.lista.filter(function (x) { return x.id !== id }), hechos: e.hechos } }
  /* ---- nube (para la app de Android): filas de lios.habitos y lios.habitos_dias. Puro: devuelve qué subir y la foto nueva ---- */
  var filaDe = function (x, activo) { return { id: x.id, nombre: x.n, icono: x.ic || null, color: COLORES[x.color] ? x.color : 'verde', dias: x.dias && x.dias.length ? x.dias : null, tipo: x.tipo === 'limite' ? 'limite' : 'hacer', regla: x.tipo === 'limite' && x.regla ? x.regla : null, objetivo: x.objetivo || null, activo: activo } };
  function pendiente(e, foto, hoy) {
    foto = foto && typeof foto === 'object' ? foto : {}; var fd = foto.defs || {}, fh = foto.dias || {}, defs = [], dias = [], nd = {}, nh = {};
    e.lista.forEach(function (x) { var f = filaDe(x, true), k = JSON.stringify(f); nd[x.id] = k; if (fd[x.id] !== k) defs.push(f) });
    Object.keys(fd).forEach(function (id) { if (!nd[id]) { var v = JSON.parse(fd[id]); if (v.activo) { v.activo = false; defs.push(v) } nd[id] = JSON.stringify(v) } });
    for (var i = 0; i < 14; i++) {
      var dd = iso(mas(hoy, -i));
      e.lista.forEach(function (x) { var k = x.id + '|' + dd, h = hecho(e, x.id, mas(hoy, -i)); if (h) nh[k] = 1; if (!!fh[k] !== h) dias.push({ habito_id: x.id, dia: dd, hecho: h, origen: 'app' }) });
    }
    return { defs: defs, dias: dias, foto: { defs: nd, dias: nh } };
  }
  /* lo que rellenó el móvil (filas {habito_id, dia, hecho}) entra en lo hecho de aquí; devuelve un estado nuevo */
  function mezclaMovil(e, filas) {
    var h = Object.assign({}, e.hechos), ids = e.lista.map(function (x) { return x.id });
    (filas || []).forEach(function (f) {
      if (!f || ids.indexOf(f.habito_id) < 0 || !/^\d{4}-\d\d-\d\d$/.test(f.dia || '')) return;
      var l = (h[f.dia] || []).filter(function (y) { return y !== f.habito_id }); if (f.hecho) l.push(f.habito_id); h[f.dia] = l;
    });
    return { lista: e.lista, hechos: h };
  }
  /* sube a la nube lo cambiado (y baja lo del móvil). sb = cliente de supabase con esquema lios; sin él no hace nada */
  var LK = 'lios-habitos', LF = 'lios-habitos-nube', subiendo = null;
  var leeLS = function (k) { try { return JSON.parse(localStorage.getItem(k)) } catch (x) { return null } }, ponLS = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (x) {} };
  function cliente() {
    var W = typeof window !== 'undefined' ? window : {}, c = W.LIOS_CONFIG || {};
    if (!c.url || !c.anonKey || !W.supabase) return null;
    return cliente.sb || (cliente.sb = W.supabase.createClient(c.url, c.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } }));
  }
  function sube(sb) {
    if (typeof window !== 'undefined' && window.LiosNativoWeb) window.LiosNativoWeb.reglas();   // app de Android: las reglas de límite al móvil (nativo.js)
    sb = sb || cliente(); if (!sb || (typeof navigator !== 'undefined' && navigator.onLine === false)) return Promise.resolve(false);
    if (subiendo) return subiendo;
    var e = limpia(leeLS(LK)), p = pendiente(e, leeLS(LF), new Date());
    if (!p.defs.length && !p.dias.length) return Promise.resolve(true);
    subiendo = Promise.resolve(p.defs.length ? sb.from('habitos').upsert(p.defs) : {}).then(function (r) {
      if (r && r.error) throw r.error;
      return p.dias.length ? sb.from('habitos_dias').upsert(p.dias, { onConflict: 'habito_id,dia' }) : {};
    }).then(function (r) { if (r && r.error) throw r.error; ponLS(LF, p.foto); return true }).catch(function () { return false }).then(function (ok) { subiendo = null; return ok });
    return subiendo;
  }
  function baja(sb) {
    sb = sb || cliente(); if (!sb) return Promise.resolve(false);
    return Promise.resolve(sb.from('habitos_dias').select('habito_id,dia,hecho').eq('origen', 'movil').gte('dia', iso(mas(new Date(), -13)))).then(function (r) {
      if (!r || r.error || !Array.isArray(r.data) || !r.data.length) return false;
      var e = mezclaMovil(limpia(leeLS(LK)), r.data); ponLS(LK, e);
      var f = leeLS(LF) || {}; f.dias = f.dias || {}; r.data.forEach(function (x) { var k = x.habito_id + '|' + x.dia; if (x.hecho) f.dias[k] = 1; else delete f.dias[k] }); ponLS(LF, f);
      return true;
    }).catch(function () { return false });
  }
  return { ICONOS: ICONOS, COLORES: COLORES, CLASES: CLASES, valida: valida, guardaHabito: guardaHabito, subtitulo: subtitulo, toca: toca, pendiente: pendiente, mezclaMovil: mezclaMovil, filaDe: filaDe, sube: sube, baja: baja,
    CATALOGO: CATALOGO, iso: iso, limpia: limpia, racha: racha, alterna: alterna, semana: semana, anade: anade, quita: quita, hecho: hecho };
})();
if (typeof module !== 'undefined') module.exports = LiosHabitos;

/* ---------- editor de hábitos (17/12): nombre, tipo (hacer / límite), regla u objetivo, icono, color y días; hoja sobre #app.
   La abre la sección Hábitos y la página «día» (midia.js). alListo() se llama al guardar o borrar. ---------- */
var LiosHabitosEditor = typeof document === 'undefined' ? null : function (x0, alListo) {
  var H = LiosHabitos, d = document, W = window, NS = 'http://www.w3.org/2000/svg', LK = 'lios-habitos', hoja = null;
  var lee = function () { try { return H.limpia(JSON.parse(localStorage.getItem(LK))) } catch (e) { return H.limpia(null) } };
  var guarda = function (e) { try { localStorage.setItem(LK, JSON.stringify(e)) } catch (x) {} H.sube() };
  var color = function (n, x) { var c = x && H.COLORES[x.color]; if (c && n.style && n.style.setProperty) n.style.setProperty('--c-hab', c); return n };
  var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n };
  var ico = function (n, cls) { var s = d.createElementNS(NS, 'svg'), u = d.createElementNS(NS, 'use'); s.setAttribute('class', 'i' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + n); s.appendChild(u); return s };
  var dibuja = function () { if (alListo) alListo() };
  function abreEditor(x) {
    x = x || {};
    var f = { id: x.id, n: x.n || '', ic: x.ic || 'sparkles', color: x.color || 'verde', dias: x.dias && x.dias.length ? x.dias.slice() : [0, 1, 2, 3, 4, 5, 6], tipo: x.tipo || 'hacer',
      regla: Object.assign({ clase: 'pantalla_max', minutos: 180, desde: '20:00', hasta: '06:00' }, x.regla || {}), objetivo: Object.assign({ n: '', u: '' }, x.objetivo || {}) };
    cierraEditor();
    var ov = h('div', 'hb-capa'); ov.setAttribute('data-seccion', 'habitos'); hoja = ov;
    var velo = h('button', 'hb-velo'); velo.type = 'button'; velo.setAttribute('aria-label', 'Cerrar sin guardar'); velo.onclick = cierraEditor; ov.appendChild(velo);
    var hj = h('div', 'hb-hoja'); hj.setAttribute('role', 'dialog'); hj.setAttribute('aria-label', x.id ? 'Editar hábito' : 'Nuevo hábito'); ov.appendChild(hj);
    (d.getElementById('app') || d.body).appendChild(ov);
    var pinta = function () {
      hj.textContent = ''; color(hj, f);
      var vista = h('div', 'hb-prev', null, [ico('l-' + f.ic, 'hb-i'), h('div', 'n', null, [h('b', null, f.n || 'Tu hábito'), h('span', 'mono', H.subtitulo(H.valida(f).x || { n: f.n, tipo: f.tipo, regla: null, s: f.tipo === 'limite' ? 'límite' : 'cada día' }))])]);
      hj.appendChild(h('div', 'hb-cab', null, [h('p', 'mono', x.id ? 'editar hábito' : 'nuevo hábito'), vista]));
      var nom = h('input', 'campo hb-nombre'); nom.type = 'text'; nom.value = f.n; nom.maxLength = 40; nom.setAttribute('placeholder', 'Nombre: «Sin móvil en la cama»'); nom.setAttribute('aria-label', 'Nombre del hábito'); nom.setAttribute('autocomplete', 'off');
      nom.oninput = function () { f.n = nom.value; vista.querySelector('b').textContent = f.n || 'Tu hábito' };
      hj.appendChild(nom);
      /* tipo */
      var seg = h('div', 'hb-seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Tipo de hábito');
      [['hacer', 'algo que hago'], ['limite', 'un límite']].forEach(function (t) { var b = h('button', f.tipo === t[0] ? 'on' : null, t[1]); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(f.tipo === t[0])); b.onclick = function () { f.tipo = t[0]; if (t[0] === 'limite' && f.ic === 'sparkles') f.ic = 'monitor-off'; pinta() }; seg.appendChild(b) });
      hj.appendChild(seg);
      if (f.tipo === 'limite') {
        var cl = h('div', 'hb-seg sub'); cl.setAttribute('role', 'radiogroup'); cl.setAttribute('aria-label', 'Qué límite');
        [['pantalla_max', 'máx. de pantalla al día'], ['pantalla_desde', 'sin pantallas desde…']].forEach(function (t) { var b = h('button', f.regla.clase === t[0] ? 'on' : null, t[1]); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(f.regla.clase === t[0])); b.onclick = function () { f.regla.clase = t[0]; pinta() }; cl.appendChild(b) });
        hj.appendChild(cl);
        if (f.regla.clase === 'pantalla_max') {
          var v = h('b', 'hb-num', null); var ponV = function () { var m = f.regla.minutos; v.textContent = (Math.floor(m / 60) ? Math.floor(m / 60) + ' h' : '') + (m % 60 ? ' ' + m % 60 + ' min' : '') };
          var menos = h('button', 'tecla', '−'), masB = h('button', 'tecla', '+'); menos.type = masB.type = 'button'; menos.setAttribute('aria-label', 'Media hora menos'); masB.setAttribute('aria-label', 'Media hora más');
          menos.onclick = function () { f.regla.minutos = Math.max(30, f.regla.minutos - 30); ponV(); pintaPrev() }; masB.onclick = function () { f.regla.minutos = Math.min(960, f.regla.minutos + 30); ponV(); pintaPrev() };
          ponV(); hj.appendChild(h('div', 'hb-paso', null, [menos, v, masB]));
        } else {
          var hora = function (k, et) { var i = h('input', 'campo hora'); i.type = 'time'; i.step = 300; i.value = f.regla[k]; i.setAttribute('aria-label', et); i.onchange = function () { f.regla[k] = i.value; pintaPrev() }; return h('label', 'hb-hora', null, [h('span', 'mono', et), i]) };
          hj.appendChild(h('div', 'hb-horas', null, [hora('desde', 'desde las'), hora('hasta', 'hasta las')]));
        }
        hj.appendChild(h('p', 'hb-nota', 'Tu móvil lo bloquea con la app de LiOS para Android. Siempre podrás desbloquear para una emergencia.'));
      } else {
        var on = h('input', 'campo hb-obj'); on.type = 'text'; on.setAttribute('inputmode', 'decimal'); on.value = f.objetivo.n; on.setAttribute('placeholder', 'objetivo (opcional)'); on.setAttribute('aria-label', 'Objetivo, número');
        var ou = h('input', 'campo hb-obj-u'); ou.type = 'text'; ou.maxLength = 16; ou.value = f.objetivo.u; ou.setAttribute('placeholder', 'litros, min…'); ou.setAttribute('aria-label', 'Objetivo, unidad');
        on.oninput = function () { f.objetivo.n = on.value; pintaPrev() }; ou.oninput = function () { f.objetivo.u = ou.value; pintaPrev() };
        hj.appendChild(h('div', 'hb-objs', null, [on, ou]));
      }
      /* icono, color y días */
      hj.appendChild(h('p', 'hb-et mono', 'icono'));
      var ics = h('div', 'hb-ics'); H.ICONOS.forEach(function (n) { var b = h('button', f.ic === n ? 'on' : null, null, [ico('l-' + n)]); b.type = 'button'; b.setAttribute('aria-label', 'Icono ' + n); b.setAttribute('aria-pressed', String(f.ic === n)); b.onclick = function () { f.ic = n; pinta() }; ics.appendChild(b) }); hj.appendChild(ics);
      hj.appendChild(h('p', 'hb-et mono', 'color'));
      var cs = h('div', 'hb-cols'); Object.keys(H.COLORES).forEach(function (c) { var b = h('button', f.color === c ? 'on' : null, null, [h('i')]); b.type = 'button'; b.setAttribute('aria-label', 'Color ' + c); b.setAttribute('aria-pressed', String(f.color === c)); if (b.style && b.style.setProperty) b.style.setProperty('--cc', H.COLORES[c]); b.onclick = function () { f.color = c; pinta() }; cs.appendChild(b) }); hj.appendChild(cs);
      hj.appendChild(h('p', 'hb-et mono', 'qué días'));
      var ds = h('div', 'hb-dias'); [1, 2, 3, 4, 5, 6, 0].forEach(function (k) { var on2 = f.dias.indexOf(k) >= 0, b = h('button', on2 ? 'on' : null, ['D', 'L', 'M', 'X', 'J', 'V', 'S'][k]); b.type = 'button'; b.setAttribute('aria-pressed', String(on2)); b.setAttribute('aria-label', ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][k]); b.onclick = function () { f.dias = on2 ? f.dias.filter(function (y) { return y !== k }) : f.dias.concat([k]); pinta() }; ds.appendChild(b) }); hj.appendChild(ds);
      var err = h('p', 'hb-err'); err.setAttribute('role', 'alert'); hj.appendChild(err);
      var ok = h('button', 'tecla prin ancha', x.id ? 'Guardar' : 'Crear hábito'); ok.type = 'button';
      ok.onclick = function () { var r = H.valida(f, function () { return W.crypto && W.crypto.randomUUID ? W.crypto.randomUUID() : String(Date.now()) }); if (r.error) { err.textContent = r.error; return } guarda(H.guardaHabito(lee(), r.x)); cierraEditor(); dibuja(); if (W.LiosApp) W.LiosApp.aviso(x.id ? 'hábito guardado' : 'hábito creado') };
      var pie = h('div', 'hb-pie', null, [x.id ? (function () { var b = h('button', 'tecla hb-borra', 'Borrar'); b.type = 'button'; b.setAttribute('aria-label', 'Borrar ' + (x.n || 'hábito')); b.onclick = function () { guarda(H.quita(lee(), x.id)); cierraEditor(); dibuja() }; return b })() : null, ok]);
      hj.appendChild(pie);
      function pintaPrev() { var r = H.valida(f); vista.querySelector('.mono').textContent = r.x ? H.subtitulo(r.x) : (f.tipo === 'limite' ? 'límite' : 'cada día') }
    };
    pinta();
  }
  function cierraEditor() { if (hoja && hoja.parentNode) hoja.parentNode.removeChild(hoja); hoja = null }
  abreEditor(x0);
};
if (typeof window !== 'undefined') window.LiosHabitosEditor = LiosHabitosEditor;

if (typeof LiosSecciones !== 'undefined') LiosSecciones.registra({ id: 'habitos', titulo: 'Hábitos', icono: 'habitos', monta: function (el) {
  var H = LiosHabitos, d = el.ownerDocument, W = window, NS = 'http://www.w3.org/2000/svg', LK = 'lios-habitos', edita = false;
  var lee = function () { try { return H.limpia(JSON.parse(localStorage.getItem(LK))) } catch (e) { return H.limpia(null) } };
  var guarda = function (e) { try { localStorage.setItem(LK, JSON.stringify(e)) } catch (x) {} H.sube() };   // y a la nube, si hay red y sesión
  var color = function (n, x) { var c = x && H.COLORES[x.color]; if (c && n.style && n.style.setProperty) n.style.setProperty('--c-hab', c); return n };   // CSSOM (CSP)
  var quieto = function () { return d.documentElement.classList.contains('quieto') };
  var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n };
  var ico = function (n, cls) { var s = d.createElementNS(NS, 'svg'), u = d.createElementNS(NS, 'use'); s.setAttribute('class', 'i' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + n); s.appendChild(u); return s };
  var led = function (cls, v, den, et) { return W.LiosLed.pon(h('span', 'led ' + cls), v, den, et) };
  var tit = function (t, dato) { return h('div', 'tit3', null, [h('i', 'pip'), h('span', 'mono', t), dato ? h('span', 'mono d', dato) : null]) };
  /* contador de rodillos: 3 cifras, cada una una tira 0–9 que rueda con muelle (transform por CSSOM) */
  function odo(n) {
    var o = h('span', 'odo'); o.setAttribute('role', 'img');
    for (var i = 0; i < 3; i++) { var t = h('span', 'tira'); for (var k = 0; k < 10; k++) t.appendChild(h('b', null, String(k))); o.appendChild(h('span', 'rod', null, [t])) }
    pon(o, n, true); return o;
  }
  function pon(o, n, ya) {
    var s = String(Math.min(999, n)).padStart(3, '0'); o.setAttribute('aria-label', 'racha de ' + n + (n === 1 ? ' día' : ' días'));
    [].forEach.call(o.querySelectorAll('.tira'), function (t, i) { if (ya && !quieto()) { t.style.transition = 'none'; t.style.transform = 'translateY(0)'; t.getBoundingClientRect(); t.style.transition = '' } t.style.transform = 'translateY(' + (-+s[i] * 10) + '%)' });
  }
  function dibuja() {
    var e = lee(), hoy = new Date(), hoyL = e.hechos[H.iso(hoy)] || [], n = e.lista.filter(function (x) { return hoyL.indexOf(x.id) >= 0 }).length, tot = e.lista.length;
    var rachas = e.lista.map(function (x) { return H.racha(e, x.id, hoy) }), media = tot ? Math.round(rachas.reduce(function (a, b) { return a + b }, 0) / tot) : 0;
    var sub = d.getElementById('hab-sub'); if (sub) { sub.textContent = ''; sub.appendChild(h('b', null, 'hoy')); sub.appendChild(d.createTextNode(tot ? 'racha media ' + media : 'elige los tuyos')) }
    el.textContent = '';
    if (tot) {
      var bar = h('div', 'hb-bar'); for (var i = 0; i < tot; i++) bar.appendChild(h('i', i < n ? 'on' : null));
      el.appendChild(h('div', 'hb-res', null, [led('brilla', String(n), String(tot), n + ' de ' + tot + ' hoy'), bar]));
      var ul = h('ul', 'habs');
      e.lista.forEach(function (x, k) {
        var on = hoyL.indexOf(x.id) >= 0, sw = h('button', 'sw', null, [h('span', 'riel'), h('span', 'pal'), h('i')]), o = odo(rachas[k]);
        sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(on)); sw.setAttribute('aria-label', x.n);
        var fila = color(h('li', 'hab' + (on ? ' on' : '') + (x.tipo === 'limite' ? ' limite' : '') + (edita ? ' ed' : ''), null, [ico('l-' + x.ic, 'hb-i'), h('div', 'n', null, [h('b', null, x.n), h('span', 'mono', x.propio ? H.subtitulo(x) : x.s)]), edita ? null : o, edita ? null : sw]), x);
        if (edita) {
          var lp = h('button', 'tecla quita3', null, [ico('i-lapiz')]); lp.type = 'button'; lp.setAttribute('aria-label', 'Editar ' + x.n); lp.onclick = function () { abreEditor(x) }; fila.appendChild(lp);
          var q = h('button', 'tecla quita3', null, [ico('i-x')]); q.type = 'button'; q.setAttribute('aria-label', 'Quitar ' + x.n); q.onclick = function () { guarda(H.quita(lee(), x.id)); dibuja() }; fila.appendChild(q);
        }
        sw.onclick = function () {
          var e2 = H.alterna(lee(), x.id, new Date()), ya = H.hecho(e2, x.id, new Date()); guarda(e2);
          sw.setAttribute('aria-checked', String(ya)); fila.classList.toggle('on', ya); pon(o, H.racha(e2, x.id, new Date()));
          if (navigator.vibrate && !quieto()) navigator.vibrate(ya ? 12 : 6);
          if (ya && W.LiosSonido) W.LiosSonido.toca('habito');
          var hl = e2.hechos[H.iso(new Date())] || [], m = e2.lista.filter(function (y) { return hl.indexOf(y.id) >= 0 }).length;
          W.LiosLed.pon(el.querySelector('.hb-res .led'), String(m), String(e2.lista.length), m + ' de ' + e2.lista.length + ' hoy');
          [].forEach.call(el.querySelectorAll('.hb-bar i'), function (b, j) { b.classList.toggle('on', j < m) });
          semanaEn(el.querySelector('.hb-sem'), e2);
          if (ya && m === e2.lista.length && W.LiosApp) W.LiosApp.aviso('día completo · ' + m + ' de ' + m);
        };
        ul.appendChild(fila);
      });
      el.appendChild(ul);
      var s = h('section', 'placa hb-sem'); semanaEn(s, e); el.appendChild(s);
    } else el.appendChild(h('div', 'hb-vacio', null, [h('p', 'dice', 'Elige tus hábitos.'), h('p', 'mono', 'un toque enciende cada uno, cada día')]));
    if (edita || !tot) {
      var cr = h('button', 'tecla ancha hb-crea', null, [ico('i-mas'), h('span', null, 'Crear un hábito a tu medida')]); cr.type = 'button'; cr.onclick = function () { abreEditor(null) };
      el.appendChild(cr);
      var resto = H.CATALOGO.filter(function (c) { return !e.lista.some(function (x) { return x.id === c.id }) }), ul2 = h('ul', 'habs cat');
      if (resto.length) el.appendChild(tit(tot ? 'añadir' : 'para empezar', resto.length + ' de ' + H.CATALOGO.length));
      resto.forEach(function (c) { var b = h('button', 'hab nuevo', null, [ico('l-' + c.ic, 'hb-i'), h('div', 'n', null, [h('b', null, c.n), h('span', 'mono', c.s)]), h('span', 'tecla mas3', null, [ico('i-mas')])]); b.type = 'button'; b.setAttribute('aria-label', 'Añadir ' + c.n); b.onclick = function () { guarda(H.anade(lee(), c.id)); dibuja() }; ul2.appendChild(h('li', null, null, [b])) });
      el.appendChild(ul2);
    }
    if (tot) { var ed = h('button', 'tecla ancha hb-edita' + (edita ? ' prin' : ''), edita ? 'listo' : 'editar hábitos'); ed.type = 'button'; ed.onclick = function () { edita = !edita; dibuja() }; el.appendChild(ed) }
  }
  /* editor (17/12): LiosHabitosEditor, abajo; también lo abre la página «día» */
  function abreEditor(x) { W.LiosHabitosEditor(x, dibuja) }
  /* esta semana: 7 días × un LED por hábito hecho */
  function semanaEn(s, e) {
    if (!s) return; var hoy = new Date(), r = H.semana(e, hoy), DC = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], hi = (hoy.getDay() + 6) % 7, tot = e.lista.length;
    s.textContent = ''; s.appendChild(tit('esta semana', tot + (tot === 1 ? ' hábito' : ' hábitos') + ' por día'));
    var g = h('div', 'mhab'); r.forEach(function (n, i) { var c = h('div', i === hi ? 'hoy' : null, null, [h('span', 'mono', DC[i])]); for (var k = 0; k < tot; k++) c.appendChild(h('i', n != null && k < n ? 'on' : null)); c.setAttribute('aria-label', DC[i] + ': ' + (n == null ? 'aún no' : n + ' de ' + tot)); g.appendChild(c) });
    s.appendChild(g);
  }
  dibuja();
  H.baja().then(function (c) { if (c && !d.querySelector('.hb-capa')) dibuja() }); H.sube();   // lo que rellenó el móvil (límites) y lo pendiente de subir
  W.addEventListener('lios-hoy', function () { var k = H.iso(new Date()); if (el.dataset.dia !== k) { el.dataset.dia = k; dibuja() } });
} });

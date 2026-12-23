var LiosPanel = (function () {
  'use strict';
  var MAX = 120, VIVO_MIN = 10, CACHE = 'lios-panel';
  var W = typeof window !== 'undefined' ? window : {}, sb = null, caja = null, reloj = null, desliz = 0, ult = null, guardando = false;
  function suya() {
    var p = (W.LiosPrivado && W.LiosPrivado.dame('panel')) || {}, o = function (x) { return x && typeof x === 'object' ? x : {} }, t = function (x, s) { return typeof x === 'string' ? x : s };
    return { nombre: t(p.nombre, 'panel'), titulo: t(p.titulo, 'el mensaje de tu panel'), rotulo: t(p.rotulo, ''), aviso: t(p.aviso, ''), nota: t(quieto ? p.nota_quieto : p.nota, ''), filas: Array.isArray(p.filas) && p.filas.length ? p.filas.map(String) : ['{texto}'],
      ancho: p.ancho > 0 && p.ancho <= 200 ? p.ancho : 0, hueco: +p.hueco || 0, cada: +p.cada || 0, vacio: t(p.vacio, '…'), simbolo: p.simbolo ? o(p.simbolo) : null, letras: Array.isArray(p.letras) ? p.letras : [], estilo: o(p.estilo) };
  }

  function traduce(t) { t = String(t == null ? '' : t); suya().letras.forEach(function (x) { try { t = t.replace(new RegExp(x[0], 'gu'), x[1]) } catch (e) {} }); return t }
  function cuenta(t) { return Array.from(String(t || '')).length }
  function limpia(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim() }
  function valido(t) { return cuenta(limpia(t)) <= MAX }
  function cambia(t) { return traduce(t) !== String(t || '') }
  function fila(txt, paso) {
    txt = String(txt || ''); var P = suya(), n = txt.length, L = n + P.hueco, b = '';
    if (!P.ancho) return txt;
    if (n <= P.ancho) return (txt + ' '.repeat(P.ancho)).slice(0, P.ancho);
    for (var i = 0; i < P.ancho; i++) { var k = ((paso | 0) + i) % L; b += k < n ? txt[k] : ' ' }
    return b;
  }
  function pantalla(texto, paso) {
    var m = traduce(limpia(texto)), P = suya(), vuelta = 0;
    var filas = P.filas.map(function (f) { var t = f.replace('{texto}', function () { return m || P.vacio }); if (P.ancho && P.cada && t.length > P.ancho) vuelta = Math.max(vuelta, t.length + P.hueco); return fila(t, paso) });
    return { filas: filas, vuelta: vuelta };
  }
  function haceCuanto(fecha, ahora) {
    var d = new Date(fecha); if (!fecha || isNaN(d)) return null;
    var min = Math.floor(((ahora || new Date()) - d) / 60000);
    if (min < 1) return 'ahora mismo';
    if (min < 60) return 'hace ' + min + ' min';
    var h = Math.floor(min / 60); if (h < 24) return 'hace ' + h + ' h';
    var dd = Math.floor(h / 24); return 'hace ' + dd + (dd === 1 ? ' día' : ' días');
  }
  function estado(claves, ahora) {
    ahora = ahora || new Date();
    var u = (Array.isArray(claves) ? claves : []).filter(function (k) { return k && !k.revocada && k.ultimo_uso && !isNaN(new Date(k.ultimo_uso)) })
      .sort(function (a, b) { return new Date(b.ultimo_uso) - new Date(a.ultimo_uso) })[0];
    if (!u) return { ok: false, texto: Array.isArray(claves) && claves.length ? 'el panel aún no se ha conectado' : 'sin datos del panel' };
    var hc = haceCuanto(u.ultimo_uso, ahora), vivo = ahora - new Date(u.ultimo_uso) <= VIVO_MIN * 60000;
    return { ok: vivo, texto: vivo ? (hc === 'ahora mismo' ? 'conectado ahora mismo' : 'conectado ' + hc) : 'sin conexión desde ' + hc };
  }
  function hora(fecha, ahora) {
    var d = new Date(fecha); if (!fecha || isNaN(d)) return '';
    ahora = ahora || new Date();
    var hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (d.toDateString() === ahora.toDateString()) return 'hoy a las ' + hm;
    var ay = new Date(ahora); ay.setDate(ay.getDate() - 1);
    if (d.toDateString() === ay.toDateString()) return 'ayer a las ' + hm;
    return d.getDate() + '/' + (d.getMonth() + 1) + ' a las ' + hm;
  }

  function cliente() {
    if (sb || !W.supabase) return sb;
    var cfg = W.LIOS_CONFIG || {};
    if (cfg.url && cfg.anonKey) sb = W.supabase.createClient(cfg.url, cfg.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } });
    return sb;
  }
  function leeCache() { try { var v = JSON.parse(W.localStorage.getItem(CACHE)); return v && typeof v === 'object' ? v : null } catch (e) { return null } }
  function ponCache(v) { try { W.localStorage.setItem(CACHE, JSON.stringify(v)) } catch (e) {} }
  function trae(api) {
    if (!api) return Promise.resolve(leeCache());
    var m = Promise.resolve(api.from('panel_mensaje').select('texto,actualizado').eq('id', 1).maybeSingle()).then(function (r) { return r && !r.error ? r.data || null : undefined }, function () { return undefined });
    var k = Promise.resolve(api.from('panel_claves').select('nombre,ultimo_uso,revocada')).then(function (r) { return r && !r.error && Array.isArray(r.data) ? r.data : undefined }, function () { return undefined });
    return Promise.all([m, k]).then(function (x) {
      var c = leeCache() || {}, v = { mensaje: x[0] === undefined ? c.mensaje || null : x[0], claves: x[1] === undefined ? c.claves || null : x[1], visto: new Date().toISOString() };
      ponCache(v); return v;
    });
  }
  function guarda(api, texto) {
    var t = limpia(texto);
    if (!valido(t)) return Promise.resolve({ ok: false, error: 'Máximo ' + MAX + ' caracteres.' });
    if (!api) return Promise.resolve({ ok: false, error: 'Sin conexión con la nube.' });
    return Promise.resolve(api.from('panel_mensaje').upsert({ id: 1, texto: t }, { onConflict: 'id' }).select('texto,actualizado').maybeSingle()).then(function (r) {
      if (!r || r.error) return { ok: false, error: r && r.error && r.error.code ? 'La nube no lo aceptó. ¿Has entrado en LiOS?' : 'Sin red: no se ha guardado.' };
      var m = r.data || { texto: t, actualizado: new Date().toISOString() }, c = leeCache() || {};
      c.mensaje = m; ponCache(c); return { ok: true, mensaje: m };
    }, function () { return { ok: false, error: 'Sin red: no se ha guardado.' } });
  }

  function el(t, c, txt) { var e = W.document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e }
  function cab(pip, txt, der) { var p = el('div', 'kph'); p.append(el('i', 'pip' + pip), el('span', 'mono', txt)); if (der != null) p.append(el('span', 'mono d', der)); return p }
  var viste = function (n, e) { Object.keys(e || {}).forEach(function (k) { n.style.setProperty(k, String(e[k])) }); return n };
  function pintaFila(txt, y, P) {
    var f = viste(el('div', 'pn-fila'), P.estilo.fila), S = P.simbolo;
    if (!P.estilo.letra) { f.textContent = txt; return f }
    Array.from(txt).forEach(function (ch, x) { var c = viste(el('span', null, ch), P.estilo.letra); if (S && S.fila === y && S.col === x) { c.textContent = S.t; viste(c, S.estilo) } f.append(c) });
    return f;
  }
  var visor = null, ta = null, n = null, aviso = null, boton = null, msg = null, est = null, cuando = null, quieto = false;
  function pintaVisor() {
    if (!visor) return;
    var p = pantalla(ta ? ta.value : '', quieto ? 0 : desliz);
    var P = suya(); visor.textContent = ''; viste(visor, P.estilo.caja); p.filas.forEach(function (t, y) { visor.append(pintaFila(t, y, P)) });
    visor.setAttribute('aria-label', 'Vista previa: ' + P.filas.map(function (f) { return f.replace('{texto}', function () { return traduce(limpia(ta ? ta.value : '')) || P.vacio }).trim() }).join(' '));
    return p;
  }
  function tic() {
    if (!caja || !caja.isConnected) { W.clearInterval(reloj); reloj = null; return }
    if (W.document.hidden || quieto) return;
    var p = pantalla(ta.value, desliz);
    if (!p.vuelta) { desliz = 0; return }
    desliz = (desliz + 1) % p.vuelta; pintaVisor();
  }
  function alCambiar() {
    var c = cuenta(ta.value), sobra = c > MAX;
    n.textContent = c + '/' + MAX; n.classList.toggle('pasa', sobra); n.classList.toggle('casi', !sobra && c > MAX - 20);
    aviso.classList.toggle('ojo', cambia(ta.value));
    boton.disabled = sobra || guardando || limpia(ta.value) === limpia(ult && ult.mensaje ? ult.mensaje.texto : '');
    desliz = 0; pintaVisor();
  }
  function pintaDatos() {
    var v = ult || {}, e = estado(v.claves, new Date());
    est.textContent = ''; est.append(cab(e.ok ? ' verde' : ' rojo', suya().nombre, e.texto));
    cuando.textContent = v.mensaje && v.mensaje.actualizado ? 'Última actualización: ' + hora(v.mensaje.actualizado, new Date()) + ' (' + haceCuanto(v.mensaje.actualizado, new Date()) + ').' : 'Aún no se sabe cuándo se cambió.';
  }
  function dibuja() {
    caja.textContent = '';
    est = el('section', 'kpanel pn-est'); caja.append(est);
    var pe = el('section', 'kpanel pn-ed');
    pe.append(cab(' rojo', suya().titulo));
    ta = el('textarea', 'pn-txt'); ta.rows = 3; ta.maxLength = MAX * 2; ta.placeholder = 'Escribe el mensaje…'; ta.setAttribute('aria-label', 'mensaje del panel');
    ta.value = ult && ult.mensaje ? ult.mensaje.texto || '' : '';
    n = el('span', 'mono pn-n'); n.setAttribute('aria-live', 'polite');
    boton = el('button', 'pn-ir', 'guardar'); boton.type = 'button';
    aviso = el('p', 's pn-aviso', suya().aviso);
    msg = el('p', 's pn-msg'); msg.setAttribute('role', 'status');
    var fila2 = el('div', 'pn-filab'); fila2.append(n, boton);
    pe.append(ta, fila2, aviso, msg);
    caja.append(pe);
    var pv = el('section', 'kpanel pn-prev');
    pv.append(cab(' blanco', 'así se verá', suya().rotulo));
    visor = el('div', 'pn-visor'); visor.setAttribute('role', 'img');
    pv.append(visor); if (suya().nota) pv.append(el('p', 's pn-nota', suya().nota));
    cuando = el('p', 's pn-cuando'); pv.append(cuando);
    caja.append(pv);
    ta.oninput = function () { msg.textContent = ''; msg.className = 's pn-msg'; alCambiar() };
    boton.onclick = function () {
      if (guardando || boton.disabled) return;
      guardando = true; boton.disabled = true; msg.textContent = 'Guardando…'; msg.className = 's pn-msg';
      guarda(cliente(), ta.value).then(function (r) {
        guardando = false;
        if (r.ok) { ult = ult || {}; ult.mensaje = r.mensaje; ta.value = r.mensaje.texto; msg.textContent = 'Guardado. El panel lo enseña en un momento.'; msg.className = 's pn-msg bien' }
        else { msg.textContent = r.error; msg.className = 's pn-msg mal' }
        alCambiar(); pintaDatos();
      });
    };
    alCambiar(); pintaDatos();
  }
  function monta(c) {
    caja = el('div', 'pn-cuerpo'); c.appendChild(caja);
    quieto = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);
    ult = leeCache(); dibuja();
    var tr = trae(cliente()); if (W.LiosCarga) W.LiosCarga.con('panel', tr).catch(function () {});
    tr.then(function (v) { if (!v) return; var antes = ult; ult = v; if (!ta || limpia(ta.value) === limpia(antes && antes.mensaje ? antes.mensaje.texto : '')) dibuja(); else pintaDatos() });
    if (!reloj && suya().cada >= 100) reloj = W.setInterval(tic, suya().cada);
    W.setInterval(function () { if (caja && caja.isConnected && !W.document.hidden) trae(cliente()).then(function (v) { if (v) { ult = ult || {}; ult.claves = v.claves; pintaDatos() } }) }, 60000);
  }

  return { MAX: MAX, traduce: traduce, cuenta: cuenta, limpia: limpia, valido: valido, cambia: cambia, fila: fila, pantalla: pantalla, haceCuanto: haceCuanto, estado: estado, hora: hora,
    trae: trae, guarda: guarda, monta: monta, _usa: function (w) { W = w; sb = null } };
})();
if (typeof LiosSecciones !== 'undefined') LiosSecciones.registra({ id: 'panel', titulo: 'Panel', icono: 'corona', monta: LiosPanel.monta });

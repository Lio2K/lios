/* LiOS · Garmin en ajustes: vincular la cuenta desde el móvil sin que el PC sea alcanzable (sin VPN).
   El PC (sync/garmin.py) publica una llave pública RSA en lios.garmin_vinculo; aquí se cifra {email, password, t}
   (RSA-OAEP-SHA256 envuelve una clave AES-GCM-256; 'g1.<kid>.<clave>.<iv>.<ct>', AAD 'lios-garmin|g1|<kid>|<tipo>|<id>')
   y se deja SOLO el cifrado en lios.garmin_peticion. El PC la borra al leerla, entra en Garmin y guarda solo tokens.
   La contraseña no se guarda en este móvil ni sale en claro; el campo se vacía al mandar.
   Uso: LiosGarmin.pinta(caja) al abrir ajustes. Prueba del cifrado: sync/test_garmin.py (node ↔ Python). */
var LiosGarmin = (function () {
  var W = typeof window !== 'undefined' ? window : {};
  var b64u = function (b) { var s = '', u = new Uint8Array(b); for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
  var deB64 = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0) }) };

  /* cifra para el PC. c = crypto (WebCrypto); obj lleva sus datos y aquí se le añade t (ms) para que caduque a los 15 min. */
  async function cifrar(spki, kid, tipo, id, obj, c) {
    c = c || W.crypto || globalThis.crypto; var s = c.subtle, te = new TextEncoder();
    var pub = await s.importKey('spki', deB64(spki), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    var k = await s.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    var wk = await s.encrypt({ name: 'RSA-OAEP' }, pub, await s.exportKey('raw', k));
    var iv = c.getRandomValues(new Uint8Array(12));
    var ct = await s.encrypt({ name: 'AES-GCM', iv: iv, additionalData: te.encode('lios-garmin|g1|' + kid + '|' + tipo + '|' + id) }, k,
      te.encode(JSON.stringify(Object.assign({}, obj, { t: Date.now() }))));
    return ['g1', kid, b64u(wk), b64u(iv), b64u(ct)].join('.')
  }

  var sb = null;
  function cliente() {
    var cfg = W.LIOS_CONFIG || {};
    if (!sb && cfg.url && cfg.anonKey && W.supabase) sb = W.supabase.createClient(cfg.url, cfg.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } });
    return sb
  }
  async function estado() {
    var c = cliente(); if (!c) return { sin: 'sin conexión' };
    var r = await Promise.all([c.from('garmin_vinculo').select('estado,error,clave_publica,clave_id,ultima_sync').eq('id', 1).maybeSingle(),
      c.from('garmin_peticion').select('id,tipo').limit(5)]);
    if (r[0].error) return { sin: 'Garmin aún no está listo en el servidor.' };
    return { v: r[0].data, pend: (r[1].data || []).map(function (p) { return p.tipo }) }
  }
  async function pide(tipo, v, datos) {
    var id = crypto.randomUUID(), fila = { id: id, tipo: tipo };
    if (datos) fila.cifrado = await cifrar(v.clave_publica, v.clave_id, tipo, id, datos);
    var r = await cliente().from('garmin_peticion').insert(fila); if (r.error) throw r.error
  }

  var d = typeof document !== 'undefined' ? document : null, reloj = null, caja = null, pidiendo = false, ultimo = null;
  var el = function (t, cls, txt) { var e = d.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
  var boton = function (txt, prin) { var b = el('button', 'tecla ancha' + (prin ? ' prin c-hoy' : ''), txt); b.type = 'button'; return b };
  var cuando = function (iso) { var x = new Date(iso); return x.toLocaleString('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/[.,]/g, '').toLowerCase() };
  var visible = function () { return caja && caja.isConnected && caja.closest('.hojaf.si') };

  function formulario(v) {
    var f = el('form', 'g-form'); f.autocomplete = 'off';
    var c = el('input', 'campo'); c.type = 'email'; c.placeholder = 'correo de Garmin'; c.autocomplete = 'off'; c.required = true; c.setAttribute('aria-label', 'Correo de Garmin');
    var p = el('input', 'campo'); p.type = 'password'; p.placeholder = 'contraseña de Garmin'; p.autocomplete = 'off'; p.required = true; p.setAttribute('aria-label', 'Contraseña de Garmin');
    var ok = boton('vincular', true); ok.type = 'submit';
    var no = boton('cancelar'); no.onclick = function () { pinta(caja) };
    f.append(c, p, ok, no);
    f.onsubmit = async function (e) {
      e.preventDefault(); if (pidiendo) return; pidiendo = true; ok.disabled = true;
      var datos = { email: c.value.trim(), password: p.value }; p.value = '';
      try { await pide('login', v, datos); datos = null; pinta(caja) }
      catch (x) { datos = null; ok.disabled = false; nota('No se pudo mandar. ¿Tienes red?') }
      finally { pidiendo = false }
    };
    return f
  }
  function codigo(v) {
    var f = el('form', 'g-form'); f.autocomplete = 'off';
    var c = el('input', 'campo'); c.inputMode = 'numeric'; c.autocomplete = 'one-time-code'; c.placeholder = 'código'; c.required = true; c.setAttribute('aria-label', 'Código de Garmin');
    var ok = boton('mandar código', true); ok.type = 'submit'; f.append(c, ok);
    f.onsubmit = async function (e) {
      e.preventDefault(); if (pidiendo) return; pidiendo = true; ok.disabled = true;
      var x = c.value.replace(/\D/g, ''); c.value = '';
      try { await pide('mfa', v, { codigo: x }); pinta(caja) } catch (er) { ok.disabled = false; nota('No se pudo mandar. ¿Tienes red?') } finally { pidiendo = false }
    };
    return f
  }
  function nota(t) { var n = caja && caja.querySelector('.g-nota'); if (n) n.textContent = t }

  /* pinta el bloque en `caja` y, mientras algo está en marcha y la hoja sigue abierta, se mira cada 4 s */
  async function pinta(c) {
    caja = c; if (!caja || !d) return;
    clearTimeout(reloj);
    var e = await estado().catch(function () { return { sin: 'Sin red: no sé cómo está Garmin.' } });
    var firma = JSON.stringify(e); if (firma === ultimo && caja.firstChild && caja.querySelector('form')) return sigue(e);
    ultimo = firma;
    caja.textContent = '';
    var tit = el('div', 'g-tit'); tit.append(el('span', 'g-logo', 'garmin'));
    var txt = el('p', 'g-txt'), n = el('p', 'g-nota'); n.setAttribute('role', 'status');
    caja.append(tit, txt);
    var v = e.v, st = v && v.estado, pend = e.pend || [];
    if (e.sin) { txt.textContent = e.sin }
    else if (!v || !v.clave_publica) { txt.textContent = 'El PC aún no ha preparado el vínculo. Tiene que estar encendido.' }
    else if (pend.indexOf('login') >= 0 || pend.indexOf('mfa') >= 0 || st === 'vinculando') { tit.append(el('span', 'g-pil g-va', 'vinculando…')); txt.textContent = 'El PC lo recoge en menos de un minuto (tiene que estar encendido).' }
    else if (pend.indexOf('desvincular') >= 0) { tit.append(el('span', 'g-pil g-va', 'desvinculando…')); txt.textContent = 'El PC borra el acceso en menos de un minuto.' }
    else if (st === 'pide_codigo') { tit.append(el('span', 'g-pil g-va', 'falta el código')); txt.textContent = 'Garmin te ha mandado un código (correo o app). Escríbelo aquí:'; caja.append(codigo(v)) }
    else if (st === 'vinculado') {
      tit.append(el('span', 'g-pil g-si', 'vinculado'));
      txt.textContent = v.ultima_sync ? 'Última sincronización: ' + cuando(v.ultima_sync) + '. Se pone al día cada 30 min con el PC encendido.' : 'Trayendo tus datos (la primera vez, los últimos 60 días)…';
      if (v.error) caja.append(el('p', 'g-err', v.error));
      var q = boton('desvincular'), seguro = false;
      q.onclick = async function () { if (!seguro) { seguro = true; q.textContent = '¿seguro? toca otra vez'; return } q.disabled = true; try { await pide('desvincular', v); pinta(caja) } catch (x) { q.disabled = false; nota('No se pudo mandar. ¿Tienes red?') } };
      caja.append(q)
    } else {
      tit.append(el('span', 'g-pil', 'sin vincular'));
      txt.textContent = 'Tu sueño, pulso, pasos y carreras del reloj, para Kai. La contraseña va cifrada al PC y no se guarda: solo el acceso.';
      if (st === 'error' && v.error) caja.append(el('p', 'g-err', v.error));
      var b = boton('vincular garmin', true); b.onclick = function () { b.replaceWith(formulario(v)) }; caja.append(b)
    }
    caja.append(n); sigue(e)
  }
  function sigue(e) {
    var v = e.v || {}, p = e.pend || [];
    if (p.length || v.estado === 'vinculando' || v.estado === 'pide_codigo') reloj = setTimeout(function () { if (visible()) pinta(caja) }, 4000)
  }

  return { cifrar: cifrar, pinta: pinta }
})();
if (typeof module !== 'undefined') module.exports = LiosGarmin;

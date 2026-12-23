var LiosReloj = (function () {
  var W = typeof window !== 'undefined' ? window : {}, M = null;
  var priv = function () { return (W.LiosPrivado && W.LiosPrivado.dame('reloj')) || {} };
  var nombre = function () { var n = priv().nombre; return typeof n === 'string' && n.trim() ? n.trim().slice(0, 24) : M ? M.charAt(0).toUpperCase() + M.slice(1) : 'el reloj' };
  var o = function (x) { return x && typeof x === 'object' ? x : {} }, vin = function () { return o(priv().vinculo) }, tx = function (x) { return typeof x === 'string' ? x.slice(0, 240) : '' };
  var web = function () { var u = vin().web; return /^https:\/\/[a-z0-9.-]+\//.test(u || '') ? u : null };
  var b64u = function (b) { var s = '', u = new Uint8Array(b); for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
  var deB64 = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0) }) };

  async function cifrar(spki, kid, tipo, id, obj, c, marca, sello) {
    c = c || W.crypto || globalThis.crypto; sello = sello || vin().sello; var s = c.subtle, te = new TextEncoder();
    var pub = await s.importKey('spki', deB64(spki), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    var k = await s.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    var wk = await s.encrypt({ name: 'RSA-OAEP' }, pub, await s.exportKey('raw', k));
    var iv = c.getRandomValues(new Uint8Array(12));
    var ct = await s.encrypt({ name: 'AES-GCM', iv: iv, additionalData: te.encode('lios-' + (marca || M) + '|' + sello + '|' + kid + '|' + tipo + '|' + id) }, k,
      te.encode(JSON.stringify(Object.assign({}, obj, { t: Date.now() }))));
    return [sello, kid, b64u(wk), b64u(iv), b64u(ct)].join('.')
  }

  var sb = null;
  function cliente() {
    var cfg = W.LIOS_CONFIG || {};
    if (!sb && cfg.url && cfg.anonKey && W.supabase) sb = W.supabase.createClient(cfg.url, cfg.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } });
    return sb
  }
  async function estado() {
    var c = cliente(); if (!c) return { sin: 'sin conexión' };
    if (!M) M = (W.LiosPrivado && W.LiosPrivado.marca()) || (typeof LiosNube !== 'undefined' && LiosNube.marcaReloj ? await LiosNube.marcaReloj() : null);
    if (!M) return { sin: 'Sin reloj vinculado.' };
    var r = await Promise.all([c.from(M + '_vinculo').select('estado,error,clave_publica,clave_id,ultima_sync').eq('id', 1).maybeSingle(),
      c.from(M + '_peticion').select('id,tipo').limit(5)]);
    if (r[0].error) return { sin: nombre() + ' aún no está listo en el servidor.' };
    return { v: r[0].data, pend: (r[1].data || []).map(function (p) { return p.tipo }) }
  }
  async function pide(tipo, v, datos) {
    var id = crypto.randomUUID(), fila = { id: id, tipo: tipo };
    if (datos) fila.cifrado = await cifrar(v.clave_publica, v.clave_id, tipo, id, datos);
    var r = await cliente().from(M + '_peticion').insert(fila); if (r.error) throw r.error
  }

  var d = typeof document !== 'undefined' ? document : null, reloj = null, caja = null, pidiendo = false, ultimo = null;
  var el = function (t, cls, txt) { var e = d.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
  var boton = function (txt, prin) { var b = el('button', 'tecla ancha' + (prin ? ' prin c-hoy' : ''), txt); b.type = 'button'; return b };
  var cuando = function (iso) { var x = new Date(iso); return x.toLocaleString('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/[.,]/g, '').toLowerCase() };
  var visible = function () { return caja && caja.isConnected && caja.closest('.hojaf.si') };

  function formulario(v, q) {
    var f = el('form', 'vr-form'), l = []; f.autocomplete = 'off'; q = o(q);
    (Array.isArray(q.campos) ? q.campos : []).forEach(function (x) {
      var c = el('input', 'campo'); c.type = ['email', 'password'].indexOf(x.clase) >= 0 ? x.clase : 'text'; c.placeholder = tx(x.t); c.autocomplete = tx(x.auto) || 'off'; c.spellcheck = false; c.required = true;
      if (x.modo) c.inputMode = tx(x.modo); c.setAttribute('autocapitalize', 'none'); c.setAttribute('aria-label', tx(x.et) || tx(x.t)); l.push([x, c]); f.append(c)
    });
    if (!l.length || !q.tipo) return el('p', 'vr-txt', 'Falta lo tuyo: abre LiOS con red y vuelve a entrar aquí.');
    var ok = boton(tx(q.boton) || 'vincular', true); ok.type = 'submit'; f.append(ok);
    f.onsubmit = async function (e) {
      e.preventDefault(); if (pidiendo) return;
      var datos = {}, falta = false; l.forEach(function (p) { var s = p[1].value; if (p[0].quita) s = s.replace(new RegExp(p[0].quita, 'g'), ''); if (!s) falta = true; datos[p[0].k] = s }); if (falta) return;
      pidiendo = true; ok.disabled = true; l.forEach(function (p) { if (p[1].type !== 'email') p[1].value = '' });
      try { await pide(q.tipo, v, datos); datos = null; pinta(caja) }
      catch (x) { datos = null; ok.disabled = false; nota('No se pudo mandar. ¿Tienes red?') }
      finally { pidiendo = false }
    };
    return f
  }
  function abreWeb(txt, prin) {
    var a = el('a', 'tecla ancha' + (prin ? ' prin c-hoy' : ''), txt); a.href = web(); a.target = '_blank'; a.rel = 'noopener noreferrer'; return a
  }
  function guia(v) {
    var g = el('div', 'vr-guia'), ol = el('ol', 'vr-pasos'), P = vin();
    (Array.isArray(P.pasos) ? P.pasos : []).forEach(function (x, i) {
      var li = el('li'), n = el('span', 'vr-num', String(i + 1)), t = el('span', 'vr-paso'); t.append(el('b', null, tx(x[0])), el('small', null, tx(x[1]))); li.append(n, t); ol.append(li)
    });
    g.append(ol, formulario(v, P.principal)); if (web()) g.append(abreWeb('abrir ' + nombre() + ' otra vez'));
    return g
  }
  function otra(v) {
    var q = o(vin().otra), dt = el('details', 'vr-otra'); dt.append(el('summary', null, tx(q.titulo)), el('p', 'vr-txt', tx(q.texto)), formulario(v, q)); return dt
  }
  function nota(t) { var n = caja && caja.querySelector('.vr-nota'); if (n) n.textContent = t }

  async function pinta(c) {
    caja = c; if (!caja || !d) return;
    clearTimeout(reloj);
    var e = await estado().catch(function () { return { sin: 'Sin red: no sé cómo está ' + nombre() + '.' } });
    var firma = JSON.stringify(e); if (firma === ultimo && caja.firstChild && caja.querySelector('form')) return sigue(e);
    ultimo = firma;
    caja.textContent = '';
    var tit = el('div', 'vr-tit'); tit.append(el('span', 'vr-logo', nombre().toLowerCase()));
    var txt = el('p', 'vr-txt'), n = el('p', 'vr-nota'); n.setAttribute('role', 'status');
    caja.append(tit, txt);
    var v = e.v, st = v && v.estado, pend = e.pend || [], P = vin(), pide1 = o(o(P.estados)[st]);
    if (e.sin) { txt.textContent = e.sin }
    else if (!v || !v.clave_publica) { txt.textContent = 'El PC aún no ha preparado el vínculo. Tiene que estar encendido.' }
    else if (pend.some(function (x) { return x !== 'desvincular' }) || st === 'vinculando') { tit.append(el('span', 'vr-pil vr-va', 'vinculando…')); txt.textContent = 'El PC lo recoge en un momento (tiene que estar encendido).' }
    else if (pend.indexOf('desvincular') >= 0) { tit.append(el('span', 'vr-pil vr-va', 'desvinculando…')); txt.textContent = 'El PC borra el acceso en un momento.' }
    else if (pide1.tipo) { tit.append(el('span', 'vr-pil vr-va', tx(pide1.pil))); txt.textContent = tx(pide1.texto); caja.append(formulario(v, pide1)) }
    else if (st === 'vinculado') {
      tit.append(el('span', 'vr-pil vr-si', 'vinculado'));
      txt.textContent = v.ultima_sync ? 'Última sincronización: ' + cuando(v.ultima_sync) + '. Se pone al día solo con el PC encendido.' : 'Trayendo tus datos…';
      if (v.error) caja.append(el('p', 'vr-err', v.error));
      var R = o(P.renovar); if (R.boton) { var nueva = boton(tx(R.boton)); nueva.onclick = function () { nueva.replaceWith(guia(v)) }; caja.append(el('p', 'vr-txt', tx(R.texto)), nueva) }
      var q = boton('desvincular'), seguro = false;
      q.onclick = async function () { if (!seguro) { seguro = true; q.textContent = '¿seguro? toca otra vez'; return } q.disabled = true; try { await pide('desvincular', v); pinta(caja) } catch (x) { q.disabled = false; nota('No se pudo mandar. ¿Tienes red?') } };
      caja.append(q)
    } else {
      tit.append(el('span', 'vr-pil', 'sin vincular'));
      txt.textContent = tx(P.intro) || 'Lo que mida tu reloj, para Kai.';
      if (st === 'error' && v.error) caja.append(el('p', 'vr-err', v.error));
      if (web() && P.principal) { var b = abreWeb('vincular ' + nombre().toLowerCase(), true); b.onclick = function () { setTimeout(function () { b.replaceWith(guia(v)) }, 0) }; caja.append(b) } else caja.append(guia(v));
      if (P.otra) caja.append(otra(v))
    }
    caja.append(n); sigue(e)
  }
  function sigue(e) {
    var v = e.v || {}, p = e.pend || [];
    if (p.length || v.estado === 'vinculando' || o(vin().estados)[v.estado]) reloj = setTimeout(function () { if (visible()) pinta(caja) }, 4000)
  }

  return { cifrar: cifrar, pinta: pinta }
})();
if (typeof module !== 'undefined') module.exports = LiosReloj;

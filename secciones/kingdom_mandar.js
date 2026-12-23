var LiosKingdomMandar = (function () {
  'use strict';
  var COLA = 'lios-kmandar-cola', ULT = 'lios-kmandar-ultimas', MAX_TEXTO = 1500, CUANTAS = 8, PAUSA_H = 12;
  var NO_NUBE = 'la nube no la aceptó';
  var TIPOS = ['encargar', 'responder_aviso', 'pausar', 'reanudar'];
  var EST = { cola: 'sin subir', pendiente: 'esperando al PC', recogida: 'el PC la tiene', hecha: 'hecha', rechazada: 'rechazada' };
  var W = typeof window !== 'undefined' ? window : {}, sb = null, caja = null, vistaUlt = null, enviando = false;

  function lee(k) { try { var v = JSON.parse(W.localStorage.getItem(k)); return Array.isArray(v) ? v : [] } catch (e) { return [] } }
  function pon(k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} }
  function orden(tipo, datos, uuid) {
    if (TIPOS.indexOf(tipo) < 0) return null;
    datos = datos || {};
    if (tipo === 'encargar') {
      var t = String(datos.texto || '').trim();
      if (!t || t.length > MAX_TEXTO || !/^[A-Za-z0-9_]+$/.test(String(datos.proyecto || ''))) return null;
      datos = { proyecto: String(datos.proyecto), texto: t };
    } else if (tipo === 'responder_aviso') {
      var r = String(datos.respuesta || '');
      if (!(datos.aviso_id > 0) || ['si', 'no', 'visto'].indexOf(r) < 0) return null;
      datos = { aviso_id: datos.aviso_id | 0, respuesta: r };
    } else datos = {};
    return { id: uuid(), tipo: tipo, datos: datos, creada: new Date().toISOString(), estado: 'cola' };
  }
  function proyectos(v) {
    var l = (v && v.detalle && Array.isArray(v.detalle.proyectos) ? v.detalle.proyectos : [])
      .filter(function (p) { return p && /^[A-Za-z0-9_]+$/.test(p.k || '') }).map(function (p) { return { k: p.k, p: String(p.p || p.k).slice(0, 40) } });
    if (!l.some(function (p) { return p.k === 'kingdom' })) l.push({ k: 'kingdom', p: 'el Kingdom' });
    return l;
  }
  function avisos(v) {
    return (v && v.mandar && Array.isArray(v.mandar.avisos) ? v.mandar.avisos : [])
      .filter(function (a) { return a && a.id > 0 && typeof a.t === 'string' }).slice(0, 6);
  }
  function junta(cola, nube) {
    var vistos = {}, out = [];
    cola.concat(nube || []).forEach(function (o) { if (o && o.id && !vistos[o.id]) { vistos[o.id] = 1; out.push(o) } });
    return out.sort(function (a, b) { return String(b.creada).localeCompare(String(a.creada)) }).slice(0, CUANTAS);
  }
  function pausa(ordenes, ahora) {
    var u = (ordenes || []).filter(function (o) { return o.estado === 'hecha' && (o.tipo === 'pausar' || o.tipo === 'reanudar') })
      .sort(function (a, b) { return String(b.hecha_en || b.creada).localeCompare(String(a.hecha_en || a.creada)) })[0];
    if (!u || u.tipo !== 'pausar') return null;
    var hasta = new Date(new Date(u.hecha_en || u.creada).getTime() + PAUSA_H * 3600e3);
    return hasta > ahora ? hasta : null;
  }
  function respondido(ordenes, id) {
    return (ordenes || []).some(function (o) { return o.tipo === 'responder_aviso' && o.datos && o.datos.aviso_id === id && o.estado !== 'rechazada' });
  }
  function resumen(o) {
    if (o.tipo === 'encargar') return (o.datos.texto || '').slice(0, 80);
    if (o.tipo === 'responder_aviso') return 'aviso #' + o.datos.aviso_id + ': ' + ({ si: 'sí', no: 'no', visto: 'visto' }[o.datos.respuesta] || '');
    return o.tipo === 'pausar' ? 'pausar la cola' : 'reanudar la cola';
  }

  function cliente() {
    if (sb || !W.supabase) return sb;
    var cfg = W.LIOS_CONFIG || {};
    if (cfg.url && cfg.anonKey) sb = W.supabase.createClient(cfg.url, cfg.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } });
    return sb;
  }
  function sube(api) {
    var cola = lee(COLA);
    if (!cola.length || !api) return Promise.resolve(false);
    return cola.reduce(function (p, o) {
      return p.then(function (quedan) {
        return Promise.resolve(api.from('kingdom_ordenes').insert({ id: o.id, tipo: o.tipo, datos: o.datos })).then(function (r) {
          var e = r && r.error;
          if (!e || e.code === '23505') return quedan;
          if (e.code && !/fetch|network/i.test(e.message || '')) { o.estado = 'rechazada'; o.resultado = NO_NUBE; guardaUlt([o]); return quedan }
          return quedan.concat([o]);
        }, function () { return quedan.concat([o]) });
      });
    }, Promise.resolve([])).then(function (quedan) { pon(COLA, quedan); return quedan.length !== cola.length });
  }
  function guardaUlt(l) { pon(ULT, junta(l, lee(ULT))) }
  function trae(api) {
    if (!api) return Promise.resolve(lee(ULT));
    return Promise.resolve(api.from('kingdom_ordenes').select('id,creada,tipo,datos,estado,resultado,hecha_en').order('creada', { ascending: false }).limit(CUANTAS))
      .then(function (r) {
        if (!r || r.error || !Array.isArray(r.data)) return lee(ULT);
        var l = junta(lee(ULT).filter(function (o) { return o.resultado === NO_NUBE }), r.data); pon(ULT, l); return l;
      }, function () { return lee(ULT) });
  }

  function el(t, c, txt) { var e = W.document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e }
  function cab(pip, txt, der) { var p = el('div', 'kph'); p.append(el('i', 'pip' + pip), el('span', 'mono', txt)); if (der) p.append(el('span', 'mono d', der)); return p }
  function hm(d) { d = new Date(d); return isNaN(d) ? '--:--' : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }

  function manda(tipo, datos) {
    var o = orden(tipo, datos, function () { return W.crypto.randomUUID() });
    if (!o) return false;
    pon(COLA, lee(COLA).concat([o])); dibuja();
    sube(cliente()).then(function () { return trae(cliente()) }).then(dibuja, dibuja);
    return true;
  }

  function dibuja() {
    if (!caja) return;
    var v = vistaUlt, ords = junta(lee(COLA), lee(ULT)), ahora = new Date();
    caja.textContent = '';
    var pe = el('section', 'kpanel km-enc'), sel = el('select', 'km-sel'), ta = el('textarea', 'km-txt'), b = el('button', 'km-ir', 'mandar'), cuenta = el('span', 'mono km-n');
    pe.append(cab(' blanco', 'encarga algo al Kingdom'));
    proyectos(v).forEach(function (p) { var op = el('option', null, p.p); op.value = p.k; sel.append(op) });
    sel.setAttribute('aria-label', 'proyecto'); ta.maxLength = MAX_TEXTO; ta.rows = 3; ta.placeholder = '¿qué quieres que hagan?'; ta.setAttribute('aria-label', 'encargo');
    b.type = 'button'; b.disabled = true;
    ta.oninput = function () { var n = ta.value.trim().length; b.disabled = !n; cuenta.textContent = n > MAX_TEXTO - 200 ? (MAX_TEXTO - ta.value.length) + '' : '' };
    b.onclick = function () { if (enviando) return; enviando = true; if (manda('encargar', { proyecto: sel.value, texto: ta.value })) ta.value = ''; enviando = false };
    var fila = el('div', 'km-fila'); fila.append(sel, cuenta, b);
    pe.append(ta, fila, el('p', 's km-nota', 'Lo lee el líder del proyecto. Pagar, publicar o borrar, no: eso con Loi.'));
    caja.append(pe);
    var av = avisos(v);
    if (av.length) {
      var pa = el('section', 'kpanel km-av'), ul = el('ul');
      pa.append(cab(' late', 'te ' + (av.length === 1 ? 'espera' : 'esperan'), String(av.length)));
      av.forEach(function (a) {
        var li = el('li'), t = el('span', 't', a.t), bs = el('span', 'km-bs');
        if (respondido(ords, a.id)) bs.append(el('span', 'mono km-ya', 'respondido'));
        else [['si', 'sí'], ['no', 'no'], ['visto', 'visto']].forEach(function (r) {
          var x = el('button', 'km-b km-' + r[0], r[1]); x.type = 'button'; x.setAttribute('aria-label', r[1] + ': ' + a.t);
          x.onclick = function () { manda('responder_aviso', { aviso_id: a.id, respuesta: r[0] }) }; bs.append(x);
        });
        li.append(t, bs); ul.append(li);
      });
      pa.append(ul); caja.append(pa);
    }
    var hasta = pausa(ords, ahora), vivo = ords.some(function (o) { return (o.tipo === 'pausar' || o.tipo === 'reanudar') && ['cola', 'pendiente', 'recogida'].indexOf(o.estado) >= 0 });
    var pc = el('section', 'kpanel km-cola'), bp = el('button', 'km-b km-p', hasta ? 'reanudar' : 'pausar');
    pc.append(cab(hasta ? ' off' : ' blanco late','cola de tareas', hasta ? 'en pausa hasta ' + hm(hasta) : 'en marcha'));
    bp.type = 'button'; bp.disabled = vivo;
    bp.onclick = function () { manda(hasta ? 'reanudar' : 'pausar', {}) };
    var fc = el('div', 'km-fila'); fc.append(el('p', 's', hasta ? 'No arranca nada nuevo.' : 'Pausar: lo que va termina y no arranca nada nuevo en 12 h.'), bp);
    pc.append(fc); caja.append(pc);
    var po = el('section', 'kpanel km-ord'), uo = el('ul');
    po.append(cab(' blanco', 'tus órdenes', ords.length ? String(ords.length) : ''));
    ords.forEach(function (o) {
      var li = el('li', 'e-' + o.estado), t = el('span', 't');
      t.append(el('b', null, resumen(o)));
      if (o.resultado) t.append(el('span', 's', o.resultado));
      li.append(el('span', 'hm', hm(o.creada)), t, el('span', 'mono km-est', EST[o.estado] || o.estado)); uo.append(li);
    });
    if (!ords.length) uo.append(el('li', 'nada', 'Aún no has mandado nada.'));
    po.append(uo, el('p', 's km-nota', 'Se recogen en unos minutos.'));
    caja.append(po);
  }

  function pinta(c, kin) {
    caja = c; vistaUlt = kin && kin.vista ? kin.vista : null; dibuja();
    var api = cliente();
    sube(api).then(function () { return trae(api) }).then(function () { if (caja === c) dibuja() }, function () {});
  }
  if (W.addEventListener) W.addEventListener('online', function () { sube(cliente()).then(function (x) { if (x) trae(cliente()).then(dibuja) }) });

  function responde(id, r) { return manda('responder_aviso', { aviso_id: id, respuesta: r }) }
  function ordenes() { return junta(lee(COLA), lee(ULT)) }

  return { pinta: pinta, responde: responde, ordenes: ordenes, orden: orden, proyectos: proyectos, avisos: avisos, junta: junta, pausa: pausa, respondido: respondido, sube: sube, trae: trae, _usa: function (w) { W = w; sb = null } };
})();
if (typeof LiosSecciones !== 'undefined') LiosSecciones.registra({
  id: 'kingdom_mandar', titulo: 'Mandar', icono: 'king',
  monta: function (el) { var k = null; try { k = JSON.parse(localStorage.getItem('lios-kingdom')) } catch (e) {} var c = document.createElement('div'); c.className = 'k-cuerpo v-mandar'; el.appendChild(c); LiosKingdomMandar.pinta(c, k) }
});

(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : {}, d = W.document, T = null, D = null, A = function () { return W.LiosApp || null };
  var LS = 'lios-taller', LSC = 'lios-taller-cola', TABLAS = ['taller_ubicaciones', 'taller_catalogo', 'taller_proyectos', 'taller_inventario', 'taller_reservas', 'taller_compras'];
  var CLAVE = { taller_ubicaciones: 'ubi', taller_catalogo: 'cat', taller_proyectos: 'pro', taller_inventario: 'inv', taller_reservas: 'res', taller_compras: 'com' };
  var S = { cat: [], inv: [], ubi: [], res: [], pro: [], com: [] }, cola = [], raiz = null, vista = null, cajon = null, q = '', comprobar = false, planoId = null, proId = null, itemId = null, hoja = null, fotos = {}, sb = null;

  var h = function (tag, cls, txt, hijos) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; (hijos || []).forEach(function (x) { if (x) e.appendChild(x) }); return e };
  var ico = function (id, cls) { var s = d.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = d.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'i' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + id); s.appendChild(u); return s };
  var boton = function (cls, txt, fn, hijos, et) { var b = h('button', cls, txt, hijos); b.type = 'button'; if (fn) b.onclick = fn; if (et) b.setAttribute('aria-label', et); return b };
  var uuid = function () { return W.crypto && W.crypto.randomUUID ? W.crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16) }) };
  var aviso = function (t) { if (A() && A().aviso) A().aviso(t) };
  var lee = function (k) { try { return JSON.parse(W.localStorage.getItem(k)) } catch (e) { return null } }, pon = function (k, v) { try { W.localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };
  var porId = function (l, id) { return l.filter(function (x) { return x.id === id })[0] || null };
  var catDe = function (it) { return porId(S.cat, it.catalogo_id) };
  function catalogo() {
    var app = {}; D.kit.catalogo.forEach(function (c) { app[c.slug] = c });
    var dibujo = function (c) { var f = app[c.slug]; if (!f) return {}; var r = { pines: f.pines || c.pines, huella: f.huella, cuerpo: f.cuerpo, corto: f.corto }; if (D.sim) r[D.sim.clave] = f[D.sim.clave]; return r };
    return S.cat.map(function (c) { return Object.assign({}, c, dibujo(c)) }).concat(D.kit.catalogo.filter(function (c) { return !S.cat.some(function (x) { return x.slug === c.slug }) }));
  }
  function copia(txt, ok) {
    var hecho = function () { aviso(ok) }, viejo = function () { var t = h('textarea'); t.value = txt; t.setAttribute('readonly', ''); t.className = 'sr'; d.body.appendChild(t); t.select(); try { d.execCommand('copy'); hecho() } catch (e) { aviso('no se pudo copiar') } t.remove() };
    if (W.navigator.clipboard && W.navigator.clipboard.writeText) W.navigator.clipboard.writeText(txt).then(hecho, viejo); else viejo();
  }

  function guarda() { pon(LS, S); pon(LSC, cola) }
  function encola(t, f, semilla) {
    cola = cola.filter(function (o) { return !(o.t === t && o.f.id === f.id) }); cola.push({ op: 'up', t: t, f: f, s: !!semilla });
    var k = CLAVE[t], l = S[k], i = l.findIndex(function (x) { return x.id === f.id }); if (i >= 0) l[i] = f; else l.push(f);
    guarda(); sube();
  }
  function quita(t, id) {
    cola = cola.filter(function (o) { return !(o.t === t && o.f.id === id) }); cola.push({ op: 'del', t: t, f: { id: id } });
    S[CLAVE[t]] = S[CLAVE[t]].filter(function (x) { return x.id !== id }); guarda(); sube();
  }
  function cliente() {
    if (sb) return sb; var cfg = W.LIOS_CONFIG || {};
    if (cfg.url && cfg.anonKey && W.supabase) sb = W.supabase.createClient(cfg.url, cfg.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } });
    return sb;
  }
  var sesion = function () { var c = cliente(); return c ? c.auth.getSession().then(function (r) { return r.data && r.data.session }) : Promise.resolve(null) };
  var subiendo = null;
  function sube() {
    if (subiendo) return subiendo;
    subiendo = sesion().then(function (s) {
      if (!s || !cola.length) return;
      var lote = cola.slice(), ups = TABLAS.map(function (t) { return { t: t, f: lote.filter(function (o) { return o.op === 'up' && o.t === t }).map(function (o) { return o.f }) } }).filter(function (x) { return x.f.length });
      var dels = TABLAS.slice().reverse().map(function (t) { return { t: t, ids: lote.filter(function (o) { return o.op === 'del' && o.t === t }).map(function (o) { return o.f.id }) } }).filter(function (x) { return x.ids.length });
      var paso = Promise.resolve();
      ups.forEach(function (x) { paso = paso.then(function () { return cliente().from(x.t).upsert(x.f, { defaultToNull: false }).then(function (r) { if (r.error) throw r.error }) }) });
      dels.forEach(function (x) { paso = paso.then(function () { return cliente().from(x.t).delete().in('id', x.ids).then(function (r) { if (r.error) throw r.error }) }) });
      return paso.then(function () { cola = cola.filter(function (o) { return lote.indexOf(o) < 0 }); guarda() });
    }).catch(function () {}).then(function () { subiendo = null });
    return subiendo;
  }
  function privado(s) {
    var P = W.LiosPrivado; if (!s || !P || !P.traeTaller) return Promise.resolve();
    return Promise.resolve(P.traeTaller(cliente())).then(function (ok) { if (ok) D.usa(P.taller()) }).catch(function () {});
  }
  function trae() {
    var se = null;
    return sesion().then(function (s) { se = s; return privado(s) }).then(function () {
      if (!se) return false;
      return Promise.all(TABLAS.map(function (t) { return cliente().from(t).select('*').limit(2000) })).then(function (rs) {
        if (rs.some(function (r) { return r.error })) return false;
        var vacia = !rs[1].data.length;
        if (!vacia) {
          cola = cola.filter(function (o) { return !o.s });
          TABLAS.forEach(function (t, i) { S[CLAVE[t]] = rs[i].data });
          cola.forEach(function (o) { var l = S[CLAVE[o.t]], i = l.findIndex(function (x) { return x.id === o.f.id }); if (o.op === 'del') { if (i >= 0) l.splice(i, 1) } else if (i >= 0) l[i] = o.f; else l.push(o.f) });
        }
        else if (!S.cat.length && D.kit.catalogo.length) siembra();
        plantillas(); guarda(); return sube().then(function () { return true });
      });
    }).catch(function () { return false });
  }
  function siembra() {
    var x = T.semilla(D, uuid); S = { cat: x.cat, inv: x.inv, ubi: [], res: [], pro: x.pro, com: [] };
    cola = [].concat(x.cat.map(function (f) { return { op: 'up', t: 'taller_catalogo', f: f, s: true } }), x.inv.map(function (f) { return { op: 'up', t: 'taller_inventario', f: f, s: true } }), x.pro.map(function (f) { return { op: 'up', t: 'taller_proyectos', f: f, s: true } }));
    guarda();
  }
  function plantillas() {
    D.planos.forEach(function (p) {
      var f = S.pro.filter(function (x) { return x.plantilla === p.id })[0];
      if (!f) encola('taller_proyectos', T.deplantilla(p, { id: uuid() }), true);
      else { var n = T.ponAlDia(f, p); if (n) encola('taller_proyectos', n) }
    });
    T.ideasNuevas(S.pro, D.ideas, uuid).forEach(function (f) { encola('taller_proyectos', f, true) });
    D.kit.catalogo.forEach(function (k) { if (!S.cat.some(function (c) { return c.slug === k.slug })) encola('taller_catalogo', { id: uuid(), slug: k.slug, nombre: k.nombre, categoria: k.categoria, kind: k.kind || 'pieza', pines: (k.pines || []).map(function (p) { return { n: p.n, t: p.t || null } }) }) });
  }

  function aWebp(file) {
    return new Promise(function (ok, no) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = d.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        var prueba = function (calidad) { c.toBlob(function (b) { if (!b) return no(new Error('sin webp')); if (b.size > 390000 && calidad > 0.4) return prueba(calidad - 0.15); ok(b) }, 'image/webp', calidad) };
        prueba(0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('imagen')) }; img.src = url;
    });
  }
  function subeFoto(it, file) {
    return sesion().then(function (s) {
      if (!s) { aviso('para la foto, inicia sesión y ten red'); return }
      aviso('subiendo foto…');
      return aWebp(file).then(function (b) {
        var ruta = s.user.id + '/inventario/' + uuid() + '.webp';
        return cliente().storage.from('taller').upload(ruta, b, { contentType: 'image/webp' }).then(function (r) {
          if (r.error) throw r.error;
          var viejo = it.foto_path; encola('taller_inventario', Object.assign({}, it, { foto_path: ruta }));
          if (viejo) cliente().storage.from('taller').remove([viejo]).then(function () {}, function () {});
          aviso('foto guardada'); pintaHoja(); pinta();
        });
      });
    }).catch(function () { aviso('no se pudo subir la foto') });
  }
  var pidiendo = false;
  function pideFotos() {
    var faltan = S.inv.map(function (x) { return x.foto_path }).filter(function (p) { return p && !(fotos[p] && fotos[p].hasta > Date.now()) });
    if (!faltan.length || pidiendo || !cliente()) return; pidiendo = true;
    cliente().storage.from('taller').createSignedUrls(faltan, 3600).then(function (r) {
      (r.data || []).forEach(function (x) { if (x.signedUrl) fotos[x.path] = { url: x.signedUrl, hasta: Date.now() + 3300e3 } });
      pidiendo = false; if ((r.data || []).length) { pinta(); if (itemId) pintaHoja() }
    }, function () { pidiendo = false });
  }
  function miniatura(it, cls) {
    var f = it.foto_path && fotos[it.foto_path], c = catDe(it) || {};
    if (f) { var img = h('img', cls); img.src = f.url; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; return img }
    var s = h('span', cls + ' sin'); s.appendChild(ico({ sensor: 'gira', actuador: 'altavoz', pantalla: 'pronto', placa: 'taller', chip: 'lista', cable: 'vuelta', herramienta: 'taller' }[c.categoria] || 'disco')); return s;
  }

  function pinta() {
    if (!raiz) return; var y = raiz.closest('.pagina'), top = y ? y.scrollTop : 0;
    raiz.textContent = '';
    var seg = h('div', 't-seg'); seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Taller');
    if (!vista) vista = toca() ? 'mon' : 'inv';
    [['mon', 'montar'], ['inv', 'cajones'], ['pro', 'proyectos'], ['com', 'compras'], ['apr', 'aprende']].forEach(function (x) { var b = boton(null, x[1], function () { if (vista === x[0] && !planoId && !proId) return; vista = x[0]; planoId = null; proId = null; pinta(); if (y) y.scrollTop = 0 }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', vista === x[0]); seg.appendChild(b) });
    raiz.appendChild(seg);
    if (vista === 'mon') pintaMontar(); else if (vista === 'inv') pintaInventario(); else if (vista === 'com') pintaCompras(); else if (vista === 'apr') pintaAprende();
    else if (planoId && porId(S.pro, planoId) && porId(S.pro, planoId).netlist) pintaPlano(porId(S.pro, planoId));
    else if (proId && porId(S.pro, proId)) pintaProyecto(porId(S.pro, proId)); else pintaProyectos();
    if (y) y.scrollTop = top;
    pideFotos();
  }
  function pintaInventario() {
    var dudas = S.inv.filter(function (x) { return x.verificado === false }).length;
    if (dudas || comprobar) {
      var k = h('section', 't-kit' + (comprobar ? ' on' : ''));
      k.append(h('i', 'pip late'), h('div', 'tx', null, [h('b', null, comprobar ? 'comprobando el kit' : D.kit.nombre || 'tu kit'), h('span', 'mono', dudas ? dudas + ' por contar' : 'todo contado')]),
        boton('tecla' + (comprobar ? ' prin' : ''), comprobar ? 'listo' : 'comprobar', function () { comprobar = !comprobar; pinta() }));
      if (comprobar) k.appendChild(h('p', 's', 'Cuenta lo que hay en la caja. Si cuadra, ✓. Si no, ajusta con − y +.'));
      raiz.appendChild(k);
    }
    var bus = h('div', 't-busca'), inp = h('input'); inp.type = 'search'; inp.placeholder = 'buscar pieza, caja…'; inp.value = q; inp.setAttribute('aria-label', 'Buscar en el inventario'); inp.autocomplete = 'off';
    inp.oninput = function () { q = inp.value; pintaLista(lista) };
    bus.append(ico('lupa'), inp, boton('tecla redondo t-mas', null, function () { abreNueva() }, [ico('mas')], 'Añadir pieza'));
    raiz.appendChild(bus);
    var lista = h('div', 't-lista'); raiz.appendChild(lista); pintaLista(lista);
  }
  var DIB_CAJON = { cerebro: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', sentidos: 'M12 13a1.5 1.5 0 1 0 0-.01M8.5 16.5a5 5 0 0 1 0-7M15.5 9.5a5 5 0 0 1 0 7M5.6 19.4a9 9 0 0 1 0-12.8M18.4 6.6a9 9 0 0 1 0 12.8',
    salidas: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z', menudo: 'M2 12h4l1.5-4 3 8 3-8 3 8 1.5-4h4' };
  var ICO_CAJON = function (id) {
    var s = d.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = d.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); p.setAttribute('d', DIB_CAJON[id]); s.appendChild(p); return s;
  };
  function pintaLista(lista) {
    lista.textContent = '';
    var g = T.cajones(S, q, comprobar), llenos = g.filter(function (k) { return k.items.length });
    if (!llenos.length) { lista.appendChild(h('p', 'vacia', q ? 'Nada con «' + q + '».' : comprobar ? 'Todo contado.' : 'Sin piezas todavía.')); return }
    var grupo = function (k) {
      var sec = h('section', 't-grupo'), ul = h('ul');
      sec.appendChild(h('h2', 'mono', null, [h('span', null, k.nombre), h('span', 'n', String(k.n))]));
      k.items.forEach(function (x) { ul.appendChild(fila(x)) });
      sec.appendChild(ul); return sec;
    };
    if (q || comprobar) { llenos.forEach(function (k) { lista.appendChild(grupo(k)) }); return }
    if (!cajon || !g.filter(function (k) { return k.id === cajon && k.items.length }).length) cajon = llenos[0].id;
    var rej = h('div', 't-cajones'); rej.setAttribute('role', 'tablist'); rej.setAttribute('aria-label', 'Cajones');
    g.forEach(function (k) {
      var b = boton('t-cajon c-' + k.id, null, function () { if (cajon === k.id) return; cajon = k.id; pintaLista(lista) }, [
        h('span', 'tirador'), ICO_CAJON(k.id), h('b', null, k.corto), h('span', 'n mono', k.items.length ? k.n + (k.n === 1 ? ' pieza' : ' piezas') : 'vacío')]);
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', cajon === k.id); b.setAttribute('aria-label', 'Cajón ' + k.nombre + ': ' + k.n + ' piezas');
      if (!k.items.length) b.disabled = true;
      rej.appendChild(b);
    });
    lista.appendChild(rej);
    lista.appendChild(grupo(g.filter(function (k) { return k.id === cajon })[0]));
  }

  var destacados = function () { return D.planos.filter(function (p) { return p.destacado }).map(function (p) { return p.id }) };
  var toca = function () { return T.pasoQueToca(S.pro, destacados()) };
  function marcaPaso(p, i, hecho) {
    var f = porId(S.pro, p.id) || p, np = (f.pasos || []).map(function (x, j) { return j === i ? { t: x.t, hecho: hecho } : x });
    encola('taller_proyectos', Object.assign({}, f, { pasos: np }));
  }
  function montar3d(p, i) {
    var extra = D.planos.filter(function (x) { return x.id === p.plantilla })[0] || {};
    carga3d().then(function () {
      W.LiosTallerVisor.abrePlano(p, catalogo(), { papeles: extra.papeles, pasos3d: extra.pasos3d, paso: i, hechos: (p.pasos || []).map(function (s) { return !!s.hecho }),
        alHecho: function (k, on) { marcaPaso(porId(S.pro, p.id) || p, k, on); pinta() } }, A());
    }, function () { aviso('no se pudo cargar el 3D') });
  }
  function pintaMontar() {
    var t = toca();
    if (!t) {
      var v = h('section', 't-banco vacio');
      v.append(h('p', 'mono ant', 'nada a medio montar'), h('h2', null, 'Elige qué montar'), h('p', 's', 'Pon un proyecto con plano en «montando» y aquí saldrá su paso, con lo que tienes que coger.'),
        boton('tecla ancha prin', null, function () { vista = 'pro'; pinta() }, [ico('lista'), h('span', null, 'ver proyectos')]));
      raiz.appendChild(v); return;
    }
    var p = t.p, i = t.i, extra = D.planos.filter(function (x) { return x.id === p.plantilla })[0] || {};
    var b = h('section', 't-banco'), cab = h('div', 't-bcab');
    var led = h('span', 'led brilla t-bled'), txt = String(i + 1).padStart(2, '0');
    if (W.LiosLed) W.LiosLed.pon(led, txt, null, 'paso ' + (i + 1) + ' de ' + t.total); else led.textContent = txt;
    cab.append(h('div', 'tx', null, [h('span', 'mono ant', 'montando'), boton('t-bpro', p.titulo, function () { proId = p.id; vista = 'pro'; pinta() })]),
      h('div', 't-bpaso', null, [led, h('span', 'mono de', 'de ' + t.total)]));
    var riel = h('div', 't-riel'); riel.setAttribute('aria-hidden', 'true');
    p.pasos.forEach(function (s, j) { riel.appendChild(h('i', s.hecho ? 'si' : j === i ? 'ya' : null)) });
    b.append(cab, riel, h('p', 't-btx', p.pasos[i].t));
    var dp = T.piezasDelPaso(p.netlist, extra.pasos3d, i), cat = catalogo(), coge = h('ul', 't-coge');
    dp.piezas.forEach(function (x) {
      var c = cat.filter(function (k) { return k.slug === x.slug })[0] || { nombre: x.slug, categoria: 'otro' };
      var it = S.inv.filter(function (y) { var cc = catDe(y); return cc && cc.slug === x.slug })[0];
      var caja = it && it.ubicacion_id && porId(S.ubi, it.ubicacion_id), kj = T.cajonDe(c.categoria);
      var cont = [it && it.foto_path ? miniatura(it, 't-foto') : h('span', 't-foto sin', null, [ICO_CAJON(kj.id)]), h('span', 'tx', null, [h('b', null, c.nombre), h('span', 's', it ? 'cajón ' + kj.corto + (caja ? ' · ' + caja.nombre : '') : 'no la tienes')])];
      coge.appendChild(h('li', it ? null : 'falta', null, [it ? boton('t-abre', null, function () { abreItem(it.id) }, cont, 'Abrir ' + c.nombre) : h('span', 't-abre', null, cont)]));
    });
    if (dp.cables) coge.appendChild(h('li', 'cab', null, [h('span', 't-abre', null, [h('span', 't-foto sin', null, [ico('vuelta')]), h('span', 'tx', null, [h('b', null, 'cables'), h('span', 's', dp.cables === 'todo' ? 'repasa todos con el 3D' : 'cajón menudo · los que marca el 3D')])])]));
    if (coge.childNodes.length) b.append(h('p', 'mono ant t-cogetit', 'coge'), coge);
    var acc = h('div', 't-bacc');
    acc.append(boton('tecla ancha prin t-b3d', null, function () { montar3d(porId(S.pro, p.id) || p, i) }, [ico('cubo'), h('span', null, 'verlo en 3D')]),
      boton('tecla ancha t-bok', null, function () {
        marcaPaso(p, i, true); var ya = toca();
        if (A() && A().aviso) A().aviso(ya && ya.p.id === p.id ? 'paso ' + (i + 1) + ' hecho · ahora el ' + (ya.i + 1) : 'montaje terminado');
        if (W.navigator && W.navigator.vibrate) try { W.navigator.vibrate(12) } catch (e) {}
        pinta();
      }, [ico('ok'), h('span', null, 'hecho')]));
    b.appendChild(acc);
    var pie = h('div', 't-bpie');
    if (i > 0) pie.appendChild(boton('t-bant mono', null, function () { marcaPaso(p, i - 1, false); pinta() }, [ico('atras'), h('span', null, 'volver al paso ' + i)]));
    pie.appendChild(boton('t-bant mono', null, function () { planoId = p.id; proId = p.id; vista = 'pro'; pinta(); arriba() }, [h('span', null, 'plano entero'), ico('ir')]));
    b.appendChild(pie);
    raiz.appendChild(b);
    var abre = {}; dp.piezas.forEach(function (x) { var c = cat.filter(function (k) { return k.slug === x.slug })[0]; abre[T.cajonDe(c ? c.categoria : 'otro').id] = 1 }); if (dp.cables) abre.menudo = 1;
    var fila = h('div', 't-donde'); fila.setAttribute('aria-label', 'Qué cajón abrir');
    T.CAJONES.forEach(function (k) {
      var on = !!abre[k.id], bc = boton('t-mcajon' + (on ? ' on' : ''), null, function () { vista = 'inv'; cajon = k.id; q = ''; pinta(); arriba() }, [h('span', 'tirador'), ICO_CAJON(k.id), h('span', 'mono', k.corto)], (on ? 'Abre el cajón ' : 'Cajón ') + k.nombre);
      fila.appendChild(bc);
    });
    raiz.append(h('p', 'mono t-dtit', Object.keys(abre).length ? 'abre este cajón' : 'este paso no saca piezas'), fila);
    var sig = p.pasos.findIndex(function (s, j) { return j > i && !s.hecho });
    if (sig > 0) raiz.appendChild(h('p', 't-luego', null, [h('span', 'mono', 'luego · ' + (sig + 1)), h('span', null, p.pasos[sig].t)]));
    if (!cargando3d && W.requestIdleCallback) W.requestIdleCallback(function () { carga3d().catch(function () {}) }, { timeout: 4000 });
  }
  function fila(x) {
    var it = x.it, li = h('li', 't-it' + (it.estado === 'roto' ? ' roto' : '') + (it.verificado === false ? ' duda' : ''));
    var abre = boton('t-abre', null, function () { abreItem(it.id) }, [miniatura(it, 't-foto'), h('span', 'tx', null, [h('b', null, x.c.nombre), h('span', 's', meta(x))])], 'Abrir ' + x.c.nombre);
    var n = h('span', 't-n', String(it.cantidad));
    var menos = boton('t-pm', null, function () { cambia(it, -1) }, [ico('menos')], 'Una menos'), mas = boton('t-pm', null, function () { cambia(it, 1) }, [ico('mas')], 'Una más');
    li.append(abre, h('span', 't-cant', null, [menos, n, mas]));
    if (comprobar && it.verificado === false) li.appendChild(boton('t-ok', null, function () { encola('taller_inventario', Object.assign({}, it, { verificado: true })); pinta() }, [ico('ok')], 'Contado: ' + x.c.nombre));
    return li;
  }
  function meta(x) {
    var p = [];
    if (x.it.verificado === false) p.push(x.it.duda === 'pieza' ? '¿viene en el kit?' : 'por contar');
    p.push(x.caja || 'sin caja'); if (x.it.estado !== 'nuevo') p.push(x.it.estado);
    if (x.res) p.push(x.res + ' reservada' + (x.res > 1 ? 's' : ''));
    return p.join(' · ');
  }
  function cambia(it, dlt) { var n = Math.max(0, it.cantidad + dlt); if (n === it.cantidad) return; encola('taller_inventario', Object.assign({}, it, { cantidad: n })); pinta(); if (itemId === it.id) pintaHoja() }

  var VISOR = [['vendor/three.min.js', 'THREE'], ['secciones/taller_saber.js', 'LiosTallerSaber'], ['secciones/taller_modelos.js', 'LiosTallerModelos'],
    ['secciones/taller_montaje.js', 'LiosTallerMontaje'], ['secciones/taller_aprende.js', 'LiosTallerAprende'], ['secciones/taller_visor.js', 'LiosTallerVisor']], cargando3d = null;
  function carga3d(soloAprende) {
    var l = soloAprende ? VISOR.filter(function (f) { return /saber|aprende/.test(f[0]) }) : VISOR;
    if (!soloAprende && cargando3d) return cargando3d;
    if (!soloAprende && !W.LiosTallerVisor) aviso('cargando el 3D…');
    var p = l.reduce(function (p, f) { return p.then(function () { return W[f[1]] || carga(f[0]) }) }, Promise.resolve());
    if (!soloAprende) { cargando3d = p; p.catch(function () { cargando3d = null }) }
    return p;
  }
  function ver3d(slug, nombre) {
    var c = catalogo().filter(function (x) { return x.slug === slug })[0] || { slug: slug, nombre: nombre };
    carga3d().then(function () { W.LiosTallerVisor.abre(c, A()) }, function () { aviso('no se pudo cargar el 3D') });
  }
  function ver3dPlano(p) {
    var extra = D.planos.filter(function (x) { return x.id === p.plantilla })[0] || {};
    carga3d().then(function () { W.LiosTallerVisor.abrePlano(p, catalogo(), { papeles: extra.papeles, pasos3d: extra.pasos3d }, A()) }, function () { aviso('no se pudo cargar el 3D') });
  }
  var boton3d = function (slug, nombre, cls) { return boton(cls || 't-3d', null, function () { ver3d(slug, nombre) }, [ico('cubo')], 'Ver ' + nombre + ' en 3D') };

  function laHoja() {
    if (hoja) return hoja;
    hoja = h('section', 'hojaf alta'); hoja.id = 'h-taller'; hoja.setAttribute('role', 'dialog'); hoja.setAttribute('aria-labelledby', 'h-taller-t'); hoja.inert = true;
    var x = boton('hoja-x', null, function () { cierra() }, [ico('x')], 'Cerrar');
    hoja.append(x, h('i', 'tirador'), h('div', 'ht-caja'));
    var ref = d.getElementById('velo'); (ref ? ref.parentNode : d.body).appendChild(hoja);
    return hoja;
  }
  function cierra() { itemId = null; if (A() && A().cierraHoja) A().cierraHoja() }
  function abreItem(id) { itemId = id; pintaHoja(); if (A() && A().abreHoja) A().abreHoja('#h-taller') }
  function campo(et, el) { return h('div', 'ht-campo', null, [h('span', 'mono', et), el]) }
  function pintaHoja() {
    var it = porId(S.inv, itemId); if (!it) return; var c = catDe(it) || { nombre: '?' }, caja = laHoja().querySelector('.ht-caja'); caja.textContent = '';
    var t = h('h3', null, c.nombre); t.id = 'h-taller-t'; caja.appendChild(t);
    var ft = h('div', 'ht-foto'), inp = h('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment'); inp.className = 'sr';
    inp.onchange = function () { if (inp.files && inp.files[0]) subeFoto(it, inp.files[0]) };
    var lab = h('label', 'tecla', null, [ico('foto'), h('span', null, it.foto_path ? 'otra foto' : 'foto'), inp]);
    var v3 = boton('tecla ht-3d', null, function () { ver3d(c.slug, c.nombre) }, [ico('cubo'), h('span', null, 'ver en 3D')]);
    ft.append(miniatura(it, 'ht-img'), h('div', 'ht-fbtn', null, [lab, v3])); caja.appendChild(ft);
    var n = h('span', 'ht-n', String(it.cantidad));
    caja.appendChild(campo('cantidad', h('div', 'ht-cant', null, [boton('tecla redondo', null, function () { cambia(it, -1) }, [ico('menos')], 'Una menos'), n, boton('tecla redondo', null, function () { cambia(it, 1) }, [ico('mas')], 'Una más'),
      h('span', 's', 'libres ' + T.disponible(it, S.res))])));
    if (it.verificado === false) caja.appendChild(boton('tecla ancha ht-contado', null, function () { encola('taller_inventario', Object.assign({}, it, { verificado: true })); pintaHoja(); pinta() }, [ico('ok'), h('span', null, it.duda === 'pieza' ? 'la tengo · cantidad bien' : 'cantidad comprobada')]));
    var est = h('div', 'ht-chips'); est.setAttribute('role', 'group'); est.setAttribute('aria-label', 'Estado');
    T.ESTADOS.forEach(function (e) { var b = boton('chip e-' + e, e, function () { encola('taller_inventario', Object.assign({}, it, { estado: e })); pintaHoja(); pinta() }); b.setAttribute('aria-pressed', it.estado === e); est.appendChild(b) });
    caja.appendChild(campo('estado', est));
    var sel = h('select', 'ht-sel'); sel.setAttribute('aria-label', 'Caja');
    [['', 'sin caja']].concat(S.ubi.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es') }).map(function (u) { return [u.id, u.nombre] })).concat([['+', '+ caja nueva…']]).forEach(function (o) { var op = h('option', null, o[1]); op.value = o[0]; if ((it.ubicacion_id || '') === o[0]) op.selected = true; sel.appendChild(op) });
    var nueva = h('div', 'ht-nueva'); nueva.hidden = true;
    var ni = h('input'); ni.placeholder = 'nombre de la caja'; ni.maxLength = 60; ni.setAttribute('aria-label', 'Nombre de la caja nueva');
    nueva.append(ni, boton('tecla', 'crear', function () { var nm = ni.value.trim(); if (!nm) return; var u = { id: uuid(), nombre: nm, padre_id: null }; encola('taller_ubicaciones', u); encola('taller_inventario', Object.assign({}, it, { ubicacion_id: u.id })); pintaHoja(); pinta() }));
    sel.onchange = function () { if (sel.value === '+') { nueva.hidden = false; ni.focus(); return } encola('taller_inventario', Object.assign({}, it, { ubicacion_id: sel.value || null })); pinta() };
    caja.appendChild(campo('caja', h('div', null, null, [sel, nueva])));
    var rs = S.res.filter(function (r) { return r.inventario_id === it.id }), ul = h('ul', 'ht-res');
    rs.forEach(function (r) { var p = porId(S.pro, r.proyecto_id); ul.appendChild(h('li', null, null, [h('b', null, String(r.cantidad)), h('span', null, p ? p.titulo : 'proyecto'), boton('t-quita', 'soltar', function () { quita('taller_reservas', r.id); pintaHoja(); pinta() })])) });
    var libres = T.disponible(it, S.res);
    if (S.pro.length && libres > 0) {
      var ps = h('select', 'ht-sel'); ps.setAttribute('aria-label', 'Proyecto'); S.pro.forEach(function (p) { var o = h('option', null, p.titulo); o.value = p.id; ps.appendChild(o) });
      ul.appendChild(h('li', 'nueva', null, [ps, boton('tecla', 'reservar 1', function () {
        var ya = S.res.filter(function (r) { return r.inventario_id === it.id && r.proyecto_id === ps.value })[0];
        encola('taller_reservas', ya ? Object.assign({}, ya, { cantidad: ya.cantidad + 1 }) : { id: uuid(), inventario_id: it.id, proyecto_id: ps.value, cantidad: 1 }); pintaHoja(); pinta();
      })]));
    }
    if (rs.length || ul.childNodes.length) caja.appendChild(campo('reservado para', ul));
    var usa = S.pro.filter(function (p) { return (p.bom || []).some(function (b) { return b.slug === c.slug }) });
    if (usa.length) { var u2 = h('div', 'ht-usa'); usa.forEach(function (p) { u2.appendChild(boton('chip', p.titulo, function () { cierra(); vista = 'pro'; planoId = null; proId = p.id; pinta() })) }); caja.appendChild(campo('usada en', u2)) }
    var nt = h('textarea', 'ht-notas'); nt.rows = 2; nt.maxLength = 2000; nt.value = it.notas || ''; nt.placeholder = 'notas'; nt.setAttribute('aria-label', 'Notas');
    nt.onchange = function () { encola('taller_inventario', Object.assign({}, porId(S.inv, it.id), { notas: nt.value.trim() || null })) };
    caja.appendChild(campo('notas', nt));
    var cd = D.kit.catalogo.filter(function (k) { return k.slug === c.slug })[0];
    if (cd && cd.nota) caja.appendChild(h('p', 'ht-nota', cd.nota));
    if (!it.origen) caja.appendChild(boton('t-borra', 'quitar del inventario', function () { if (!W.confirm || W.confirm('¿Quitar ' + c.nombre + '?')) { quita('taller_inventario', it.id); cierra(); pinta() } }));
  }
  function abreNueva() {
    itemId = null; var caja = laHoja().querySelector('.ht-caja'); caja.textContent = '';
    var t = h('h3', null, 'pieza nueva'); t.id = 'h-taller-t';
    var nm = h('input', 'ht-txt'); nm.placeholder = 'qué es (p. ej. servo MG996R)'; nm.maxLength = 120; nm.setAttribute('aria-label', 'Nombre');
    var ct = h('select', 'ht-sel'); ct.setAttribute('aria-label', 'Categoría'); T.CATEGORIAS.forEach(function (k) { var o = h('option', null, k); o.value = k; ct.appendChild(o) });
    var n = 1, nn = h('span', 'ht-n', '1');
    caja.append(t, campo('nombre', nm), campo('categoría', ct), campo('cantidad', h('div', 'ht-cant', null, [boton('tecla redondo', null, function () { n = Math.max(1, n - 1); nn.textContent = n }, [ico('menos')], 'Una menos'), nn, boton('tecla redondo', null, function () { n++; nn.textContent = n }, [ico('mas')], 'Una más')])),
      boton('tecla ancha prin', 'añadir', function () {
        var nombre = nm.value.trim(); if (!nombre) { nm.focus(); return }
        var slug = T.norm(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'pieza', base = slug, i = 2;
        while (S.cat.some(function (c) { return c.slug === slug })) slug = base + '-' + i++;
        var c = { id: uuid(), slug: slug, nombre: nombre, categoria: ct.value, kind: ct.value === 'herramienta' ? 'herramienta' : 'pieza', pines: [] };
        encola('taller_catalogo', c); var it = { id: uuid(), catalogo_id: c.id, cantidad: n, unidad: 'ud', ubicacion_id: null, estado: 'nuevo', foto_path: null, notas: null, origen: null, verificado: true, duda: null };
        encola('taller_inventario', it); aviso(nombre + ' · añadida'); abreItem(it.id); pinta();
      }));
    if (A() && A().abreHoja) A().abreHoja('#h-taller'); setTimeout(function () { nm.focus() }, 120);
  }

  var arriba = function () { var y = raiz && raiz.closest('.pagina'); if (y) y.scrollTop = 0 };
  function pintaProyectos() {
    var nv = h('div', 't-busca t-nuevo'), inp = h('input'); inp.placeholder = 'proyecto nuevo…'; inp.maxLength = 120; inp.setAttribute('aria-label', 'Nombre del proyecto nuevo'); inp.autocomplete = 'off';
    var crea = function () { var t = inp.value.trim(); if (!t) { inp.focus(); return } var p = { id: uuid(), titulo: t, estado: 'idea', portfolio_ref: null, placa: null, netlist: null, pasos: [], bom: [], codigo: null, codigo_url: null, notas: null, plantilla: null, plantilla_v: null }; encola('taller_proyectos', p); proId = p.id; pinta(); arriba() };
    inp.onkeydown = function (ev) { if (ev.key === 'Enter') crea() };
    nv.append(ico('mas'), inp, boton('tecla redondo t-mas', null, crea, [ico('ok')], 'Crear proyecto'));
    raiz.appendChild(nv);
    var dest = D.planos.filter(function (p) { return p.destacado }).map(function (p) { return p.id }), esDest = function (p) { return dest.indexOf(p.plantilla) >= 0 && p.estado !== 'hecho' };
    [['destacado', S.pro.filter(esDest)]].concat(T.ESTADOS_PRO.map(function (est) { return [est, S.pro.filter(function (p) { return p.estado === est && !esDest(p) })] })).forEach(function (g) {
      var est = g[0], ps = g[1]; if (!ps.length) return;
      var sec = h('section', 't-col'); sec.appendChild(h('h2', 'mono', null, [h('span', null, T.NOM_PRO[est] || 'destacado'), h('span', 'n', String(ps.length))]));
      ps.forEach(function (p) {
        var e = T.estadoBom(p.bom, S, p.id), falta = e.filter(function (x) { return x.estado === 'falta' }).length;
        var datos = e.length ? [h('span', null, (e.length - falta) + '/' + e.length + ' piezas')].concat(falta ? [h('span', 'falta', 'faltan ' + falta)] : []) : [h('span', null, 'sin piezas')];
        if (p.netlist) datos.push(h('span', null, 'plano'));
        sec.appendChild(boton('t-pro', null, function () { proId = p.id; pinta(); arriba() }, [
          h('span', 'cab', null, [h('i', 'pip' + (falta ? '' : ' verde')), h('span', 'mono', p.portfolio_ref || T.NOM_PRO[p.estado])]), h('b', null, p.titulo), h('span', 'datos', null, datos)]));
      });
      raiz.appendChild(sec);
    });
  }
  function guardaPro(p, cambios) { encola('taller_proyectos', Object.assign({}, porId(S.pro, p.id), cambios)); pinta() }
  function pintaProyecto(p) {
    var cab = h('div', 't-pcab'), atras = boton('tecla redondo', null, function () { proId = null; pinta(); arriba() }, [ico('atras')], 'Volver a proyectos'); atras.setAttribute('data-atras', '');
    var tt = h('input', 't-titulo'); tt.value = p.titulo; tt.maxLength = 120; tt.setAttribute('aria-label', 'Nombre del proyecto');
    tt.onchange = function () { var v = tt.value.trim(); if (v && v !== p.titulo) guardaPro(p, { titulo: v }) };
    cab.append(atras, h('div', 'tt', null, [tt, h('span', 'mono', p.portfolio_ref ? 'proyecto · ' + p.portfolio_ref : 'proyecto')]));
    raiz.appendChild(cab);
    var est = h('div', 'ht-chips t-estados'); est.setAttribute('role', 'group'); est.setAttribute('aria-label', 'Estado del proyecto');
    T.ESTADOS_PRO.forEach(function (e) { var b = boton('chip', T.NOM_PRO[e], function () { if (p.estado !== e) guardaPro(p, { estado: e }) }); b.setAttribute('aria-pressed', p.estado === e); est.appendChild(b) });
    raiz.appendChild(est);
    if (p.netlist) raiz.appendChild(boton('tecla ancha t-verplano', null, function () { planoId = p.id; pinta(); arriba() }, [ico('lista'), h('span', null, 'ver plano')]));
    var e = T.estadoBom(p.bom, S, p.id), faltan = e.filter(function (x) { return x.estado === 'falta' }), editable = !p.netlist;
    var b5 = bloque('piezas', !e.length ? null : faltan.length ? faltan.length + ' faltan' : 'tienes todo'), ul = h('ul', 't-bom t-bom3');
    if (!e.length) b5.appendChild(h('p', 's', editable ? 'Sin piezas. Si es solo software, así se queda.' : 'Sin piezas.'));
    e.forEach(function (x) {
      var nums = h('span', 'tres mono', null, [h('span', null, 'libre ' + x.libre), h('span', null, 'reserv. ' + x.mio), h('span', x.falta ? 'f' : null, 'falta ' + x.falta)]);
      var li = h('li', 'b-' + x.estado, null, [h('span', 'q mono', x.pide + '×'), h('span', 'tx', null, [h('b', null, x.nombre), nums].concat(x.duda ? [h('span', 's', 'por contar')] : []))]);
      li.appendChild(boton3d(x.slug, x.nombre));
      if (editable) li.appendChild(boton('t-quita', null, function () { guardaPro(p, { bom: p.bom.filter(function (b) { return b.slug !== x.slug }) }) }, [ico('x')], 'Quitar ' + x.nombre));
      else li.appendChild(h('span', 'est mono', x.estado === 'falta' ? 'falta' : x.estado === 'reservado' ? 'tuyo' : 'tengo'));
      ul.appendChild(li);
    });
    if (e.length) b5.appendChild(ul);
    if (editable) {
      var sel = h('select', 'ht-sel'); sel.setAttribute('aria-label', 'Pieza');
      catalogo().slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es') }).forEach(function (c) { var o = h('option', null, c.nombre); o.value = c.slug; sel.appendChild(o) });
      var n = h('input', 't-num'); n.type = 'number'; n.min = '1'; n.max = '999'; n.value = '1'; n.inputMode = 'numeric'; n.setAttribute('aria-label', 'Cantidad');
      b5.appendChild(h('div', 't-add', null, [sel, n, boton('tecla', 'añadir', function () {
        var k = Math.max(1, Math.min(999, parseInt(n.value, 10) || 1)), bom = (p.bom || []).map(function (b) { return Object.assign({}, b) }), ya = bom.filter(function (b) { return b.slug === sel.value })[0];
        if (ya) ya.cantidad += k; else bom.push({ slug: sel.value, cantidad: k }); guardaPro(p, { bom: bom });
      })]));
    } else b5.appendChild(h('p', 's', 'Las piezas salen del plano.'));
    var nuevas = T.reservaLoQueTengo(p.bom, S, p.id);
    if (nuevas.length) b5.appendChild(h('div', 'acc', null, [boton('tecla', 'reservar lo que tengo', function () { nuevas.forEach(function (r) { encola('taller_reservas', Object.assign(r, { id: r.id || uuid() })) }); aviso('reservado para ' + p.titulo); pinta() })]));
    if (faltan.length && p.estado !== 'hecho') b5.appendChild(h('p', 's', 'Lo que falta va a compras.'));
    raiz.appendChild(b5);
    var b8 = bloque('notas'), nt = h('textarea', 'ht-notas'); nt.rows = 4; nt.maxLength = 8000; nt.value = p.notas || ''; nt.placeholder = 'qué es, qué falta decidir…'; nt.setAttribute('aria-label', 'Notas del proyecto');
    nt.onchange = function () { encola('taller_proyectos', Object.assign({}, porId(S.pro, p.id), { notas: nt.value.trim() || null })) };
    b8.appendChild(nt); raiz.appendChild(b8);
    if (!p.plantilla) raiz.appendChild(boton('t-borra', 'borrar proyecto', function () { if (!W.confirm || W.confirm('¿Borrar ' + p.titulo + '?')) { quita('taller_proyectos', p.id); proId = null; pinta() } }));
  }

  var euros = function (v) { return v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' };
  function pintaCompras() {
    var l = T.compras(S, D.precios), pend = l.filter(function (x) { return !x.comprado }), suma = pend.reduce(function (s, x) { return s + (x.total || 0) }, 0);
    if (!l.length) { raiz.appendChild(h('p', 'vacia', 'No falta nada para tus proyectos.')); return }
    raiz.appendChild(h('section', 't-kit t-suma', null, [h('i', 'pip'), h('div', 'tx', null, [h('b', null, pend.length ? '≈ ' + euros(suma) : 'todo comprado'), h('span', 'mono', pend.length + ' por comprar · precio orientativo, sin comprobar')])]));
    var ul = h('ul', 't-compras');
    l.forEach(function (x) {
      var li = h('li', x.comprado ? 'comprado' : null);
      li.appendChild(h('div', 'fila1', null, [h('span', 'q mono', x.cantidad + '×'), h('span', 'tx', null, [h('b', null, x.nombre), h('span', 's', x.proyectos.length ? x.proyectos.join(' · ') : 'ya no lo pide ningún proyecto')]),
        h('span', 'pr mono', x.total == null ? '¿ €?' : '≈ ' + euros(x.total))]));
      li.appendChild(h('span', 'aviso mono', 'precio orientativo, sin comprobar'));
      var pr = h('input', 't-num'); pr.type = 'number'; pr.min = '0'; pr.step = '0.01'; pr.inputMode = 'decimal'; pr.value = x.precio == null ? '' : String(x.precio); pr.placeholder = '€/ud'; pr.setAttribute('aria-label', 'Precio por unidad de ' + x.nombre);
      pr.onchange = function () { var v = pr.value === '' ? null : Math.max(0, Math.round(parseFloat(pr.value.replace(',', '.')) * 100) / 100); encola('taller_compras', T.filaCompra(x, { precio_est: isNaN(v) ? null : v }, uuid)); pinta() };
      var ti = h('input', 'ht-txt'); ti.maxLength = 200; ti.value = x.tienda; ti.placeholder = 'tienda, nota…'; ti.setAttribute('aria-label', 'Tienda de ' + x.nombre);
      ti.onchange = function () { encola('taller_compras', T.filaCompra(x, { tienda: ti.value.trim() || null }, uuid)) };
      li.appendChild(h('div', 'fila2', null, [h('label', 'eur', null, [pr, h('span', 'mono', '€/ud')]), ti]));
      var acc = h('div', 'acc'), cb = boton('tecla' + (x.comprado ? ' on' : ''), null, function () { encola('taller_compras', T.filaCompra(x, { estado: x.comprado ? 'pendiente' : 'comprado' }, uuid)); pinta() }, [ico('ok'), h('span', null, 'comprado')]);
      cb.setAttribute('aria-pressed', x.comprado); acc.appendChild(cb);
      if (x.comprado) acc.appendChild(boton('tecla prin', null, function () {
        var m = T.alInventario(x, S, uuid); if (m.cat) encola('taller_catalogo', m.cat); encola('taller_inventario', m.inv); if (m.quita) quita('taller_compras', m.quita);
        aviso(x.cantidad + ' × ' + x.nombre + ' · al inventario'); pinta();
      }, [ico('mas'), h('span', null, 'al inventario')]));
      li.appendChild(acc); ul.appendChild(li);
    });
    raiz.appendChild(ul);
  }
  var nomPin = function (ext, P) {
    var i = ext.indexOf(':'), id = ext.slice(0, i), pin = ext.slice(i + 1); if (id === 'riel') return pin === '+' ? 'riel +' : 'riel −';
    var c = P[id]; if (!c) return ext; if (c.categoria === 'placa') return T.etiqueta(pin, c.slug) + ' · ' + (c.corto || c.nombre);
    var q = (c.huella || []).filter(function (x) { return x.p === pin })[0], et = q && q.marca ? q.marca : /^\d(\.[lr])?$/.test(pin) ? 'pata ' + pin[0] : pin;
    return et + ' · ' + (c.corto || c.nombre);
  };
  function bloque(titulo, dato) { var s = h('section', 't-bloque'); s.appendChild(h('h2', 'mono', null, [h('i', 'pip'), h('span', null, titulo)].concat(dato ? [h('span', 'n', dato)] : []))); return s }
  function pintaPlano(p) {
    var cat = catalogo(), nl = p.netlist, cm = {}; cat.forEach(function (c) { cm[c.slug] = c });
    var P = {}; (nl.piezas || []).forEach(function (x) { P[x.id] = cm[x.tipo] });
    var placa = (T.placaDe(nl.placa) || {}).nombre || '', sim = D.sim;
    var cab = h('div', 't-pcab'), atras = boton('tecla redondo', null, function () { planoId = null; proId = p.id; pinta() }, [ico('atras')], 'Volver al proyecto'); atras.setAttribute('data-atras', '');
    cab.append(atras, h('div', 'tt', null, [h('b', null, p.titulo), h('span', 'mono', [p.portfolio_ref, placa].filter(Boolean).join(' · '))]));
    raiz.appendChild(cab);
    var est = h('div', 'ht-chips t-estados'); est.setAttribute('role', 'group'); est.setAttribute('aria-label', 'Estado del proyecto');
    T.ESTADOS_PRO.forEach(function (e) { var b = boton('chip', T.NOM_PRO[e], function () { encola('taller_proyectos', Object.assign({}, p, { estado: e })); pinta() }); b.setAttribute('aria-pressed', p.estado === e); est.appendChild(b) });
    raiz.appendChild(est);
    var b1 = bloque('plano'), sc = h('div', 't-svg'); sc.setAttribute('tabindex', '0'); sc.setAttribute('aria-label', 'Plano, desliza de lado');
    sc.innerHTML = T.svg(nl, cat);
    var w = h('div', 'acc');
    w.append(boton('tecla prin', null, function () { ver3dPlano(p) }, [ico('cubo'), h('span', null, 'ver en 3D')]));
    if (sim) w.append(boton('tecla', null, function () { copia(JSON.stringify(T.simula(nl, cat), null, 2), sim.archivo + ' copiado · pégalo en ' + sim.web) }, [ico('lista'), h('span', null, 'copiar para ' + sim.nombre)]));
    var ent = boton('tecla', 'ver entero', function () { var on = sc.classList.toggle('encaja'); ent.textContent = on ? 'ver grande' : 'ver entero' }); w.append(ent);
    b1.append(sc, h('p', 's', 'Desliza de lado. Los números son los cables de la tabla; la placa va fuera, con cables M-H.'), w); raiz.appendChild(b1);
    var v = T.validaNetlist(nl, cat), av = v.errores.map(function (x) { return ['mal', x] }).concat(v.avisos.map(function (x) { return ['ojo', x] }), (nl.avisos || []).map(function (x) { return ['nota', x] }));
    if (av.length) { var b2 = bloque('ojo'), ul = h('ul', 't-avisos'); av.forEach(function (a) { ul.appendChild(h('li', a[0], a[1])) }); b2.appendChild(ul); raiz.appendChild(b2) }
    var b3 = bloque('pines ' + (placa ? 'del ' + placa : 'de la placa')), ul3 = h('ul', 't-pines');
    T.pinesPlaca(nl, cat).forEach(function (x) { ul3.appendChild(h('li', null, null, [h('b', 'mono', x.etiqueta), h('span', null, x.va.map(function (e) { return nomPin(e, P) }).join(', ') + (x.riel ? (x.va.length ? ' · ' : '') + 'riel ' + (x.riel === '+' ? '+' : '−') : ''))])) });
    b3.appendChild(ul3); raiz.appendChild(b3);
    var tb = T.tabla(nl, cat), b4 = bloque('pin a pin', tb.filter(function (x) { return x.n }).length + ' cables'), ol = h('ol', 't-tabla');
    tb.forEach(function (x) {
      var li = h('li', x.n ? null : 'misma'), pt = h('i', 'dot c-' + (x.color || 'none'));
      li.append(h('span', 'nn mono', x.n ? String(x.n) : '·'), pt, h('span', 'tx', null, [h('b', null, nomPin(x.de, P) + ' → ' + nomPin(x.a, P)), h('span', 's', x.donde + (x.tipo ? ' · ' + x.tipo : ''))]));
      ol.appendChild(li);
    });
    b4.appendChild(ol); raiz.appendChild(b4);
    var e = T.estadoBom(p.bom, S, p.id), faltan = e.filter(function (x) { return x.estado === 'falta' }), b5 = bloque('piezas', faltan.length ? faltan.length + ' faltan' : 'tienes todo'), ul5 = h('ul', 't-bom');
    e.forEach(function (x) { ul5.appendChild(h('li', 'b-' + x.estado, null, [h('span', 'q mono', x.pide + '×'), h('span', 'tx', null, [h('b', null, x.nombre), h('span', 's', x.estado === 'falta' ? 'falta' + (x.falta > 1 ? 'n ' + x.falta : ' 1') + (x.tengo ? ' · tienes ' + x.tengo : '') : x.estado === 'reservado' ? 'reservado' : 'tienes ' + x.libre + (x.libre === 1 ? ' libre' : ' libres') + (x.duda ? ' · por contar' : ''))]), boton3d(x.slug, x.nombre), h('span', 'est mono', x.estado === 'falta' ? 'falta' : x.estado === 'reservado' ? 'tuyo' : 'tengo')])) });
    b5.appendChild(ul5);
    var nuevas = T.reservaLoQueTengo(p.bom, S, p.id);
    if (nuevas.length) b5.appendChild(h('div', 'acc', null, [boton('tecla', 'reservar lo que tengo', function () { nuevas.forEach(function (r) { encola('taller_reservas', Object.assign(r, { id: r.id || uuid() })) }); aviso('reservado para ' + p.titulo); pinta() })]));
    raiz.appendChild(b5);
    var ps = p.pasos || [], b6 = bloque('pasos', ps.filter(function (s) { return s.hecho }).length + '/' + ps.length), ol6 = h('ol', 't-pasos');
    ps.forEach(function (s, i) {
      var li = h('li', s.hecho ? 'hecho' : null), bt = boton('t-paso', null, function () { var np = ps.map(function (x, j) { return j === i ? { t: x.t, hecho: !x.hecho } : x }); encola('taller_proyectos', Object.assign({}, p, { pasos: np })); pinta() }, [h('span', 'caja', null, [ico('ok')]), h('span', 'nn mono', String(i + 1)), h('span', 'tx', s.t)]);
      bt.setAttribute('aria-pressed', !!s.hecho); li.appendChild(bt); ol6.appendChild(li);
    });
    b6.appendChild(ol6); raiz.appendChild(b6);
    if (p.codigo) {
      var b7 = bloque('código', D.codigo), pre = h('pre', 't-cod'), code = h('code', null, p.codigo), mas = boton('t-vermas', 'ver todo', function () { pre.classList.toggle('abierto'); mas.textContent = pre.classList.contains('abierto') ? 'recoger' : 'ver todo' });
      pre.appendChild(code); b7.append(pre, h('div', 'acc', null, [boton('tecla', null, function () { copia(p.codigo, 'código copiado') }, [ico('lista'), h('span', null, 'copiar código')]), mas])); raiz.appendChild(b7);
    }
    if (p.notas) { var b8 = bloque('notas'), ul8 = h('ul', 't-notas'); p.notas.split('\n').forEach(function (l) { if (l.trim()) ul8.appendChild(h('li', /^sin verificar/i.test(l) ? 'sd' : null, l)) }); b8.appendChild(ul8); raiz.appendChild(b8) }
  }

  function pintaAprende() {
    var cont = h('div', 't-aprende'); raiz.appendChild(cont);
    if (W.LiosTallerAprende && W.LiosTallerSaber) { W.LiosTallerAprende.lista(cont); return }
    cont.appendChild(h('p', 'vacia', 'Cargando…'));
    carga3d(true).then(function () { if (cont.isConnected) W.LiosTallerAprende.lista(cont) }, function () { cont.textContent = ''; cont.appendChild(h('p', 'vacia fallo', 'No se pudo cargar. Prueba otra vez.')) });
  }

  function carga(src) { return new Promise(function (ok, no) { var s = d.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; d.head.appendChild(s) }) }
  function monta(el) {
    raiz = h('div', 't-raiz'); el.appendChild(raiz); raiz.appendChild(h('p', 'vacia', 'Cargando…'));
    var info = (W.LIOS_SECCIONES || []).filter(function (s) { return s.id === 'taller' })[0] || { extra: ['secciones/taller_nucleo.js', 'secciones/taller_datos.js'] };
    var faltan = info.extra.filter(function (f) { return /nucleo/.test(f) ? !W.LiosTaller : !W.LiosTallerDatos });
    faltan.reduce(function (p, f) { return p.then(function () { return carga(f) }) }, Promise.resolve()).then(function () {
      T = W.LiosTaller; D = W.LiosTallerDatos; if (D.usa && W.LiosPrivado && W.LiosPrivado.taller) D.usa(W.LiosPrivado.taller());
      var x = lee(LS); cola = lee(LSC) || [];
      if (x && Array.isArray(x.cat) && x.cat.length) S = { cat: x.cat, inv: x.inv || [], ubi: x.ubi || [], res: x.res || [], pro: x.pro || [], com: x.com || [] }; else siembra();
      plantillas(); pinta(); var vacio = !S.pro.length;
      var tr = trae(); if (W.LiosCarga) W.LiosCarga.con('taller', tr).catch(function () {});
      tr.then(function (ok) { if (ok) { if (vacio && vista === 'inv' && !itemId && !q && !comprobar) vista = null; pinta(); if (itemId) pintaHoja() } });
      W.addEventListener('online', function () { sube() });
    }, function () { raiz.textContent = ''; raiz.appendChild(h('p', 'vacia fallo', 'No se pudo cargar el taller. Prueba otra vez.')) });
  }
  LiosSecciones.registra({ id: 'taller', titulo: 'Taller', icono: 'taller', monta: monta });
})();

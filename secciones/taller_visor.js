(function () {
  'use strict';
  var W = window, d = document, hoja = null, vivo = null;
  var h = function (tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
  var boton = function (cls, txt, fn, et) { var b = h('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; if (et) b.setAttribute('aria-label', et); return b };
  function ico(id) { var s = d.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = d.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + id); s.appendChild(u); return s }
  function hayWebGL() { try { var c = d.createElement('canvas'); return !!(W.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))) } catch (e) { return false } }
  var calma = function () { return !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches) };
  var NO3D = 'Este móvil no puede dibujar en 3D ahora mismo.';

  function laHoja(A) {
    if (hoja) return hoja;
    hoja = h('section', 'hojaf alta'); hoja.id = 'h-taller3d'; hoja.setAttribute('role', 'dialog'); hoja.setAttribute('aria-labelledby', 'h-taller3d-t'); hoja.inert = true;
    var x = boton('hoja-x', null, function () { if (A && A.cierraHoja) A.cierraHoja() }, 'Cerrar'); x.appendChild(ico('x'));
    hoja.append(x, h('i', 'tirador'), h('div', 't3-caja'));
    var ref = d.getElementById('velo'); (ref ? ref.parentNode : d.body).appendChild(hoja);
    new MutationObserver(function () { if (!hoja.classList.contains('si') && vivo) libera() }).observe(hoja, { attributes: true, attributeFilter: ['class'] });
    return hoja;
  }
  function libera() {
    var v = vivo; vivo = null; if (!v) return;
    v.quita.forEach(function (f) { f() });
    if (v.raf) W.cancelAnimationFrame(v.raf);
    v.desechos.forEach(function (x) { if (x && x.dispose) x.dispose() });
    Object.keys(v.variantes).forEach(function (k) { v.variantes[k].dispose() });
    if (v.modelo) v.modelo.libera();
    if (v.cache && W.LiosTallerModelos) W.LiosTallerModelos.libera(v.cache);
    if (v.r) { v.r.dispose(); if (v.r.forceContextLoss) v.r.forceContextLoss(); }
    if (v.lienzo) v.lienzo.remove();
  }

  function prepara(A, titulo) {
    var caja = laHoja(A).querySelector('.t3-caja');
    libera(); caja.textContent = '';
    var t = h('h3', null, titulo); t.id = 'h-taller3d-t'; caja.appendChild(t);
    var marco = h('div', 't3-marco'); marco.setAttribute('data-sin-arrastre', ''); caja.appendChild(marco);
    var pie = h('div', 't3-pie'); caja.appendChild(pie);
    if (A && A.abreHoja) A.abreHoja('#h-taller3d');
    return { caja: caja, marco: marco, pie: pie };
  }

  function motor(marco) {
    var THREE = W.THREE;
    if (!THREE || !hayWebGL()) { marco.classList.add('sin'); marco.appendChild(h('p', 't3-no', NO3D)); return null }
    var r;
    try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }) } catch (e) { marco.classList.add('sin'); marco.appendChild(h('p', 't3-no', NO3D)); return null }
    var v = vivo = { r: r, quita: [], raf: 0, modelo: null, cache: null, lienzo: r.domElement, desechos: [], variantes: {}, tocables: [], alTocar: null, etqs: [], anima: null };
    r.setPixelRatio(Math.min(W.devicePixelRatio || 1, 2)); r.setClearColor(0x000000, 0);
    if (THREE.SRGBColorSpace) r.outputColorSpace = THREE.SRGBColorSpace;
    r.domElement.className = 't3-lienzo'; marco.appendChild(r.domElement);
    v.capa = h('div', 't3-etqs'); marco.appendChild(v.capa);
    var escena = v.escena = new THREE.Scene(), cam = v.cam = new THREE.PerspectiveCamera(35, 1, 0.5, 4000);
    escena.add(new THREE.HemisphereLight(0xdedcd6, 0x0a0a0a, 1.1));
    var luz = new THREE.DirectionalLight(0xffffff, 1.6); luz.position.set(-0.6, 1, 0.8); escena.add(luz);
    var roja = new THREE.DirectionalLight(0xd8d8d4, 1.2); roja.position.set(0.8, 0.12, -1); escena.add(roja);

    var R0 = 1, o = v.o = {}, tmp = new THREE.Vector3(); v.radio = 50; v.centro = new THREE.Vector3(); v.vista = { th: -0.6, ph: 1.0 };
    var encaja = function () { var v2 = cam.fov * Math.PI / 360, h2 = Math.atan(Math.tan(v2) * cam.aspect); R0 = v.radio / Math.sin(Math.min(v2, h2)) * 0.95 };
    v.inicio = function () { o.th = v.vista.th; o.ph = v.vista.ph; o.r = R0; v.pide() };
    v.pide = function () { if (!v.raf && vivo === v) v.raf = W.requestAnimationFrame(dibuja) };
    function dibuja(ts) {
      v.raf = 0; if (vivo !== v) return;
      if (v.anima && v.anima(ts)) v.pide();
      o.ph = Math.max(0.12, Math.min(Math.PI - 0.12, o.ph)); o.r = Math.max(R0 * 0.25, Math.min(R0 * 3, o.r));
      cam.position.set(v.centro.x + o.r * Math.sin(o.ph) * Math.sin(o.th), v.centro.y + o.r * Math.cos(o.ph), v.centro.z + o.r * Math.sin(o.ph) * Math.cos(o.th)); cam.lookAt(v.centro);
      r.render(escena, cam);
      var w = marco.clientWidth, hh = marco.clientHeight;
      v.etqs.forEach(function (e) {
        tmp.copy(e.p).project(cam); var fuera = tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05;
        e.el.classList.toggle('oculta', fuera);
        if (!fuera) e.el.style.transform = 'translate(' + Math.round((tmp.x + 1) / 2 * w) + 'px,' + Math.round((1 - tmp.y) / 2 * hh) + 'px)';
      });
    }
    v.mide = function () { var w = marco.clientWidth, hh = marco.clientHeight; if (!w || !hh) return; r.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); encaja(); if (o.r == null) v.inicio(); v.pide() };
    v.encaja = function (radio, centro) { v.radio = radio; if (centro) v.centro.set(centro[0], centro[1], centro[2]); encaja(); v.inicio() };
    if (W.ResizeObserver) { var ro = new ResizeObserver(v.mide); ro.observe(marco); v.quita.push(function () { ro.disconnect() }) }

    var dedos = {}, dist0 = 0, r0 = 0, el = r.domElement, toque = null;
    var lista = function () { return Object.keys(dedos).map(function (k) { return dedos[k] }) };
    var separa = function () { var l = lista(); return Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) };
    var on = function (t, ev, f, op) { t.addEventListener(ev, f, op); v.quita.push(function () { t.removeEventListener(ev, f, op) }) };
    on(el, 'pointerdown', function (ev) {
      try { el.setPointerCapture(ev.pointerId) } catch (e) {} dedos[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var n = lista().length; toque = n === 1 ? { x: ev.clientX, y: ev.clientY, t: Date.now(), lejos: 0 } : null;
      if (n === 2) { dist0 = separa(); r0 = o.r }
    });
    on(el, 'pointermove', function (ev) {
      var p = dedos[ev.pointerId]; if (!p) return; var dx = ev.clientX - p.x, dy = ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY;
      if (toque) toque.lejos = Math.max(toque.lejos, Math.hypot(ev.clientX - toque.x, ev.clientY - toque.y));
      var n = lista().length;
      if (n === 1) { if (!toque || toque.lejos > 6) { o.th -= dx * 0.0085; o.ph -= dy * 0.0085; v.pide() } }
      else if (n === 2 && dist0) { o.r = r0 * dist0 / Math.max(10, separa()); v.pide() }
    });
    var ray = new THREE.Raycaster(), pt = new THREE.Vector2();
    var visible = function (x) { while (x) { if (!x.visible) return false; x = x.parent } return true };
    v.pica = function (cx, cy) {
      var b = el.getBoundingClientRect(); pt.set((cx - b.left) / b.width * 2 - 1, -((cy - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(pt, cam);
      var hs = ray.intersectObjects(v.tocables, true).filter(function (x) { return x.object.isMesh && visible(x.object) && x.object.userData.toca !== false });
      return hs[0] || null;
    };
    var suelta = function (ev) {
      var t = toque, n = lista().length; delete dedos[ev.pointerId]; dist0 = 0;
      if (ev.type === 'pointerup' && t && n === 1 && t.lejos <= 6 && Date.now() - t.t < 450 && v.alTocar) v.alTocar(v.pica(ev.clientX, ev.clientY));
      toque = null;
    };
    on(el, 'pointerup', suelta); on(el, 'pointercancel', suelta);
    on(el, 'wheel', function (ev) { ev.preventDefault(); o.r *= Math.exp(ev.deltaY * 0.0012); v.pide() }, { passive: false });
    on(el, 'webglcontextlost', function (ev) { ev.preventDefault(); marco.classList.add('sin'); marco.appendChild(h('p', 't3-no', 'El 3D se ha parado. Cierra y vuelve a abrir.')) });

    v.variante = function (m, modo) {
      if (Array.isArray(m)) return m.map(function (x) { return v.variante(x, modo) });
      var k = m.uuid + modo; if (v.variantes[k]) return v.variantes[k];
      var c = m.clone();
      if (modo === 'luz') { if (c.emissive) { c.emissive = new THREE.Color('#ff2a1f'); c.emissiveIntensity = 0.75; c.emissiveMap = null } }
      else if (modo === 'suave') { c.transparent = true; c.opacity = Math.min(c.opacity, 0.35); c.depthWrite = false }
      else if (modo === 'tenue') { c.transparent = true; c.opacity = 0.08; c.depthWrite = false }
      return (v.variantes[k] = c);
    };
    v.tinte = function (me, modo) { var m0 = me.userData.m0 || (me.userData.m0 = me.material); me.material = modo === 'normal' ? m0 : v.variante(m0, modo) };
    v.mide();
    marco.appendChild(h('span', 't3-ayuda mono', 'toca una pieza · un dedo gira · dos acercan'));
    return v;
  }

  function ficha(marco, caja, x) {
    var f = marco.querySelector('.t3-ficha');
    if (!x) { if (f) f.remove(); return }
    if (!f) { f = h('div', 't3-ficha'); f.setAttribute('role', 'status'); marco.appendChild(f) }
    f.textContent = '';
    var cab = h('div', 't3-fcab'), cierra = boton('t3-fx', null, function () { f.remove(); if (x.alCerrar) x.alCerrar() }, 'Cerrar la ficha'); cierra.appendChild(ico('x'));
    cab.append(h('b', null, x.titulo), cierra); f.appendChild(cab);
    if (x.sub) f.appendChild(h('span', 't3-fsub mono', x.sub));
    f.appendChild(h('p', null, x.txt));
    if (x.extra) f.appendChild(h('p', 't3-faqui', x.extra));
    var S = W.LiosTallerSaber, ls = (x.aprende || []).filter(function (id, i, l) { return l.indexOf(id) === i && S && S.leccion(id) });
    if (ls.length) {
      var ap = h('div', 't3-fapr');
      ls.forEach(function (id) { var b = boton('chip', null, function () { leccion(caja, id) }); b.append(ico('notas'), h('span', null, S.leccion(id).titulo)); ap.appendChild(b) });
      f.appendChild(ap);
    }
  }
  function leccion(caja, id) {
    var L = W.LiosTallerAprende; if (!L) return;
    var c = caja.querySelector('.t3-leccion'); if (!c) { c = h('section', 't3-leccion'); caja.appendChild(c) }
    L.pinta(c, id, function () { c.remove() });
    if (c.scrollIntoView) c.scrollIntoView({ block: 'nearest', behavior: calma() ? 'auto' : 'smooth' });
  }

  function marcaZona(v, malla, zona, zLocal) {
    var THREE = W.THREE, G = W.LiosTallerModelos.PB;
    if (!v.marca) {
      v.marca = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#ff2a1f', emissive: '#ff2a1f', emissiveIntensity: 0.9, transparent: true, opacity: 0.85 }));
      v.marca.userData.toca = false; v.desechos.push(v.marca.geometry, v.marca.material);
    }
    var m = v.marca; if (m.parent) m.parent.remove(m);
    if (!zona) { v.pide(); return }
    var y = G.H / 2 + 0.2, abajo = zLocal > 0;
    if (zona.id === 'tira') { var arriba = 'abcde'.indexOf(zona.fila) >= 0, z0 = G.filaZ(arriba ? 'a' : 'f'), z1 = G.filaZ(arriba ? 'e' : 'j'); m.scale.set(1.6, 0.3, z1 - z0 + 2); m.position.set(G.colX(zona.col) - G.L / 2, y, (z0 + z1) / 2 - G.A / 2) }
    else if (zona.id === 'riel-mas' || zona.id === 'riel-menos') { var k = (zona.id === 'riel-mas' ? '+' : '-') + (abajo ? '' : 't'), x0 = G.rielX[0], x1 = G.rielX[G.rielX.length - 1]; m.scale.set(x1 - x0 + 2, 0.3, 1.4); m.position.set((x0 + x1) / 2 - G.L / 2, y, G.RIEL[k] - G.A / 2) }
    else if (zona.id === 'canal') { m.scale.set(G.L - 4, 0.3, 3.4); m.position.set(0, y, 27.5 - G.A / 2) }
    else { v.pide(); return }
    malla.add(m); v.pide();
  }
  function zonaDe(hit) {
    var S = W.LiosTallerSaber, G = W.LiosTallerModelos.PB, p = hit.object.worldToLocal(hit.point.clone());
    var x = p.x + G.L / 2, z = p.z + G.A / 2, zona = S.zonaProtoboard(G, x, z), info = S.parte('protoboard', zona.id);
    zona.col = G.colDe(x); zona.fila = G.filaDe(z);
    return { zona: zona, zLocal: p.z, info: info };
  }

  function abre(pieza, A) {
    var M = W.LiosTallerModelos, THREE = W.THREE, m = M.modeloDe(pieza), u = prepara(A, m.nombre);
    u.pie.appendChild(h('span', 't3-med mono', m.medidas + (m.dims.nota ? ' · ' + m.dims.nota : '')));
    if (m.generico) u.caja.appendChild(h('p', 's t3-gen', 'Aún no hay modelo de esta pieza: es una caja de tamaño orientativo.'));
    var v = motor(u.marco); if (!v) return;
    var mod = v.modelo = M.construye(THREE, m, d); v.escena.add(mod.grupo); v.tocables = [mod.grupo];
    v.etqs = mod.etiquetas.map(function (e) { var s = h('span', 't3-etq mono', e.t); v.capa.appendChild(s); return { el: s, p: e.p } });
    v.encaja(mod.radio, [0, 0, 0]);
    var luces = [];
    var apaga = function () { luces.forEach(function (x) { v.tinte(x, 'normal') }); luces = []; marcaZona(v, null, null) };
    v.alTocar = function (hit) {
      apaga();
      if (!hit) { ficha(u.marco, u.caja, null); v.pide(); return }
      var ud = hit.object.userData, info, extra = null;
      if (ud.zona) { var z = zonaDe(hit); info = z.info; extra = z.zona.extra || null; marcaZona(v, hit.object, z.zona, z.zLocal) }
      else { info = ud; mod.grupo.traverse(function (x) { if (x.isMesh && x.userData.id === ud.id) { v.tinte(x, 'luz'); luces.push(x) } }) }
      ficha(u.marco, u.caja, { titulo: info.nombre, txt: info.txt, extra: extra, aprende: info.aprende, alCerrar: function () { apaga(); v.pide() } });
      v.pide();
    };
    var reset = boton('tecla t3-reset', null, function () { v.inicio() }, 'Centrar la vista'); reset.append(ico('vuelta'), h('span', null, 'centrar'));
    u.pie.appendChild(reset);
  }

  function abrePlano(plano, cat, extra, A) {
    var M = W.LiosTallerModelos, Mt = W.LiosTallerMontaje, S = W.LiosTallerSaber, THREE = W.THREE;
    var u = prepara(A, plano.titulo || 'Plano');
    var m = Mt.monta(plano.netlist, cat, extra || {}), pasos = Mt.pasos({ pasos: plano.pasos, pasos3d: extra && extra.pasos3d }, m);
    var chips = h('div', 'ht-chips t3-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Ver solo una señal');
    u.caja.insertBefore(chips, u.pie);
    var bDes = boton('tecla t3-des'), bPaso = boton('tecla t3-bpaso'), bCen = boton('tecla t3-reset', null, null, 'Centrar la vista');
    bDes.append(ico('cubo'), h('span', null, 'despiezar')); bPaso.append(ico('lista'), h('span', null, 'paso a paso')); bCen.append(ico('vuelta'), h('span', null, 'centrar'));
    u.pie.classList.add('t3-pie3'); u.pie.append(bDes, bPaso, bCen);
    var barra = h('div', 't3-paso'); barra.hidden = true; u.caja.insertBefore(barra, u.pie.nextSibling);
    var v = motor(u.marco); if (!v) return;
    var cache = v.cache = { geos: {}, mats: {} }, porId = {}, grupos = {}, cables = {};
    m.piezas.forEach(function (x) { porId[x.id] = x });
    var pb = M.construye(THREE, M.modeloDe({ slug: 'protoboard-830', nombre: 'Protoboard' }), d, { cache: cache, centra: false }); v.escena.add(pb.grupo);
    m.piezas.forEach(function (x) {
      var c = M.construye(THREE, x.modelo, d, Object.assign({ cache: cache, centra: false }, x.op)), g = new THREE.Group();
      g.add(c.grupo); g.position.set(x.pos[0], x.pos[1], x.pos[2]); g.userData.pieza = x.id; v.escena.add(g); grupos[x.id] = g;
    });
    var funda = cache.geos._dupont = new THREE.BoxGeometry(2.4, 7, 2.4), mFunda = cache.mats._dupont = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5 });
    var V = function (a) { return new THREE.Vector3(a[0], a[1], a[2]) }, ARRIBA = new THREE.Vector3(0, 1, 0);
    function ponCable(c, t) {
      var sal = c.w.puntas.map(function (q, j) {
        var p = Mt.puntaEn(q, porId, t), dv = V(q.dir).normalize(), f = c.fundas[j];
        f.position.copy(V(p)).addScaledVector(dv, 3.5); f.quaternion.setFromUnitVectors(ARRIBA, dv);
        var e = V(p).addScaledVector(dv, 7); return { p: [e.x, e.y, e.z], dir: q.dir };
      });
      var cp = Mt.curva(sal[0], sal[1]).map(V), viejo = c.tubo.geometry;
      c.tubo.geometry = new THREE.TubeGeometry(new THREE.CubicBezierCurve3(cp[0], cp[1], cp[2], cp[3]), 28, 0.6, 6, false);
      if (viejo) viejo.dispose();
    }
    m.cables.forEach(function (w) {
      if (w.misma) return;
      var mat = cache.mats['_c' + w.hex] || (cache.mats['_c' + w.hex] = new THREE.MeshStandardMaterial({ color: w.hex, roughness: 0.42, emissive: w.hex, emissiveIntensity: 0.08 }));
      var tubo = new THREE.Mesh(new THREE.BufferGeometry(), mat), g = new THREE.Group(), c = { w: w, tubo: tubo, fundas: [new THREE.Mesh(funda, mFunda), new THREE.Mesh(funda, mFunda)], g: g };
      [tubo].concat(c.fundas).forEach(function (x) { x.userData.cable = w.i; g.add(x) });
      v.escena.add(g); cables[w.i] = c; ponCable(c, 0);
    });
    v.quita.push(function () { Object.keys(cables).forEach(function (k) { cables[k].tubo.geometry.dispose() }) });
    var guias = [];
    m.piezas.forEach(function (x) { if (!x.fuera) x.huecos.forEach(function (q) { guias.push({ x: q[0], z: q[1], id: x.id }) }) });
    var gpos = new Float32Array(Math.max(1, guias.length) * 6), gGeo = new THREE.BufferGeometry(); gGeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
    var lineas = new THREE.LineSegments(gGeo, new THREE.LineBasicMaterial({ color: '#ff2a1f', transparent: true, opacity: 0.55 })); lineas.visible = false; v.escena.add(lineas);
    v.desechos.push(gGeo, lineas.material);
    var G = M.PB;
    function ponGuias(t) { guias.forEach(function (q, i) { gpos.set([q.x, G.H, q.z, q.x, G.H + porId[q.id].sube * t, q.z], i * 6) }); gGeo.attributes.position.needsUpdate = true; lineas.visible = t > 0.02 }

    v.tocables = [pb.grupo].concat(Object.keys(grupos).map(function (k) { return grupos[k] }), Object.keys(cables).map(function (k) { return cables[k].g }));
    v.vista = { th: -0.12, ph: 0.82 }; v.encaja(m.radio * 0.86, m.centro);

    var st = { filtro: 'todo', sel: null, paso: -1, t: 0 };
    var hastaPaso = function (k) { var p = {}, c = {}; for (var i = 0; i <= k; i++) { pasos[i].piezas.forEach(function (x) { p[x] = 1 }); pasos[i].cables.forEach(function (x) { c[x] = 1 }) } return { p: p, c: c } };
    function luzCable(c, m0) {
      var k = m0.uuid + 'luzc';
      if (!v.variantes[k]) { var x = m0.clone(); x.emissive = new THREE.Color(c.w.color === 'black' ? '#ff2a1f' : c.w.hex); x.emissiveIntensity = 0.9; v.variantes[k] = x }
      return v.variantes[k];
    }
    function aplica() {
      var vis = st.paso >= 0 ? hastaPaso(st.paso) : null, ya = null, sel = st.sel;
      if (vis) { ya = { p: {}, c: {} }; pasos[st.paso].piezas.forEach(function (x) { ya.p[x] = 1 }); pasos[st.paso].cables.forEach(function (x) { ya.c[x] = 1 }) }
      var cableSel = sel && sel.tipo === 'cable' && cables[sel.i] ? cables[sel.i].w : null;
      var pinSel = sel && sel.tipo === 'pieza' && /^pin:/.test(sel.sub) ? sel.id + ':' + sel.sub.slice(4) : null;
      m.piezas.forEach(function (x) {
        var g = grupos[x.id], modo = 'normal';
        g.visible = !vis || !!vis.p[x.id];
        if (ya) modo = ya.p[x.id] ? 'normal' : 'suave';
        else if (st.filtro !== 'todo' && x.clases.indexOf(st.filtro) < 0) modo = 'tenue';
        if (cableSel) modo = cableSel.piezas.indexOf(x.id) >= 0 ? 'normal' : 'suave';
        g.traverse(function (o) { if (o.isMesh) v.tinte(o, sel && sel.tipo === 'pieza' && sel.id === x.id && o.userData.id === sel.sub ? 'luz' : modo) });
      });
      Object.keys(cables).forEach(function (k) {
        var c = cables[k], w = c.w, modo = 'normal', m0 = c.tubo.userData.m0 || (c.tubo.userData.m0 = c.tubo.material);
        c.g.visible = !vis || !!vis.c[w.i];
        if (ya) modo = ya.c[w.i] ? 'normal' : 'suave';
        else if (st.filtro !== 'todo' && w.clase !== st.filtro) modo = 'tenue';
        if (cableSel) modo = cableSel === w ? 'luz' : 'tenue';
        if (pinSel && (w.de === pinSel || w.a === pinSel)) modo = 'luz';
        c.tubo.material = modo === 'luz' ? luzCable(c, m0) : modo === 'normal' ? m0 : v.variante(m0, modo);
        c.fundas.forEach(function (f) { v.tinte(f, modo === 'luz' ? 'normal' : modo) });
      });
      v.pide();
    }
    var bChips = {};
    S.CLASES.forEach(function (c) {
      var b = boton('chip', c[1], function () { st.filtro = c[0]; st.sel = null; ficha(u.marco, u.caja, null); marcaZona(v, null, null); salPaso(); pintaChips(); aplica() });
      bChips[c[0]] = b; chips.appendChild(b);
    });
    function pintaChips() { Object.keys(bChips).forEach(function (k) { bChips[k].setAttribute('aria-pressed', st.filtro === k) }) }
    pintaChips();
    var nomClase = function (k) { return { alimentacion: 'de alimentación', tierra: 'de tierra (GND)', bus: (S.CLASES.filter(function (c) { return c[0] === 'bus' })[0] || [])[1], senal: 'de señal' }[k] || '' };
    v.alTocar = function (hit) {
      marcaZona(v, null, null);
      if (!hit) { st.sel = null; ficha(u.marco, u.caja, null); aplica(); return }
      var o = hit.object, ud = o.userData, alCerrar = function () { st.sel = null; marcaZona(v, null, null); aplica() };
      if (ud.cable != null) {
        var w = cables[ud.cable].w, donde = w.puntas.map(function (q) { return q.hueco }).filter(Boolean); st.sel = { tipo: 'cable', i: w.i };
        ficha(u.marco, u.caja, { titulo: 'Cable ' + nomClase(w.clase), sub: (w.tipo || '') + (donde.length ? ' · entra en ' + donde.join(' y ') : ''), txt: 'De ' + w.desde + ' a ' + w.hasta + '.', extra: w.txt, aprende: w.aprende, alCerrar: alCerrar });
        aplica(); return;
      }
      var g = o; while (g && !(g.userData && g.userData.pieza)) g = g.parent;
      if (g) {
        var x = porId[g.userData.pieza], ext = /^pin:/.test(ud.id) ? x.id + ':' + ud.id.slice(4) : null, aqui = x.papel;
        if (ext) { var ws = m.cables.filter(function (c) { return c.de === ext || c.a === ext }); if (ws.length) aqui = 'Aquí: ' + ws.map(function (c) { return (c.de === ext ? c.hasta : c.desde) + ' (' + nomClase(c.clase) + ')' }).join('; ') + '.' }
        st.sel = { tipo: 'pieza', id: x.id, sub: ud.id };
        ficha(u.marco, u.caja, { titulo: ud.nombre, sub: x.nombre, txt: ud.txt, extra: aqui, aprende: ud.aprende, alCerrar: alCerrar });
        aplica(); return;
      }
      if (ud.zona) { var z = zonaDe(hit); st.sel = null; aplica(); marcaZona(v, o, z.zona, z.zLocal); ficha(u.marco, u.caja, { titulo: z.info.nombre, txt: z.info.txt, extra: z.zona.extra || null, aprende: z.info.aprende, alCerrar: alCerrar }) }
    };
    function ponT(t) {
      st.t = t; m.piezas.forEach(function (x) { grupos[x.id].position.y = x.pos[1] + x.sube * t });
      Object.keys(cables).forEach(function (k) { ponCable(cables[k], t) }); ponGuias(t);
    }
    bDes.setAttribute('aria-pressed', 'false');
    bDes.onclick = function () {
      var a = st.t, b = a > 0.5 ? 0 : 1; bDes.lastChild.textContent = b ? 'montar' : 'despiezar'; bDes.setAttribute('aria-pressed', !!b);
      if (calma()) { ponT(b); v.pide(); return }
      var t0 = 0;
      v.anima = function (ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 700), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; ponT(a + (b - a) * e); if (k >= 1) { v.anima = null; return false } return true };
      v.pide();
    };
    function pintaPaso() {
      barra.textContent = ''; barra.hidden = st.paso < 0; bPaso.setAttribute('aria-pressed', st.paso >= 0);
      if (st.paso < 0) return;
      var ant = boton('tecla redondo', null, function () { if (st.paso > 0) { st.paso--; pintaPaso(); aplica() } }, 'Paso anterior'), sig = boton('tecla redondo', null, function () { if (st.paso < pasos.length - 1) { st.paso++; pintaPaso(); aplica() } }, 'Paso siguiente');
      ant.appendChild(ico('atras')); sig.appendChild(ico('ir')); ant.disabled = st.paso === 0; sig.disabled = st.paso === pasos.length - 1;
      var fila = h('div', 't3-pfila'); fila.append(ant, h('span', 't3-pn mono', 'paso ' + (st.paso + 1) + '/' + pasos.length), sig, boton('tecla t3-psal', 'salir', function () { salPaso(); aplica() }));
      barra.append(fila, h('p', 't3-ptx', pasos[st.paso].t));
      if (extra && extra.alHecho) {
        var hecho = !!(extra.hechos && extra.hechos[st.paso]), bh = boton('tecla ancha t3-hecho' + (hecho ? ' on' : ' prin'), null, function () {
          var k = st.paso; extra.hechos = extra.hechos || []; extra.hechos[k] = !extra.hechos[k]; extra.alHecho(k, extra.hechos[k]);
          if (extra.hechos[k] && st.paso < pasos.length - 1) { st.paso++; aplica() } pintaPaso();
        });
        bh.append(ico('ok'), h('span', null, hecho ? 'hecho · deshacer' : 'hecho · siguiente')); barra.appendChild(bh);
        enfoca();
      }
    }
    var enfocado = -2;
    function enfoca() {
      if (enfocado === st.paso) return; enfocado = st.paso;
      var caja3 = new THREE.Box3(), hay = false;
      (st.paso >= 0 ? pasos[st.paso].piezas : []).forEach(function (id) { if (grupos[id]) { caja3.expandByObject(grupos[id]); hay = true } });
      if (!hay) { v.encaja(m.radio * 0.86, m.centro); return }
      var c = caja3.getCenter(new THREE.Vector3()), r = caja3.getSize(new THREE.Vector3()).length() / 2;
      v.encaja(Math.max(r * 2.4, 34), [c.x, c.y, c.z]);
    }
    function salPaso() { if (st.paso < 0) return; st.paso = -1; u.caja.classList.remove('en-montar'); if (enfocado > -2) { enfocado = -2; v.encaja(m.radio * 0.86, m.centro) } pintaPaso() }
    bPaso.setAttribute('aria-pressed', 'false');
    bPaso.onclick = function () { if (st.paso >= 0) { salPaso(); aplica(); return } st.paso = 0; st.filtro = 'todo'; st.sel = null; ficha(u.marco, u.caja, null); pintaChips(); pintaPaso(); aplica() };
    bCen.onclick = function () { v.inicio() };
    if (extra && typeof extra.paso === 'number' && pasos.length) { st.paso = Math.max(0, Math.min(pasos.length - 1, extra.paso)); if (extra.alHecho) u.caja.classList.add('en-montar'); pintaPaso() }
    aplica();
  }

  W.LiosTallerVisor = { abre: abre, abrePlano: abrePlano, libera: libera, _vivo: function () { return vivo } };
})();

(function (raiz) {
  'use strict';
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim() };

  var COLORES = ['negro', 'marrón', 'rojo', 'naranja', 'amarillo', 'verde', 'azul', 'violeta', 'gris', 'blanco'];
  var HEX = { negro: '#151515', 'marrón': '#6B3A1E', rojo: '#D0201A', naranja: '#F07A12', amarillo: '#F2C81B', verde: '#2E9E3E', azul: '#2357C9', violeta: '#7B3FB8', gris: '#8A8A8A', blanco: '#EDEDE8', oro: '#C9A23A', plata: '#B8BCC2' };
  function ohmios(v) {
    if (typeof v === 'number') return isFinite(v) && v >= 0 ? v : null;
    var s = norm(v).replace(/ohmios?|ohms?|ω/g, ' ').replace(',', '.');
    var m = s.match(/(\d+)\s*([rkm])\s*(\d+)/);
    if (m) return +(m[1] + '.' + m[3]) * ({ r: 1, k: 1e3, m: 1e6 })[m[2]];
    m = s.match(/(\d+(?:\.\d+)?)\s*([km])?(?![a-z])/);
    if (!m) return null;
    return +m[1] * (m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1);
  }
  function bandas(v, n) {
    var r = ohmios(v), cifras = n === 5 ? 3 : 2; if (r == null) return null;
    if (r === 0) return ['negro'];
    var e = Math.floor(Math.log10(r)) - (cifras - 1), m = Math.round(r / Math.pow(10, e));
    if (m >= Math.pow(10, cifras)) { m = Math.round(m / 10); e++ }
    if (e < -2) { m = Math.round(r * 100); e = -2 }
    if (e > 9) return null;
    var ds = String(m).padStart(cifras, '0').split('').map(function (c) { return COLORES[+c] });
    return ds.concat([e === -1 ? 'oro' : e === -2 ? 'plata' : COLORES[e], cifras === 3 ? 'marrón' : 'oro']);
  }

  var DIMS = {
    protoboard: { x: 165, z: 55, y: 9 },
    led: { x: 5.8, z: 5.8, y: 8.6, nota: 'patas de 25 mm' },
    resistencia: { x: 6.3, z: 2.4, y: 2.4, nota: 'cuerpo; patas de 28 mm' },
    boton: { x: 6, z: 6, y: 5 },
    caja: { x: 20, z: 15, y: 6 }
  };
  var CAJAS = { placa: [50, 25, 10], sensor: [20, 15, 6], pasivo: [8, 8, 8], chip: [20, 6.5, 4], pantalla: [40, 20, 8], actuador: [30, 20, 20], cable: [60, 2.5, 2.5], herramienta: [150, 30, 30], otro: [30, 20, 10] };
  var num = function (n) { return String(Math.round(n * 10) / 10).replace('.', ',') };
  function medidas(m) { var d = m.dims; return d.txt || (num(d.x) + ' × ' + num(d.z) + ' × ' + num(d.y) + ' mm') }

  var LEDS = { rojo: '#FF2A1F', verde: '#36E36B', amarillo: '#FFD23F', azul: '#3C7BFF' }, LEDS_EN = { red: 'rojo', green: 'verde', yellow: 'amarillo', blue: 'azul' };
  var REGLAS = [
    [/protoboard|breadboard/, 'protoboard'], [/pulsador|\bboton\b|button/, 'boton'],
    [/^(?!.*foto)(?=.*(resistencia|resistor))/, 'resistencia'], [/^(?!.*(barra|matriz|modulo|display))(?=.*\bled\b)/, 'led']
  ];
  function datos() { return (typeof window !== 'undefined' && window.LiosTallerDatos) || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./taller_datos.js') : { tipos3d: {}, reglas3d: [], placaDe: function () { return null } }) }
  function tipoDe(t) {
    var D = datos(), r = D.reglas3d.filter(function (x) { return D.tipos3d[x[1]] && new RegExp(x[0]).test(t) })[0] || REGLAS.filter(function (x) { return x[0].test(t) })[0];
    return r ? r[1] : null;
  }
  function modeloDe(p) {
    p = p || {}; var t = norm((p.slug || '') + ' ' + (p.nombre || '')).replace(/-/g, ' '), tipo = tipoDe(t), deF = datos().tipos3d[tipo] || null;
    var m = { tipo: tipo || 'caja', generico: !tipo, nombre: p.nombre || p.slug || 'pieza', param: {}, dims: null };
    if (tipo === 'led') {
      var c = (t.match(/rojo|verde|amarillo|azul|red|green|yellow|blue|rgb/) || ['rojo'])[0]; c = LEDS_EN[c] || c;
      m.param = { color: c, hex: c === 'rgb' ? '#F2F2EF' : LEDS[c], patas: c === 'rgb' ? 4 : 2 };
    }
    if (tipo === 'resistencia') { var r = ohmios(String(p.nombre || '').replace(/resistencia/i, '')); if (r == null) r = ohmios(String(p.slug || '').replace(/^.*resistencia-?/, '')); if (r == null) r = 220; m.param = { ohmios: r, bandas: bandas(r) } }
    if (deF) { m.dims = deF.dims; m.pega = deF.pega || null }
    else if (tipo) m.dims = DIMS[tipo];
    else { var k = CAJAS[p.categoria] || CAJAS.otro; m.dims = { x: k[0], z: k[1], y: k[2], nota: 'medida genérica' }; m.param = { categoria: p.categoria || 'otro' } }
    m.medidas = medidas(m);
    return m;
  }

  var PB = (function () {
    var L = 165, A = 55, H = 9, FIL = 'abcdefghij';
    var colX = function (c) { return 3.5 + (c - 1) * 2.54 };
    var filaZ = function (f) { var i = FIL.indexOf(f); return i < 0 ? null : i < 5 ? 13.53 + i * 2.54 : 31.31 + (i - 5) * 2.54 };
    var RIEL = { '+': 47.5, '-': 50.04, '+t': 7.5, '-t': 4.96 }, rielX = [];
    for (var b = 0; b < 10; b++) for (var k = 0; k < 5; k++) rielX.push(8 + b * 15.24 + k * 2.54);
    function colDe(x) { var c = Math.round((x - 3.5) / 2.54) + 1; return c >= 1 && c <= 63 ? c : null }
    function filaDe(z) {
      if (z >= 12.26 && z <= 24.96) return FIL[Math.max(0, Math.min(4, Math.round((z - 13.53) / 2.54)))];
      if (z > 24.96 && z < 30.04) return 'canal';
      if (z >= 30.04 && z <= 42.74) return FIL[5 + Math.max(0, Math.min(4, Math.round((z - 31.31) / 2.54)))];
      if (z >= 45.5 && z <= 52) return Math.abs(z - RIEL['+']) < Math.abs(z - RIEL['-']) ? '+' : '-';
      if (z >= 3 && z <= 9.5) return Math.abs(z - RIEL['+t']) < Math.abs(z - RIEL['-t']) ? '+' : '-';
      return null;
    }
    function rielCerca(x, usados) { var l = rielX.slice().sort(function (p, q) { return Math.abs(p - x) - Math.abs(q - x) }); for (var i = 0; i < l.length; i++) if (!usados || !usados[l[i]]) return l[i]; return l[0] }
    return { L: L, A: A, H: H, COLS: 63, colX: colX, filaZ: filaZ, RIEL: RIEL, rielX: rielX, colDe: colDe, filaDe: filaDe, rielCerca: rielCerca };
  })();

  function pinPos(placa, nombre) { var P = datos().placaDe(placa), q = P && P.puntas[nombre]; return q ? { x: q[0], y: q[1], z: q[2] } : null }
  function saber() { return (typeof window !== 'undefined' && window.LiosTallerSaber) || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./taller_saber.js') : null) }

  function construye(THREE, modelo, doc, op) {
    op = op || {};
    var g = new THREE.Group(), etq = [], cache = op.cache || { geos: {}, mats: {} }, mats = cache.mats, geos = cache.geos, tag = null;
    var de = function (id) { tag = id };
    var marca = function (me) { me.userData.parte = tag; return me };
    var mat = function (hex, o) {
      o = o || {}; var k = hex + JSON.stringify(o); if (mats[k]) return mats[k];
      return (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: 0.65, metalness: 0 }, o)));
    };
    var MET = function () { return mat('#C9CCD1', { metalness: 0.85, roughness: 0.32 }) };
    var geo = function (k, f) { return geos[k] || (geos[k] = f()) };
    function caja(w, h, d, m, x, y, z, padre) { var me = marca(new THREE.Mesh(geo('b' + w + ',' + h + ',' + d, function () { return new THREE.BoxGeometry(w, h, d) }), m)); me.position.set(x || 0, (y || 0) + h / 2, z || 0); (padre || g).add(me); return me }
    function cil(r, h, m, x, y, z, seg, padre, r2) { var me = marca(new THREE.Mesh(geo('c' + r + ',' + (r2 == null ? r : r2) + ',' + h + ',' + (seg || 20), function () { return new THREE.CylinderGeometry(r2 == null ? r : r2, r, h, seg || 20) }), m)); me.position.set(x || 0, (y || 0) + h / 2, z || 0); (padre || g).add(me); return me }
    function patas(lista, y, largo) { lista.forEach(function (x) { caja(0.5, largo, 0.5, MET(), x[0], y - largo, x[1] || 0) }) }
    function textura(w, h, pinta) { var c = doc.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; return t }
    var P = modelo.param || {};

    var hace = {
      protoboard: function () {
        var L = PB.L, A = PB.A, H = PB.H;
        var arriba = textura(1024, 342, function (x, w, h) {
          x.fillStyle = '#D9D8D2'; x.fillRect(0, 0, w, h); var sx = w / L, sy = h / A;
          x.fillStyle = '#B9B8B2'; x.fillRect(0, 25.6 * sy, w, 3.8 * sy);
          var hueco = function (cx, cy) { x.fillStyle = '#2A2A2A'; x.fillRect(cx * sx - 2.2, cy * sy - 2.2, 4.4, 4.4) };
          for (var c = 1; c <= 63; c++) 'abcdefghij'.split('').forEach(function (f) { hueco(PB.colX(c), PB.filaZ(f)) });
          PB.rielX.forEach(function (cx) { [PB.RIEL['-t'], PB.RIEL['+t'], PB.RIEL['+'], PB.RIEL['-']].forEach(function (cy) { hueco(cx, cy) }) });
          [[2.7, '#2357C9'], [9.7, '#D0201A'], [45.3, '#D0201A'], [52.3, '#2357C9']].forEach(function (r) { x.fillStyle = r[1]; x.fillRect(4 * sx, r[0] * sy - 1, (L - 8) * sx, 2) });
        });
        var lado = mat('#CFCEC8', { roughness: 0.8 }), top = mats._pb || (mats._pb = new THREE.MeshStandardMaterial({ map: arriba, roughness: 0.8 }));
        if (top.map !== arriba) arriba.dispose();
        de('cuerpo'); var me = marca(new THREE.Mesh(geo('_pb', function () { return new THREE.BoxGeometry(L, H, A) }), [lado, lado, top, lado, lado, lado])); me.position.y = H / 2; me.userData.zona = 'protoboard'; g.add(me);
      },
      led: function () {
        var cuerpo = mat(P.hex, { transparent: true, opacity: 0.82, roughness: 0.15, emissive: P.hex, emissiveIntensity: 0.35 });
        de('cuerpo'); cil(2.9, 1, cuerpo, 0, 0, 0, 24); cil(2.5, 5.6, cuerpo, 0, 1, 0, 24);
        var cup = marca(new THREE.Mesh(geo('domo2.5', function () { return new THREE.SphereGeometry(2.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2) }), cuerpo)); cup.position.y = 6.6; g.add(cup);
        de('dado'); caja(0.5, 0.25, 0.5, mat('#FFF4D8', { emissive: P.hex, emissiveIntensity: 1 }), -1.0, 3.2); caja(1.4, 1.2, 0.6, MET(), -1.0, 2.0);
        if (P.patas === 4) { de('pata-rgb'); patas([[-1.9], [-0.64], [0.64], [1.9]], 0, 25) }
        else { de('anodo'); patas([[-1.27]], 0, 25); de('catodo'); patas([[1.27]], 0, 23) }
      },
      resistencia: function () {
        var y = op.paso ? 3.5 : 1.2, cuerpo = mat('#D8C4A0', { roughness: 0.7 }), rot = function (me) { me.rotation.z = Math.PI / 2; me.position.y = y; return me };
        de('cuerpo'); rot(cil(1.15, 6.3, cuerpo, 0, -3.15, 0, 16)).position.x = 0;
        [-2.6, 2.6].forEach(function (x) { rot(cil(1.28, 1.2, cuerpo, 0, -0.6, 0, 16)).position.x = x });
        de('pata');
        if (op.paso) { rot(cil(0.3, op.paso, MET(), 0, -op.paso / 2, 0, 8)); [-op.paso / 2, op.paso / 2].forEach(function (x) { caja(0.6, y + 6, 0.6, MET(), x, -6) }) }
        else rot(cil(0.3, 28, MET(), 0, -14, 0, 8));
        (P.bandas || []).forEach(function (b, i, l) { de('banda:' + i); var x = l.length === 1 ? 0 : i === l.length - 1 ? 2.3 : -2.4 + i * 1.15; rot(cil(1.3, 0.55, mat(HEX[b], b === 'oro' || b === 'plata' ? { metalness: 0.8, roughness: 0.35 } : {}), 0, -0.275, 0, 16)).position.x = x });
      },
      boton: function () {
        de('carcasa'); caja(6, 3.4, 6, mat('#1A1A1A'), 0, 0); caja(6, 0.3, 6, MET(), 0, 3.4);
        de('tapa'); cil(1.75, 1.3, mat('#2A2A2A'), 0, 3.7, 0, 20);
        de('pata'); [[-2.25, -3.2], [2.25, -3.2], [-2.25, 3.2], [2.25, 3.2]].forEach(function (p) { caja(0.7, 3.5, 0.3, MET(), p[0], -3.5, p[1]) });
      },
      caja: function () {
        var d = modelo.dims; de('caja'); caja(d.x, d.y, d.z, mat('#242424', { roughness: 0.6 }), 0, 0);
        caja(Math.min(4, d.x / 4), 0.4, Math.min(4, d.z / 4), mat('#FF2A1F', { emissive: '#FF2A1F', emissiveIntensity: 0.7 }), -d.x / 2 + Math.min(4, d.x / 4), d.y);
      }
    };
    function deDatos(x) {
      var FORMA = { b: 'BoxGeometry', c: 'CylinderGeometry', s: 'SphereGeometry', p: 'PlaneGeometry' };
      var ms = x.mats.map(function (m) {
        var o = Object.assign({}, m[1]), t = o.texto; if (!t) return mat(m[0], o); delete o.texto;
        var k = '_t' + JSON.stringify(m); if (mats[k]) return mats[k];
        var tx = textura(t.w, t.h, function (c, w, h) { c.fillStyle = t.fondo; c.fillRect(0, 0, w, h); c.fillStyle = t.tinta; c.font = t.letra; c.textBaseline = 'middle'; t.lineas.forEach(function (l) { c.fillText(l[0], l[1], h * l[2]) }) });
        return (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ map: tx, emissive: '#FFFFFF', emissiveMap: tx }, o)));
      });
      x.malla.forEach(function (q) {
        de(q[1]); var f = q[2], me = marca(new THREE.Mesh(geo('d' + f.join(','), function () { return new THREE[FORMA[f[0]]](...f.slice(1)) }), ms[q[0]]));
        me.position.set(q[3][0], q[3][1], q[3][2]); if (q[4]) me.rotation.set(q[4][0], q[4][1], q[4][2]); if (q[5]) me.scale.set(q[5][0], q[5][1], q[5][2]); g.add(me);
      });
      x.etq.forEach(function (e) { etq.push({ t: e[0], p: new THREE.Vector3(e[1], e[2], e[3]) }) });
    }
    var dat = datos().tipos3d[modelo.tipo], tipo = dat || hace[modelo.tipo] ? modelo.tipo : 'caja';
    if (dat) deDatos(op.enPlaca && dat.pinchada ? dat.pinchada : dat); else hace[tipo]();
    var Sa = saber();
    g.traverse(function (o) {
      if (!o.isMesh) return;
      var x = Sa ? Sa.parte(tipo, o.userData.parte, P) : { id: o.userData.parte || tipo, nombre: modelo.nombre, txt: '', aprende: [] };
      o.userData.id = x.id; o.userData.nombre = x.nombre; o.userData.txt = x.txt; o.userData.aprende = x.aprende || []; o.userData.tipo = tipo;
    });
    var bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3());
    if (op.centra !== false) { g.children.forEach(function (o) { o.position.sub(c) }); etq.forEach(function (e) { e.p.sub(c) }) }
    var tam = bb.getSize(new THREE.Vector3());
    return {
      grupo: g, etiquetas: etq, radio: tam.length() / 2, caja: bb,
      libera: op.cache ? function () {} : function () { libera(cache) }
    };
  }
  function libera(cache) {
    Object.keys(cache.geos).forEach(function (k) { cache.geos[k].dispose() });
    Object.keys(cache.mats).forEach(function (k) { var m = cache.mats[k]; if (m.map) m.map.dispose(); m.dispose() });
    cache.geos = {}; cache.mats = {};
  }

  var api = { ohmios: ohmios, bandas: bandas, HEX: HEX, COLORES: COLORES, DIMS: DIMS, CAJAS: CAJAS, modeloDe: modeloDe, medidas: medidas, construye: construye, libera: libera, PB: PB, pinPos: pinPos, tipos: function () { return Object.keys(datos().tipos3d).concat(Object.keys(DIMS)) } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.LiosTallerModelos = api;
})(typeof window !== 'undefined' ? window : this);

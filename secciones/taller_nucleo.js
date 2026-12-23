(function (raiz) {
  'use strict';
  var CATEGORIAS = ['placa', 'sensor', 'actuador', 'pantalla', 'chip', 'pasivo', 'cable', 'herramienta', 'otro'];
  var NOM_CAT = { placa: 'placas', sensor: 'sensores', actuador: 'actuadores', pantalla: 'pantallas', chip: 'chips', pasivo: 'pasivos', cable: 'cables', herramienta: 'herramientas', otro: 'otros' };
  var ESTADOS = ['nuevo', 'bueno', 'dudoso', 'roto'], ESTADOS_PRO = ['idea', 'planificando', 'construyendo', 'hecho'];
  var COLORES = { red: '#FF3B30', black: '#5A5A5A', blue: '#3C8CFF', yellow: '#FFD23F', green: '#36E39B', orange: '#FF7A1A', purple: '#B57BFF', white: '#E8E8E8', gray: '#8A8A8A' };
  var FILAS = 'abcdefghij', COLS = 36;

  var datos = function () { return (typeof window !== 'undefined' && window.LiosTallerDatos) || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./taller_datos.js') : { sim: null, placaDe: function () { return null } }) };
  var placaDe = function (slug) { return datos().placaDe(slug) };

  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim() };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) };
  var mapa = function (l, k) { var m = {}; (l || []).forEach(function (x) { m[x[k || 'id']] = x }); return m };
  var numPin = function (pin) { return /^\d+$/.test(pin) ? +pin : null };
  var etiqueta = function (pin, placa) { return numPin(pin) != null ? ((placaDe(placa) || {}).prefijo || 'pin ') + pin : String(pin).replace(/\.\d+$/, '') };
  var parte = function (ext) { var i = String(ext).indexOf(':'); return i < 1 ? null : { id: ext.slice(0, i), pin: ext.slice(i + 1) } };

  function validaCatalogo(cat) {
    var e = [], vistos = {};
    (cat || []).forEach(function (c, i) {
      var q = 'catálogo[' + i + '] ' + (c && c.slug);
      if (!c || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(c.slug || '')) return e.push(q + ': slug no válido');
      if (vistos[c.slug]) e.push(q + ': slug repetido'); vistos[c.slug] = 1;
      if (!c.nombre || String(c.nombre).length > 120) e.push(q + ': sin nombre');
      if (CATEGORIAS.indexOf(c.categoria) < 0) e.push(q + ': categoría desconocida');
      if (c.kind && c.kind !== 'pieza' && c.kind !== 'herramienta') e.push(q + ': kind');
      if (c.pines && !Array.isArray(c.pines)) e.push(q + ': pines no es lista');
      (c.pines || []).forEach(function (p) { if (!p || !p.n) e.push(q + ': pin sin nombre') });
      if (c.huella) c.huella.forEach(function (h) { if (!(c.pines || []).some(function (p) { return p.n === h.p })) e.push(q + ': la huella usa ' + h.p + ', que no es un pin') });
      if (c.cantidad != null && !(Number.isInteger(c.cantidad) && c.cantidad >= 0)) e.push(q + ': cantidad');
      if (c.duda != null && c.duda !== 'cantidad' && c.duda !== 'pieza') e.push(q + ': duda');
    });
    return e;
  }
  function validaInventario(inv, cat) {
    var e = [], c = mapa(cat);
    (inv || []).forEach(function (x, i) {
      var q = 'inventario[' + i + ']';
      if (!c[x.catalogo_id]) e.push(q + ': pieza fuera del catálogo');
      if (!Number.isInteger(x.cantidad) || x.cantidad < 0) e.push(q + ': cantidad');
      if (ESTADOS.indexOf(x.estado) < 0) e.push(q + ': estado');
    });
    return e;
  }
  function validaPlano(p, cat) {
    var e = [], c = mapa(cat, 'slug');
    if (!p || !p.titulo) return ['plano sin título'];
    if (ESTADOS_PRO.indexOf(p.estado || 'idea') < 0) e.push(p.titulo + ': estado');
    if (!Array.isArray(p.pasos) || !p.pasos.length || p.pasos.some(function (s) { return !(s && (typeof s === 'string' ? s : s.t)) })) e.push(p.titulo + ': pasos vacíos');
    (p.bom || []).forEach(function (b) { if (!c[b.slug]) e.push(p.titulo + ': ' + b.slug + ' no está en el catálogo'); if (!(b.cantidad > 0)) e.push(p.titulo + ': cantidad de ' + b.slug) });
    if (p.netlist) validaNetlist(p.netlist, cat).errores.forEach(function (x) { e.push(p.titulo + ': ' + x) });
    return e;
  }

  function piezasDe(nl, cat) {
    var c = mapa(cat, 'slug'), m = {};
    (nl.piezas || []).forEach(function (p) { m[p.id] = { p: p, c: c[p.tipo] } });
    return m;
  }
  function huecos(nl, cat) {
    var P = piezasDe(nl, cat), h = {};
    Object.keys(P).forEach(function (id) {
      var x = P[id]; if (!x.c || !x.p.pos || !x.c.huella) return;
      var f0 = FILAS.indexOf(x.p.pos.fila);
      x.c.huella.forEach(function (q) { h[id + ':' + q.p] = { col: x.p.pos.col + (q.dc || 0), fila: FILAS[f0 + (q.df || 0)] } });
    });
    return h;
  }
  var mitad = function (f) { return FILAS.indexOf(f) < 5 ? 0 : 1 };
  function redes(nl, cat, conex) {
    var padre = {}, sube = function (a) { while (padre[a] !== a) { padre[a] = padre[padre[a]]; a = padre[a] } return a };
    var nodo = function (a) { if (!(a in padre)) padre[a] = a; return a }, une = function (a, b) { padre[sube(nodo(a))] = sube(nodo(b)) };
    (conex || nl.conexiones || []).forEach(function (k) { une(k.de, k.a) });
    var hs = huecos(nl, cat);
    Object.keys(hs).forEach(function (k) { une(k, 'tira:' + hs[k].col + ':' + mitad(hs[k].fila)) });
    var g = {}; Object.keys(padre).forEach(function (a) { var r = sube(a); (g[r] = g[r] || []).push(a) });
    return Object.keys(g).map(function (k) { return g[k].filter(function (a) { return a.indexOf('tira:') !== 0 }).sort() }).filter(function (l) { return l.length > 1 });
  }
  function validaNetlist(nl, cat) {
    var err = [], av = [], P, c = mapa(cat, 'slug'), ids = {};
    if (!nl || nl.version !== 1) return { errores: ['netlist sin versión 1'], avisos: [] };
    var placa = placaDe(nl.placa); if (!placa) err.push('placa desconocida: ' + nl.placa);
    (nl.piezas || []).forEach(function (p) {
      if (!/^[a-z][a-z0-9_]*$/.test(p.id || '') || p.id === 'riel') err.push('id de pieza no válido: ' + p.id);
      if (ids[p.id]) err.push('pieza repetida: ' + p.id); ids[p.id] = 1;
      if (!c[p.tipo]) err.push(p.id + ': tipo fuera del catálogo (' + p.tipo + ')');
      else if (p.tipo !== nl.placa) {
        if (!p.pos || !(p.pos.col >= 1 && p.pos.col <= COLS) || FILAS.indexOf(p.pos.fila) < 0) err.push(p.id + ': sin sitio en la protoboard');
        else if (!c[p.tipo].huella) err.push(p.id + ': su pieza no tiene huella');
      }
    });
    if (!(nl.piezas || []).some(function (p) { return p.tipo === nl.placa })) err.push('falta la placa en las piezas');
    if (err.length) return { errores: err, avisos: av };
    P = piezasDe(nl, cat);
    var hs = huecos(nl, cat), ocupado = {};
    Object.keys(hs).forEach(function (k) {
      var h = hs[k], q = h.col + h.fila;
      if (!(h.col >= 1 && h.col <= COLS) || !h.fila) err.push(k + ': se sale de la protoboard');
      else if (ocupado[q]) err.push(k + ' y ' + ocupado[q] + ' en el mismo hueco (' + q + ')'); else ocupado[q] = k;
    });
    var okExt = function (ext) {
      if (ext === 'riel:+' || ext === 'riel:-') return true;
      var x = parte(ext); if (!x || !P[x.id]) return false;
      return (P[x.id].c.pines || []).some(function (p) { return p.n === x.pin });
    };
    (nl.conexiones || []).forEach(function (k, i) {
      if (!okExt(k.de) || !okExt(k.a)) err.push('conexión ' + (i + 1) + ': pin desconocido (' + k.de + ' → ' + k.a + ')');
      if (k.color && !COLORES[k.color]) err.push('conexión ' + (i + 1) + ': color ' + k.color);
    });
    if (err.length) return { errores: err, avisos: av };
    var placaId = (nl.piezas.filter(function (p) { return p.tipo === nl.placa })[0] || {}).id, usados = {};
    (nl.conexiones || []).forEach(function (k) {
      [k.de, k.a].forEach(function (ext) {
        var x = parte(ext); if (!x || x.id !== placaId) return; var n = numPin(x.pin); if (n == null || usados[n]) return; usados[n] = 1;
        if (!placa.existe(n)) return err.push(etiqueta(x.pin, nl.placa) + ' no existe en esa placa');
        var r = placa.regla(n); if (!r) return;
        (r.nivel === 'mal' ? err : av).push(etiqueta(x.pin, nl.placa) + ': ' + r.por);
      });
    });
    var pinDe = function (ext) { var x = parte(ext); if (!x || !P[x.id]) return null; return (P[x.id].c.pines || []).filter(function (p) { return p.n === x.pin })[0] };
    redes(nl, cat).forEach(function (r) {
      var mas = r.some(function (a) { return a === 'riel:+' || (pinDe(a) || {}).t === 'v33' || (pinDe(a) || {}).t === 'v5' }), menos = r.some(function (a) { return a === 'riel:-' || (pinDe(a) || {}).t === 'gnd' });
      if (mas && menos) err.push('cortocircuito: ' + r.join(', '));
      if (r.some(function (a) { return (pinDe(a) || {}).t === 'v33' }) && r.some(function (a) { return (pinDe(a) || {}).t === 'v5' })) err.push('3V3 y 5V unidos');
      var g = r.filter(function (a) { var x = parte(a); return x && x.id === placaId && numPin(x.pin) != null });
      if (g.length > 1) err.push('dos pines de la placa unidos: ' + g.join(', '));
      if (g.length && r.some(function (a) { return (pinDe(a) || {}).v === 5 })) err.push(g[0] + ' recibe 5 V: pon un divisor o aliméntalo a 3,3 V');
      if (g.length && (mas || menos)) err.push(g[0] + ' va directo a ' + (mas ? '3V3' : 'GND'));
    });
    return { errores: err, avisos: av };
  }

  function pinesPlaca(nl, cat) {
    var P = piezasDe(nl, cat), placaId = (nl.piezas.filter(function (p) { return p.tipo === nl.placa })[0] || {}).id, l = [], visto = {};
    var rs = redes(nl, cat);
    (nl.conexiones || []).forEach(function (k) {
      [k.de, k.a].forEach(function (ext) {
        var x = parte(ext); if (!x || x.id !== placaId || visto[x.pin]) return; visto[x.pin] = 1;
        var r = rs.filter(function (r) { return r.indexOf(ext) >= 0 })[0] || [];
        var pin = (P[placaId].c.pines || []).filter(function (p) { return p.n === x.pin })[0] || {};
        l.push({ pin: x.pin, etiqueta: etiqueta(x.pin, nl.placa), funcion: pin.f || '', va: r.filter(function (a) { return a !== ext && a.indexOf(placaId + ':') !== 0 && a.indexOf('riel:') !== 0 }), riel: r.indexOf('riel:+') >= 0 ? '+' : r.indexOf('riel:-') >= 0 ? '-' : null });
      });
    });
    return l;
  }

  var G = { P: 12, X0: 168, Y0: 112, PX: 16, PW: 112 };
  function geo() {
    var P = G.P, y = function (f) { var i = FILAS.indexOf(f); return G.Y0 + i * P + (i >= 5 ? P * 1.5 : 0) };
    var yJ = y('j');
    return { x: function (c) { return G.X0 + (c - 1) * P }, y: y, ymas: yJ + P * 1.8, ymenos: yJ + P * 2.8, ancho: G.X0 + COLS * P + 8, alto: yJ + P * 4 };
  }
  function huecoCable(h, usados) {
    var f0 = FILAS.indexOf(h.fila), base = f0 < 5 ? 0 : 5, orden = [2, 3, 4, 1, -1, -2, -3, -4];
    for (var i = 0; i < orden.length; i++) {
      var f = f0 + orden[i]; if (f < base || f > base + 4) continue;
      var k = h.col + FILAS[f]; if (!usados[k]) { usados[k] = 1; return { col: h.col, fila: FILAS[f] } }
    }
    return h;
  }
  function ruta(a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], s = function (v) { return v < 0 ? -1 : 1 }, m;
    if (Math.abs(dx) >= Math.abs(dy)) m = [b[0] - s(dx) * Math.abs(dy), a[1]]; else m = [a[0], b[1] - s(dy) * Math.abs(dx)];
    return [a, m, b];
  }
  function cables(nl, cat) {
    var g = geo(), hs = huecos(nl, cat), P = piezasDe(nl, cat), placaId = (nl.piezas.filter(function (p) { return p.tipo === nl.placa })[0] || {}).id;
    var usados = {}; Object.keys(hs).forEach(function (k) { usados[hs[k].col + hs[k].fila] = 1 });
    var pinsPlaca = pinesPlaca(nl, cat).map(function (p) { return p.pin }), n = 0;
    var yPlaca = function (pin) { return G.Y0 - 40 + pinsPlaca.indexOf(pin) * 24 };
    return (nl.conexiones || []).map(function (k) {
      var A = parte(k.de) || {}, B = parte(k.a) || {}, ha = hs[k.de], hb = hs[k.a];
      if (ha && hb && ha.col === hb.col && mitad(ha.fila) === mitad(hb.fila)) return { k: k, misma: true, txt: 'misma tira (columna ' + ha.col + ')' };
      var ends = [{ ext: k.de, x: A, h: ha }, { ext: k.a, x: B, h: hb }], rango = { placa: 0, pieza: 1, riel: 2 };
      ends.forEach(function (e) {
        e.tp = e.ext.indexOf('riel:') === 0 ? 'riel' : e.x.id === placaId ? 'placa' : 'pieza';
        if (e.tp === 'placa') { e.xy = [G.PX + G.PW, yPlaca(e.x.pin)]; e.txt = etiqueta(e.x.pin, nl.placa) + ' de la placa' }
        if (e.tp === 'pieza') { var hc = huecoCable(e.h, usados); e.xy = [g.x(hc.col), g.y(hc.fila)]; e.col = hc.col; e.txt = hc.fila + hc.col }
      });
      ends.forEach(function (e, i) {
        if (e.tp !== 'riel') return; var c = ends[1 - i].col || 1;
        e.xy = [g.x(c), e.ext === 'riel:+' ? g.ymas : g.ymenos]; e.txt = 'riel ' + (e.ext === 'riel:+' ? '+' : '−') + ' (columna ' + c + ')';
      });
      ends.sort(function (p, q) { return rango[p.tp] - rango[q.tp] });
      var pa = ends[0], pb = ends[1];
      var mh = A.id === placaId || B.id === placaId;
      return { k: k, n: ++n, puntos: ruta(pa.xy, pb.xy), desde: pa.txt, hasta: pb.txt, tipo: mh ? 'M-H' : 'M-M' };
    });
  }
  function svg(nl, cat) {
    var g = geo(), P = piezasDe(nl, cat), hs = huecos(nl, cat), o = [], placaId = (nl.piezas.filter(function (p) { return p.tipo === nl.placa })[0] || {}).id;
    var pp = pinesPlaca(nl, cat), cs = cables(nl, cat);
    o.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + g.ancho + ' ' + g.alto + '" width="' + g.ancho + '" height="' + g.alto + '" role="img" aria-label="Plano de montaje: ' + esc(nl.titulo || 'protoboard') + '" class="t-plano">');
    o.push('<rect class="bb" x="' + (G.X0 - 12) + '" y="' + (G.Y0 - 12) + '" width="' + (COLS * G.P + 14) + '" height="' + (g.alto - G.Y0 + 2) + '" rx="8"/>');
    o.push('<rect class="canal" x="' + (G.X0 - 6) + '" y="' + (g.y('e') + G.P * .45) + '" width="' + (COLS * G.P + 2) + '" height="' + (G.P * .6) + '"/>');
    o.push('<line class="riel-mas" x1="' + (G.X0 - 6) + '" x2="' + (G.X0 + COLS * G.P - 6) + '" y1="' + (g.ymas - 7) + '" y2="' + (g.ymas - 7) + '"/>');
    o.push('<line class="riel-menos" x1="' + (G.X0 - 6) + '" x2="' + (G.X0 + COLS * G.P - 6) + '" y1="' + (g.ymenos + 7) + '" y2="' + (g.ymenos + 7) + '"/>');
    o.push('<text class="rot" x="' + (G.X0 - 10) + '" y="' + (g.ymas + 3) + '" text-anchor="end">+</text><text class="rot" x="' + (G.X0 - 10) + '" y="' + (g.ymenos + 3) + '" text-anchor="end">−</text>');
    var hz = [];
    for (var c = 1; c <= COLS; c++) {
      FILAS.split('').forEach(function (f) { hz.push('M' + (g.x(c) - 1.5) + ' ' + (g.y(f) - 1.5) + 'h3v3h-3z') });
      if (c % 6 !== 0) { hz.push('M' + (g.x(c) - 1.5) + ' ' + (g.ymas - 1.5) + 'h3v3h-3z'); hz.push('M' + (g.x(c) - 1.5) + ' ' + (g.ymenos - 1.5) + 'h3v3h-3z') }
      if (c === 1 || c % 5 === 0) o.push('<text class="num" x="' + g.x(c) + '" y="' + (G.Y0 - 4 - 2) + '" text-anchor="middle">' + c + '</text>');
    }
    o.push('<path class="hueco" d="' + hz.join('') + '"/>');
    FILAS.split('').forEach(function (f) { o.push('<text class="num" x="' + (G.X0 + COLS * G.P - 2) + '" y="' + (g.y(f) + 3) + '">' + f + '</text>') });
    var altoP = Math.max(120, pp.length * 24 + 40);
    o.push('<g class="placa"><rect x="' + G.PX + '" y="' + (G.Y0 - 64) + '" width="' + G.PW + '" height="' + altoP + '" rx="6"/><rect class="mod" x="' + (G.PX + 14) + '" y="' + (G.Y0 - 56) + '" width="44" height="34" rx="2"/>' +
      '<text class="pz" x="' + (G.PX + 8) + '" y="' + (G.Y0 - 64 + altoP - 10) + '">' + esc((P[placaId].c.corto || 'placa')) + '</text><circle class="led-rojo" cx="' + (G.PX + 70) + '" cy="' + (G.Y0 - 50) + '" r="2.5"/>');
    pp.forEach(function (p, i) { var y = G.Y0 - 40 + i * 24; o.push('<rect class="pin" x="' + (G.PX + G.PW - 6) + '" y="' + (y - 3) + '" width="6" height="6"/><text class="et" x="' + (G.PX + G.PW - 10) + '" y="' + (y + 3) + '" text-anchor="end">' + esc(p.etiqueta) + '</text>') });
    o.push('</g>');
    Object.keys(P).forEach(function (id) {
      var x = P[id]; if (id === placaId || !x.c || !x.p.pos) return;
      var pins = x.c.huella.map(function (q) { return hs[id + ':' + q.p] }), xs = pins.map(function (h) { return g.x(h.col) }), ys = pins.map(function (h) { return g.y(h.fila) });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), cu = x.c.cuerpo || 'caja', t = esc(x.p.etiqueta || x.c.corto || x.c.nombre);
      o.push('<g class="pieza p-' + cu + '">');
      if (cu === 'modulo' || cu === 'pantalla') {
        var w = cu === 'pantalla' ? Math.max(x1 - x0 + 24, 96) : x1 - x0 + 14, hh = cu === 'pantalla' ? 52 : 40, xm = (x0 + x1) / 2 - w / 2;
        o.push('<rect x="' + xm + '" y="' + (y0 - hh - 6) + '" width="' + w + '" height="' + hh + '" rx="4"/>');
        if (cu === 'pantalla') o.push('<rect class="pantalla" x="' + (xm + 6) + '" y="' + (y0 - hh) + '" width="' + (w - 12) + '" height="22" rx="2"/><text class="ptxt" x="' + (xm + 10) + '" y="' + (y0 - hh + 14) + '">HOLA</text>');
        else o.push('<rect class="chip" x="' + ((x0 + x1) / 2 - 8) + '" y="' + (y0 - hh + 4) + '" width="16" height="16" rx="1"/>');
        o.push('<text class="pz" x="' + (xm + 4) + '" y="' + (y0 - 12) + '">' + t + '</text>');
        x.c.huella.forEach(function (q, i) { var ty = y0 - hh - 9; o.push('<line class="pata" x1="' + xs[i] + '" x2="' + xs[i] + '" y1="' + (y0 - 6) + '" y2="' + ys[i] + '"/><text class="et mini" x="' + (xs[i] + 2.2) + '" y="' + ty + '" transform="rotate(-90 ' + (xs[i] + 2.2) + ' ' + ty + ')">' + esc(q.p) + '</text>') });
      } else if (cu === 'boton') {
        o.push('<rect x="' + (x0 - 7) + '" y="' + (y0 - 2) + '" width="' + (x1 - x0 + 14) + '" height="' + (y1 - y0 + 4) + '" rx="3"/><circle class="tapa" cx="' + ((x0 + x1) / 2) + '" cy="' + ((y0 + y1) / 2) + '" r="5"/><text class="pz" x="' + (x0 - 10) + '" y="' + ((y0 + y1) / 2 + 3) + '" text-anchor="end">' + t + '</text>');
      } else if (cu === 'redondo') {
        o.push('<circle cx="' + ((x0 + x1) / 2) + '" cy="' + (y0 - 2) + '" r="' + ((x1 - x0) / 2 + 6) + '"/><circle class="tapa" cx="' + ((x0 + x1) / 2) + '" cy="' + (y0 - 2) + '" r="2"/><text class="pz" x="' + ((x0 + x1) / 2) + '" y="' + (y0 - (x1 - x0) / 2 - 12) + '" text-anchor="middle">' + t + '</text>');
      } else if (cu === 'media') {
        o.push('<path d="M' + (x0 - 5) + ' ' + (y0 + 3) + 'h' + (x1 - x0 + 10) + 'v-6a' + ((x1 - x0) / 2 + 5) + ' 7 0 0 0 -' + (x1 - x0 + 10) + ' 0z"/><text class="pz" x="' + ((x0 + x1) / 2) + '" y="' + (y0 - 12) + '" text-anchor="middle">' + t + '</text>');
      } else if (cu === 'resistencia') {
        o.push('<line class="pata" x1="' + x0 + '" x2="' + x1 + '" y1="' + y0 + '" y2="' + y1 + '"/><rect x="' + ((x0 + x1) / 2 - 11) + '" y="' + (y0 - 4) + '" width="22" height="8" rx="3"/><line class="banda" x1="' + ((x0 + x1) / 2 - 5) + '" x2="' + ((x0 + x1) / 2 - 5) + '" y1="' + (y0 - 4) + '" y2="' + (y0 + 4) + '"/><line class="banda" x1="' + ((x0 + x1) / 2 + 1) + '" x2="' + ((x0 + x1) / 2 + 1) + '" y1="' + (y0 - 4) + '" y2="' + (y0 + 4) + '"/><text class="pz" x="' + ((x0 + x1) / 2) + '" y="' + (y0 + 14) + '" text-anchor="middle">' + t + '</text>');
      } else o.push('<rect x="' + (x0 - 6) + '" y="' + (y0 - 6) + '" width="' + (x1 - x0 + 12) + '" height="' + (y1 - y0 + 12) + '" rx="3"/><text class="pz" x="' + x0 + '" y="' + (y0 - 9) + '">' + t + '</text>');
      x.c.huella.forEach(function (q, i) { o.push('<rect class="pin" x="' + (xs[i] - 2.5) + '" y="' + (ys[i] - 2.5) + '" width="5" height="5"/>') });
      if (cu !== 'modulo' && cu !== 'pantalla') x.c.huella.forEach(function (q, i) { if (q.marca) o.push('<text class="et mini" x="' + xs[i] + '" y="' + (ys[i] + 11) + '" text-anchor="middle">' + esc(q.marca) + '</text>') });
      o.push('</g>');
    });
    cs.forEach(function (w) {
      if (w.misma) return;
      var col = COLORES[w.k.color] || COLORES.white, d = w.puntos.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1] }).join('');
      o.push((w.tipo === 'M-H' ? '<path class="halo" d="' + d + '"/>' : '') + '<path class="cable" stroke="' + col + '" d="' + d + '"/><circle class="punta" fill="' + col + '" cx="' + w.puntos[2][0] + '" cy="' + w.puntos[2][1] + '" r="2.6"/><circle class="punta" fill="' + col + '" cx="' + w.puntos[0][0] + '" cy="' + w.puntos[0][1] + '" r="2.6"/>');
    });
    cs.forEach(function (w) {
      if (w.misma) return;
      var m = w.puntos[1], b = w.puntos[2], cx = (m[0] + b[0]) / 2, cy = (m[1] + b[1]) / 2;
      o.push('<g class="nro"><circle cx="' + cx + '" cy="' + cy + '" r="6.5"/><text x="' + cx + '" y="' + (cy + 3) + '" text-anchor="middle">' + w.n + '</text></g>');
    });
    o.push('</svg>');
    return o.join('');
  }
  function tabla(nl, cat) {
    return cables(nl, cat).map(function (w) { return w.misma ? { n: null, de: w.k.de, a: w.k.a, color: w.k.color || null, donde: w.txt, tipo: null } : { n: w.n, de: w.k.de, a: w.k.a, color: w.k.color || 'white', donde: w.desde + ' → ' + w.hasta, tipo: w.tipo } });
  }

  function simula(nl, cat) {
    var sim = datos().sim; if (!sim) return null; var K = sim.clave;
    var P = piezasDe(nl, cat), w = nl[K] || {}, quita = w.quita || [], fuera = function (ext) { var x = parte(ext); return quita.indexOf(ext) >= 0 || (x && quita.indexOf(x.id) >= 0) };
    var conex = (nl.conexiones || []).filter(function (k) { return !fuera(k.de) && !fuera(k.a) }).concat(w.pon || []);
    var parts = [], i = 0;
    (nl.piezas || []).forEach(function (p) {
      if (quita.indexOf(p.id) >= 0 || !P[p.id].c || !P[p.id].c[K]) return;
      var c = P[p.id].c, pos = p.pos ? { top: FILAS.indexOf(p.pos.fila) * 40 - 80, left: 260 + p.pos.col * 18 } : { top: 0, left: 0 };
      parts.push({ type: c[K].tipo, id: p.id, top: pos.top, left: pos.left, attrs: Object.assign({}, c[K].attrs || {}) }); i++;
    });
    var color = {}; conex.forEach(function (k) { color[k.de] = color[k.de] || k.color; color[k.a] = color[k.a] || k.color });
    var placaId = (nl.piezas.filter(function (p) { return p.tipo === nl.placa })[0] || {}).id;
    var sinHuecos = { piezas: nl.piezas, placa: nl.placa, conexiones: conex };
    var connections = (sim.serie || []).map(function (x) { return [placaId + ':' + x[0], x[1], '', []] });
    redes(sinHuecos, [], conex).forEach(function (r) {
      var l = r.filter(function (a) { return a.indexOf('riel:') !== 0 });
      if (r.indexOf('riel:+') >= 0 && !l.some(function (a) { return a.indexOf(placaId + ':') === 0 })) l.unshift(placaId + ':' + sim.mas);
      if (r.indexOf('riel:-') >= 0 && !l.some(function (a) { return a.indexOf(placaId + ':') === 0 })) l.unshift(placaId + ':' + sim.menos);
      l.sort(function (a, b) { return (b.indexOf(placaId + ':') === 0) - (a.indexOf(placaId + ':') === 0) });
      for (var j = 1; j < l.length; j++) connections.push([l[0], l[j], color[l[j]] || color[l[0]] || 'green', []]);
    });
    return { version: 1, author: 'Lio', editor: sim.editor, parts: parts, connections: connections, dependencies: {} };
  }

  function reservado(invId, res, salvoPro) { return (res || []).reduce(function (s, r) { return s + (r.inventario_id === invId && r.proyecto_id !== salvoPro ? r.cantidad : 0) }, 0) }
  var disponible = function (it, res) { return Math.max(0, it.cantidad - reservado(it.id, res)) };
  function bomDe(nl, extra) {
    var m = {}, l = [];
    (nl.piezas || []).forEach(function (p) { if (!m[p.tipo]) { m[p.tipo] = { slug: p.tipo, cantidad: 0 }; l.push(m[p.tipo]) } m[p.tipo].cantidad++ });
    (extra || []).forEach(function (e) { if (m[e.slug]) m[e.slug].cantidad += e.cantidad; else { m[e.slug] = Object.assign({}, e); l.push(m[e.slug]) } });
    return l;
  }
  function estadoBom(bom, S, proId) {
    var cat = mapa(S.cat);
    return (bom || []).map(function (b) {
      var filas = (S.inv || []).filter(function (it) { return cat[it.catalogo_id] && cat[it.catalogo_id].slug === b.slug && it.estado !== 'roto' });
      var total = 0, mio = 0, otros = 0, duda = false;
      filas.forEach(function (it) {
        total += it.cantidad; otros += reservado(it.id, S.res, proId);
        mio += (S.res || []).reduce(function (s, r) { return s + (r.inventario_id === it.id && r.proyecto_id === proId ? r.cantidad : 0) }, 0);
        if (it.estado === 'dudoso' || it.verificado === false) duda = true;
      });
      var libre = Math.max(0, total - otros - mio), c = filas[0] ? cat[filas[0].catalogo_id] : (S.cat || []).filter(function (x) { return x.slug === b.slug })[0];
      var estado = mio >= b.cantidad ? 'reservado' : mio + libre >= b.cantidad ? 'tengo' : 'falta';
      return { slug: b.slug, nombre: c ? c.nombre : b.slug, pide: b.cantidad, tengo: total, libre: libre, mio: mio, estado: estado, falta: estado === 'falta' ? b.cantidad - mio - libre : 0, duda: duda, opcional: !!b.opcional };
    });
  }
  function reservaLoQueTengo(bom, S, proId) {
    var cat = mapa(S.cat), out = [];
    estadoBom(bom, S, proId).forEach(function (e) {
      var quiere = e.pide - e.mio; if (quiere <= 0) return;
      (S.inv || []).filter(function (it) { return cat[it.catalogo_id] && cat[it.catalogo_id].slug === e.slug && it.estado !== 'roto' }).forEach(function (it) {
        if (quiere <= 0) return;
        var ya = (S.res || []).filter(function (r) { return r.inventario_id === it.id && r.proyecto_id === proId })[0], yaN = ya ? ya.cantidad : 0;
        var libre = it.cantidad - reservado(it.id, S.res, proId) - yaN, n = Math.min(libre, quiere); if (n <= 0) return;
        quiere -= n; out.push({ id: ya ? ya.id : null, inventario_id: it.id, proyecto_id: proId, cantidad: yaN + n });
      });
    });
    return out;
  }
  function agrupa(S, q, soloDudas) {
    var cat = mapa(S.cat), ubi = mapa(S.ubi), t = norm(q), g = {};
    (S.inv || []).forEach(function (it) {
      var c = cat[it.catalogo_id]; if (!c) return;
      if (soloDudas && it.verificado !== false) return;
      if (t && norm(c.nombre + ' ' + c.slug + ' ' + (ubi[it.ubicacion_id] ? ubi[it.ubicacion_id].nombre : '') + ' ' + (it.notas || '')).indexOf(t) < 0) return;
      (g[c.categoria] = g[c.categoria] || []).push({ it: it, c: c, caja: ubi[it.ubicacion_id] ? ubi[it.ubicacion_id].nombre : null, libre: disponible(it, S.res), res: reservado(it.id, S.res) });
    });
    return CATEGORIAS.filter(function (k) { return g[k] }).map(function (k) { return { categoria: k, nombre: NOM_CAT[k], items: g[k].sort(function (a, b) { return a.c.nombre.localeCompare(b.c.nombre, 'es') }) } });
  }

  var NOM_PRO = { idea: 'idea', planificando: 'planeando', construyendo: 'montando', hecho: 'hecho' }, ACTIVOS = ['idea', 'planificando', 'construyendo'];
  function compras(S, precios) {
    var cat = mapa(S.cat), m = {}, l = [];
    var linea = function (slug) {
      if (!m[slug]) { var c = (S.cat || []).filter(function (x) { return x.slug === slug })[0]; m[slug] = { slug: slug, nombre: c ? c.nombre : slug, falta: 0, proyectos: [], fila: null }; l.push(m[slug]) }
      return m[slug];
    };
    (S.pro || []).filter(function (p) { return ACTIVOS.indexOf(p.estado) >= 0 }).forEach(function (p) {
      estadoBom((p.bom || []).filter(function (b) { return !b.opcional }), S, p.id).forEach(function (e) { if (e.falta > 0) { var x = linea(e.slug); x.falta += e.falta; x.proyectos.push(p.titulo) } });
    });
    (S.com || []).forEach(function (f) { var x = (f.estado === 'comprado' || m[f.slug]) ? linea(f.slug) : null; if (x && !x.fila) x.fila = f });
    return l.filter(function (x) { return x.falta > 0 || (x.fila && x.fila.estado === 'comprado') }).map(function (x) {
      var f = x.fila, comprado = !!(f && f.estado === 'comprado'), pu = f && f.precio_est != null ? +f.precio_est : (precios && precios[x.slug] != null ? precios[x.slug] : null);
      var n = comprado ? f.cantidad : x.falta;
      return { slug: x.slug, nombre: x.nombre, cantidad: n, proyectos: x.proyectos, comprado: comprado, precio: pu, total: pu == null ? null : Math.round(pu * n * 100) / 100, tienda: f ? f.tienda || '' : '', fila: f };
    }).sort(function (a, b) { return (a.comprado - b.comprado) || a.nombre.localeCompare(b.nombre, 'es') });
  }
  function filaCompra(linea, cambios, uuid) {
    var f = linea.fila || { id: uuid(), slug: linea.slug, cantidad: linea.cantidad, precio_est: null, tienda: null, estado: 'pendiente' };
    var n = Object.assign({}, f, cambios || {});
    if (cambios && cambios.estado === 'comprado' && f.estado !== 'comprado') n.cantidad = linea.cantidad;
    return n;
  }
  function alInventario(linea, S, uuid) {
    var c = (S.cat || []).filter(function (x) { return x.slug === linea.slug })[0], nuevaCat = null;
    if (!c) { nuevaCat = c = { id: uuid(), slug: linea.slug, nombre: linea.nombre, categoria: 'otro', kind: 'pieza', pines: [] } }
    var it = (S.inv || []).filter(function (x) { return x.catalogo_id === c.id && (x.estado === 'nuevo' || x.estado === 'bueno') })[0];
    var inv = it ? Object.assign({}, it, { cantidad: it.cantidad + linea.cantidad })
      : { id: uuid(), catalogo_id: c.id, cantidad: linea.cantidad, unidad: 'ud', ubicacion_id: null, estado: 'nuevo', foto_path: null, notas: null, origen: null, verificado: true, duda: null };
    return { cat: nuevaCat, inv: inv, quita: linea.fila ? linea.fila.id : null };
  }
  function deIdea(x, id) { return { id: id, titulo: x.titulo, estado: x.estado || 'idea', portfolio_ref: x.portfolio_ref || null, placa: null, netlist: null, pasos: [], bom: (x.bom || []).map(function (b) { return { slug: b.slug, cantidad: b.cantidad } }), codigo: null, codigo_url: null, notas: x.notas || null, plantilla: x.id, plantilla_v: x.v || 1 } }
  function ideasNuevas(pro, ideas, uuid) { return (ideas || []).filter(function (x) { return !(pro || []).some(function (p) { return p.plantilla === x.id }) }).map(function (x) { return deIdea(x, uuid()) }) }

  function semilla(datos, uuid) {
    var cat = [], inv = [];
    datos.kit.catalogo.forEach(function (k) {
      var id = uuid();
      cat.push({ id: id, slug: k.slug, nombre: k.nombre, categoria: k.categoria, kind: k.kind || 'pieza', pines: (k.pines || []).map(function (p) { return { n: p.n, t: p.t || null } }), fuente: k.fuente || null, datasheet_url: k.datasheet || null });
      if (k.cantidad != null) inv.push({ id: uuid(), catalogo_id: id, cantidad: k.cantidad, unidad: 'ud', ubicacion_id: null, estado: 'nuevo', foto_path: null, notas: k.nota || null, origen: datos.kit.origen, verificado: !k.duda, duda: k.duda || null });
    });
    var pro = datos.planos.map(function (p) { return deplantilla(p, { id: uuid() }) });
    return { cat: cat, inv: inv, pro: pro };
  }
  function deplantilla(p, base) {
    var viejos = (base.pasos || []).reduce(function (m, s) { m[s.t] = s.hecho; return m }, {});
    return Object.assign({}, base, {
      titulo: p.titulo, estado: base.estado || p.estado || 'planificando', portfolio_ref: p.portfolio_ref || null, placa: p.netlist.placa, netlist: p.netlist,
      pasos: p.pasos.map(function (t) { return { t: t, hecho: !!viejos[t] } }), bom: bomDe(p.netlist, p.extra), codigo: p.codigo, notas: p.notas, plantilla: p.id, plantilla_v: p.v
    });
  }
  function ponAlDia(fila, p) { return fila.plantilla === p.id && (fila.plantilla_v || 0) < p.v ? deplantilla(p, fila) : null }

  function valida(datos) {
    var e = validaCatalogo(datos.kit.catalogo);
    datos.planos.forEach(function (p) { e = e.concat(validaPlano(deplantilla(p, {}), datos.kit.catalogo)) });
    var slugs = mapa(datos.kit.catalogo, 'slug');
    (datos.ideas || []).forEach(function (x) {
      if (ESTADOS_PRO.indexOf(x.estado) < 0) e.push(x.titulo + ': estado');
      (x.bom || []).forEach(function (b) { if (!slugs[b.slug]) e.push(x.titulo + ': ' + b.slug + ' no está en el catálogo'); if (!(b.cantidad > 0)) e.push(x.titulo + ': cantidad de ' + b.slug) });
    });
    Object.keys(datos.precios || {}).forEach(function (k) { if (!slugs[k]) e.push('precio de ' + k + ': no está en el catálogo') });
    return e;
  }

  var CAJONES = [
    { id: 'cerebro', nombre: 'placas y chips', corto: 'placas', cats: ['placa', 'chip'] },
    { id: 'sentidos', nombre: 'sensores', corto: 'sensores', cats: ['sensor'] },
    { id: 'salidas', nombre: 'luz, sonido y pantallas', corto: 'salidas', cats: ['actuador', 'pantalla'] },
    { id: 'menudo', nombre: 'resistencias, cables y más', corto: 'menudo', cats: ['pasivo', 'cable', 'herramienta', 'otro'] }
  ];
  var cajonDe = function (categoria) { return CAJONES.filter(function (c) { return c.cats.indexOf(categoria) >= 0 })[0] || CAJONES[3] };
  function cajones(S, q, soloDudas) {
    var g = agrupa(S, q, soloDudas);
    return CAJONES.map(function (k) {
      var items = [];
      g.forEach(function (gr) { if (k.cats.indexOf(gr.categoria) >= 0) items = items.concat(gr.items) });
      items.sort(function (a, b) { return a.c.nombre.localeCompare(b.c.nombre, 'es') });
      return { id: k.id, nombre: k.nombre, corto: k.corto, items: items, n: items.reduce(function (s, x) { return s + x.it.cantidad }, 0), dudas: items.filter(function (x) { return x.it.verificado === false }).length };
    });
  }
  function pasoQueToca(pro, destacados) {
    var dest = destacados || [], con = (pro || []).filter(function (p) { return p.netlist && (p.pasos || []).length && (p.pasos || []).some(function (s) { return !s.hecho }) });
    var orden = function (l) { return l.slice().sort(function (a, b) { return (dest.indexOf(b.plantilla) >= 0) - (dest.indexOf(a.plantilla) >= 0) }) };
    var p = orden(con.filter(function (x) { return x.estado === 'construyendo' }))[0] || orden(con.filter(function (x) { return x.estado === 'planificando' }))[0];
    if (!p) return null;
    var i = p.pasos.findIndex(function (s) { return !s.hecho });
    return { p: p, i: i, total: p.pasos.length, hechos: p.pasos.filter(function (s) { return s.hecho }).length };
  }
  function piezasDelPaso(netlist, pasos3d, i) {
    var d = (pasos3d || [])[i]; if (!d || !netlist) return { piezas: [], cables: null };
    var antes = {}; (pasos3d || []).slice(0, i).forEach(function (x) { (x.piezas || []).forEach(function (id) { antes[id] = 1 }) });
    var tipo = {}; (netlist.piezas || []).forEach(function (x) { tipo[x.id] = x.tipo });
    return { piezas: (d.piezas || []).filter(function (id) { return !antes[id] && tipo[id] }).map(function (id) { return { id: id, slug: tipo[id] } }), cables: d.todo ? 'todo' : d.cables || null };
  }

  var api = { CAJONES: CAJONES, cajonDe: cajonDe, cajones: cajones, pasoQueToca: pasoQueToca, piezasDelPaso: piezasDelPaso, CATEGORIAS: CATEGORIAS, NOM_CAT: NOM_CAT, ESTADOS: ESTADOS, ESTADOS_PRO: ESTADOS_PRO, COLORES: COLORES, placaDe: placaDe, norm: norm, esc: esc, etiqueta: etiqueta,
    validaCatalogo: validaCatalogo, validaInventario: validaInventario, validaPlano: validaPlano, validaNetlist: validaNetlist, valida: valida,
    huecos: huecos, huecoCable: huecoCable, redes: redes, pinesPlaca: pinesPlaca, cables: cables, svg: svg, tabla: tabla, simula: simula,
    reservado: reservado, disponible: disponible, bomDe: bomDe, estadoBom: estadoBom, reservaLoQueTengo: reservaLoQueTengo, agrupa: agrupa,
    semilla: semilla, ponAlDia: ponAlDia, deplantilla: deplantilla,
    NOM_PRO: NOM_PRO, ACTIVOS: ACTIVOS, compras: compras, filaCompra: filaCompra, alInventario: alInventario, ideasNuevas: ideasNuevas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (raiz) raiz.LiosTaller = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));

(function (raiz) {
  'use strict';
  var req = function (g, f) { return (typeof window !== 'undefined' && window[g]) || (typeof require === 'function' ? require(f) : null) };
  var M = function () { return req('LiosTallerModelos', './taller_modelos.js') }, T = function () { return req('LiosTaller', './taller_nucleo.js') }, S = function () { return req('LiosTallerSaber', './taller_saber.js') };
  var HEX = { red: '#FF3B30', black: '#2B2B2B', blue: '#3C8CFF', yellow: '#FFD23F', green: '#36E39B', orange: '#FF7A1A', purple: '#B57BFF', white: '#E8E8E8', gray: '#8A8A8A' };
  var COLOR_CLASE = { alimentacion: 'red', tierra: 'black', bus: 'blue', senal: 'green' };
  var parte = function (ext) { var i = String(ext).indexOf(':'); return i < 1 ? null : { id: ext.slice(0, i), pin: ext.slice(i + 1) } };
  var r2 = function (n) { return Math.round(n * 100) / 100 };

  function hueco(col, fila) { var G = M().PB; return [r2(G.colX(col) - G.L / 2), G.H, r2(G.filaZ(fila) - G.A / 2)] }
  function riel(signo, xMundo, usados) { var G = M().PB, x = G.rielCerca(xMundo + G.L / 2, usados); if (usados) usados[x] = 1; return [r2(x - G.L / 2), G.H, r2(G.RIEL[signo] - G.A / 2)] }

  function curva(a, b) {
    var d = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]), h = Math.max(8, Math.min(40, 6 + d * 0.3));
    var sale = function (e) { var k = e.dir[1] < 0 ? Math.min(h, Math.max(1, e.p[1] - 1)) : h; return [r2(e.p[0] + e.dir[0] * k), r2(Math.max(0.5, e.p[1] + e.dir[1] * k)), r2(e.p[2] + e.dir[2] * k)] };
    return [a.p.slice(), sale(a), sale(b), b.p.slice()];
  }

  function monta(nl, cat, extra) {
    var Mo = M(), Nu = T(), Sa = S(), G = Mo.PB, cm = {}; (cat || []).forEach(function (c) { cm[c.slug] = c });
    var piezas = [], porId = {}, placaId = null, hs = Nu.huecos(nl, cat);
    (nl.piezas || []).forEach(function (p, i) {
      var c = cm[p.tipo] || { slug: p.tipo, nombre: p.tipo }, mo = Mo.modeloDe(c), x = { id: p.id, slug: p.tipo, nombre: c.corto || c.nombre, nombreLargo: c.nombre, modelo: mo, op: {}, pos: [0, 0, 0], huecos: [], fuera: false, sube: 26 + 8 * (i % 3), pines: c.pines || [] };
      if (p.tipo === nl.placa) {
        placaId = p.id; x.fuera = true; x.sube = 22;
        x.pos = [-95, 22, r2(-G.A / 2 - 24)];
      } else if (p.pos && c.huella) {
        var hh = c.huella.map(function (q) { var h = hs[p.id + ':' + q.p]; return { pin: q.p, w: hueco(h.col, h.fila) } });
        x.huecos = hh.map(function (q) { return [q.w[0], q.w[2]] });
        var mx = hh.reduce(function (s, q) { return s + q.w[0] }, 0) / hh.length, mz = hh.reduce(function (s, q) { return s + q.w[2] }, 0) / hh.length;
        var t = mo.tipo;
        var g3 = mo.pega, dd = g3 && g3.d;
        if (g3 && g3.fuera) { x.fuera = true; x.sube = g3.sube || 22; x.pos = [r2(mx + g3.dx), 0, r2(-G.A / 2 + g3.dz)] }
        else if (dd) { if (g3.pinchada) x.op = { enPlaca: true }; x.pos = [r2((g3.primero ? hh[0].w[0] : mx) + dd[0]), G.H + dd[1], r2((g3.primero ? hh[0].w[2] : mz) + dd[2])] }
        else if (t === 'resistencia') { var dx = Math.abs(hh[hh.length - 1].w[0] - hh[0].w[0]); x.op = { enPlaca: true, paso: r2(dx) }; x.pos = [r2(mx), G.H, r2(mz)] }
        else if (t === 'led') x.pos = [r2(mx), G.H + 3, r2(mz)];
        else x.pos = [r2(mx), G.H, r2(mz)];
      }
      piezas.push(x); porId[p.id] = x;
    });
    var placa = porId[placaId];
    var pinDe = function (ext) { var q = parte(ext); if (!q || !porId[q.id]) return null; return porId[q.id].pines.filter(function (p) { return p.n === q.pin })[0] || { n: q.pin } };
    var pinNom = function (id, pin) {
      if (id === placaId) return Nu.etiqueta(pin, nl.placa);
      var hu = ((cm[porId[id].slug] || {}).huella || []).filter(function (q) { return q.p === pin })[0];
      if (hu && hu.marca) return /^[+−-]$/.test(hu.marca) ? 'pata ' + hu.marca : hu.marca;
      return /^\d+$/.test(pin) ? 'pata ' + pin : pin;
    };
    var nomPin = function (ext) {
      if (ext === 'riel:+') return 'el riel +'; if (ext === 'riel:-') return 'el riel −';
      var q = parte(ext); if (!q || !porId[q.id]) return ext;
      return pinNom(q.id, q.pin) + ' del ' + porId[q.id].nombre;
    };
    var esPlaca = function (ext) { var q = parte(ext); return !!(q && q.id === placaId) };
    var redes = Nu.redes(nl, cat), redDe = function (ext) { return redes.filter(function (r) { return r.indexOf(ext) >= 0 })[0] || [ext] };
    var miembros = function (red) { return red.map(function (e) { var q = parte(e); return { ext: e, pin: pinDe(e), tipo: q && porId[q.id] ? porId[q.id].slug : e, nombre: q && porId[q.id] ? porId[q.id].nombre : null } }) };

    var usados = {}; Object.keys(hs).forEach(function (k) { usados[hs[k].col + hs[k].fila] = 1 });
    var usadosRiel = { '+': {}, '-': {} }, cables = [];
    (nl.conexiones || []).forEach(function (k, i) {
      var A = parte(k.de) || {}, B = parte(k.a) || {}, ha = hs[k.de], hb = hs[k.a], red = miembros(redDe(k.de)), clase = Sa.claseRed(red);
      var ex = Sa.explicaCable(clase, nomPin(k.de), nomPin(k.a), red, esPlaca);
      var w = { i: i, de: k.de, a: k.a, desde: nomPin(k.de), hasta: nomPin(k.a), color: k.color || COLOR_CLASE[clase], clase: clase, txt: ex.txt, aprende: ex.aprende, piezas: [A.id, B.id].filter(function (x) { return x && porId[x] }) };
      w.hex = HEX[w.color] || HEX.white;
      if (ha && hb && ha.col === hb.col && ('abcde'.indexOf(ha.fila) < 0) === ('abcde'.indexOf(hb.fila) < 0)) { w.misma = true; w.txt += ' Aquí no hace falta cable: las dos patas están en la misma tira (columna ' + ha.col + ').'; cables.push(w); return }
      var ends = [{ ext: k.de, q: A, h: ha }, { ext: k.a, q: B, h: hb }];
      ends.forEach(function (e) {
        if (e.ext.indexOf('riel:') === 0) return;
        if (e.q.id === placaId) { var pp = Mo.pinPos(nl.placa, e.q.pin) || { x: 0, y: -8.5, z: 0 }; e.p = [r2(placa.pos[0] + pp.x), r2(placa.pos[1] + pp.y), r2(placa.pos[2] + pp.z)]; e.dir = [0, -1, 0]; e.ancla = placaId; return }
        var hc = Nu.huecoCable(e.h, usados); e.col = hc.col; e.hueco = hc.fila + hc.col; e.p = hueco(hc.col, hc.fila); e.dir = [0, 1, 0];
        e.ancla = porId[e.q.id] && !porId[e.q.id].fuera ? e.q.id : null;
      });
      ends.forEach(function (e, j) {
        if (e.ext.indexOf('riel:') !== 0) return;
        var otro = ends[1 - j], s = e.ext === 'riel:+' ? '+' : '-';
        e.p = riel(s, otro.col ? G.colX(otro.col) - G.L / 2 : -G.L / 2 + 6, usadosRiel[s]); e.dir = [0, 1, 0]; e.ancla = null; e.hueco = 'riel ' + (s === '+' ? '+' : '−');
      });
      w.puntas = ends.map(function (e) { return { p: e.p, dir: e.dir, ancla: e.ancla, hueco: e.hueco || null } });
      w.tipo = esPlaca(k.de) || esPlaca(k.a) ? 'M-H' : 'M-M';
      cables.push(w);
    });
    piezas.forEach(function (x) {
      var pc = x.modelo.pega && x.modelo.pega.cable; if (!x.fuera || x.id === placaId || !pc) return;
      var c = cm[x.slug];
      c.huella.forEach(function (q, j) {
        var h = hs[x.id + ':' + q.p], ext = x.id + ':' + q.p, red = miembros(redDe(ext)), clase = Sa.claseRed(red);
        var col = (nl.conexiones || []).filter(function (k) { return k.de === ext || k.a === ext }).map(function (k) { return k.color }).filter(Boolean)[0] || COLOR_CLASE[clase];
        var pinP = [r2(x.pos[0] + pc[0]), pc[1], r2(x.pos[2] + pc[2] + j * pc[3])];
        var ll = Sa.explicaFuera(clase, q.p);
        cables.push({ i: 'fuera:' + ext, de: ext, a: 'hueco:' + h.fila + h.col, desde: nomPin(ext), hasta: 'la fila ' + h.fila + ', columna ' + h.col, color: col, hex: HEX[col] || HEX.white, clase: clase,
          txt: 'Cable M-H que alarga el pin ' + q.p + ' del ' + x.nombre + ' hasta la protoboard. ' + ll.txt, aprende: ll.aprende, piezas: [x.id], tipo: 'M-H', implicito: true,
          puntas: [{ p: pinP, dir: [-1, 0, 0], ancla: x.id, hueco: null }, { p: hueco(h.col, h.fila), dir: [0, 1, 0], ancla: null, hueco: h.fila + h.col }] });
      });
    });
    var papeles = (extra && extra.papeles) || {};
    piezas.forEach(function (x) {
      var cl = {}, con = [];
      cables.forEach(function (w) { if (w.piezas.indexOf(x.id) >= 0) { cl[w.clase] = 1; if (!w.implicito) con.push(w.de.indexOf(x.id + ':') === 0 ? pinNom(x.id, w.de.split(':')[1]) + ' → ' + w.hasta : pinNom(x.id, w.a.split(':')[1]) + ' → ' + w.desde) } });
      x.clases = Object.keys(cl); x.conexiones = con;
      x.papel = (papeles[x.id] || '') + (con.length ? (papeles[x.id] ? ' ' : '') + 'Conexiones: ' + con.join('; ') + '.' : '');
    });
    var xs = [-G.L / 2], zs = [-G.A / 2, G.A / 2];
    piezas.forEach(function (x) { xs.push(x.pos[0] - 35, x.pos[0] + 35); zs.push(x.pos[2] - 20, x.pos[2] + 20) });
    var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cz = (Math.min.apply(null, zs) + Math.max.apply(null, zs)) / 2;
    var rad = Math.hypot(Math.max.apply(null, xs) - Math.min.apply(null, xs), Math.max.apply(null, zs) - Math.min.apply(null, zs), 40) / 2;
    return { piezas: piezas, cables: cables, placa: placaId, centro: [r2(cx), 10, r2(cz)], radio: r2(rad) };
  }

  function puntaEn(pt, piezasPorId, t) { var x = pt.ancla && piezasPorId[pt.ancla]; return x ? [pt.p[0], r2(pt.p[1] + x.sube * t), pt.p[2]] : pt.p.slice() }

  function pasos(plano, m) {
    var textos = (plano.pasos || []).map(function (s) { return typeof s === 'string' ? s : s.t }), def = plano.pasos3d, out = [], visto = {};
    var cablesDe = function (que, piezasHasta) {
      return m.cables.filter(function (w) {
        if (w.misma) return false;
        if (w.implicito) return w.piezas.every(function (p) { return piezasHasta[p] });
        var conPlaca = w.de.indexOf(m.placa + ':') === 0 || w.a.indexOf(m.placa + ':') === 0;
        return que === 'todo' || (que === 'placa' ? conPlaca : que === 'mm' ? !conPlaca : false);
      }).map(function (w) { return w.i });
    };
    if (def && def.length) {
      var hasta = {};
      def.forEach(function (d, i) {
        (d.piezas || []).forEach(function (p) { hasta[p] = 1 });
        var cs = d.todo ? cablesDe('todo', hasta) : cablesDe(d.cables || null, hasta);
        if (!d.cables && !d.todo) cs = m.cables.filter(function (w) { return w.implicito && w.piezas.every(function (p) { return hasta[p] }) }).map(function (w) { return w.i });
        var nuevas = (d.todo ? m.piezas.map(function (x) { return x.id }) : d.piezas || []).filter(function (p) { if (visto[p]) return false; visto[p] = 1; return true });
        var nc = cs.filter(function (c) { if (visto['c' + c]) return false; visto['c' + c] = 1; return true });
        if (d.todo) m.piezas.forEach(function (x) { hasta[x.id] = 1 });
        out.push({ t: textos[i] || 'Paso ' + (i + 1), piezas: nuevas, cables: nc });
      });
      return out;
    }
    var orden = m.piezas.slice().sort(function (a, b) { return (b.id === m.placa) - (a.id === m.placa) }), h2 = {};
    orden.forEach(function (x) { h2[x.id] = 1; out.push({ t: 'Pon ' + x.nombre + '.', piezas: [x.id], cables: m.cables.filter(function (w) { return w.implicito && w.piezas.indexOf(x.id) >= 0 && w.piezas.every(function (p) { return h2[p] }) }).map(function (w) { return w.i }) }) });
    out.push({ t: 'Pon los cables.', piezas: [], cables: m.cables.filter(function (w) { return !w.misma && !w.implicito }).map(function (w) { return w.i }) });
    return out;
  }

  var api = { HEX: HEX, hueco: hueco, riel: riel, curva: curva, monta: monta, puntaEn: puntaEn, pasos: pasos };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (raiz) raiz.LiosTallerMontaje = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));

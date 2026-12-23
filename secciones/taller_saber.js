(function (raiz) {
  'use strict';
  var D = function () { return (typeof window !== 'undefined' && window.LiosTallerDatos) || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./taller_datos.js') : { saber: {}, placaDe: function () { return null } }) };
  var saber = function () { return D().saber || {} };

  var coma = function (n, d) { var f = Math.pow(10, d == null ? 1 : d); return String(Math.round(n * f) / f).replace('.', ',') };
  function fmtOhm(r) {
    if (r == null || !isFinite(r)) return '?';
    if (r >= 1e6) return coma(r / 1e6, 2) + ' MΩ';
    if (r >= 1e3) return coma(r / 1e3, 2) + ' kΩ';
    return coma(r, 2) + ' Ω';
  }

  var CIFRA = { negro: 0, 'marrón': 1, rojo: 2, naranja: 3, amarillo: 4, verde: 5, azul: 6, violeta: 7, gris: 8, blanco: 9 };
  var TOL = { 'marrón': '±1 %', rojo: '±2 %', verde: '±0,5 %', azul: '±0,25 %', violeta: '±0,1 %', gris: '±0,05 %', oro: '±5 %', plata: '±10 %' };
  function leeBandas(b) {
    if (!Array.isArray(b) || !b.length) return null;
    if (b.length === 1) return b[0] === 'negro' ? { ohmios: 0, tol: null, txt: 'una banda negra = 0 Ω (un puente)' } : null;
    var cifras = b.length === 5 ? 3 : 2, tol = b.length >= 4 ? b[b.length - 1] : null, mult = b[cifras];
    var n = 0;
    for (var i = 0; i < cifras; i++) { if (!(b[i] in CIFRA)) return null; n = n * 10 + CIFRA[b[i]] }
    var e = mult === 'oro' ? -1 : mult === 'plata' ? -2 : CIFRA[mult];
    if (e == null) return null;
    var r = Math.round(n * Math.pow(10, e) * 100) / 100;
    return { ohmios: r, tol: tol ? TOL[tol] || null : '±20 %', txt: b.slice(0, cifras + 1).join('-') + ' = ' + fmtOhm(r) };
  }

  function ohm(x) {
    x = x || {}; var ok = function (n) { return typeof n === 'number' && isFinite(n) && n >= 0 };
    var v = ok(x.v) ? x.v : null, i = ok(x.i) ? x.i : null, r = ok(x.r) ? x.r : null;
    if (v != null && i != null && r == null) r = i > 0 ? v / i : null;
    else if (v != null && r != null && i == null) i = r > 0 ? v / r : null;
    else if (i != null && r != null && v == null) v = i * r;
    if (v == null || i == null || r == null) return null;
    return { v: v, i: i, r: r, w: v * i };
  }
  var E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  function e12(r) {
    if (!(r > 0)) return null;
    var dec = Math.pow(10, Math.floor(Math.log10(r)));
    for (var k = 0; k < 2; k++) for (var j = 0; j < E12.length; j++) { var c = Math.round(E12[j] * dec * (k ? 10 : 1) * 100) / 100; if (c >= r - 1e-9) return c }
    return null;
  }
  var VF = { rojo: 2.0, amarillo: 2.1, verde: 2.2, azul: 3.0, blanco: 3.0 };
  function resistenciaLed(v, vf, ma) {
    if (!(v > 0) || !(vf >= 0) || !(ma > 0)) return null;
    if (vf >= v) return { r: null, e12: null, ma: 0, mw: 0, aviso: 'Con ' + coma(v) + ' V no llega para encender un LED que pide ' + coma(vf) + ' V.' };
    var r = (v - vf) / (ma / 1000), c = e12(r), real = (v - vf) / c * 1000;
    var aviso = v - vf < 0.5 ? 'Va muy justo: con tan poco margen brilla poco y cambia mucho de un LED a otro.' : ma > 20 ? 'Más de 20 mA es mucho para un pin: baja la corriente.' : null;
    return { r: r, e12: c, ma: real, mw: (v - vf) * real, aviso: aviso };
  }

  function pinPlaca(placa, pin) { var P = D().placaDe(placa); return (P && P.pines[pin]) || null }

  var CAJA = { caja: ['Pieza sin modelo', 'Aún no hay modelo de esta pieza: es una caja del tamaño aproximado.', []] };
  function parte(tipo, id, param) {
    var K = saber(), T = (K.partes && K.partes[tipo]) || CAJA, s = String(id || ''), r;
    if (/^pin:/.test(s)) {
      var nom = s.slice(4), x = pinPlaca(tipo, nom);
      if (x) return { id: s, nombre: 'Pin ' + x.nombre, txt: x.txt + (x.roles.length ? ' Funciones: ' + x.roles.join(', ') + '.' : ''), aprende: x.aprende, nivel: x.nivel, roles: x.roles };
      var P = (K.pines && K.pines[tipo]) || {}, q = P[nom] || P.pin;
      if (q) return { id: s, nombre: 'Pin ' + (P[nom] ? q[0] : nom), txt: q[1], aprende: q[2] };
      return { id: s, nombre: 'Pin ' + nom, txt: 'Un pin del módulo.', aprende: [] };
    }
    if (tipo === 'resistencia' && /^banda:\d+$/.test(s)) {
      var i = +s.slice(6), bs = (param && param.bandas) || [], b = bs[i], l = leeBandas(bs);
      var que = bs.length === 1 ? 'la única banda' : i === bs.length - 1 && bs.length >= 4 ? 'la tolerancia' : i === bs.length - 2 ? 'el multiplicador (cuántos ceros)' : 'la ' + (i + 1) + 'ª cifra';
      var val = i === bs.length - 1 && bs.length >= 4 ? TOL[b] : i === bs.length - 2 ? '×' + fmtOhm(Math.pow(10, b === 'oro' ? -1 : b === 'plata' ? -2 : CIFRA[b])).replace(' Ω', '') : String(CIFRA[b]);
      return { id: s, nombre: 'Banda ' + (i + 1) + ': ' + (b || '?'), txt: 'Esta banda es ' + que + ': ' + (b || '?') + ' = ' + val + '. Toda la resistencia: ' + (l ? l.txt + (l.tol ? ' ' + l.tol : '') : '?') + '.', aprende: ['ohm'] };
    }
    if (tipo === 'resistencia' && s === 'cuerpo' && T.cuerpo) { var lb = leeBandas((param && param.bandas) || []); r = T.cuerpo; return { id: s, nombre: 'Resistencia de ' + (lb ? fmtOhm(lb.ohmios) : '?'), txt: r[1] + (lb ? ' Sus bandas: ' + lb.txt + '.' : ''), aprende: r[2] } }
    r = T[s];
    if (!r) { s = (T !== CAJA && K.primera && K.primera[tipo]) || Object.keys(T)[0]; r = T[s] }
    return { id: s, nombre: r[0], txt: r[1], aprende: r[2] || [] };
  }
  function zonaProtoboard(G, x, z) {
    var c = G.colDe(x), f = G.filaDe(z);
    if (f === '+' || f === '-') return { id: f === '+' ? 'riel-mas' : 'riel-menos' };
    if (f === 'canal') return { id: 'canal' };
    if (f && c) { var arriba = 'abcde'.indexOf(f) >= 0; return { id: 'tira', extra: 'Columna ' + c + ', filas ' + (arriba ? 'a-e' : 'f-j') + ': estos 5 huecos están unidos entre sí, y con nada más.' } }
    return { id: 'cuerpo' };
  }

  var lecciones = function () { return Array.isArray(saber().lecciones) ? saber().lecciones : [] };
  var leccion = function (id) { return lecciones().filter(function (l) { return l.id === id })[0] || null };

  function clases() { var b = saber().bus; return [['todo', 'todo'], ['alimentacion', 'alimentación'], ['tierra', 'tierra']].concat(b ? [['bus', b.nombre]] : [], [['senal', 'señales']]) }
  var nomDe = function (m) { return String(m.pin && m.pin.n || m.ext.split(':')[1] || '').toUpperCase() };
  function claseRed(red) {
    var b = (saber().bus || {}).pines || [], tiene = function (f) { return red.some(f) };
    if (tiene(function (m) { return m.ext === 'riel:-' || (m.pin && m.pin.t === 'gnd') || /^GND/.test(nomDe(m)) })) return 'tierra';
    if (tiene(function (m) { return m.ext === 'riel:+' || (m.pin && (m.pin.t === 'v33' || m.pin.t === 'v5')) || /^(VCC|VIN|5V|3V3)/.test(nomDe(m)) })) return 'alimentacion';
    return tiene(function (m) { return b.indexOf(nomDe(m)) >= 0 }) ? 'bus' : 'senal';
  }
  var yLista = function (l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] };
  var GENERAL = { tierra: 'Tierra: la vuelta común. Une {de} con {a}.', alimentacion: 'Alimentación: une {de} con {a} y les lleva la corriente.' };
  function explicaCable(clase, de, a, red, esPlaca) {
    var nombres = function (l) { return yLista(l.map(function (m) { return m.nombre }).filter(function (x, i, t) { return x && t.indexOf(x) === i })) };
    var r = (Array.isArray(saber().cables) ? saber().cables : []).filter(function (c) {
      return c.clase === clase && (!c.placa || red.some(function (m) { return esPlaca(m.ext) })) && (!c.pin || red.some(function (m) { return nomDe(m) === c.pin })) &&
        (!c.pinT || red.some(function (m) { return m.pin && m.pin.t === c.pinT })) && (c.tipos || []).every(function (t) { return red.some(function (m) { return new RegExp(t).test(m.tipo || '') }) });
    })[0], pon = { de: de, a: a, todos: nombres(red), resto: nombres(red.filter(function (m) { return !esPlaca(m.ext) })) };
    return { txt: (r ? r.t : GENERAL[clase] || 'Señal entre {de} y {a}.').replace(/\{(\w+)\}/g, function (x, k) { return k in pon ? pon[k] : x }), aprende: (r && r.aprende) || (r ? [] : ['digital-analogico']) };
  }
  function explicaFuera(clase, pin) {
    var F = saber().fuera || {}, b = saber().bus || {};
    return { txt: (clase === 'bus' && F[pin]) || F[clase] || 'Lleva una señal.', aprende: { tierra: ['circuito'], alimentacion: ['voltaje'], bus: b.aprende || [], senal: ['digital-analogico'] }[clase] };
  }

  var api = { fmtOhm: fmtOhm, leeBandas: leeBandas, TOL: TOL, ohm: ohm, e12: e12, VF: VF, resistenciaLed: resistenciaLed, pinPlaca: pinPlaca, parte: parte, zonaProtoboard: zonaProtoboard,
    get LECCIONES() { return lecciones() }, leccion: leccion, get CLASES() { return clases() }, claseRed: claseRed, explicaCable: explicaCable, explicaFuera: explicaFuera };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (raiz) raiz.LiosTallerSaber = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));

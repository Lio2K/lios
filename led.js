/* LiOS · LED de 7 segmentos y matriz de puntos (#2069, diseño v3). Sale del kit Lio2K (biblioteca/marca/kit/lio2k.js)
   reducido a lo que usa la app y sin atributos style (la CSP de index.html es style-src 'self').
   LiosLed.seg('82.5') → SVG con los segmentos apagados visibles; LiosLed.pon(el, '1:30') lo pinta en el y le pone aria-label;
   LiosLed.matriz('KAI') → SVG en matriz de puntos (solo títulos y el logo: nada de iconos en puntos, GUSTO LiOS-V3). */
var LiosLed = (function () {
  var MAPA = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
    A: 'abcefg', B: 'cdefg', C: 'adef', D: 'bcdeg', E: 'adefg', F: 'aefg', '-': 'g', ' ': '' };
  var Hs = function (y) { return '1.4,' + y + ' 2.4,' + (y - 1) + ' 7.6,' + (y - 1) + ' 8.6,' + y + ' 7.6,' + (y + 1) + ' 2.4,' + (y + 1) };
  var Vs = function (x, a, b) { return x + ',' + a + ' ' + (x + 1) + ',' + (a + 1) + ' ' + (x + 1) + ',' + (b - 1) + ' ' + x + ',' + b + ' ' + (x - 1) + ',' + (b - 1) + ' ' + (x - 1) + ',' + (a + 1) };
  var GEO = { a: Hs(1), b: Vs(9, 1.4, 8.6), c: Vs(9, 9.4, 16.6), d: Hs(17), e: Vs(1, 9.4, 16.6), f: Vs(1, 1.4, 8.6), g: Hs(9) };
  /* el punto se pega a la cifra anterior; los dos puntos van en su celda estrecha; la coma española se pinta como punto */
  function celdas(t) {
    var r = [];
    String(t).replace(',', '.').split('').forEach(function (c) {
      var u = r[r.length - 1];
      if (c === '.' && u && u.k === 'd' && !u.dp) u.dp = true; else if (c === ':') r.push({ k: ':' }); else r.push({ k: 'd', c: c, dp: false });
    });
    return r;
  }
  function seg(texto) {
    var tk = celdas(texto), conDp = /[.,]/.test(String(texto)), x = 2.6, s = '<g transform="skewX(-7)">';
    tk.forEach(function (t) {
      if (t.k === ':') { s += '<circle class="sg on" cx="' + (x + 1.4).toFixed(1) + '" cy="5.6" r="1.15"/><circle class="sg on" cx="' + (x + 1.4).toFixed(1) + '" cy="12.4" r="1.15"/>'; x += 4.6; return }
      var on = MAPA[String(t.c).toUpperCase()]; if (on == null) on = 'g';
      s += '<g transform="translate(' + x.toFixed(1) + ' 0)">';
      'abcdefg'.split('').forEach(function (k) { s += '<polygon class="sg' + (on.indexOf(k) >= 0 ? ' on' : '') + '" points="' + GEO[k] + '"/>' });
      if (conDp) s += '<circle class="sg' + (t.dp ? ' on' : '') + '" cx="11" cy="17" r="1.35"/>';
      s += '</g>'; x += 13.4;
    });
    return '<svg class="seg" viewBox="0 -0.6 ' + (x - 2.2).toFixed(1) + ' 19.2" aria-hidden="true">' + s + '</g></svg>';
  }
  /* pinta el LED en `el` y deja el valor legible (aria-label y data-v); `den` = «/4» en mono gris (una barra en segmentos se lee «r») */
  function pon(el, t, den, etiqueta) {
    if (!el) return el; t = String(t);
    if (el.getAttribute && el.getAttribute('data-v') === t + '|' + (den || '')) return el;
    el.innerHTML = seg(t) + (den ? '<span class="den">/' + den + '</span>' : '');
    el.setAttribute('data-v', t + '|' + (den || '')); el.setAttribute('role', 'img'); el.setAttribute('aria-label', etiqueta || (den ? t + ' de ' + den : t.replace('.', ',')));
    return el;
  }
  /* matriz de puntos 5×7 (fuente del kit Lio2K): solo las letras que se usan */
  var F = { K: '10001 10010 10100 11000 10100 10010 10001', A: '01110 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110',
    L: '10000 10000 10000 10000 10000 10000 11111', i: '00100 00000 01100 00100 00100 00100 01110', O: '01110 10001 10001 10001 10001 10001 01110',
    S: '01111 10000 10000 01110 00001 00001 11110', ' ': '000 000 000 000 000 000 000',
    /* fase 2 (#2070): títulos HOY, HÁBITOS, AGENDA, SALUD, KINGDOM y AJUSTES */
    B: '11110 10001 10001 11110 10001 10001 11110', D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111',
    G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', M: '10001 11011 10101 10101 10001 10001 10001',
    N: '10001 10001 11001 10101 10011 10001 10001', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
    Y: '10001 10001 01010 00100 00100 00100 00100', J: '00111 00010 00010 00010 00010 10010 01100', R: '11110 10001 10001 11110 10100 10010 10001', V: '10001 10001 10001 10001 10001 01010 00100',
    /* v23 (#2208): SALIDAS, EQUIPO, CALIDAD y FRENOS en la sala del Kingdom */
    C: '01110 10001 10000 10000 10000 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101',
    F: '11111 10000 10000 11110 10000 10000 10000' };
  function matriz(texto, p) {
    p = p || 4; var x = 0, s = '', ch = String(texto).split('');
    ch.forEach(function (c, i) {
      var g = (F[c] || F[String(c).toUpperCase()] || F[' ']).split(' '), w = g[0].length;
      for (var r = 0; r < 7; r++) for (var k = 0; k < w; k++) {
        var on = g[r][k] === '1', cx = ((x + k + .5) * p).toFixed(2), cy = ((r + .5) * p).toFixed(2);
        s += '<circle class="' + (on ? 'd1' : 'dg') + '" cx="' + cx + '" cy="' + cy + '" r="' + (p * (on ? .4 : .3)).toFixed(2) + '"/>';
      }
      x += w + (i < ch.length - 1 ? 1 : 0);
    });
    return '<svg class="dm" viewBox="0 0 ' + (x * p) + ' ' + (7 * p) + '" aria-hidden="true">' + s + '</svg>';
  }
  /* pinta un título o el logo en matriz dentro de `el` y deja el texto legible (fase 2, #2070) */
  function matrizEn(el, t, etiqueta) {
    if (!el) return el; if (el.getAttribute('data-mv') === t) return el;
    el.innerHTML = matriz(t, el.classList && el.classList.contains('logo3') ? 2.6 : 6); el.setAttribute('data-mv', t);
    if (etiqueta) el.setAttribute('aria-label', etiqueta); return el;
  }
  return { seg: seg, pon: pon, matriz: matriz, matrizEn: matrizEn, celdas: celdas };
})();
if (typeof module !== 'undefined') module.exports = LiosLed;

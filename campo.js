var LiosCampo = (function () {
  'use strict';
  var FILAS = 9, COLS = 48, COLOR = { 'c-sal': '#3CC8FF', 'c-age': '#FFD23F', 'c-kai': '#FF7A1A', 'c-hoy': '#F2F2EF', 'c-hab': '#36E39B' };
  var hhmm = function (h) { var m = Math.round(h * 60) % 1440; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') };
  function columnas(o) {
    var r = [], de = o.de, a = o.a, h = o.h, bl = o.bloques || [];
    for (var i = 0; i < COLS; i++) {
      var t = i / 2 + .25, c = { alto: 1, color: '#F2F2EF', lleno: t < h, k: 'libre' };
      if (t < de || t > a) { var d = t < de ? de - t : t - a, f = t < de ? t : 24 - t; c = { alto: 3 + Math.round(Math.min(1, d / 1.6) * 2 + (f > 2 ? 0 : 0)), color: COLOR['c-sal'], lleno: t < h, k: 'dormir' } }
      else { var b = bl.filter(function (x) { return t >= x.de && t < x.a })[0]; if (b) c = { alto: 3, color: '#F2F2EF', lleno: t < h, k: 'bloque', b: b } }
      r.push(c);
    }
    (o.ms || []).forEach(function (m) { var i = Math.min(COLS - 1, Math.max(0, Math.floor(m.h * 2))); r[i] = { alto: m.k === 'hito' ? 5 : FILAS - 1, color: COLOR[o.col[m.k]] || '#F2F2EF', lleno: !m.pend || m.h < h, k: 'marca', m: m } });
    return r;
  }
  function lee(o, t) {
    var i = Math.min(COLS - 1, Math.max(0, Math.floor(t * 2))), c = columnas(o)[i], m = (o.ms || []).filter(function (x) { return Math.floor(x.h * 2) === i })[0];
    if (m) return { h: hhmm(m.h), t: m.t }; var h = hhmm(i / 2);
    return { h: h, t: c.k === 'bloque' ? c.b.t : c.k === 'dormir' ? 'durmiendo' : 'libre' };
  }
  function monta(cv, quieto, dice) {
    var g = cv.getContext('2d'), o = null, W = 0, H = 0, dedo = -1, t0 = 0, va = 0, u = quieto ? 1 : 0, x0 = 0, movio = false;
    function mide() { var d = Math.min(3, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0) }
    function pinta(t) {
      if (!o || !W) return; var cols = columnas(o), px = W / COLS, py = H / FILAS, R = Math.min(px, py) * .36, ah = Math.min(COLS - 1, Math.floor(o.h * 2)); g.clearRect(0, 0, W, H);
      for (var i = 0; i < COLS; i++) {
        var c = cols[i], cerca = dedo >= 0 ? Math.max(0, 1 - Math.abs(i - dedo) / 5) : 0, sale = Math.max(0, Math.min(1, u * 1.8 - i / COLS * .8));
        var alto = c.alto * sale + cerca * 1.6, onda = c.k === 'dormir' && !quieto ? Math.sin(t / 900 + i * .55) * .5 : 0;
        for (var f = 0; f < FILAS; f++) {
          var on = f < alto + onda, x = (i + .5) * px, y = H - (f + .5) * py, al = on ? (c.lleno ? 1 : c.k === 'marca' ? .52 : .34) : .07, col = on ? c.color : '#F2F2EF';
          if (c.k === 'libre' && on) al = c.lleno ? .5 : .2; if (c.k === 'bloque') al = on ? (c.lleno ? .62 : .24) : .07;
          if (i === ah) { col = '#FFFFFF'; al = on || f < FILAS ? .55 + .45 * (quieto ? 1 : .5 + .5 * Math.sin(t / 420 - f * .5)) : al }
          if (i === dedo) { col = '#FFFFFF'; al = 1 }
          g.globalAlpha = Math.min(1, al + (on ? cerca * .3 : cerca * .08)); g.fillStyle = col; g.beginPath(); g.arc(x, y, R * (i === ah || i === dedo ? 1.18 : 1), 0, 6.2832); g.fill();
        }
      }
      g.globalAlpha = 1;
    }
    function bucle(t) { va = 0; if (!cv.offsetParent || document.hidden) return; if (!t0) t0 = t; u = Math.min(1, (t - t0) / 1100); pinta(t); va = requestAnimationFrame(bucle) }
    function anda() { if (quieto) { mide(); return pinta(0) } if (!va) va = requestAnimationFrame(bucle) }
    function mueve(e) { var r = cv.getBoundingClientRect(), i = Math.max(0, Math.min(COLS - 1, Math.floor((e.clientX - r.left) / r.width * COLS))); if (Math.abs(e.clientX - x0) > 6) movio = true; if (i !== dedo) { dedo = i; dice(lee(o, i / 2 + .01)); if (navigator.vibrate && movio && !quieto) navigator.vibrate(3); if (quieto) pinta(0) } }
    function suelta() { if (dedo < 0) return; setTimeout(function () { dedo = -1; dice(null); if (quieto) pinta(0) }, 1400) }
    cv.addEventListener('pointerdown', function (e) { if (!o) return; x0 = e.clientX; movio = false; try { cv.setPointerCapture(e.pointerId) } catch (x) {} mueve(e) });
    cv.addEventListener('pointermove', function (e) { if (e.buttons || e.pressure > 0) mueve(e) });
    cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta);
    if (window.ResizeObserver) new ResizeObserver(function () { mide(); if (quieto) pinta(0) }).observe(cv); document.addEventListener('visibilitychange', anda);
    return { pon: function (n) { o = n; if (!W) mide(); anda() }, movio: function () { return movio } };
  }
  return { columnas: columnas, lee: lee, monta: monta, hhmm: hhmm };
})();
if (typeof module !== 'undefined') module.exports = LiosCampo;

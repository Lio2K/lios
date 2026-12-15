/* LiOS · plan B de HOY (#1882): el aro del día en plano, para móviles sin WebGL o que piden menos movimiento.
   Es la lámina de la maqueta (diseno/capturas/lios/sinwebgl-hoy-664.png) pintada en 2D con los datos reales: la lámina fija
   (diseno/plano/hoy.jpg) lleva cuentas inventadas y no puede usarse. Mismo reparto que el aro 3D: las 0 h abajo y el día en el sentido del reloj;
   tramo apagado = lo gastado, cromo = lo que queda, una cuenta por cosa con hora. Sin animación: se repinta solo cuando cambia algo.
   Uso: const p = LiosPlano(canvas, {ahora, cuentas}); p.mide(y, banda) · p.hora(h) · p.pinta(cuentas) · p.sel(i) · p.caja(h, d) · p.centro() · p.toca(x, y) */
function LiosPlano(cv, o) {
  var TAU = Math.PI * 2, AH = o.ahora, L = (o.cuentas || []).slice(), elegida = -1, cy = 300, banda = 300, W = 390, H = 664;
  var css = getComputedStyle(document.documentElement), color = function (n) { return n[0] === '#' ? n : (css.getPropertyValue(n).trim() || '#f4f4f5') };
  var geo = function () { var R = Math.min(banda * .4, W * .37); return { cx: W / 2, cy: cy, R: R, t: R * .34 } };
  function pinta() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.clientWidth || 390; H = cv.clientHeight || 664;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
    var x = cv.getContext('2d'); if (!x) return; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    var g = geo(), a = LiosPlano.ang;
    /* suelo del estudio: un charco de luz cálida bajo el aro */
    var s = x.createRadialGradient(g.cx, g.cy + g.R * 1.25, 0, g.cx, g.cy + g.R * 1.25, g.R * 1.9); s.addColorStop(0, 'rgba(255,226,196,.16)'); s.addColorStop(1, 'rgba(255,226,196,0)'); x.fillStyle = s; x.fillRect(0, 0, W, H);
    x.lineCap = 'butt';
    /* lo gastado, apagado */
    x.lineWidth = g.t; x.strokeStyle = '#2c2c31'; x.beginPath(); x.arc(g.cx, g.cy, g.R, a(0), a(AH)); x.stroke();
    /* lo que queda, en cromo: claro arriba, banda oscura y reflejo, como el de la lámina */
    var c = x.createLinearGradient(0, g.cy - g.R - g.t, 0, g.cy + g.R + g.t);
    [[0, '#ffffff'], [.42, '#c3c7d3'], [.5, '#2e3039'], [.56, '#8b90a2'], [1, '#f1f2f6']].forEach(function (p) { c.addColorStop(p[0], p[1]) });
    x.strokeStyle = c; x.beginPath(); x.arc(g.cx, g.cy, g.R, a(AH), a(24)); x.stroke();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(g.cx, g.cy, g.R - g.t * .28, a(AH), a(24)); x.stroke();
    /* marcas de hora sobre el tubo */
    for (var h = 0; h < 24; h++) { var q = a(h), gr = h % 6 === 0, l = gr ? g.t * .45 : g.t * .22; x.lineWidth = gr ? 3 : 1.5; x.strokeStyle = h > AH ? '#09090b' : '#5b5b63'; x.beginPath(); x.moveTo(g.cx + Math.cos(q) * (g.R - l), g.cy + Math.sin(q) * (g.R - l)); x.lineTo(g.cx + Math.cos(q) * (g.R + l), g.cy + Math.sin(q) * (g.R + l)); x.stroke() }
    /* una cuenta por cosa: lo pasado, oscurecido; la elegida, con halo */
    L.forEach(function (k, i) {
      var ido = k.h + k.d <= AH; x.lineWidth = g.t * 1.09; x.strokeStyle = color(k.col); x.globalAlpha = ido ? .3 : 1;
      if (i === elegida) { x.shadowColor = color(k.col); x.shadowBlur = 18 }
      x.beginPath(); x.arc(g.cx, g.cy, g.R, a(k.h), a(k.h + Math.max(k.d, .25))); x.stroke(); x.shadowBlur = 0; x.globalAlpha = 1;
    });
    /* el filo blanco de ahora */
    var n = a(AH); x.lineWidth = 3; x.strokeStyle = '#ffffff'; x.beginPath(); x.moveTo(g.cx + Math.cos(n) * (g.R - g.t * .55), g.cy + Math.sin(n) * (g.R - g.t * .55)); x.lineTo(g.cx + Math.cos(n) * (g.R + g.t * .55), g.cy + Math.sin(n) * (g.R + g.t * .55)); x.stroke();
  }
  return {
    mide: function (y, b) { cy = y; banda = b; pinta() },
    hora: function (h) { AH = h; pinta() },
    pinta: function (l) { L = l.slice(); elegida = -1; pinta() },
    pon: function (k) { L.push(k); elegida = L.length - 1; pinta(); return L.length - 1 },
    sel: function (i) { elegida = i; pinta() },
    centro: function () { var g = geo(); return { x: g.cx, y: g.cy, radio: g.R + g.t / 2 } },
    caja: function (h, d) { var g = geo(), q = LiosPlano.ang(h + d / 2); return { x: g.cx + Math.cos(q) * g.R, y: g.cy + Math.sin(q) * g.R, ancho: g.t * 1.09, largo: g.R * TAU * d / 24, ang: q } },
    toca: function (px, py) { var g = geo(), dx = px - g.cx, dy = py - g.cy, r = Math.hypot(dx, dy); if (Math.abs(r - g.R) > g.t) return null; var h = LiosPlano.hora(Math.atan2(dy, dx)), i = LiosPlano.cual(L, h); return i < 0 ? null : { toca: 'cuenta', i: i } }
  };
}
/* ángulo en pantalla (radianes, eje y hacia abajo) de la hora h: 0 h abajo, 6 h a la izquierda, 12 h arriba, 18 h a la derecha */
LiosPlano.ang = function (h) { return Math.PI / 2 + Math.PI * 2 * h / 24 };
LiosPlano.hora = function (q) { var h = (q - Math.PI / 2) / (Math.PI * 2) * 24; return ((h % 24) + 24) % 24 };
/* la cuenta que cae en la hora h (con media hora de margen para el dedo), o -1 */
LiosPlano.cual = function (l, h) { var m = -1, d = .5; l.forEach(function (k, i) { var c = k.h + Math.max(k.d, .25) / 2, e = Math.abs(((h - c + 36) % 24) - 12); if (e <= Math.max(k.d, .25) / 2 + d) { d = e - Math.max(k.d, .25) / 2; m = i } }); return m };

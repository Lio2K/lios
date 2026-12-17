/* LiOS · hojas.js (17/12): volver atrás de verdad. Tres piezas, sin depender de la página:
   · pila(win, {lee}): cada hoja, diálogo o subpantalla abierta tiene una entrada en el historial (history.pushState), así el gesto de
     atrás del móvil (app de Android: WebView.goBack; Chrome: popstate) las cierra de una en una en vez de salir de la app.
     `lee()` devuelve lo abierto ahora, de abajo arriba: [{k: clave, cerrar}]. Lo que se cierra con un botón quita su entrada
     (history.go(-n)) para que no se amontonen. Cada entrada guarda su altura ({liosHoja: n}) y así se sabe cuántas se han saltado.
   · decide(dy, alto, v): al soltar una hoja arrastrada, ¿se cierra? Pasado el 25 % de su alto o con un tirón rápido hacia abajo.
   · arrastre(doc, {hoja, cerrar, quieto}): arrastrar hacia abajo para cerrar, desde el tirador o desde cualquier sitio si lo de
     dentro está arriba del todo. Eventos de puntero; el touchmove (no pasivo) frena el scroll del navegador para que no mande
     pointercancel a mitad del gesto. Sin animaciones con prefers-reduced-motion. Estilos solo por CSSOM (CSP). */
(function (raiz) {
  'use strict';
  function pila(win, o) {
    var H = win.history, lista = [], prof = 0, pend = false, tPend = null, quieto = false;
    var poner = (o && o.timer) || function (f, ms) { return setTimeout(f, ms) }, quitar = (o && o.clearTimer) || function (t) { clearTimeout(t) };
    var nivel = function (s) { return s && typeof s.liosHoja === 'number' ? s.liosHoja : 0 };
    function sync() {
      if (pend) return;
      while (prof < lista.length) { prof++; H.pushState({ liosHoja: prof }, '') }
      if (prof > lista.length) {   // cerradas con un botón: se quitan sus entradas de una vez (un solo popstate)
        pend = true; H.go(lista.length - prof);
        tPend = poner(function () { if (!pend) return; pend = false; prof = nivel(H.state); sync() }, 800);   // por si el popstate no llega
      }
    }
    function pon(abiertas) {
      var ks = abiertas.map(function (x) { return x.k });
      lista = lista.filter(function (e) { return ks.indexOf(e.k) >= 0 });
      abiertas.forEach(function (x) { var e = lista.filter(function (y) { return y.k === x.k })[0]; if (e) e.cerrar = x.cerrar; else lista.push({ k: x.k, cerrar: x.cerrar }) });
      sync();
    }
    function revisa() { if (!quieto) pon(o && o.lee ? o.lee() : []) }
    win.addEventListener('popstate', function (ev) {
      var n = nivel(ev.state);
      if (pend) { pend = false; if (tPend != null) quitar(tPend); tPend = null; prof = n; revisa(); return }
      if (n < prof) {   // atrás: se cierran las de arriba, tantas como entradas se ha saltado
        var k = prof - n; prof = n; quieto = true;
        try { while (k-- > 0 && lista.length) { var e = lista.pop(); try { e.cerrar() } catch (x) {} } } finally { quieto = false }
        revisa(); return;
      }
      prof = n; sync();   // adelante (o una entrada vieja): se recoloca
    });
    /* al recargar encima de entradas viejas (hojas que ya no están): se baja a la base sin cerrar nada */
    var ini = nivel(H.state); if (ini > 0) { prof = ini; sync() }
    return { revisa: revisa, pon: pon, cima: function () { return lista[lista.length - 1] || null }, claves: function () { return lista.map(function (e) { return e.k }) }, prof: function () { return prof }, pendiente: function () { return pend } };
  }

  function decide(dy, alto, v) { return dy > 0 && (dy > Math.max(40, alto * 0.25) || (v > 0.6 && dy > 24)) }

  /* ¿está todo lo que se puede deslizar, entre el dedo y la hoja, arriba del todo? */
  function arriba(t, hoja) { for (var n = t; n && n !== hoja.parentNode; n = n.parentNode) { if (n.scrollTop > 0) return false; if (n === hoja) break } return true }

  function arrastre(doc, o) {
    var win = doc.defaultView || raiz, g = null, tragaClic = false;
    var CAMPOS = 'input,textarea,select,[contenteditable=""],[contenteditable=true],[data-sin-arrastre]';
    var limpia = function (h) { h.style.removeProperty('translate'); h.style.removeProperty('transition') };
    function suelta(ev) {
      if (!g) return; var x = g; g = null;
      if (!x.mueve) return;
      tragaClic = true; win.setTimeout(function () { tragaClic = false }, 350);   // el clic que sigue a un arrastre no pulsa la fila de debajo
      var dy = Math.max(0, ev.clientY - x.y0), v = (ev.clientY - x.yAnt) / Math.max(1, ev.timeStamp - x.tAnt);   // px/ms del último tramo
      var h = x.h, q = o.quieto();
      if (ev.type !== 'pointercancel' && decide(dy, x.alto, v)) {
        if (q) { limpia(h); o.cerrar(h); return }
        h.style.setProperty('transition', 'translate 180ms cubic-bezier(.5,0,.7,1)'); h.style.setProperty('translate', '0 ' + (x.alto + 40) + 'px');
        win.setTimeout(function () { o.cerrar(h); limpia(h) }, 170);
      } else if (q) limpia(h);
      else { h.style.setProperty('transition', 'translate 260ms cubic-bezier(.22,1.1,.36,1)'); h.style.setProperty('translate', '0 0'); win.setTimeout(function () { if (!g || g.h !== h) limpia(h) }, 280) }
    }
    doc.addEventListener('pointerdown', function (ev) {
      if (g || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      var t = ev.target, h = t && t.closest ? o.hoja(t) : null; if (!h) return;
      if (t.closest(CAMPOS)) return;
      var r = h.getBoundingClientRect(), cab = ev.clientY - r.top < 56 || t.closest('.tirador');
      if (!cab && !arriba(t, h)) return;
      g = { h: h, id: ev.pointerId, y0: ev.clientY, x0: ev.clientX, yUlt: ev.clientY, tUlt: ev.timeStamp, yAnt: ev.clientY, tAnt: ev.timeStamp, alto: r.height, mueve: false, cab: !!cab, t: t };
    }, true);
    doc.addEventListener('pointermove', function (ev) {
      if (!g || ev.pointerId !== g.id) return;
      var dy = ev.clientY - g.y0, dx = ev.clientX - g.x0;
      if (!g.mueve) {
        if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
        if (dy <= 0 || Math.abs(dx) > dy || (!g.cab && !arriba(g.t, g.h))) { g = null; return }   // hacia arriba o de lado: es scroll, no arrastre
        g.mueve = true; g.y0 = ev.clientY - 1; g.h.style.setProperty('transition', 'none');
        try { g.h.setPointerCapture(ev.pointerId) } catch (x) {}
      }
      g.yAnt = g.yUlt; g.tAnt = g.tUlt; g.yUlt = ev.clientY; g.tUlt = ev.timeStamp;
      g.h.style.setProperty('translate', '0 ' + Math.max(0, ev.clientY - g.y0) + 'px');
      if (ev.cancelable) ev.preventDefault();
    }, true);
    /* frena el scroll nativo mientras se arrastra (si no, el navegador corta con pointercancel) */
    doc.addEventListener('touchmove', function (ev) { if (g && (g.mueve || g.cab) && ev.cancelable) ev.preventDefault() }, { passive: false, capture: true });
    doc.addEventListener('pointerup', suelta, true); doc.addEventListener('pointercancel', suelta, true);
    doc.addEventListener('click', function (ev) { if (tragaClic) { tragaClic = false; ev.preventDefault(); ev.stopPropagation() } }, true);
  }

  var api = { pila: pila, decide: decide, arrastre: arrastre, arriba: arriba };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (raiz) raiz.LiosHojas = api;
})(typeof window !== 'undefined' ? window : null);

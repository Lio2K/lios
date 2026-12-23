(function () {
  'use strict';
  var W = window, d = document, NS = 'http://www.w3.org/2000/svg';
  var h = function (tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
  var boton = function (cls, txt, fn, et) { var b = h('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; if (et) b.setAttribute('aria-label', et); return b };
  function ico(id) { var s = d.createElementNS(NS, 'svg'), u = d.createElementNS(NS, 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + id); s.appendChild(u); return s }
  var coma = function (n, k) { var f = Math.pow(10, k == null ? 1 : k); return String(Math.round(n * f) / f).replace('.', ',') };

  function dibujo(lista) {
    var s = d.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 200 100'); s.setAttribute('class', 'ap-dib'); s.setAttribute('aria-hidden', 'true');
    lista.forEach(function (x) {
      var e = d.createElementNS(NS, x[0]); Object.keys(x[1]).forEach(function (k) { e.setAttribute(k, x[1][k]) });
      if (x[2] != null) e.textContent = x[2]; s.appendChild(e);
    });
    return s;
  }
  function calcLed() {
    var S = W.LiosTallerSaber, st = { v: 3.3, color: 'rojo', ma: 10 }, caja = h('div', 'ap-calc');
    var fuentes = h('div', 'ht-chips'), colores = h('div', 'ht-chips'), rango = h('input', 'ap-rango'), sal = h('div', 'ap-sal'), lab = h('label', 'ap-lab mono');
    rango.type = 'range'; rango.min = '2'; rango.max = '20'; rango.step = '1'; rango.value = String(st.ma); rango.setAttribute('aria-label', 'Corriente del LED en miliamperios');
    var chip = function (cont, txt, val, k) { var b = boton('chip', txt, function () { st[k] = val; pinta() }); b.dataset.v = String(val); cont.appendChild(b); return b };
    chip(fuentes, '3,3 V', 3.3, 'v'); chip(fuentes, '5 V', 5, 'v');
    Object.keys(S.VF).forEach(function (c) { chip(colores, c, c, 'color') });
    rango.oninput = function () { st.ma = +rango.value; pinta() };
    function pinta() {
      [].forEach.call(fuentes.children, function (b) { b.setAttribute('aria-pressed', +b.dataset.v === st.v) });
      [].forEach.call(colores.children, function (b) { b.setAttribute('aria-pressed', b.dataset.v === st.color) });
      lab.textContent = 'corriente: ' + st.ma + ' mA';
      var vf = S.VF[st.color], x = S.resistenciaLed(st.v, vf, st.ma), kit = S.ohm({ v: Math.max(0, st.v - vf), r: 220 });
      sal.textContent = '';
      if (!x || x.e12 == null) { sal.appendChild(h('p', 'ap-aviso', x ? x.aviso : '')); return }
      var big = h('p', 'ap-r'); big.append(h('b', 'mono', S.fmtOhm(x.e12)), h('span', null, ' (exacta: ' + S.fmtOhm(Math.round(x.r)) + ')'));
      sal.append(big, h('p', 's', '(' + coma(st.v) + ' − ' + coma(vf) + ') V ÷ ' + coma(st.ma / 1000, 3) + ' A · con ' + S.fmtOhm(x.e12) + ' pasan ' + coma(x.ma) + ' mA'),
        h('p', 's', 'Con una de 220 Ω: ' + coma(kit.i * 1000) + ' mA.'));
      if (x.aviso) sal.appendChild(h('p', 'ap-aviso', x.aviso));
    }
    caja.append(h('span', 'ap-lab mono', 'fuente'), fuentes, h('span', 'ap-lab mono', 'LED'), colores, lab, rango, sal);
    pinta();
    return caja;
  }

  function pinta(el, id, cerrar) {
    var S = W.LiosTallerSaber, L = S.leccion(id); el.textContent = ''; if (!L) return;
    el.classList.add('ap-lec');
    var cab = h('div', 'ap-cab'); cab.appendChild(h('h4', null, L.titulo));
    if (cerrar) { var x = boton('t3-fx', null, cerrar, 'Cerrar la lección'); x.appendChild(ico('x')); cab.appendChild(x) }
    el.appendChild(cab);
    L.lineas.forEach(function (t) { el.appendChild(h('p', null, t)) });
    if (L.dibujo) el.appendChild(dibujo(L.dibujo));
    if (L.calc === 'led') el.appendChild(calcLed());
    var mas = h('div', 'ap-mas'); mas.appendChild(h('span', 'ap-lab mono', 'más'));
    S.LECCIONES.forEach(function (o) { if (o.id !== id) mas.appendChild(boton('chip', o.titulo, function () { pinta(el, o.id, cerrar) })) });
    el.appendChild(mas);
  }
  function lista(el) {
    var S = W.LiosTallerSaber; el.textContent = '';
    if (!S.LECCIONES.length) { el.appendChild(h('p', 's ap-intro', 'Las lecciones llegan con tu sesión.')); return }
    var panel = h('section', 'ap-panel'), ul = h('ul', 'ap-lista');
    S.LECCIONES.forEach(function (o, i) {
      var li = h('li'), b = boton('ap-item', null, function () { pinta(panel, o.id); if (panel.scrollIntoView) panel.scrollIntoView({ block: 'start' }) });
      b.append(h('span', 'nn mono', String(i + 1)), h('span', 'tx', o.titulo), ico('ir')); li.appendChild(b); ul.appendChild(li);
    });
    el.append(h('p', 's ap-intro', 'Lecciones cortas. En el 3D, toca una pieza y sale la que toca.'), panel, ul);
    pinta(panel, S.LECCIONES[0].id);
  }

  W.LiosTallerAprende = { pinta: pinta, lista: lista };
})();

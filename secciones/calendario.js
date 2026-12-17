/* LiOS · sección Agenda (id calendario; diseño v3, #2070), en su amarillo. Sin datos propios: lee lo mismo que HOY por window.LiosApp
   (app.js): hoy, las marcas del día (recordatorios, apuntes con hora, comidas, entreno e hitos del horario); otro día, los recordatorios que caen
   ese día (con su repetición) y el entreno de su rutina. Semana de 7 teclas con un punto por canal, «siguiente» en cuenta atrás LED,
   la línea del día con el «ahora» y la tecla + que abre «apuntar». */
LiosSecciones.registra({ id: 'calendario', titulo: 'Agenda', icono: 'calendario', monta: function (el) {
  var d = el.ownerDocument, W = typeof window !== 'undefined' ? window : {}, NS = 'http://www.w3.org/2000/svg', A = W.LiosApp, D = W.LiosDia, sel = null;
  var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n };
  var ico = function (n) { var s = d.createElementNS(NS, 'svg'), u = d.createElementNS(NS, 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + n); s.appendChild(u); return s };
  if (!A || !D) return;   // sin la app (p. ej. en las pruebas de node) no hay nada que pintar
  var COL = { rec: 'c-age', cal: 'c-age', comida: 'c-sal', entreno: 'c-kai', gym: 'c-kai', hito: 'c-hoy' };
  var DC = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], cuenta = function (m) { m = Math.max(0, Math.round(m)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') };
  var dia0 = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()) };
  function dibuja() {
    var ahora = new Date(), hoy = dia0(ahora), lunes = new Date(hoy); lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
    if (!sel) sel = hoy; var esHoy = D.iso(sel) === D.iso(hoy), hh = D.horas(ahora);
    var sub = d.getElementById('age-sub'); if (sub) { sub.textContent = ''; sub.appendChild(h('b', null, ahora.toLocaleDateString('es-ES', { month: 'long' }))); sub.appendChild(d.createTextNode('semana ' + semana(ahora))) }
    el.textContent = '';
    /* semana: 7 teclas; un punto por canal con algo ese día */
    var fila = h('div', 'a-dias'); fila.setAttribute('role', 'tablist'); fila.setAttribute('aria-label', 'Días de esta semana');
    for (var i = 0; i < 7; i++) (function (f) {
      var l = A.dia(f), cs = []; l.forEach(function (x) { var c = COL[x.k]; if (c && c !== 'c-hoy' && cs.indexOf(c) < 0) cs.push(c) });
      var pts = h('span', 'pts'); cs.slice(0, 3).forEach(function (c) { pts.appendChild(h('i', c)) });
      var b = h('button', 'a-dia' + (D.iso(f) === D.iso(hoy) ? ' hoy' : '') + (D.iso(f) < D.iso(hoy) ? ' antes' : ''), null, [h('span', 'mono', DC[i]), h('b', null, String(f.getDate())), pts]);
      b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(D.iso(f) === D.iso(sel)));
      b.setAttribute('aria-label', f.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' }) + (l.length ? ', ' + l.length + (l.length === 1 ? ' cosa' : ' cosas') : ', libre'));
      b.onclick = function () { sel = f; dibuja() }; fila.appendChild(b);
    })(new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i));
    el.appendChild(fila);
    var l = A.dia(sel);
    /* siguiente: cuenta atrás en LED (solo hoy); otro día, cuántas cosas tiene */
    var s = esHoy ? A.hoy().sig : null, prox = h('div', 'placa a-prox');
    if (s) prox.append(h('div', 'q', null, [h('p', 'mono', 'siguiente · en'), h('p', 't', s.t)]), W.LiosLed.pon(h('span', 'led brilla'), cuenta((s.h - hh) * 60), null, s.falta));
    else prox.append(h('div', 'q', null, [h('p', 'mono', esHoy ? 'siguiente' : sel.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })), h('p', 't', esHoy ? 'Nada más con hora hoy' : l.length ? l.length + (l.length === 1 ? ' cosa ese día' : ' cosas ese día') : 'Día libre')]),
      W.LiosLed.pon(h('span', 'led brilla apagado'), esHoy ? '-:--' : String(l.length).padStart(2, '0'), null, String(l.length)));
    el.appendChild(prox);
    /* la línea del día: hora en mono, cuerpo con el filo de su canal; lo pasado se apaga y el «ahora» cruza en amarillo */
    var ul = h('ul', 'a-linea'), puesto = !esHoy;
    l.forEach(function (x) {
      if (!puesto && x.h > hh) { puesto = true; ul.appendChild(ahoraL(hh)) }
      var pasado = esHoy && x.h <= hh;
      ul.appendChild(h('li', 'a-ev ' + (COL[x.k] || 'c-hoy') + (pasado ? ' pasado' : '') + (x.pend ? '' : ' hecho'), null, [h('span', 'mono h', x.sinHora ? '—' : D.hhmm(x.h)),
        h('span', 'cuerpo', null, [ico(x.ic || 'campana'), h('b', null, x.t), x.pend ? null : h('span', 'mono ok', 'hecho')])]));
    });
    if (!puesto) ul.appendChild(ahoraL(hh));
    if (!l.length) ul.appendChild(h('li', 'vacia', esHoy ? 'Nada con hora hoy. Apunta algo con «+».' : 'Nada apuntado ese día.'));
    el.appendChild(ul);
    var mas = h('button', 'tecla prin a-mas', null, [ico('mas')]); mas.type = 'button'; mas.setAttribute('aria-label', 'Apuntar algo'); mas.onclick = function () { A.apunta() };
    el.appendChild(mas);
  }
  function ahoraL(hh) { var x = h('li', 'a-ahora', null, [h('span', 'mono', D.hhmm(hh))]); x.setAttribute('aria-label', 'ahora, ' + D.hhmm(hh)); return x }
  function semana(x) { var t = new Date(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())), n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7) }
  dibuja();
  A.alCambiar(function () { if (!el.hidden) dibuja() });
} });

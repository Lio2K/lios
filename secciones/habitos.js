/* LiOS · sección Hábitos (diseño v3, #2070): interruptores de palanca con LED verde y la racha de cada hábito en un contador de rodillos.
   Los hábitos los elige el dueño de una lista corta (no se inventa ninguno) y viven en este móvil (localStorage `lios-habitos`:
   { lista: [{ id, n, s, ic }], hechos: { 'AAAA-MM-DD': [id…] } }), como la caché del entreno. Sin red no pasa nada: no sube a ningún sitio.
   Iconos de línea de Lucide (ISC, vendor/LICENSE-lucide): los de hábitos NO van en matriz de puntos (GUSTO LiOS-V3). Prueba: node prueba_habitos.js */
var LiosHabitos = (function () {
  /* lo que se puede elegir: nombre, cuándo y su icono de Lucide (símbolo l-* de index.html) */
  var CATALOGO = [
    { id: 'agua', n: 'Beber 2 litros', s: 'todo el día', ic: 'droplet' }, { id: 'leer', n: 'Leer 20 minutos', s: 'antes de dormir', ic: 'book-open' },
    { id: 'estirar', n: 'Estirar 10 min', s: 'después de entrenar', ic: 'person-standing' }, { id: 'proteina', n: 'Proteína', s: '3 tomas', ic: 'beef' },
    { id: 'ingles', n: 'Inglés 15 min', s: 'un rato al día', ic: 'languages' }, { id: 'pantalla', n: 'Pantalla fuera', s: 'antes de dormir', ic: 'monitor-off' },
    { id: 'pasos', n: 'Caminar 8000 pasos', s: 'durante el día', ic: 'footprints' }, { id: 'respirar', n: 'Respirar 5 min', s: 'para bajar el ritmo', ic: 'brain' },
    { id: 'vitaminas', n: 'Vitaminas', s: 'con el desayuno', ic: 'pill' }, { id: 'madrugar', n: 'Levantarme a mi hora', s: 'sin posponer', ic: 'sun' }];
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var mas = function (d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x };
  function limpia(e) { e = e && typeof e === 'object' ? e : {}; return { lista: Array.isArray(e.lista) ? e.lista.filter(function (x) { return x && x.id }) : [], hechos: e.hechos && typeof e.hechos === 'object' ? e.hechos : {} } }
  var hecho = function (e, id, d) { return (e.hechos[iso(d)] || []).indexOf(id) >= 0 };
  /* racha: días seguidos hechos hasta hoy; si hoy aún no, cuenta hasta ayer (no se rompe a media mañana) */
  function racha(e, id, hoy) { var d = hecho(e, id, hoy) ? hoy : mas(hoy, -1), n = 0; while (n < 999 && hecho(e, id, d)) { n++; d = mas(d, -1) } return n }
  /* marca o desmarca hoy; devuelve un estado nuevo (no toca el de entrada). Guarda como mucho 60 días. */
  function alterna(e, id, hoy) {
    var k = iso(hoy), h = Object.assign({}, e.hechos), l = (h[k] || []).slice(), i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id); h[k] = l;
    var corte = iso(mas(hoy, -60)); Object.keys(h).forEach(function (x) { if (x < corte) delete h[x] });
    return { lista: e.lista, hechos: h };
  }
  /* de lunes a domingo: cuántos hábitos de la lista se hicieron cada día (null = día futuro) */
  function semana(e, hoy) {
    var lunes = mas(hoy, -((hoy.getDay() + 6) % 7)), ids = e.lista.map(function (x) { return x.id }), r = [];
    for (var i = 0; i < 7; i++) { var d = mas(lunes, i); r.push(iso(d) > iso(hoy) ? null : (e.hechos[iso(d)] || []).filter(function (x) { return ids.indexOf(x) >= 0 }).length) }
    return r;
  }
  function anade(e, id) { var c = CATALOGO.filter(function (x) { return x.id === id })[0]; if (!c || e.lista.some(function (x) { return x.id === id })) return e; return { lista: e.lista.concat([Object.assign({}, c)]), hechos: e.hechos } }
  function quita(e, id) { return { lista: e.lista.filter(function (x) { return x.id !== id }), hechos: e.hechos } }
  return { CATALOGO: CATALOGO, iso: iso, limpia: limpia, racha: racha, alterna: alterna, semana: semana, anade: anade, quita: quita, hecho: hecho };
})();
if (typeof module !== 'undefined') module.exports = LiosHabitos;

if (typeof LiosSecciones !== 'undefined') LiosSecciones.registra({ id: 'habitos', titulo: 'Hábitos', icono: 'habitos', monta: function (el) {
  var H = LiosHabitos, d = el.ownerDocument, W = window, NS = 'http://www.w3.org/2000/svg', LK = 'lios-habitos', edita = false;
  var lee = function () { try { return H.limpia(JSON.parse(localStorage.getItem(LK))) } catch (e) { return H.limpia(null) } };
  var guarda = function (e) { try { localStorage.setItem(LK, JSON.stringify(e)) } catch (x) {} };
  var quieto = function () { return d.documentElement.classList.contains('quieto') };
  var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n };
  var ico = function (n, cls) { var s = d.createElementNS(NS, 'svg'), u = d.createElementNS(NS, 'use'); s.setAttribute('class', 'i' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + n); s.appendChild(u); return s };
  var led = function (cls, v, den, et) { return W.LiosLed.pon(h('span', 'led ' + cls), v, den, et) };
  var tit = function (t, dato) { return h('div', 'tit3', null, [h('i', 'pip'), h('span', 'mono', t), dato ? h('span', 'mono d', dato) : null]) };
  /* contador de rodillos: 3 cifras, cada una una tira 0–9 que rueda con muelle (transform por CSSOM) */
  function odo(n) {
    var o = h('span', 'odo'); o.setAttribute('role', 'img');
    for (var i = 0; i < 3; i++) { var t = h('span', 'tira'); for (var k = 0; k < 10; k++) t.appendChild(h('b', null, String(k))); o.appendChild(h('span', 'rod', null, [t])) }
    pon(o, n, true); return o;
  }
  function pon(o, n, ya) {
    var s = String(Math.min(999, n)).padStart(3, '0'); o.setAttribute('aria-label', 'racha de ' + n + (n === 1 ? ' día' : ' días'));
    [].forEach.call(o.querySelectorAll('.tira'), function (t, i) { if (ya && !quieto()) { t.style.transition = 'none'; t.style.transform = 'translateY(0)'; t.getBoundingClientRect(); t.style.transition = '' } t.style.transform = 'translateY(' + (-+s[i] * 10) + '%)' });
  }
  function dibuja() {
    var e = lee(), hoy = new Date(), hoyL = e.hechos[H.iso(hoy)] || [], n = e.lista.filter(function (x) { return hoyL.indexOf(x.id) >= 0 }).length, tot = e.lista.length;
    var rachas = e.lista.map(function (x) { return H.racha(e, x.id, hoy) }), media = tot ? Math.round(rachas.reduce(function (a, b) { return a + b }, 0) / tot) : 0;
    var sub = d.getElementById('hab-sub'); if (sub) { sub.textContent = ''; sub.appendChild(h('b', null, 'hoy')); sub.appendChild(d.createTextNode(tot ? 'racha media ' + media : 'elige los tuyos')) }
    el.textContent = '';
    if (tot) {
      var bar = h('div', 'hb-bar'); for (var i = 0; i < tot; i++) bar.appendChild(h('i', i < n ? 'on' : null));
      el.appendChild(h('div', 'hb-res', null, [led('brilla', String(n), String(tot), n + ' de ' + tot + ' hoy'), bar]));
      var ul = h('ul', 'habs');
      e.lista.forEach(function (x, k) {
        var on = hoyL.indexOf(x.id) >= 0, sw = h('button', 'sw', null, [h('span', 'riel'), h('span', 'pal'), h('i')]), o = odo(rachas[k]);
        sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(on)); sw.setAttribute('aria-label', x.n);
        var fila = h('li', 'hab' + (on ? ' on' : ''), null, [ico('l-' + x.ic, 'hb-i'), h('div', 'n', null, [h('b', null, x.n), h('span', 'mono', x.s)]), o, edita ? null : sw]);
        if (edita) { var q = h('button', 'tecla quita3', null, [ico('i-x')]); q.type = 'button'; q.setAttribute('aria-label', 'Quitar ' + x.n); q.onclick = function () { guarda(H.quita(lee(), x.id)); dibuja() }; fila.appendChild(q) }
        sw.onclick = function () {
          var e2 = H.alterna(lee(), x.id, new Date()), ya = H.hecho(e2, x.id, new Date()); guarda(e2);
          sw.setAttribute('aria-checked', String(ya)); fila.classList.toggle('on', ya); pon(o, H.racha(e2, x.id, new Date()));
          if (navigator.vibrate && !quieto()) navigator.vibrate(ya ? 12 : 6);
          var hl = e2.hechos[H.iso(new Date())] || [], m = e2.lista.filter(function (y) { return hl.indexOf(y.id) >= 0 }).length;
          W.LiosLed.pon(el.querySelector('.hb-res .led'), String(m), String(e2.lista.length), m + ' de ' + e2.lista.length + ' hoy');
          [].forEach.call(el.querySelectorAll('.hb-bar i'), function (b, j) { b.classList.toggle('on', j < m) });
          semanaEn(el.querySelector('.hb-sem'), e2);
          if (ya && m === e2.lista.length && W.LiosApp) W.LiosApp.aviso('día completo · ' + m + ' de ' + m);
        };
        ul.appendChild(fila);
      });
      el.appendChild(ul);
      var s = h('section', 'placa hb-sem'); semanaEn(s, e); el.appendChild(s);
    } else el.appendChild(h('div', 'hb-vacio', null, [h('p', 'dice', 'Elige tus hábitos.'), h('p', 'mono', 'un toque enciende cada uno, cada día')]));
    if (edita || !tot) {
      var resto = H.CATALOGO.filter(function (c) { return !e.lista.some(function (x) { return x.id === c.id }) }), ul2 = h('ul', 'habs cat');
      if (resto.length) el.appendChild(tit(tot ? 'añadir' : 'para empezar', resto.length + ' de ' + H.CATALOGO.length));
      resto.forEach(function (c) { var b = h('button', 'hab nuevo', null, [ico('l-' + c.ic, 'hb-i'), h('div', 'n', null, [h('b', null, c.n), h('span', 'mono', c.s)]), h('span', 'tecla mas3', null, [ico('i-mas')])]); b.type = 'button'; b.setAttribute('aria-label', 'Añadir ' + c.n); b.onclick = function () { guarda(H.anade(lee(), c.id)); dibuja() }; ul2.appendChild(h('li', null, null, [b])) });
      el.appendChild(ul2);
    }
    if (tot) { var ed = h('button', 'tecla ancha hb-edita' + (edita ? ' prin' : ''), edita ? 'listo' : 'editar hábitos'); ed.type = 'button'; ed.onclick = function () { edita = !edita; dibuja() }; el.appendChild(ed) }
  }
  /* esta semana: 7 días × un LED por hábito hecho */
  function semanaEn(s, e) {
    if (!s) return; var hoy = new Date(), r = H.semana(e, hoy), DC = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], hi = (hoy.getDay() + 6) % 7, tot = e.lista.length;
    s.textContent = ''; s.appendChild(tit('esta semana', tot + (tot === 1 ? ' hábito' : ' hábitos') + ' por día'));
    var g = h('div', 'mhab'); r.forEach(function (n, i) { var c = h('div', i === hi ? 'hoy' : null, null, [h('span', 'mono', DC[i])]); for (var k = 0; k < tot; k++) c.appendChild(h('i', n != null && k < n ? 'on' : null)); c.setAttribute('aria-label', DC[i] + ': ' + (n == null ? 'aún no' : n + ' de ' + tot)); g.appendChild(c) });
    s.appendChild(g);
  }
  dibuja();
  W.addEventListener('lios-hoy', function () { var k = H.iso(new Date()); if (el.dataset.dia !== k) { el.dataset.dia = k; dibuja() } });
} });

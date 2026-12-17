/* LiOS · registro de secciones. Contrato en LEEME.md. Sin dependencias: se prueba con node (prueba_secciones.js). */
var LiosSecciones = (function () {
  var reg = {}, vistas = {}, cargando = {}, lista = (typeof LIOS_SECCIONES !== 'undefined' ? LIOS_SECCIONES : []);
  var carga = {
    script: function (url) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = no; document.head.append(s) }) },
    estilo: function (url) { return new Promise(function (ok) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; l.onload = l.onerror = ok; document.head.append(l) }) }
  };
  var rutas = function (id) { return { js: 'secciones/' + id + '.js', css: 'secciones/' + id + '.css' } };
  var info = function (id) { return lista.filter(function (s) { return s.id === id })[0] };
  function registra(s) {
    if (!s || !/^[a-z]+$/.test(s.id || '') || typeof s.monta !== 'function') throw new Error('sección no válida');
    s.css = s.css || rutas(s.id).css; reg[s.id] = s; return s
  }
  /* carga bajo demanda: js (que se registra solo) y css, una vez por sección */
  function cargar(id) {
    if (reg[id]) return Promise.resolve(reg[id]);
    if (!info(id)) return Promise.reject(new Error('sección desconocida: ' + id));
    return cargando[id] || (cargando[id] = carga.script(rutas(id).js).then(function () {
      if (!reg[id]) throw new Error('sección sin registrar: ' + id);
      return carga.estilo(reg[id].css).then(function () { return reg[id] })
    }).catch(function (e) { delete cargando[id]; throw e }))
  }
  /* abre una sección en el panel `el`: la monta la primera vez y deja visible solo esa dentro de ese panel (cada pestaña tiene el suyo desde #1882:
     ocultar las de otros paneles vaciaría la página que sale mientras se desliza). Las propias no se montan. */
  function abre(id, el) {
    return cargar(id).then(function (s) {
      if (info(id).propia || !el) return s;
      var d = el.ownerDocument;
      if (!vistas[id]) { vistas[id] = d.createElement('div'); vistas[id].className = 'sec-vista'; vistas[id].setAttribute('data-seccion', id); el.appendChild(vistas[id]); s.monta(vistas[id], s) }
      Object.keys(vistas).forEach(function (k) { if (vistas[k].parentNode === el) vistas[k].hidden = k !== id });
      return s
    })
  }
  /* pantalla vacía común a toda sección sin código aún */
  function enConstruccion(el, s) {
    var d = el.ownerDocument, b = d.createElement('div'), t = d.createElement('b'), p = d.createElement('p');
    b.className = 'en-construccion'; b.innerHTML = '<svg aria-hidden="true"><use href="#i-' + String(s.icono).replace(/[^a-z]/g, '') + '"/></svg>';
    t.textContent = s.titulo; p.textContent = 'En construcción'; b.appendChild(t); b.appendChild(p); el.appendChild(b)
  }
  return {
    registra: registra, abre: abre, cargar: cargar, enConstruccion: enConstruccion, rutas: rutas,
    hay: function (id) { return !!info(id) }, ids: function () { return lista.map(function (s) { return s.id }) },
    titulo: function (id) { return reg[id] ? reg[id].titulo : id }, usa: function (c) { carga = c }
  }
})();

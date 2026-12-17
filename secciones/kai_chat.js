/* LiOS · chat con Kai (17/12). Hoja entera que se abre desde la pantalla de Kai (botón «chat» de entrenador.js, que carga este
   fichero y su .css la primera vez). Datos: lios.kai_chat (migración 20261217150000). El móvil escribe; contesta el PC con
   sync/kai_chat.py (claude -p con la suscripción del dueño). Sin PC encendido, el mensaje espera y se avisa con suavidad.
   Sin red: el mensaje va a una cola propia en IndexedDB y se sube con LiosEntrenador.subir (la misma lógica de la cola de Kai).
   Mientras está abierto, consulta cada 4 s (lios no usa realtime). Texto del usuario y de Kai siempre por textContent.
   La lógica pura cuelga de LiosKaiChat y se prueba con node (prueba_kai_chat.js). */
var LiosKaiChat = (function () {
  var MAX = 4000, PC_S = 30, CADA_MS = 4000, CACHE = 'lios-kai-chat';
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var SUGERENCIAS = ['¿Qué toca hoy?', '¿Subo peso en algo?', '¿Cómo voy de descanso?'];
  var RAPIDOS = ['No llegué a las repes', 'Me sobró, subo', 'Máquina ocupada', 'Me molesta'];

  function valida(t) { t = String(t == null ? '' : t).trim(); return t && t.length <= MAX ? t : null }
  var ms = function (x) { var n = Date.parse(x); return isNaN(n) ? 0 : n };

  /* Une lo del servidor y lo que sigue en la cola local (id único: lo del servidor manda), en orden de llegada. */
  function mezcla(servidor, locales) {
    var vistos = {}, out = [];
    (servidor || []).forEach(function (m) { if (m && m.id && !vistos[m.id] && typeof m.texto === 'string') { vistos[m.id] = 1; out.push(m) } });
    (locales || []).forEach(function (m) { if (m && m.id && !vistos[m.id]) { vistos[m.id] = 1; out.push({ id: m.id, de: 'dueno', texto: m.texto, estado: 'cola', creado: m.creado }) } });
    return out.sort(function (a, b) { return ms(a.creado) - ms(b.creado) });
  }

  var hora = function (x) { var d = new Date(ms(x)); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
  function dia(x, ahora) {
    var d = new Date(ms(x)), h = new Date(ahora || Date.now()), clave = function (q) { return q.getFullYear() + '-' + q.getMonth() + '-' + q.getDate() };
    if (clave(d) === clave(h)) return 'Hoy';
    var ay = new Date(h); ay.setDate(h.getDate() - 1);
    if (clave(d) === clave(ay)) return 'Ayer';
    return d.getDate() + ' ' + MESES[d.getMonth()];
  }

  /* Qué se pinta: burbujas (con separador de día y si llevan cara), si Kai está escribiendo y si el PC parece apagado. */
  function vista(lista, ahora) {
    ahora = ahora || Date.now();
    var bur = [], ultDia = null, escribiendo = false, pc = false, sinKai = [];
    lista.forEach(function (m, i) {
      var dd = dia(m.creado, ahora);
      if (dd !== ultDia) { bur.push({ sep: dd }); ultDia = dd }
      var b = { id: m.id, de: m.de, texto: m.texto, hora: hora(m.creado), estado: m.estado };
      if (m.de === 'kai' && m.cambios && Array.isArray(m.cambios.lista) && m.cambios.lista.length) b.ajustes = m.cambios.lista.length + (m.cambios.lista.length === 1 ? ' cambio' : ' cambios');
      if (m.de === 'kai') { sinKai = []; var sig = lista[i + 1]; b.cara = !sig || sig.de !== 'kai' || dia(sig.creado, ahora) !== dd }
      else sinKai.push(m);
      bur.push(b);
    });
    sinKai.forEach(function (m) {
      if (m.estado === 'contestando') escribiendo = true;
      if (m.estado === 'nuevo' && ahora - ms(m.creado) > PC_S * 1000) pc = true;
    });
    if (escribiendo) pc = false;
    /* etiqueta bajo la última burbuja tuya */
    var ult = null; bur.forEach(function (b) { if (b.de === 'dueno') ult = b });
    if (ult) ult.nota = ult.estado === 'cola' ? 'sin red · se envía sola' : ult.estado === 'nuevo' ? (pc ? 'esperando a tu PC' : 'enviado') : ult.estado === 'contestando' ? 'leído' : ult.estado === 'error' ? 'no salió bien' : 'leído';
    return { burbujas: bur, escribiendo: escribiendo, pc: pc, vacio: !lista.length };
  }

  /* Kai en vivo (17/12): respuestas de Kai con cambios ({sesion_id, lista}) que aún no se han aplicado, en orden */
  function porAplicar(lista, ya) {
    return (lista || []).filter(function (m) { return m && m.de === 'kai' && m.cambios && Array.isArray(m.cambios.lista) && m.cambios.lista.length && !(ya && ya(m.id)) });
  }
  /* insert que sobrevive a la migración sin aplicar: si la nube no conoce `contexto`, se manda sin él (si no, la cola se quedaría atascada) */
  function insertSeguro(sb) {
    return function (t, f) {
      return Promise.resolve(sb.from(t).insert(f)).then(function (r) {
        if (r && r.error && f && f.contexto !== undefined && /contexto/.test(String(r.error.message || ''))) { var g = Object.assign({}, f); delete g.contexto; return sb.from(t).insert(g) }
        return r;
      });
    };
  }

  /* Cola propia en IndexedDB (como la de entrenador.js, otra base: un fallo aquí no frena las series). */
  function almacen() {
    var bd = null;
    var abre = function () { return bd || (bd = new Promise(function (ok, no) { var r = indexedDB.open('lios-kai-chat', 1); r.onupgradeneeded = function () { r.result.createObjectStore('cola', { keyPath: 'k' }) }; r.onsuccess = function () { ok(r.result) }; r.onerror = function () { no(r.error) } })) };
    var tx = function (modo, f) { return abre().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('cola', modo), q = f(t.objectStore('cola')); t.oncomplete = function () { ok(q.result) }; t.onerror = function () { no(t.error) } }) }) };
    return { todos: function () { return tx('readonly', function (s) { return s.getAll() }) }, pon: function (f) { return tx('readwrite', function (s) { return s.put(Object.assign({ k: f.id + '|' + f.op }, f)) }) }, quita: function (f) { return tx('readwrite', function (s) { return s.delete(f.id + '|' + f.op) }) } };
  }

  /* ---------- la hoja ---------- */
  var abierta = null;
  function abre(o) {
    o = o || {};
    if (abierta) return abierta;
    var W = typeof window !== 'undefined' ? window : {}, d = W.document, E = o.E || W.LiosEntrenador, sb = o.sb || null;
    var LS = typeof localStorage !== 'undefined' ? localStorage : null;
    var cola = o.cola || (typeof indexedDB !== 'undefined' ? almacen() : E.memoria());
    var api = sb && { insert: insertSeguro(sb) };
    var uuid = o.uuid || function () { return crypto.randomUUID() };
    var servidor = []; try { servidor = JSON.parse(LS.getItem(CACHE)) || [] } catch (e) {}
    var punto = null, locales = [], tPoll = 0, cerrada = false, antes = '', fallo = '', conCambios = true;

    function h(tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n }
    var cara = function (c, cls) { var s = h('span', 'kc-cara' + (cls ? ' ' + cls : '')), i = h('img'); i.setAttribute('src', 'kai/cara-' + c + (cls === 'xl' ? '-256' : '-96') + '.webp'); i.setAttribute('alt', ''); i.setAttribute('decoding', 'async'); s.setAttribute('aria-hidden', 'true'); s.appendChild(i); return s };
    var ico = function (n) { var s = h('span', 'kc-ico'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg class="i"><use href="#i-' + n + '"/></svg>'; return s };

    var raiz = h('div', 'kc' + (o.hoja ? ' hoja' : '') + (o.gimnasio ? ' g-' + o.gimnasio : ''));
    raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-label', 'Chat con Kai');
    var atras = h('button', 'kc-atras'); atras.type = 'button'; atras.setAttribute('aria-label', 'Volver a Kai'); atras.appendChild(ico('atras'));
    var sub = h('small', 'kc-sub', o.hoja ? 'en tu entreno' : 'tu entrenador'), velo = null;
    if (o.hoja) { atras.setAttribute('aria-label', 'Volver al entreno'); atras.textContent = ''; atras.appendChild(ico('abajo')); velo = h('button', 'kc-velo'); velo.type = 'button'; velo.setAttribute('aria-label', 'Cerrar el chat'); velo.addEventListener('click', cierra) }
    var cab = h('header', 'kc-cab', null, [atras, h('span', 'kc-cara-cab', null, [cara('sonrisa'), punto = h('i', 'kc-punto')]), h('div', 'kc-quien', null, [h('b', null, 'Kai'), sub])]);
    var lista = h('div', 'kc-lista'); lista.setAttribute('aria-live', 'polite');
    var aviso = h('p', 'kc-aviso'); aviso.hidden = true;
    var caja = h('textarea', 'kc-texto'); caja.rows = 1; caja.maxLength = MAX; caja.setAttribute('placeholder', 'Escribe a Kai…'); caja.setAttribute('aria-label', 'Mensaje para Kai'); caja.setAttribute('enterkeyhint', 'send');
    var enviar = h('button', 'kc-enviar'); enviar.type = 'submit'; enviar.setAttribute('aria-label', 'Enviar'); enviar.appendChild(ico('envia')); enviar.disabled = true;
    var pie = h('form', 'kc-pie', null, [caja, enviar]);
    raiz.appendChild(cab); raiz.appendChild(lista); raiz.appendChild(aviso);
    if (o.hoja) {   // atajos de gimnasio: rellenan el inicio de la frase, la terminas tú
      var at = h('div', 'kc-atajos');
      RAPIDOS.forEach(function (x) { var b = h('button', 'kc-chip', x); b.type = 'button'; b.addEventListener('click', function () { caja.value = x + ' '; crece(); caja.focus() }); at.appendChild(b) });
      raiz.appendChild(at);
    }
    raiz.appendChild(pie);
    if (velo) (d.getElementById('app') || d.body).appendChild(velo);
    (d.getElementById('app') || d.body).appendChild(raiz);

    function crece() { caja.style.height = 'auto'; caja.style.height = Math.min(140, caja.scrollHeight) + 'px'; enviar.disabled = !valida(caja.value) }
    caja.addEventListener('input', crece);
    caja.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in W)) { e.preventDefault(); manda() } });
    pie.addEventListener('submit', function (e) { e.preventDefault(); manda() });
    atras.addEventListener('click', cierra);
    raiz.addEventListener('keydown', function (e) { if (e.key === 'Escape') cierra() });

    function pinta() {
      var v = vista(mezcla(servidor, locales), Date.now()), abajo = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80;
      var firma = JSON.stringify(v) + fallo;
      if (firma === antes) return; antes = firma;
      lista.innerHTML = '';
      if (v.vacio) {
        var chips = h('div', 'kc-chips');
        SUGERENCIAS.forEach(function (s) { var b = h('button', 'kc-chip', s); b.type = 'button'; b.addEventListener('click', function () { caja.value = s; crece(); caja.focus() }); chips.appendChild(b) });
        lista.appendChild(h('div', 'kc-vacio', null, [cara('sonrisa', 'xl'), h('b', null, '¿En qué te ayudo?'), h('p', null, 'Pregúntame por tu entreno, el peso, el descanso o el sueño. Si algo de la app no te encaja, dímelo y se lo paso a Loi.'), chips]));
      }
      v.burbujas.forEach(function (b) {
        if (b.sep) { lista.appendChild(h('p', 'kc-dia', b.sep)); return }
        var bur = h('div', 'kc-bur ' + (b.de === 'kai' ? 'kai' : 'yo') + (b.estado === 'cola' ? ' cola' : ''), null, [h('p', 'kc-t', b.texto), b.ajustes ? h('p', 'kc-aj', null, [h('b', null, 'ajustado en tu entreno'), h('span', null, b.ajustes)]) : null, h('span', 'kc-h', b.hora)]);
        var fila = h('div', 'kc-fila ' + (b.de === 'kai' ? 'kai' : 'yo'));
        if (b.de === 'kai') fila.appendChild(b.cara ? cara('sonrisa') : h('span', 'kc-hueco'));
        fila.appendChild(bur);
        lista.appendChild(fila);
        if (b.nota) lista.appendChild(h('p', 'kc-nota' + (b.estado === 'cola' || (b.estado === 'nuevo' && v.pc) ? ' kc-espera' : ''), b.nota));
      });
      if (v.escribiendo) { var t = h('div', 'kc-bur kai escribe', null, [h('i'), h('i'), h('i')]); t.setAttribute('aria-label', 'Kai está escribiendo'); lista.appendChild(h('div', 'kc-fila kai', null, [cara('sonrisa'), t, h('span', 'kc-escribe', 'Kai está escribiendo…')])) }
      sub.textContent = v.escribiendo ? 'escribiendo…' : v.pc ? 'contesta al encender tu PC' : 'tu entrenador';
      punto.className = 'kc-punto' + (v.pc ? ' off' : '');
      aviso.hidden = !(v.pc || fallo);
      aviso.textContent = fallo || 'Kai contestará cuando tu PC esté encendido. Tu mensaje no se pierde.';
      aviso.className = 'kc-aviso' + (fallo ? ' mal' : '');
      if (abajo || v.escribiendo) lista.scrollTop = lista.scrollHeight;
    }

    function delaCola() { return cola.todos().then(function (t) { locales = t.filter(function (f) { return f.tabla === 'kai_chat' && f.op === 'insert' }).map(function (f) { return { id: f.fila.id, texto: f.fila.texto, creado: f.creado } }) }) }
    function sube() { return sb && navigator.onLine !== false && E && E.subir ? Promise.resolve(E.subir(cola, api)).catch(function () {}) : Promise.resolve() }
    function carga() {
      return sube().then(delaCola).then(function () {
        if (!sb) { fallo = 'Inicia sesión en LiOS para hablar con Kai.'; return }
        var pide = function (cols) { return sb.from('kai_chat').select(cols).order('creado', { ascending: false }).limit(80) };
        return Promise.resolve(pide(conCambios ? 'id,creado,de,texto,estado,responde_a,cambios' : 'id,creado,de,texto,estado,responde_a')).then(function (r) {
          if (r.error && conCambios && /cambios/.test(String(r.error.message || ''))) { conCambios = false; return pide('id,creado,de,texto,estado,responde_a') }   // migración 20261217200000 sin aplicar
          return r;
        }).then(function (r) {
          if (r.error) { fallo = /kai_chat/.test(r.error.message || '') && r.error.code !== '42501' ? 'El chat aún no está activado en la nube.' : navigator.onLine === false ? 'Sin conexión: lo que escribas se enviará solo.' : ''; return }
          fallo = ''; servidor = (r.data || []).reverse();
          if (o.alCambios) porAplicar(servidor, o.yaAplicado).forEach(function (m) { Promise.resolve(o.alCambios(m)).catch(function () {}) });
          try { LS.setItem(CACHE, JSON.stringify(servidor.slice(-60))) } catch (e) {}
        });
      }).catch(function () { fallo = navigator.onLine === false ? 'Sin conexión: lo que escribas se enviará solo.' : '' }).then(function () { if (!cerrada) pinta() });
    }
    function manda() {
      var t = valida(caja.value); if (!t) return;
      var fila = { id: uuid(), de: 'dueno', texto: t };
      if (o.contexto) { var cx = null; try { cx = o.contexto() } catch (e) {} if (cx) fila.contexto = cx }   // estado del entreno en vivo (lo lee el PC)
      caja.value = ''; crece();
      var ahora = function () { return new Date() };
      Promise.resolve(E && E.encola ? E.encola(cola, ahora, 'kai_chat', 'insert', fila) : cola.pon({ id: fila.id, tabla: 'kai_chat', op: 'insert', fila: fila, creado: ahora().toISOString(), n: 0 }))
        .then(function () { locales.push({ id: fila.id, texto: t, creado: new Date().toISOString() }); antes = ''; pinta(); lista.scrollTop = lista.scrollHeight; return carga() });
    }
    function cierra() {
      cerrada = true; clearInterval(tPoll); W.removeEventListener && W.removeEventListener('online', carga);
      /* en el entreno: si Kai aún no ha contestado, se sigue mirando 3 min para aplicar sus cambios aunque cierres la hoja */
      var espera = o.alCambios && mezcla(servidor, locales).some(function (m) { return m.de === 'dueno' && (m.estado === 'nuevo' || m.estado === 'contestando' || m.estado === 'cola') });
      if (espera) { var t1 = setInterval(carga, CADA_MS); setTimeout(function () { clearInterval(t1) }, 180000) }
      if (velo && velo.parentNode) velo.parentNode.removeChild(velo);
      if (raiz.parentNode) raiz.parentNode.removeChild(raiz);
      abierta = null; if (o.alCerrar) o.alCerrar();
    }
    W.addEventListener && W.addEventListener('online', carga);
    pinta(); lista.scrollTop = lista.scrollHeight;
    carga(); tPoll = setInterval(carga, CADA_MS);
    if (!('ontouchstart' in W)) caja.focus();
    abierta = { cierra: cierra, raiz: raiz };
    return abierta;
  }

  return { porAplicar: porAplicar, insertSeguro: insertSeguro, MAX: MAX, PC_S: PC_S, CADA_MS: CADA_MS, SUGERENCIAS: SUGERENCIAS, valida: valida, mezcla: mezcla, vista: vista, dia: dia, hora: hora, almacen: almacen, abre: abre };
})();
if (typeof window !== 'undefined') window.LiosKaiChat = LiosKaiChat;

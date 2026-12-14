/* LiOS · sección Entrenador (IDEA_19). Datos: lios.ejercicios/rutinas/rutina_ejercicios/sesiones/series (entrenador/DATOS.md).
   Serie en 2 toques (elegir ejercicio → «Registrar», ya con el peso y las reps de la última vez), rutina del día,
   descanso con cuenta atrás y cola sin red en IndexedDB propia. Sin GIFs: texto y huecos de serie (plan B).
   La lógica pura cuelga de LiosEntrenador y se prueba con node (prueba_entrenador.js). */
var LiosEntrenador = (function () {
  var PASO_PESO = 2.5, DESCANSO = 90;
  var hoyISO = function (d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var mm = function (s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
  var kg = function (n) { return String(Math.round(n * 100) / 100).replace('.', ',') };

  /* Rutina del día: la activa que sigue a la de la última sesión (rotación); sin historial, la primera. */
  function rutinaDelDia(rutinas, sesiones) {
    var act = (rutinas || []).filter(function (r) { return r.activa !== false }).sort(function (a, b) { return String(a.creado || a.nombre).localeCompare(String(b.creado || b.nombre)) });
    if (!act.length) return null;
    var ult = (sesiones || []).slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) }).filter(function (s) { return s.rutina_id })[0];
    var i = ult ? act.map(function (r) { return r.id }).indexOf(ult.rutina_id) : -1;
    return act[(i + 1) % act.length];
  }
  /* Qué proponer en el siguiente toque: la última vez (peso×reps); si no hay, el objetivo con peso 0. */
  function propuesta(ultima, ej) { return ultima ? { peso_kg: ultima.peso_kg, reps: ultima.reps } : { peso_kg: 0, reps: (ej && ej.reps_obj) || 8 } }
  function ajusta(v, delta, min, max) { return Math.min(max, Math.max(min, Math.round((v + delta) * 100) / 100)) }
  /* Cuenta atrás por hora de fin (no por ticks): sigue bien si la pestaña duerme. */
  var restante = function (fin, ahora) { return Math.max(0, Math.ceil((fin - ahora) / 1000)) };

  /* Catálogo: búsqueda sin acentos ni mayúsculas (nombre o equipo) y filtro por grupo muscular. */
  var norm = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() };
  var limpia = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim() };
  function filtraEjercicios(lista, texto, grupo) {
    var t = norm(texto), g = norm(grupo);
    return (lista || []).filter(function (e) { return e.activo !== false && (!g || norm(e.grupo_muscular) === g) && (!t || norm(e.nombre).indexOf(t) >= 0 || norm(e.equipo).indexOf(t) >= 0) })
      .sort(function (a, b) { return String(a.nombre).localeCompare(String(b.nombre), 'es') });
  }
  function grupos(lista) {
    var v = {}; (lista || []).forEach(function (e) { if (e.grupo_muscular && e.activo !== false) v[e.grupo_muscular] = 1 });
    return Object.keys(v).sort(function (a, b) { return a.localeCompare(b, 'es') });
  }
  /* Ejercicio propio (propio=true, lo exige la política de Supabase). Nombre único sin importar mayúsculas/acentos: si ya existe, lo devuelve. */
  function nuevoEjercicio(lista, nombre, grupo, equipo, uuid) {
    nombre = limpia(nombre); grupo = limpia(grupo); equipo = limpia(equipo);
    if (nombre.length < 2 || nombre.length > 120) return { error: 'Pon un nombre (2 a 120 letras).' };
    if (!grupo) return { error: 'Elige el grupo muscular.' };
    var ya = (lista || []).filter(function (e) { return e.activo !== false && norm(e.nombre) === norm(nombre) })[0];
    if (ya) return { existente: ya };
    return { fila: { id: uuid(), nombre: nombre, grupo_muscular: grupo.slice(0, 60), equipo: (equipo || 'ninguno').slice(0, 60), propio: true, activo: true } };
  }
  var DESCANSOS = [60, 90, 120, 180];
  var descansoValido = function (v) { return DESCANSOS.indexOf(Number(v)) >= 0 ? Number(v) : DESCANSO };

  /* Cola: filas {id, tabla, op:'insert'|'update'|'delete', fila, creado, n}. Almacén: {todos, pon, quita}.
     delete: fila = {filtro:{col:valor}}. n es global para que el orden no dependa del reloj. */
  var SEQ = 0;
  function encola(cola, ahora, tabla, op, fila, clave) { return cola.pon({ id: clave || fila.id, tabla: tabla, op: op, fila: fila, creado: ahora().toISOString(), n: SEQ++ }) }
  function memoria() { var m = {}; return { todos: function () { return Promise.resolve(Object.keys(m).map(function (k) { return m[k] })) }, pon: function (f) { m[f.id + '|' + f.op] = f; return Promise.resolve() }, quita: function (f) { delete m[f.id + '|' + f.op]; return Promise.resolve() } } }
  function indexedDb() {
    var bd = null;
    var abre = function () { return bd || (bd = new Promise(function (ok, no) { var r = indexedDB.open('lios-entrenador', 1); r.onupgradeneeded = function () { r.result.createObjectStore('cola', { keyPath: 'k' }) }; r.onsuccess = function () { ok(r.result) }; r.onerror = function () { no(r.error) } })) };
    var tx = function (modo, f) { return abre().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('cola', modo), q = f(t.objectStore('cola')); t.oncomplete = function () { ok(q.result) }; t.onerror = function () { no(t.error) } }) }) };
    return { todos: function () { return tx('readonly', function (s) { return s.getAll() }) }, pon: function (f) { return tx('readwrite', function (s) { return s.put(Object.assign({ k: f.id + '|' + f.op }, f)) }) }, quita: function (f) { return tx('readwrite', function (s) { return s.delete(f.id + '|' + f.op) }) } };
  }
  /* Sube en orden de creación; un 23505 (ya estaba) cuenta como subido, cualquier otro error para y deja el resto. Devuelve cuántas quedan. */
  function subir(almacen, api) {
    return almacen.todos().then(function (todas) {
      var orden = todas.sort(function (a, b) { return a.creado.localeCompare(b.creado) || a.n - b.n });
      return orden.reduce(function (p, f) {
        return p.then(function (ok) {
          if (!ok) return false;
          var r = f.op === 'update' ? api.update(f.tabla, f.fila.id, f.fila.cambios) : f.op === 'delete' ? api.delete(f.tabla, f.fila.filtro) : api.insert(f.tabla, f.fila);
          return Promise.resolve(r).then(function (res) { if (res && res.error && res.error.code !== '23505') return false; return almacen.quita(f).then(function () { return true }) }, function () { return false });
        });
      }, Promise.resolve(true)).then(function () { return almacen.todos() }).then(function (r) { return r.length });
    });
  }
  /* Entreno en curso (de hoy): crea la sesión la primera vez y numera las series. Todo pasa por la cola, también con red.
     est.ultimas = pila de series hechas, para deshacer la última y ponerle RPE. */
  function entreno(o) {
    var ahora = o.ahora || function () { return new Date() }, uuid = o.uuid, est = o.estado || null;
    var guarda = function () { if (o.guarda) o.guarda(est) };
    var enc = function (tabla, op, fila) { return encola(o.cola, ahora, tabla, op, fila) };
    var deSerie = function (t, id) { return t.filter(function (f) { return f.tabla === 'series' && f.id === id }) };
    if (est && est.fecha !== hoyISO(ahora())) est = null;
    return {
      estado: function () { return est },
      empieza: function (rutinaId) {
        if (est) return Promise.resolve(est);
        est = { id: uuid(), fecha: hoyISO(ahora()), rutina_id: rutinaId || null, orden: 0, hechas: {}, ultimas: [] }; guarda();
        return enc('sesiones', 'insert', { id: est.id, fecha: est.fecha, rutina_id: est.rutina_id, inicio: ahora().toISOString() }).then(function () { return est });
      },
      serie: function (ejercicioId, peso, reps, rpe) {
        return this.empieza(null).then(function () {
          var f = { id: uuid(), sesion_id: est.id, ejercicio_id: ejercicioId, orden: est.orden + 1, peso_kg: peso, reps: reps, rpe: rpe || null };
          est.orden++; est.hechas[ejercicioId] = (est.hechas[ejercicioId] || 0) + 1; (est.ultimas = est.ultimas || []).push({ id: f.id, ejercicio_id: ejercicioId }); guarda();
          return enc('series', 'insert', f).then(function () { return f });
        });
      },
      /* Quita la última serie: si aún no subió, sale de la cola; si ya subió, se encola un delete. Devuelve {id, ejercicio_id} o null. */
      deshace: function () {
        var u = est && est.ultimas && est.ultimas.pop(); if (!u) return Promise.resolve(null);
        est.orden = Math.max(0, est.orden - 1); est.hechas[u.ejercicio_id] = Math.max(0, (est.hechas[u.ejercicio_id] || 1) - 1); guarda();
        return o.cola.todos().then(function (t) {
          var mias = deSerie(t, u.id), subida = !mias.some(function (f) { return f.op === 'insert' });
          return Promise.all(mias.map(function (f) { return o.cola.quita(f) })).then(function () { return subida ? enc('series', 'delete', { filtro: { id: u.id } }, u.id) : null }).then(function () { return u });
        });
      },
      /* RPE (1–10, null lo borra) de la última serie: si no subió, se reescribe en su insert; si ya subió, va un update. */
      rpe: function (v) {
        var u = est && est.ultimas && est.ultimas[est.ultimas.length - 1]; if (!u) return Promise.resolve(null);
        return o.cola.todos().then(function (t) {
          var ins = deSerie(t, u.id).filter(function (f) { return f.op === 'insert' })[0];
          if (ins) { ins.fila.rpe = v; return o.cola.pon(ins) }
          return enc('series', 'update', { id: u.id, cambios: { rpe: v } });
        }).then(function () { return u });
      },
      termina: function () { if (!est) return Promise.resolve(); var id = est.id; est = null; guarda(); return enc('sesiones', 'update', { id: id, cambios: { fin: ahora().toISOString() } }) }
    };
  }
  /* Crear/editar rutina: al editar se cambia el nombre y se rehacen sus ejercicios (delete + insert, en ese orden).
     items: [{ejercicio_id, series_obj, reps_obj}] en el orden de la rutina. Devuelve {rutina, items} para pintar al momento. */
  function guardaRutina(o) {
    var nombre = limpia(o.nombre).slice(0, 120), ahora = o.ahora || function () { return new Date() };
    if (!nombre) return Promise.reject(new Error('Pon un nombre a la rutina.'));
    if (!(o.items || []).length) return Promise.reject(new Error('Añade al menos un ejercicio.'));
    var id = o.id || o.uuid(), pasos = [];
    pasos.push(o.id ? function () { return encola(o.cola, ahora, 'rutinas', 'update', { id: id, cambios: { nombre: nombre } }) } : function () { return encola(o.cola, ahora, 'rutinas', 'insert', { id: id, nombre: nombre, activa: true }) });
    if (o.id) pasos.push(function () { return encola(o.cola, ahora, 'rutina_ejercicios', 'delete', { filtro: { rutina_id: id } }, 'rehace-' + id) });
    var items = o.items.map(function (it, i) { return { id: o.uuid(), rutina_id: id, ejercicio_id: it.ejercicio_id, orden: i + 1, series_obj: ajusta(it.series_obj || 3, 0, 1, 20), reps_obj: ajusta(it.reps_obj || 8, 0, 1, 200) } });
    items.forEach(function (f) { pasos.push(function () { return encola(o.cola, ahora, 'rutina_ejercicios', 'insert', f) }) });
    return pasos.reduce(function (p, f) { return p.then(f) }, Promise.resolve()).then(function () { return { rutina: { id: id, nombre: nombre, activa: true, creado: o.creado || ahora().toISOString() }, items: items } });
  }
  /* Archivar rutina (activa=false): no se borra, como dice DATOS.md. */
  function archivaRutina(cola, ahora, id) { return encola(cola, ahora || function () { return new Date() }, 'rutinas', 'update', { id: id, cambios: { activa: false } }) }
  return { hoyISO: hoyISO, mm: mm, kg: kg, rutinaDelDia: rutinaDelDia, propuesta: propuesta, ajusta: ajusta, restante: restante, memoria: memoria, indexedDb: indexedDb, subir: subir, entreno: entreno,
    filtraEjercicios: filtraEjercicios, grupos: grupos, nuevoEjercicio: nuevoEjercicio, guardaRutina: guardaRutina, archivaRutina: archivaRutina, encola: encola, descansoValido: descansoValido, norm: norm, PASO_PESO: PASO_PESO, DESCANSO: DESCANSO, DESCANSOS: DESCANSOS };
})();

/* Pantalla. Solo se toca el DOM aquí; con el DOM mínimo de prueba_secciones.js monta sin romper.
   Vistas: inicio (rutina del día, entreno libre, mis rutinas) · picker (catálogo con búsqueda, grupo y «crear ejercicio») · entreno · editor de rutina · fin. */
LiosSecciones.registra({
  id: 'entrenador', titulo: 'Entrenador', icono: 'kai',
  monta: function (el) {
    var E = LiosEntrenador, d = el.ownerDocument, W = typeof window !== 'undefined' ? window : {};
    var cfg = W.LIOS_CONFIG || {}, LS = typeof localStorage !== 'undefined' ? localStorage : null;
    var leeLS = function (k) { try { return JSON.parse(LS.getItem(k)) } catch (e) { return null } };
    var ponLS = function (k, v) { try { LS.setItem(k, JSON.stringify(v)) } catch (e) {} };
    var sb = cfg.url && cfg.anonKey && W.supabase ? W.supabase.createClient(cfg.url, cfg.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } }) : null;
    var api = sb && { insert: function (t, f) { return sb.from(t).insert(f) }, update: function (t, id, c) { return sb.from(t).update(c).eq('id', id) }, delete: function (t, filtro) { return sb.from(t).delete().match(filtro) } };
    var cola = typeof indexedDB !== 'undefined' ? E.indexedDb() : E.memoria();
    var uuid = function () { return crypto.randomUUID() };
    var ent = E.entreno({ cola: cola, uuid: uuid, estado: LS && leeLS('lios-ent-sesion'), guarda: function (s) { ponLS('lios-ent-sesion', s) } });
    var datos = (LS && leeLS('lios-ent-cache')) || { ejercicios: [], rutinas: [], items: [], sesiones: [], ultima: {} };
    var plan = LS && leeLS('lios-ent-plan');   // entreno en curso: {rutina_id, nombre, items:[{ejercicio_id, series_obj, reps_obj}]}
    var desc = E.descansoValido(LS && leeLS('lios-ent-desc'));
    var vista = 'inicio', sel = null, pesoV = 0, repsV = 8, fin = 0, finIni = 0, reloj = 0, pendientes = 0, aviso = '', pk = null, ed = null, rpeV = null, resumen = null;

    var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { n.appendChild(x) }); return n };
    var boton = function (cls, txt, f, etiqueta) { var b = h('button', cls, txt); b.type = 'button'; if (etiqueta) b.setAttribute('aria-label', etiqueta); if (b.addEventListener) b.addEventListener('click', f); return b };
    var campo = function (cls, valor, ph, f, tipo) { var i = h('input', cls); i.type = tipo || 'text'; i.value = valor || ''; i.setAttribute('placeholder', ph); i.setAttribute('aria-label', ph); i.setAttribute('autocomplete', 'off'); if (i.addEventListener) i.addEventListener('input', function () { f(i.value) }); return i };
    var ej = function (id) { return datos.ejercicios.filter(function (e) { return e.id === id })[0] || { id: id, nombre: 'Ejercicio' } };
    var rutina = function () { return E.rutinaDelDia(datos.rutinas, datos.sesiones) };
    var itemsDe = function (rid) { return datos.items.filter(function (i) { return i.rutina_id === rid }).sort(function (a, b) { return a.orden - b.orden }) };
    var planDe = function (r) { return { rutina_id: r.id, nombre: r.nombre, items: itemsDe(r.id).map(function (i) { return { ejercicio_id: i.ejercicio_id, series_obj: i.series_obj, reps_obj: i.reps_obj } }) } };
    var hechas = function (id) { var s = ent.estado(); return s ? (s.hechas[id] || 0) : 0 };
    var guardaCache = function () { ponLS('lios-ent-cache', datos) };
    var guardaPlan = function () { ponLS('lios-ent-plan', plan) };

    /* ---------- entreno ---------- */
    function empiezaPlan(p) { plan = p; guardaPlan(); resumen = null; sel = null; fin = 0; vista = 'entreno'; if (p.items[0]) elige(p.items[0].ejercicio_id); else dibuja() }
    function elige(id) {
      sel = id; rpeV = null; var it = plan.items.filter(function (i) { return i.ejercicio_id === id })[0];
      var p = E.propuesta(datos.ultima[id], it); pesoV = p.peso_kg; repsV = p.reps; dibuja();
    }
    function registra() {
      var id = sel; if (!id) return;
      ent.empieza(plan.rutina_id).then(function () { return ent.serie(id, pesoV, repsV) }).then(function () {
        datos.ultima[id] = { peso_kg: pesoV, reps: repsV }; guardaCache(); rpeV = null;
        finIni = Date.now(); fin = finIni + desc * 1000; arrancaReloj(); sube(); dibuja();
      });
    }
    function deshace() {
      ent.deshace().then(function (u) {
        if (!u) return; fin = 0; clearInterval(reloj); sel = u.ejercicio_id; rpeV = null; sube(); dibuja();
      });
    }
    function ponRpe(v) { rpeV = rpeV === v ? null : v; ent.rpe(rpeV).then(function () { sube(); dibuja() }) }
    function ponDescanso(s) {
      desc = s; ponLS('lios-ent-desc', s);
      if (fin && E.restante(fin, Date.now()) > 0) fin = finIni + s * 1000;
      dibuja();
    }
    function termina() {
      var s = ent.estado(), n = s ? s.orden : 0, p = plan;
      ent.termina().then(function () {
        resumen = { series: n, libre: !p.rutina_id, plan: p }; if (p.rutina_id && n) { datos.sesiones.unshift({ rutina_id: p.rutina_id, fecha: E.hoyISO() }); guardaCache() } plan = null; ponLS('lios-ent-plan', null); fin = 0; clearInterval(reloj); sel = null;
        vista = 'fin'; sube(); dibuja();
      });
    }
    function arrancaReloj() {
      clearInterval(reloj);
      reloj = setInterval(function () {
        if (E.restante(fin, Date.now()) <= 0) { clearInterval(reloj); reloj = 0; if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([200, 100, 200]) }
        dibuja();
      }, 500);
    }

    /* ---------- red ---------- */
    function sube() {
      if (!api || (typeof navigator !== 'undefined' && navigator.onLine === false)) return cola.todos().then(function (t) { pendientes = t.length; dibuja() });
      return sb.auth.getSession().then(function (r) {
        if (!r.data.session) { aviso = 'Inicia sesión en Hoy para subir.'; return cola.todos().then(function (t) { return t.length }) }
        aviso = ''; return E.subir(cola, api);
      }).then(function (n) { pendientes = n; dibuja() }, function () { return cola.todos().then(function (t) { pendientes = t.length; dibuja() }) });
    }
    /* Solo se pisa la copia local con la del servidor si no hay nada sin subir (si no, se perdería una rutina o ejercicio recién creado). */
    function carga() {
      if (!sb || pendientes) return;
      var q = function (t, s) { return sb.from(t).select(s) };
      Promise.all([q('ejercicios', 'id,nombre,grupo_muscular,equipo,propio').eq('activo', true).limit(1000), q('rutinas', 'id,nombre,creado').eq('activa', true), q('rutina_ejercicios', 'rutina_id,ejercicio_id,orden,series_obj,reps_obj'),
        q('sesiones', 'rutina_id,fecha').order('fecha', { ascending: false }).limit(10), q('series', 'ejercicio_id,peso_kg,reps').order('creado', { ascending: false }).limit(300)]).then(function (r) {
        if (r.some(function (x) { return x.error })) return;
        cola.todos().then(function (t) {
          if (t.length) return;
          var ult = {}; r[4].data.forEach(function (s) { if (!ult[s.ejercicio_id]) ult[s.ejercicio_id] = { peso_kg: s.peso_kg, reps: s.reps } });
          datos = { ejercicios: r[0].data, rutinas: r[1].data, items: r[2].data, sesiones: r[3].data, ultima: Object.assign(ult, datos.ultima) }; guardaCache(); dibuja();
        });
      }).catch(function () {});
    }

    /* ---------- piezas ---------- */
    function chips(valores, actual, etiqueta, f, cls) {
      var c = h('div', 'ent-chips' + (cls ? ' ' + cls : ''));
      valores.forEach(function (v) { c.appendChild(boton('ent-chip' + (v === actual ? ' on' : ''), etiqueta(v), function () { f(v) })) });
      return c;
    }
    function stepper(rot, val, unidad, menos, mas) {
      return h('div', 'ent-paso', null, [boton('ent-mm', '−', menos, 'Menos ' + rot), h('div', 'ent-val', null, [h('small', null, rot), h('b', null, val), h('i', null, unidad)]), boton('ent-mm', '+', mas, 'Más ' + rot)]);
    }
    function cabecera(titulo, atras) {
      var cab = h('div', 'ent-cab');
      if (atras) cab.appendChild(boton('ent-atras', '‹', atras, 'Volver'));
      cab.appendChild(h('h2', 'ent-tit', titulo));
      cab.appendChild(h('span', 'ent-chapa' + (pendientes ? ' pend' : ''), pendientes ? pendientes + ' sin subir' : (typeof navigator !== 'undefined' && navigator.onLine === false ? 'Sin red' : 'Al día')));
      el.appendChild(cab);
      if (aviso) el.appendChild(h('p', 'ent-aviso', aviso));
    }

    function dibuja() {
      el.innerHTML = '';
      if (vista === 'picker' && pk) return dibujaPicker();
      if (vista === 'editor' && ed) return dibujaEditor();
      if (vista === 'fin' && resumen) return dibujaFin();
      if (plan) { vista = 'entreno'; return dibujaEntreno() }
      vista = 'inicio'; dibujaInicio();
    }

    function dibujaInicio() {
      cabecera('Entrenador');
      var r = rutina(), its = r ? itemsDe(r.id) : [];
      if (r && its.length) {
        el.appendChild(h('p', 'ent-sub', 'Hoy toca · ' + r.nombre + ' · ' + its.length + ' ejercicios'));
        el.appendChild(boton('ent-reg', 'Empezar ' + r.nombre, function () { empiezaPlan(planDe(r)) }));
      }
      el.appendChild(boton(r && its.length ? 'ent-sec ent-ancho' : 'ent-reg', 'Empezar entreno', function () { abrePicker({ inicial: [], etiqueta: 'Empezar', cancela: function () { vista = 'inicio'; dibuja() }, ok: function (ids) {
        empiezaPlan({ rutina_id: null, nombre: 'Entreno libre', items: ids.map(function (id) { return { ejercicio_id: id, series_obj: 3, reps_obj: 8 } }) }) } }) }));
      if (!r) el.appendChild(h('p', 'ent-vacio', 'Aún no tienes rutinas: haz un entreno libre y guárdalo como rutina, o crea una abajo.'));
      el.appendChild(h('h3', 'ent-h3', 'Mis rutinas'));
      var lista = h('ul', 'ent-lista');
      datos.rutinas.filter(function (x) { return x.activa !== false }).forEach(function (x) {
        var n = itemsDe(x.id).length;
        var b = boton('ent-fila', null, function () { if (n) empiezaPlan(planDe(x)) }, 'Empezar ' + x.nombre);
        b.appendChild(h('span', 'ent-nom', x.nombre)); b.appendChild(h('span', 'ent-prog', n + ' ej.'));
        lista.appendChild(h('li', 'ent-rut', null, [b, boton('ent-edit', 'Editar', function () { abreEditor(x) }, 'Editar ' + x.nombre)]));
      });
      el.appendChild(lista);
      el.appendChild(boton('ent-sec ent-ancho', '+ Nueva rutina', function () { abreEditor(null) }));
    }

    function dibujaEntreno() {
      cabecera(plan.nombre);
      var its = plan.items, s = ent.estado(), total = s ? s.orden : 0;
      el.appendChild(h('p', 'ent-sub', total + ' series hechas'));
      var lista = h('ul', 'ent-lista');
      its.forEach(function (i) {
        var e = ej(i.ejercicio_id), n = hechas(i.ejercicio_id), obj = i.series_obj || 3, li = h('li');
        var b = boton('ent-fila' + (sel === i.ejercicio_id ? ' sel' : '') + (n >= obj ? ' hecho' : ''), null, function () { elige(i.ejercicio_id) });
        b.appendChild(h('span', 'ent-nom', e.nombre)); b.appendChild(h('span', 'ent-prog', n + '/' + obj)); li.appendChild(b); lista.appendChild(li);
      });
      el.appendChild(lista);
      el.appendChild(boton('ent-sec ent-ancho', '+ Ejercicio', function () {
        abrePicker({ inicial: its.map(function (i) { return i.ejercicio_id }), etiqueta: 'Añadir', cancela: function () { vista = 'entreno'; dibuja() }, ok: function (ids) {
          plan.items = ids.map(function (id) { return its.filter(function (i) { return i.ejercicio_id === id })[0] || { ejercicio_id: id, series_obj: 3, reps_obj: 8 } }); guardaPlan(); vista = 'entreno'; if (!sel) elige(ids[0]); else dibuja() } }) }));
      var quedan = fin ? E.restante(fin, Date.now()) : 0;
      if (quedan > 0) el.appendChild(descanso(quedan));
      else if (sel) el.appendChild(panelSerie());
      else el.appendChild(h('p', 'ent-sub', its.length ? 'Toca un ejercicio para empezar.' : 'Añade ejercicios para empezar.'));
      if (total > 0 || its.length) {
        var acc = h('div', 'ent-acc ent-pie');
        if (total > 0) acc.appendChild(boton('ent-sec ent-ancho', 'Deshacer última serie', deshace));
        acc.appendChild(boton('ent-sec ent-ancho', 'Terminar entreno', termina));
        el.appendChild(acc);
      }
    }
    function panelSerie() {
      var e = ej(sel), it = plan.items.filter(function (i) { return i.ejercicio_id === sel })[0] || {}, obj = it.series_obj || 3, n = hechas(sel);
      var p = h('section', 'ent-panel');
      p.appendChild(h('h3', 'ent-ej', e.nombre));
      p.appendChild(h('p', 'ent-musc', [e.grupo_muscular, e.equipo !== 'ninguno' ? e.equipo : ''].filter(Boolean).join(' · ') || 'Sin ficha de movimiento aún (los GIFs llegan después)'));
      var hs = h('div', 'ent-huecos'); for (var k = 0; k < Math.max(obj, n + 1); k++) hs.appendChild(h('span', 'ent-hueco' + (k < n ? ' hecha' : k === n ? ' ahora' : ''), String(k + 1)));
      p.appendChild(hs);
      p.appendChild(stepper('Peso', E.kg(pesoV), 'kg', function () { pesoV = E.ajusta(pesoV, -E.PASO_PESO, 0, 1000); dibuja() }, function () { pesoV = E.ajusta(pesoV, E.PASO_PESO, 0, 1000); dibuja() }));
      p.appendChild(stepper('Reps', String(repsV), '', function () { repsV = E.ajusta(repsV, -1, 0, 500); dibuja() }, function () { repsV = E.ajusta(repsV, 1, 0, 500); dibuja() }));
      var u = datos.ultima[sel]; p.appendChild(h('p', 'ent-ant', u ? 'Última vez: ' + E.kg(u.peso_kg) + ' kg × ' + u.reps : 'Primera vez: ajusta el peso'));
      p.appendChild(boton('ent-reg', 'Registrar serie ' + (n + 1), registra));
      p.appendChild(h('p', 'ent-musc ent-rot', 'Descanso'));
      p.appendChild(chips(E.DESCANSOS, desc, function (v) { return v + ' s' }, ponDescanso));
      return p;
    }
    function descanso(q) {
      var p = h('section', 'ent-panel ent-descanso');
      p.appendChild(h('p', 'ent-musc', 'Descanso'));
      var c = h('b', 'ent-cuenta', E.mm(q)); c.setAttribute('role', 'timer'); p.appendChild(c);
      var bi = h('i'); if (bi.style) bi.style.transform = 'scaleX(' + Math.min(1, q / desc).toFixed(3) + ')'; // CSSOM, no atributo style: la CSP style-src 'self' bloquea los style en línea p.appendChild(h('div', 'ent-barra', null, [bi]));
      p.appendChild(h('p', 'ent-musc ent-rot', '¿Cómo de duro? (RPE, opcional)'));
      p.appendChild(chips([6, 7, 8, 9, 10], rpeV, String, ponRpe));
      p.appendChild(chips(E.DESCANSOS, desc, function (v) { return v + ' s' }, ponDescanso));
      p.appendChild(h('div', 'ent-acc', null, [boton('ent-sec', '+15 s', function () { fin += 15000; dibuja() }), boton('ent-reg', 'Saltar', function () { fin = 0; clearInterval(reloj); dibuja() })]));
      return p;
    }
    function dibujaFin() {
      cabecera('Entreno terminado');
      el.appendChild(h('p', 'ent-sub', resumen.series + ' series registradas.'));
      if (resumen.libre && resumen.plan.items.length) el.appendChild(boton('ent-reg', 'Guardar como rutina', function () { abreEditor(null, resumen.plan.items) }));
      el.appendChild(boton(resumen.libre && resumen.plan.items.length ? 'ent-sec ent-ancho' : 'ent-reg', 'Listo', function () { resumen = null; vista = 'inicio'; dibuja() }));
    }

    /* ---------- catálogo: elegir ejercicios ---------- */
    function abrePicker(o) { pk = { sel: o.inicial.slice(), texto: '', grupo: '', crear: false, msg: '', ok: o.ok, cancela: o.cancela, etiqueta: o.etiqueta, nuevoG: '' }; vista = 'picker'; dibuja() }
    function dibujaPicker() {
      if (pk.crear) { cabecera('Ejercicio propio', function () { pk.crear = false; dibuja() }); el.appendChild(formEjercicio()); if (pk.msg) el.appendChild(h('p', 'ent-aviso', pk.msg)); return }
      cabecera('Ejercicios', function () { var c = pk.cancela; pk = null; c() });
      var zona = h('div', 'ent-zona');
      var buscador = campo('ent-busca', pk.texto, 'Buscar ejercicio', function (v) { pk.texto = v; pintaLista() }, 'search');
      var gr = h('div'), lista = h('ul', 'ent-lista');
      function pintaLista() {
        gr.innerHTML = ''; gr.appendChild(chips([''].concat(E.grupos(datos.ejercicios)), pk.grupo, function (v) { return v || 'Todos' }, function (v) { pk.grupo = v; pintaLista() }, 'ent-grupos'));
        lista.innerHTML = '';
        var r = E.filtraEjercicios(datos.ejercicios, pk.texto, pk.grupo);
        if (!r.length) lista.appendChild(h('li', 'ent-vacio', 'Nada con ese nombre. Puedes crearlo abajo.'));
        r.forEach(function (e) {
          var on = pk.sel.indexOf(e.id) >= 0, b = boton('ent-fila' + (on ? ' sel' : ''), null, function () { var i = pk.sel.indexOf(e.id); if (i >= 0) pk.sel.splice(i, 1); else pk.sel.push(e.id); pintaLista(); pintaPie() }, e.nombre);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.appendChild(h('span', 'ent-nom', e.nombre)); b.appendChild(h('span', 'ent-prog', on ? '✓' : [e.grupo_muscular, e.propio ? 'propio' : ''].filter(Boolean).join(' · '))); lista.appendChild(h('li', null, null, [b]));
        });
      }
      var pie = h('div', 'ent-pie');
      function pintaPie() {
        pie.innerHTML = '';
        pie.appendChild(boton('ent-sec ent-ancho', '+ Crear ejercicio propio', function () { pk.crear = true; pk.nuevoN = pk.texto; pk.msg = ''; dibuja() }));
        pie.appendChild(boton('ent-reg', pk.etiqueta + ' (' + pk.sel.length + ')', function () { if (!pk.sel.length) { pk.msg = 'Elige al menos un ejercicio.'; dibuja(); return } var ok = pk.ok, ids = pk.sel.slice(); pk = null; ok(ids) }));
        if (pk.msg) pie.appendChild(h('p', 'ent-aviso', pk.msg));
      }
      zona.appendChild(buscador); zona.appendChild(gr); zona.appendChild(lista); el.appendChild(zona); el.appendChild(pie);
      pintaLista(); pintaPie();
    }
    function formEjercicio() {
      var f = h('section', 'ent-form'), nom = pk.nuevoN || '', eq = pk.nuevoE || '';
      f.appendChild(h('p', 'ent-musc', 'Ejercicio propio'));
      f.appendChild(campo('ent-in', nom, 'Nombre', function (v) { pk.nuevoN = v }));
      f.appendChild(h('p', 'ent-musc ent-rot', 'Grupo muscular'));
      f.appendChild(chips(E.grupos(datos.ejercicios), pk.nuevoG, String, function (v) { pk.nuevoG = v; dibuja() }, 'ent-grupos'));
      f.appendChild(campo('ent-in', eq, 'Equipo (opcional)', function (v) { pk.nuevoE = v }));
      f.appendChild(h('div', 'ent-acc', null, [boton('ent-sec', 'Cancelar', function () { pk.crear = false; dibuja() }), boton('ent-reg', 'Crear y añadir', creaEjercicio)]));
      return f;
    }
    function creaEjercicio() {
      var r = E.nuevoEjercicio(datos.ejercicios, pk.nuevoN, pk.nuevoG, pk.nuevoE, uuid);
      if (r.error) { pk.msg = r.error; dibuja(); return }
      var e = r.existente || r.fila;
      if (pk.sel.indexOf(e.id) < 0) pk.sel.push(e.id);
      pk.crear = false; pk.msg = r.existente ? 'Ya existía «' + e.nombre + '»: lo he marcado.' : ''; pk.texto = '';
      if (!r.fila) { dibuja(); return }
      datos.ejercicios.push(r.fila); guardaCache();
      E.encola(cola, function () { return new Date() }, 'ejercicios', 'insert', r.fila).then(function () { sube(); dibuja() });
    }

    /* ---------- editor de rutina ---------- */
    function abreEditor(r, items) {
      ed = { id: r ? r.id : null, nombre: r ? r.nombre : '', creado: r && r.creado, msg: '', items: r ? itemsDe(r.id).map(function (i) { return { ejercicio_id: i.ejercicio_id, series_obj: i.series_obj || 3, reps_obj: i.reps_obj || 8 } }) : (items || []).map(function (i) { return { ejercicio_id: i.ejercicio_id, series_obj: i.series_obj || 3, reps_obj: i.reps_obj || 8 } }) };
      vista = 'editor'; dibuja();
    }
    function dibujaEditor() {
      cabecera(ed.id ? 'Editar rutina' : 'Nueva rutina', function () { ed = null; resumen = null; vista = 'inicio'; dibuja() });
      el.appendChild(campo('ent-in', ed.nombre, 'Nombre de la rutina', function (v) { ed.nombre = v }));
      var lista = h('ul', 'ent-lista'), its = ed.items;
      if (!its.length) el.appendChild(h('p', 'ent-vacio', 'Añade ejercicios del catálogo.'));
      its.forEach(function (it, k) {
        var mueve = function (dx) { var t = its[k + dx]; its[k + dx] = it; its[k] = t; dibuja() };
        lista.appendChild(h('li', 'ent-ed', null, [
          h('span', 'ent-nom', (k + 1) + '. ' + ej(it.ejercicio_id).nombre),
          h('div', 'ent-ed-c', null, [
            boton('ent-mini', '−', function () { it.series_obj = E.ajusta(it.series_obj, -1, 1, 20); dibuja() }, 'Menos series'), h('b', null, it.series_obj + ' ×'), boton('ent-mini', '+', function () { it.series_obj = E.ajusta(it.series_obj, 1, 1, 20); dibuja() }, 'Más series'),
            boton('ent-mini', '−', function () { it.reps_obj = E.ajusta(it.reps_obj, -1, 1, 200); dibuja() }, 'Menos repeticiones'), h('b', null, it.reps_obj + ' rep'), boton('ent-mini', '+', function () { it.reps_obj = E.ajusta(it.reps_obj, 1, 1, 200); dibuja() }, 'Más repeticiones'),
            boton('ent-mini', '↑', function () { if (k) mueve(-1) }, 'Subir'), boton('ent-mini', '↓', function () { if (k < its.length - 1) mueve(1) }, 'Bajar'),
            boton('ent-mini', '✕', function () { its.splice(k, 1); dibuja() }, 'Quitar')])]));
      });
      el.appendChild(lista);
      el.appendChild(boton('ent-sec ent-ancho', '+ Añadir ejercicios', function () {
        abrePicker({ inicial: its.map(function (i) { return i.ejercicio_id }), etiqueta: 'Hecho', cancela: function () { vista = 'editor'; dibuja() }, ok: function (ids) {
          ed.items = ids.map(function (id) { return its.filter(function (i) { return i.ejercicio_id === id })[0] || { ejercicio_id: id, series_obj: 3, reps_obj: 8 } }); vista = 'editor'; dibuja() } }) }));
      if (ed.msg) el.appendChild(h('p', 'ent-aviso', ed.msg));
      el.appendChild(boton('ent-reg', 'Guardar rutina', guardaEditor));
      if (ed.id) el.appendChild(boton('ent-sec ent-ancho', 'Archivar rutina', function () {
        var id = ed.id; E.archivaRutina(cola, null, id).then(function () { datos.rutinas = datos.rutinas.filter(function (x) { return x.id !== id }); guardaCache(); ed = null; vista = 'inicio'; sube(); dibuja() }) }));
    }
    function guardaEditor() {
      E.guardaRutina({ cola: cola, uuid: uuid, id: ed.id, nombre: ed.nombre, items: ed.items, creado: ed.creado }).then(function (r) {
        datos.rutinas = datos.rutinas.filter(function (x) { return x.id !== r.rutina.id }).concat([r.rutina]);
        datos.items = datos.items.filter(function (i) { return i.rutina_id !== r.rutina.id }).concat(r.items); guardaCache();
        ed = null; resumen = null; vista = 'inicio'; sube(); dibuja();
      }, function (e) { ed.msg = e.message; dibuja() });
    }

    /* ---------- arranque ---------- */
    if (!plan && ent.estado()) { var s0 = ent.estado(), r0 = datos.rutinas.filter(function (x) { return x.id === s0.rutina_id })[0]; plan = r0 ? planDe(r0) : { rutina_id: s0.rutina_id, nombre: 'Entreno libre', items: Object.keys(s0.hechas).map(function (id) { return { ejercicio_id: id, series_obj: 3, reps_obj: 8 } }) }; guardaPlan() }
    if (plan && plan.items[0]) { var pend0 = plan.items.filter(function (i) { return hechas(i.ejercicio_id) < (i.series_obj || 3) })[0]; sel = (pend0 || plan.items[0]).ejercicio_id }
    if (W.addEventListener) W.addEventListener('online', sube);
    if (sel) elige(sel); else dibuja();
    Promise.resolve(sube()).then(carga);
  }
});

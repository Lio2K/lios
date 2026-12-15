/* LiOS · sección Entrenador (IDEA_19). Datos: lios.ejercicios/rutinas/rutina_ejercicios/sesiones/series (entrenador/DATOS.md).
   Serie en 2 toques (elegir ejercicio → «Registrar», ya con el peso y las reps de la última vez), rutina del día,
   descanso con cuenta atrás y cola sin red en IndexedDB propia. Imagen del ejercicio (#1905): 2 fotos del bucket privado
   alternas (URL firmada), si no la de wger del repo, si no el pictograma del grupo (ver imagenDe).
   La lógica pura cuelga de LiosEntrenador y se prueba con node (prueba_entrenador.js). */
var LiosEntrenador = (function () {
  var PASO_PESO = 2.5, DESCANSO = 90;
  var hoyISO = function (d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var mm = function (s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
  var kg = function (n) { return String(Math.round(n * 100) / 100).replace('.', ',') };

  /* Rutina del día (#1935): si alguna rutina tiene días (lios.rutinas.dias, 0 = domingo como Date.getDay), manda el día:
     la que lo incluye, o null si ese día no hay ninguna (descanso; el dueño descansa el miércoles).
     Sin días puestos (o sin fecha): la activa que sigue a la de la última sesión (rotación); sin historial, la primera. */
  function porDias(act, d) {
    if (!d) return undefined;
    var con = act.filter(function (r) { return Array.isArray(r.dias) && r.dias.length });
    if (!con.length) return undefined;
    return con.filter(function (r) { return r.dias.map(Number).indexOf(d.getDay()) >= 0 })[0] || null;
  }
  var activas = function (rutinas) { return (rutinas || []).filter(function (r) { return r.activa !== false }).sort(function (a, b) { return String(a.creado || a.nombre).localeCompare(String(b.creado || b.nombre)) }) };
  var esDescanso = function (rutinas, d) { return porDias(activas(rutinas), d) === null };
  /* «Correr» (#2047): una rutina sin ejercicios con tipo = 'correr' (migración lios_correr); o la que se llama «Correr» (sin la migración, o si la aplicó un rol que no salta la RLS). */
  var esCorrer = function (r) { return !!r && (r.tipo === 'correr' || (String(r.nombre || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() === 'correr')) };
  function rutinaDelDia(rutinas, sesiones, d) {
    var act = activas(rutinas);
    if (!act.length) return null;
    var pd = porDias(act, d); if (pd !== undefined) return pd;
    act = act.filter(function (r) { return !esCorrer(r) }); if (!act.length) return null;   // por turnos solo van las de pesas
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
  /* Barra olímpica (#1889): 20 kg de barra y el resto en discos, la mitad por lado, de mayor a menor (lo mismo que carga la barra 3D). */
  var DISCOS = [20, 10, 5, 2.5, 1.25];
  function discos(total) { var q = (Number(total) - 20) / 2, l = []; DISCOS.forEach(function (p) { while (q >= p - 1e-6) { l.push(p); q -= p } }); return l }
  var esBarra = function (e) { var q = norm(e && e.equipo); return q.indexOf('barra') >= 0 || q.indexOf('barbell') >= 0 };
  /* Propuesta de Kai (doble progresión): si la última vez llegó a las reps objetivo, sube un paso de peso; si no, repite el peso buscando las reps.
     `ya` = ese ejercicio ya tiene series hoy: sigue con lo de la serie anterior. */
  function propuestaKai(ultima, it, ya) {
    var obj = (it && it.reps_obj) || 8;
    if (!ultima) return { peso_kg: 0, reps: obj, txt: 'primera vez: elige el peso', sube: false };
    if (ya) return { peso_kg: ultima.peso_kg, reps: ultima.reps, txt: 'sigue con ' + kg(ultima.peso_kg) + ' × ' + ultima.reps, sube: false };
    if (ultima.peso_kg > 0 && ultima.reps >= obj) return { peso_kg: ajusta(ultima.peso_kg, PASO_PESO, 0, 1000), reps: obj, txt: 'Kai propone subir ' + kg(PASO_PESO) + ' kg', sube: true };
    return { peso_kg: ultima.peso_kg, reps: obj, txt: 'Kai propone repetir ' + kg(ultima.peso_kg) + ' kg', sube: false };
  }
  /* Series de hoy de un ejercicio, para las casillas: «82,5 × 8» (las de antes de #1889 no guardaban peso: «✓»). */
  function seriesDe(est, id) { return ((est && est.ultimas) || []).filter(function (u) { return u.ejercicio_id === id }).map(function (u) { return u.peso_kg != null ? kg(u.peso_kg) + ' × ' + u.reps : '✓' }) }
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
        est = { id: uuid(), fecha: hoyISO(ahora()), rutina_id: rutinaId || null, orden: 0, hechas: {}, ultimas: [], t0: ahora().getTime() }; guarda();
        return enc('sesiones', 'insert', { id: est.id, fecha: est.fecha, rutina_id: est.rutina_id, inicio: ahora().toISOString() }).then(function () { return est });
      },
      serie: function (ejercicioId, peso, reps, rpe) {
        return this.empieza(null).then(function () {
          var f = { id: uuid(), sesion_id: est.id, ejercicio_id: ejercicioId, orden: est.orden + 1, peso_kg: peso, reps: reps, rpe: rpe || null };
          est.orden++; est.hechas[ejercicioId] = (est.hechas[ejercicioId] || 0) + 1; (est.ultimas = est.ultimas || []).push({ id: f.id, ejercicio_id: ejercicioId, peso_kg: peso, reps: reps }); guarda();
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
    var id = o.id || o.uuid(), pasos = [], cambios = { nombre: nombre }, fila = { id: id, nombre: nombre, activa: true };
    /* días (#1941): solo si el editor los manda; 0..6 sin repetir, como lios.rutinas.dias (0 = domingo) */
    var dias = Array.isArray(o.dias) ? [0, 1, 2, 3, 4, 5, 6].filter(function (x) { return o.dias.map(Number).indexOf(x) >= 0 }) : null;
    if (dias) cambios.dias = fila.dias = dias;
    pasos.push(o.id ? function () { return encola(o.cola, ahora, 'rutinas', 'update', { id: id, cambios: cambios }) } : function () { return encola(o.cola, ahora, 'rutinas', 'insert', fila) });
    if (o.id) pasos.push(function () { return encola(o.cola, ahora, 'rutina_ejercicios', 'delete', { filtro: { rutina_id: id } }, 'rehace-' + id) });
    var items = o.items.map(function (it, i) { return { id: o.uuid(), rutina_id: id, ejercicio_id: it.ejercicio_id, orden: i + 1, series_obj: ajusta(it.series_obj || 3, 0, 1, 20), reps_obj: ajusta(it.reps_obj || 8, 0, 1, 200) } });
    items.forEach(function (f) { pasos.push(function () { return encola(o.cola, ahora, 'rutina_ejercicios', 'insert', f) }) });
    return pasos.reduce(function (p, f) { return p.then(f) }, Promise.resolve()).then(function () { var ru = { id: id, nombre: nombre, activa: true, creado: o.creado || ahora().toISOString() }; if (dias) ru.dias = dias; return { rutina: ru, items: items } });
  }
  /* Archivar rutina (activa=false): no se borra, como dice DATOS.md. */
  function archivaRutina(cola, ahora, id) { return encola(cola, ahora || function () { return new Date() }, 'rutinas', 'update', { id: id, cambios: { activa: false } }) }

  /* Imagen del ejercicio (#1905), por orden: 1) sus 2 fotos del bucket PRIVADO `ejercicios` (columna foto = carpeta;
     las sube sync/fotos_ejercicios.py), con URL firmada de 1 día guardada en caché, alternando 0 y 1 cada 0,8 s;
     2) la de wger del repo (ejercicios/indice.json); 3) el pictograma de su grupo. Con prefers-reduced-motion, quieta en la 0. */
  var FOTO_MS = 800, FIRMA_S = 86400, FIRMA_MARGEN = 3600000;
  var GRUPO_SVG = { pecho: 'pecho', espalda: 'espalda', dorsal: 'espalda', hombro: 'hombro', hombros: 'hombro', trapecio: 'trapecio', biceps: 'biceps', triceps: 'triceps', brazos: 'biceps',
    pierna: 'pierna', piernas: 'pierna', cuadriceps: 'pierna', femoral: 'pierna', isquios: 'pierna', gluteo: 'gluteo', gluteos: 'gluteo', gemelo: 'gemelo', gemelos: 'gemelo',
    core: 'core', abdomen: 'core', abdominales: 'core', cardio: 'cardio' };
  var rutasFoto = function (e) { var f = e && e.foto; return typeof f === 'string' && f.length <= 80 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(f) ? [f + '/0.webp', f + '/1.webp'] : null };
  var urlValida = function (u) { return typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) };
  function firmadas(cache, e, ahora) { var c = rutasFoto(e) && cache && cache[e.foto]; return c && c.hasta > ahora && c.u && c.u.length === 2 && c.u.every(urlValida) ? c.u.slice() : null }
  /* Guarda las 2 URLs firmadas hasta 1 h antes de que caduquen y tira las caducadas. */
  function guardaFirma(cache, foto, urls, ahora) {
    cache = cache || {}; Object.keys(cache).forEach(function (k) { if (!(cache[k] && cache[k].hasta > ahora)) delete cache[k] });
    if (urls && urls.length === 2 && urls.every(urlValida)) cache[foto] = { u: urls.slice(), hasta: ahora + FIRMA_S * 1000 - FIRMA_MARGEN };
    return cache;
  }
  function imagenDe(e, indice, cache, ahora) {
    if (!e) return null;
    var u = firmadas(cache, e, ahora); if (u) return { tipo: 'foto', src: u };
    var f = null; Object.keys(indice || {}).forEach(function (k) { if (!f && norm(k) === norm(e.nombre)) f = indice[k] });
    f = typeof f === 'string' && /^[a-z0-9-]+\.(webp|svg)$/.test(f) ? f : null;
    if (f && /\.webp$/.test(f)) return { tipo: 'wger', src: ['ejercicios/' + f] };
    var g = GRUPO_SVG[norm(e.grupo_muscular)];
    return f ? { tipo: 'grupo', src: ['ejercicios/' + f] } : g ? { tipo: 'grupo', src: ['ejercicios/grupo-' + g + '.svg'] } : null;
  }
  var fotograma = function (t0, ahora, quieto) { return quieto ? 0 : Math.floor(Math.max(0, ahora - t0) / FOTO_MS) % 2 };

  /* ---------- Kai de la maqueta lios2 (#1935): previa, copa, alternativas, récords, constancia y cuerpo ---------- */
  /* Grupo muscular de la tabla → zona del cuerpo dibujado (null = sin zona, p. ej. cardio). */
  var MUSCULO = { pecho: 'pecho', pectoral: 'pecho', pectorales: 'pecho', chest: 'pecho', espalda: 'espalda', dorsal: 'espalda', dorsales: 'espalda', lats: 'espalda', 'espalda baja': 'espalda', lumbar: 'espalda', lumbares: 'espalda',
    hombro: 'hombro', hombros: 'hombro', deltoides: 'hombro', shoulders: 'hombro', trapecio: 'trapecio', trapecios: 'trapecio', traps: 'trapecio', biceps: 'biceps', triceps: 'triceps', antebrazo: 'antebrazo', antebrazos: 'antebrazo', forearms: 'antebrazo',
    brazos: 'biceps', core: 'core', abdomen: 'core', abdominales: 'core', abs: 'core', oblicuos: 'core', pierna: 'pierna', piernas: 'pierna', cuadriceps: 'pierna', femoral: 'pierna', femorales: 'pierna', isquios: 'pierna', isquiotibiales: 'pierna', aductores: 'pierna', abductores: 'pierna', quadriceps: 'pierna', hamstrings: 'pierna',
    gluteo: 'gluteo', gluteos: 'gluteo', glutes: 'gluteo', gemelo: 'gemelo', gemelos: 'gemelo', pantorrilla: 'gemelo', calves: 'gemelo' };
  var musculo = function (g) { return MUSCULO[norm(g)] || null };
  var NOMBRE_M = { pecho: 'pecho', hombro: 'hombro', biceps: 'bíceps', triceps: 'tríceps', antebrazo: 'antebrazo', core: 'core', espalda: 'espalda', trapecio: 'trapecio', gluteo: 'glúteo', pierna: 'pierna', gemelo: 'gemelo' };
  var DETRAS = { espalda: 1, triceps: 1, gluteo: 1 };   // zonas que solo se ven de espaldas
  /* ¿Mejora la previa? Más kilos, o los mismos con más repeticiones. Sin previa no hay copa. */
  function supera(s, p) { if (!s || !p) return false; var a = +s.peso_kg || 0, b = +p.peso_kg || 0; return a > b + 1e-9 || (Math.abs(a - b) < 1e-9 && (+s.reps || 0) > (+p.reps || 0)) }
  var fechaDe = function (porSesion, s) { var x = porSesion[s.sesion_id]; return (x && x.fecha) || String(s.creado || '').slice(0, 10) };
  /* Previa de cada ejercicio: las series (por orden) de la sesión más reciente que lo tuvo, sin contar la de ahora. {ejercicio_id: [{peso_kg, reps}]} */
  function previas(series, sesiones, actual) {
    var ps = {}; (sesiones || []).forEach(function (x) { ps[x.id] = x });
    var mejor = {}, r = {};
    (series || []).forEach(function (s) {
      if (!s || s.sesion_id === actual) return;
      var f = fechaDe(ps, s), m = mejor[s.ejercicio_id];
      if (!m || f > m.f || (f === m.f && String(s.creado || '') > m.c)) mejor[s.ejercicio_id] = { f: f, sid: s.sesion_id, c: String(s.creado || '') };
    });
    (series || []).forEach(function (s) { var m = s && mejor[s.ejercicio_id]; if (m && s.sesion_id === m.sid) (r[s.ejercicio_id] = r[s.ejercicio_id] || []).push(s) });
    Object.keys(r).forEach(function (k) { r[k] = r[k].sort(function (a, b) { return a.orden - b.orden }).map(function (s) { return { peso_kg: +s.peso_kg || 0, reps: +s.reps || 0 } }) });
    return r;
  }
  /* Alternativas de un ejercicio (lios.ejercicio_alternativas), por su orden; solo las que siguen en el catálogo. */
  function alternativasDe(alts, id, ejercicios) {
    var hay = {}; (ejercicios || []).forEach(function (e) { if (e.activo !== false) hay[e.id] = 1 });
    return (alts || []).filter(function (a) { return a.ejercicio_id === id && a.alternativa_id !== id && (!ejercicios || hay[a.alternativa_id]) })
      .sort(function (a, b) { return (a.orden || 1) - (b.orden || 1) }).map(function (a) { return a.alternativa_id });
  }
  /* Cambio por máquina ocupada (solo en este entreno): el ítem pasa a la alternativa y recuerda el original. */
  function cambia(plan, i, alt) {
    var it = plan.items[i]; if (!it || !alt) return plan;
    var orig = it.orig || it.ejercicio_id;
    plan.items[i] = { ejercicio_id: alt, series_obj: it.series_obj, reps_obj: it.reps_obj, orig: alt === orig ? undefined : orig };
    if (plan.borr) delete plan.borr[it.ejercicio_id];
    return plan;
  }
  /* Récords: recorre las series por fecha; una serie que supera la mejor anterior del ejercicio es récord (la primera vez no cuenta).
     Devuelve {lista: el último récord de cada ejercicio, más reciente primero, mes: récords este mes, antes: los del mes anterior hasta el mismo día}. */
  function records(series, sesiones, hoy) {
    var ps = {}; (sesiones || []).forEach(function (x) { ps[x.id] = x });
    var l = (series || []).map(function (s) { return { s: s, f: fechaDe(ps, s) } }).filter(function (x) { return x.f })
      .sort(function (a, b) { return a.f.localeCompare(b.f) || String(a.s.creado || '').localeCompare(String(b.s.creado || '')) || a.s.orden - b.s.orden });
    var best = {}, ult = {}, mes = hoy.slice(0, 7), ant = mesAntes(hoy), n = 0, m = 0, visto = {};
    l.forEach(function (x) {
      var s = x.s, b = best[s.ejercicio_id], v = { peso_kg: +s.peso_kg || 0, reps: +s.reps || 0 };
      if (b && supera(v, b)) { ult[s.ejercicio_id] = { ejercicio_id: s.ejercicio_id, peso_kg: v.peso_kg, reps: v.reps, fecha: x.f }; var k = s.ejercicio_id + x.f; if (!visto[k]) { visto[k] = 1; if (x.f.slice(0, 7) === mes) n++; else if (x.f.slice(0, 7) === ant && x.f.slice(8) <= hoy.slice(8)) m++ } }
      if (!b || supera(v, b)) best[s.ejercicio_id] = v;
    });
    return { lista: Object.keys(ult).map(function (k) { return ult[k] }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha) }), mes: n, antes: m };
  }
  var mesAntes = function (hoy) { var y = +hoy.slice(0, 4), mo = +hoy.slice(5, 7) - 1; if (!mo) { y--; mo = 12 } return y + '-' + String(mo).padStart(2, '0') };
  var dia0 = function (iso) { return new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) };
  /* Constancia: 13 semanas (lunes a domingo) hasta esta; cada día 'si' (entrenó), 'hoy', 'fut' o ''. Cuenta los días entrenados. */
  function constancia(sesiones, hoy) {
    var hechos = {}; (sesiones || []).forEach(function (s) { if (s && s.fecha) hechos[s.fecha] = 1 });
    var d = dia0(hoy), lunes = new Date(d); lunes.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * 12);
    var cols = [], n = 0, meses = [];
    for (var w = 0; w < 13; w++) {
      var c = [];
      for (var k = 0; k < 7; k++) {
        var x = new Date(lunes); x.setDate(lunes.getDate() + w * 7 + k); var i = hoyISO(x);
        var v = i > hoy ? 'fut' : hechos[i] ? 'si' : i === hoy ? 'hoy' : ''; if (v === 'si') n++; c.push(v);
        if (k === 0) meses.push(x.getMonth());
      }
      cols.push(c);
    }
    return { cols: cols, n: n, meses: meses };
  }
  /* Series de los últimos 7 días por zona del cuerpo: {zona: [series, días]} y el nivel 0-3 (≥10 mucho, ≥5 bien, >0 poco). */
  function semanaMusculos(series, sesiones, ejercicios, hoy) {
    var ps = {}, ej = {}, r = {}, d = dia0(hoy); (sesiones || []).forEach(function (x) { ps[x.id] = x }); (ejercicios || []).forEach(function (e) { ej[e.id] = e });
    d.setDate(d.getDate() - 6); var desde = hoyISO(d);
    (series || []).forEach(function (s) {
      var f = fechaDe(ps, s), m = musculo(ej[s.ejercicio_id] && ej[s.ejercicio_id].grupo_muscular); if (!m || !f || f < desde || f > hoy) return;
      var x = r[m] = r[m] || [0, {}]; x[0]++; x[1][f] = 1;
    });
    Object.keys(r).forEach(function (m) { r[m] = [r[m][0], Object.keys(r[m][1]).length] });
    return r;
  }
  var nivel = function (n) { return n >= 10 ? 3 : n >= 5 ? 2 : n > 0 ? 1 : 0 };
  /* Zonas que trabaja una lista de ejercicios (nivel 3 en todas: la tabla solo dice el grupo principal). */
  function zonas(ids, ejercicios) { var r = {}; (ids || []).forEach(function (id) { var e = (ejercicios || []).filter(function (x) { return x.id === id })[0], m = e && musculo(e.grupo_muscular); if (m) r[m] = 3 }); return r }
  /* Días de entreno del plan (unión de lios.rutinas.dias), lunes primero. */
  function diasPlan(rutinas) { var v = {}; activas(rutinas).forEach(function (r) { if (esCorrer(r)) return; (r.dias || []).forEach(function (x) { v[+x] = r }) }); return [1, 2, 3, 4, 5, 6, 0].filter(function (x) { return v[x] }).map(function (x) { return { dia: x, rutina: v[x] } }) }   // solo pesas: correr no deja sesión

  /* ---------- «Mi semana» (#2047): qué toca cada día, editable desde la app (lios.rutinas.dias, 0 = domingo) ---------- */
  /* Los 7 días, lunes primero: {dia, tipo: 'rutina'|'correr'|'descanso'|'turno', rutina}. 'turno' = ninguna rutina tiene días (van por turnos). */
  function semana(rutinas) {
    var act = activas(rutinas);
    return [1, 2, 3, 4, 5, 6, 0].map(function (x) {
      var d = new Date(2026, 11, 13 + x), r = porDias(act, d);   // 13/12/2026 fue domingo: 13 + x cae en el día x
      return { dia: x, tipo: r === undefined ? 'turno' : r === null ? 'descanso' : esCorrer(r) ? 'correr' : 'rutina', rutina: r || null };
    });
  }
  var diasDe = function (r) { return [0, 1, 2, 3, 4, 5, 6].filter(function (x) { return (r.dias || []).map(Number).indexOf(x) >= 0 }) };
  /* Pone el día `dia` a `destino` (id de rutina, 'correr' o 'descanso'): lo quita de las demás y lo añade a la elegida.
     Sin rutina de correr, crea una («Correr», sin ejercicios; tipo solo si la columna existe: o.conTipo). Devuelve
     {cambios:[{id, dias}], nueva, antes:[{id, dias}]} (antes = lo que había, para deshacer) o null si no cambia nada. */
  function asignaDia(rutinas, dia, destino, o) {
    o = o || {}; dia = +dia; if (!(dia >= 0 && dia <= 6)) return null;
    var act = activas(rutinas), meta = null, nueva = null;
    if (destino === 'correr') meta = act.filter(esCorrer)[0] || null;
    else if (destino !== 'descanso') { meta = act.filter(function (r) { return r.id === destino && !esCorrer(r) })[0] || null; if (!meta) return null }
    if (destino === 'correr' && !meta) {
      nueva = { id: o.uuid(), nombre: 'Correr', activa: true, dias: [dia], creado: (o.ahora ? o.ahora() : new Date()).toISOString() };
      if (o.conTipo) nueva.tipo = 'correr';
    }
    var cambios = [], antes = [];
    act.forEach(function (r) {
      var v = diasDe(r), n = v.filter(function (x) { return x !== dia });
      if (r === meta) n = diasDe({ dias: n.concat([dia]) });
      if (n.join() !== v.join()) { cambios.push({ id: r.id, dias: n }); antes.push({ id: r.id, dias: v }) }
    });
    if (nueva) antes.push({ id: nueva.id, dias: [] });
    return cambios.length || nueva ? { cambios: cambios, nueva: nueva, antes: antes } : null;
  }
  /* A la cola (sin red espera; con red sube): primero el insert de la rutina nueva, después los updates de dias. */
  function encolaSemana(cola, ahora, c) {
    ahora = ahora || function () { return new Date() };
    var pasos = []; if (c.nueva) pasos.push(function () { var f = {}; Object.keys(c.nueva).forEach(function (k) { if (k !== 'creado') f[k] = c.nueva[k] }); return encola(cola, ahora, 'rutinas', 'insert', f) });
    c.cambios.forEach(function (x) { pasos.push(function () { return encola(cola, ahora, 'rutinas', 'update', { id: x.id, cambios: { dias: x.dias } }) }) });
    return pasos.reduce(function (p, f) { return p.then(f) }, Promise.resolve());
  }
  /* Deshacer = volver a poner los días de antes (también a la rutina de correr recién creada: queda sin días). */
  var deshazSemana = function (antes) { return { cambios: antes.map(function (x) { return { id: x.id, dias: x.dias.slice() } }), nueva: null, antes: [] } };
  /* La copia local, al momento (lo que se pinta y lo que lee HOY en lios-ent-cache). */
  function aplicaSemana(rutinas, c) {
    var l = (rutinas || []).slice(); if (c.nueva) l.push(Object.assign({}, c.nueva));
    return l.map(function (r) { var x = c.cambios.filter(function (y) { return y.id === r.id })[0]; return x ? Object.assign({}, r, { dias: x.dias.slice() }) : r });
  }

  return { esCorrer: esCorrer, semana: semana, asignaDia: asignaDia, encolaSemana: encolaSemana, deshazSemana: deshazSemana, aplicaSemana: aplicaSemana, porDias: porDias, esDescanso: esDescanso, musculo: musculo, NOMBRE_M: NOMBRE_M, DETRAS: DETRAS, supera: supera, previas: previas, alternativasDe: alternativasDe, cambia: cambia, records: records, constancia: constancia, semanaMusculos: semanaMusculos, nivel: nivel, zonas: zonas, diasPlan: diasPlan,
    rutasFoto: rutasFoto, firmadas: firmadas, guardaFirma: guardaFirma, imagenDe: imagenDe, fotograma: fotograma, FOTO_MS: FOTO_MS, FIRMA_S: FIRMA_S, hoyISO: hoyISO, mm: mm, kg: kg, rutinaDelDia: rutinaDelDia, propuesta: propuesta, ajusta: ajusta, restante: restante, memoria: memoria, indexedDb: indexedDb, subir: subir, entreno: entreno,
    filtraEjercicios: filtraEjercicios, grupos: grupos, discos: discos, esBarra: esBarra, propuestaKai: propuestaKai, seriesDe: seriesDe, nuevoEjercicio: nuevoEjercicio, guardaRutina: guardaRutina, archivaRutina: archivaRutina, encola: encola, descansoValido: descansoValido, norm: norm, PASO_PESO: PASO_PESO, DESCANSO: DESCANSO, DESCANSOS: DESCANSOS };
})();


/* Pantalla Kai (#1935): la maqueta aprobada diseno/lios2.html?p=kai pasada a la app, en plano y con datos de Supabase (esquema lios).
   Vistas: hoy (plan del mes, entreno de hoy por lios.rutinas.dias, consejo, semana, tus rutinas) · progreso (cuerpo de la semana, récords, constancia)
   · ejercicios (catálogo con buscador y el cuerpo como filtro). Entreno a pantalla entera: carrusel, foto, SERIE · PREVIA · KG · REPES con copa,
   ⇄ alternativas (solo esta sesión), ajuste con discos, descanso y resumen. Editor de rutinas y catálogo con «crear ejercicio» de #1809 siguen.
   Todo se construye con nodos y textContent (el texto del usuario nunca va por innerHTML); innerHTML solo para iconos y el cuerpo, que son fijos. */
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
    var vacio = function () { return { ejercicios: [], rutinas: [], items: [], sesiones: [], series: [], alternativas: [], ultima: {} } };
    var datos = Object.assign(vacio(), (LS && leeLS('lios-ent-cache')) || {});
    var plan = LS && leeLS('lios-ent-plan');   // entreno en curso: {rutina_id, nombre, items:[{ejercicio_id, series_obj, reps_obj, orig}], ej, borr:{id:[{peso_kg, reps}]}, t0}
    var desc = E.descansoValido(LS && leeLS('lios-ent-desc'));
    var K = W.LiosKai || null, kc = d.getElementById ? d.getElementById('kai-ent') : null;   // consejo de Kai de index.html (lo pinta app.js)
    var fotos = (LS && leeLS('lios-ent-fotos')) || {}, indice = null, pidiendo = {}, firmar = [], fase = 0;
    var vista = 'hoy', sesion = false, finV = false, hoja = null, fin = 0, finIni = 0, reloj = 0, pendientes = 0, aviso = '', pk = null, ed = null, verDibujo = false, recien = null, kcPuesto = false, semH = null, semUndo = null, semRecien = null, semFuera = [], abiertos = {}, previos = {}, celdas = {}, pilDisco = null;
    var P = { v: 'f', m: '' }, cat = { texto: '', filtro: '', n: 40 }, tReloj = null, tResto = null;
    var buscaQuieto = /[?&]quieto/.test((W.location && W.location.search) || '');
    var quieto = function () { return buscaQuieto || !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches) };
    var R = el.appendChild(h('div', 'k-raiz'));

    function h(tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n }
    var boton = function (cls, txt, f, etiqueta) { var b = h('button', cls, txt); b.type = 'button'; if (etiqueta) b.setAttribute('aria-label', etiqueta); if (b.addEventListener) b.addEventListener('click', f); return b };
    var campo = function (cls, valor, ph, f, tipo) { var i = h('input', cls); i.type = tipo || 'text'; i.value = valor || ''; i.setAttribute('placeholder', ph); i.setAttribute('aria-label', ph); i.setAttribute('autocomplete', 'off'); if (i.addEventListener) i.addEventListener('input', function () { f(i.value) }); return i };
    var ico = function (n, cls) { var s = h('span', 'ico' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg class="i"><use href="#i-' + n + '"/></svg>'; return s };
    var conIco = function (cls, n, txt, f, et) { var b = boton(cls, null, f, et); b.appendChild(ico(n)); if (txt) b.appendChild(b.txt = h('span', null, txt)); return b };
    /* #2052: la animación de entrada solo la lleva un panel recién abierto (menos de 600 ms); un repintado (hecha, cambiar, sincronizar) no lo vuelve a abrir */
    var entra = function (n, k) { var t = Date.now(), t0 = abiertos[k] = previos[k] || t; if (t - t0 < 600) { n.className += ' entra'; if (t > t0) estilo(n, 'animation-delay', (t0 - t) + 'ms') } return n };   // si un repintado llega a media entrada, sigue donde iba
    var estilo = function (n, k, v) { if (n.style && n.style.setProperty) n.style.setProperty(k, v) };   // CSSOM: la CSP no deja atributos style
    var ej = function (id) { return datos.ejercicios.filter(function (e) { return e.id === id })[0] || { id: id, nombre: 'Ejercicio' } };
    var itemsDe = function (rid) { return datos.items.filter(function (i) { return i.rutina_id === rid }).sort(function (a, b) { return a.orden - b.orden }) };
    var planDe = function (r) { return { rutina_id: r.id, nombre: r.nombre, items: itemsDe(r.id).map(function (i) { return { ejercicio_id: i.ejercicio_id, series_obj: i.series_obj, reps_obj: i.reps_obj } }) } };
    var guardaCache = function () { datos.series = datos.series.slice(-1500); ponLS('lios-ent-cache', datos) };
    var guardaPlan = function () { ponLS('lios-ent-plan', plan) };
    var minus = function (s) { return String(s || '').toLowerCase() };
    var rutinaHoy = function () { return E.rutinaDelDia(datos.rutinas, datos.sesiones, new Date()) };
    var hechasDe = function (id) { var s = ent.estado(); return ((s && s.ultimas) || []).filter(function (u) { return u.ejercicio_id === id }) };
    var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], DC = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    var y = function (l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] };
    var nombresZonas = function (z) { return y(Object.keys(z).map(function (m) { return E.NOMBRE_M[m] })) };
    var lado = function (z) { var k = Object.keys(z); return k.length && k.every(function (m) { return E.DETRAS[m] }) ? 'b' : 'f' };
    var corporal = function (e) { var q = E.norm(e && e.equipo); return !q || q === 'ninguno' || q.indexOf('corporal') >= 0 || q.indexOf('body') >= 0 };
    var cara = function (c) { var i = h('img', 'k-cara'); i.setAttribute('src', 'kai/cara-' + c + '-96.webp'); i.setAttribute('srcset', 'kai/cara-' + c + '-96.webp 1x, kai/cara-' + c + '-256.webp 3x'); i.setAttribute('width', '40'); i.setAttribute('height', '40'); i.setAttribute('alt', c === 'guino' ? 'Kai te guiña un ojo' : 'Kai'); return i };
    var caraDe = function (e) { var L = W.LiosDia; return L && L.caraDeKai ? L.caraDeKai(e) : (e.mejorQuePrevia ? 'guino' : 'sonrisa') };
    var arriba = function () { if (K && K.arriba) K.arriba() };
    /* ---------- piezas del diseño v3 (#2069): LED de 7 segmentos (led.js), títulos en matriz, teclas y la letra de cada rutina ---------- */
    var LED = W.LiosLed || (typeof LiosLed !== 'undefined' ? LiosLed : null);
    function ponLed(s, t, den, et) { if (LED) LED.pon(s, t, den, et); else { s.textContent = String(t) + (den ? '/' + den : ''); if (et) s.setAttribute('aria-label', et) } return s }   // sin led.js (pruebas con node): el texto tal cual
    var led = function (cls, t, den, et) { return ponLed(h('span', 'led' + (cls ? ' ' + cls : '')), t, den, et) };
    var sr = function (t) { return h('span', 'sr', t) };
    var matrizT = function (t, cls) { var s = h('span', cls || 'k-mtx'); s.setAttribute('role', 'heading'); s.setAttribute('aria-level', '1'); s.setAttribute('aria-label', t); if (LED) s.innerHTML = LED.matriz(t.toUpperCase(), 6); else s.textContent = t; return s };
    var logo = function () { var s = h('span', 'k-logo'); s.setAttribute('aria-hidden', 'true'); if (LED) s.innerHTML = LED.matriz('LiOS', 2.6); return s };
    var tecla = function (cls, txt, f, et) { return boton('tecla' + (cls ? ' ' + cls : ''), txt, f, et) };
    var teclaIco = function (cls, n, txt, f, et) { return conIco('tecla' + (cls ? ' ' + cls : ''), n, txt, f, et) };
    /* cada rutina de pesas lleva una letra (A, B, C… por orden de creación), la misma en el secuenciador, su hoja y «tus rutinas» */
    var pesas = function () { return datos.rutinas.filter(function (r) { return r.activa !== false && !E.esCorrer(r) }).sort(function (a, b) { return String(a.creado || a.nombre).localeCompare(String(b.creado || b.nombre)) }) };
    var letraDe = function (r) { var i = pesas().map(function (x) { return x.id }).indexOf(r && r.id); return i < 0 ? '-' : i < 6 ? 'ABCDEF'[i] : String(i + 1).slice(-1) };
    var chipLetra = function (r, cls) { var c = led('letra' + (cls ? ' ' + cls : ''), letraDe(r), null, 'rutina ' + letraDe(r)); return c };
    /* miniatura del ejercicio: el dibujo de línea en el color de Kai (filtro CSS, vale también para las fotos firmadas de otro origen) */
    var mini = function (e) { return foto(e, 'red') };

    /* ---------- cuerpo propio en SVG (de la maqueta): media figura reflejada, frente (f) y espalda (b), niveles 0-3 por zona ---------- */
    var MEDIA = 'M100 46H108V54C110 60 116 64 124 66C140 66 152 72 156 86C160 100 161 114 161 128C162 142 166 152 169 164C173 180 176 194 177 208C180 216 182 228 179 238C176 245 168 243 167 234C167 224 166 216 165 210C161 194 155 178 151 162C148 148 145 134 143 120L141 114C140 132 136 152 132 170C130 182 132 194 136 206C140 228 139 252 135 276C133 288 133 296 134 304C137 322 136 342 129 364C127 374 127 382 129 388C133 394 130 398 122 398H109C107 392 109 382 110 374C107 354 105 332 107 308C107 300 106 292 105 284C103 260 101 238 100 218Z';
    var BRAZO = 'M144 106C147 111 151 115 155 118C159 128 160 140 159 150C156 155 150 154 147.5 149C145 135 143.5 120 144 106Z', ANTE = 'M150.5 156C155 160 162 159 166.5 157C171 172 174 190 175.5 206L166.5 208C162 192 156 176 152.5 163Z';
    var MF = { trapecio: ['M108 55C110 60 115 63 122 65.5L109 69Z'], hombro: ['M125 67.5C139 68 150 73 154.5 87C157 96 157 106 155 115C149 112 145 105 143 97C140 85 134 75 125 67.5Z'],
      pecho: ['M101 71L122 68.5C131 75 138 86 141 98C141 110 133 119 121 121.5C113 122.5 106 121 101 118Z'], biceps: [BRAZO], antebrazo: [ANTE],
      core: ['M101 124C107 127 114 127 120 125.5L120 139 101 140Z', 'M101 143.5L120 142.5 119 156 101 157Z', 'M101 160.5L118.5 159.5 117 173 101 174Z', 'M101 177.5L116.5 176.5C115 192 109 204 101 211Z', 'M123.5 125C130 123 136 119 140 113C139.5 132 136 152 131.5 169C130 180 131 190 134 200C128 198 123 194 119.5 189C122 168 123.5 146 123.5 125Z'],
      pierna: ['M121 196C126 200 131 204 135.5 208C138.5 230 138 252 134 275C132 282 128 286 124 287C121 262 120 230 121 196Z', 'M117.5 200C118 232 119 262 121.5 287C114 286 109 280 108 270C108 250 111 224 117.5 200Z', 'M102.5 217C107 213 111.5 208 115 203C110.5 226 107.5 246 106.5 262C105 248 103.5 232 102.5 217Z'],
      gemelo: ['M109 307C115 303 127 303 133 306C135.5 322 134.5 342 128 361C123 364 116 364 112 361C108.5 342 107 324 109 307Z'] };
    var MB = { trapecio: ['M101 50L108 55C111 61 117 64 126 66.5C117 78 109 98 101 120Z'], hombro: ['M129 68C141 69 151 74 154.5 87C157 96 157 106 155 115C148 110 142 100 137 90C134 82 131 75 129 68Z'],
      espalda: ['M103.5 122C110 106 118 90 127 72C131 80 135 90 140 100C141 118 137.5 146 131.5 166C122 170 111 171 103.5 168Z', 'M101 172C110 175 122 174 130.5 170C130 181 131 191 134 200C122 198 110 198 101 200Z'],
      triceps: [BRAZO], antebrazo: [ANTE], gluteo: ['M101 204C112 202 124 202 135 205C138.5 218 138 232 133 243C123 249 110 249 101 243Z'],
      pierna: ['M103.5 250C112 254 124 253 134 247C137 258 137 268 134.5 278C131 286 126 289 120 289C113 288 108 282 106.5 274C105.5 266 104.5 258 103.5 250Z'],
      gemelo: ['M109 306C113 300 119 299 121 303C122 320 121 340 118 356C115 352 112 354 110.5 358C107.5 340 107 322 109 306Z', 'M123.5 303C127 299 131 301 133 306C135.5 322 134.5 340 128.5 358C126 353 123 352 121 356C123.5 340 124.5 320 123.5 303Z'] };
    var esp = function (p) { return '<path d="' + p + '"/><path d="' + p + '" transform="matrix(-1 0 0 1 200 0)"/>' };
    var CABEZA = '<ellipse cx="100" cy="29" rx="16.5" ry="20.5"/>';
    function cuerpoSvg(v, niv, o) {
      var M = v === 'b' ? MB : MF; niv = niv || {}; o = o || {};
      return '<svg viewBox="0 0 200 400" class="cuerpo"' + (o.toca ? '' : ' aria-hidden="true"') + '><g class="borde">' + esp(MEDIA) + CABEZA + '</g><g class="base">' + esp(MEDIA) + CABEZA + '</g>' +
        Object.keys(M).map(function (m) { return '<g data-m="' + m + '" class="n' + (niv[m] || 0) + (o.sel === m ? ' on' : '') + '"' + (o.toca ? ' role="button" tabindex="0" aria-label="' + E.NOMBRE_M[m] + '" aria-pressed="' + (o.sel === m) + '"' : '') + '>' + M[m].map(esp).join('') + '</g>' }).join('') + '</svg>';
    }
    var cuerpo = function (cls, v, niv, o) { var c = h('div', cls); c.innerHTML = cuerpoSvg(v, niv, o); return c };
    /* tocar una zona (ratón, dedo o Intro/espacio) */
    function tocable(n, f) {
      var g = function (ev) { var t = ev.target && ev.target.closest ? ev.target.closest('[data-m]') : null; if (t) f(t.getAttribute('data-m')) };
      if (n.addEventListener) { n.addEventListener('click', g); n.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); g(ev) } }) }
    }

    /* ---------- foto del ejercicio: las 2 del bucket privado (URL firmada) alternando 0 y 1 cada 0,8 s; si no, el dibujo ---------- */
    function foto(e, cls, grande) {
      var im = E.imagenDe(e, indice, fotos, Date.now()); if (!im || im.tipo !== 'foto') firmar.push(e);
      if (grande && verDibujo && im && im.tipo === 'foto') im = E.imagenDe({ nombre: e.nombre, grupo_muscular: e.grupo_muscular }, indice, {}, 0);
      var f = h('span', 'foto ' + (cls || '') + ' t-' + (im ? im.tipo : 'nada') + (im && im.src.length === 2 ? ' dos' : '') + (im && im.tipo === 'foto' && indice && indice._estilo === 'linea' ? ' t-linea' : ''));   // #2052: con el catálogo de dibujos de línea (indice.json «_estilo»), fondo integrado y sin bandas
      /* #2069: sin dibujo propio, el cuerpo v3 con su zona encendida (no el muñeco gris de grupo-*.svg, que era del estilo viejo) */
      var zg = im && im.tipo === 'grupo' ? E.musculo(e.grupo_muscular) : null;
      if (zg) { var nz = {}; nz[zg] = 3; f.className += ' t-cuerpo'; f.innerHTML = cuerpoSvg(E.DETRAS[zg] ? 'b' : 'f', nz); return f }
      if (im) im.src.forEach(function (u, k) { var i = h('img', 'ent-foto ent-foto-' + im.tipo); i.setAttribute('src', u); i.setAttribute('alt', k ? '' : (e.nombre || 'Ejercicio')); i.setAttribute('decoding', 'async'); if (!grande) i.setAttribute('loading', 'lazy'); f.appendChild(i) });
      return f;
    }
    function pideFirma(lista) {
      if (!sb || !sb.storage) return;
      var t = Date.now(), visto = {}, faltan = lista.filter(function (e) { var ok = e && E.rutasFoto(e) && !pidiendo[e.foto] && !visto[e.foto] && !E.firmadas(fotos, e, t); if (ok) visto[e.foto] = 1; return ok });
      for (var i = 0; i < faltan.length; i += 100) (function (l) {
        var rutas = []; l.forEach(function (e) { pidiendo[e.foto] = 1; rutas = rutas.concat(E.rutasFoto(e)) });   // una vez por montaje: sin sesión o sin red no se reintenta en bucle
        Promise.resolve(sb.storage.from('ejercicios').createSignedUrls(rutas, E.FIRMA_S)).then(function (x) {
          var u = !x || x.error || !x.data ? [] : x.data.map(function (q) { return q && q.signedUrl }), ahora = Date.now(), alguna = false;
          l.forEach(function (e, k) { var par = u.slice(2 * k, 2 * k + 2); fotos = E.guardaFirma(fotos, e.foto, par.length === 2 && par[0] && par[1] ? par : null, ahora); alguna = alguna || !!E.firmadas(fotos, e, ahora) });
          ponLS('lios-ent-fotos', fotos); if (alguna) dibuja();
        }).catch(function () {});
      })(faltan.slice(i, i + 100));
    }

    /* ---------- pintar ---------- */
    function dibuja() {
      var ec = R.querySelector ? R.querySelector('.e-cuerpo') : null, sy = ec ? ec.scrollTop : 0;
      R.innerHTML = ''; firmar = []; tReloj = tResto = null; refrescaHoja = null; kcPuesto = false; previos = abiertos; abiertos = {}; celdas = {}; pilDisco = null;
      semFuera.forEach(function (n) { if (n.parentNode && n.parentNode !== R) n.parentNode.removeChild(n) }); semFuera = [];   // hoja y aviso de «mi semana» viven en <body>
      var defs = h('span', 'k-defs'); defs.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs><pattern id="k-poco" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#242424"/><rect width="2.4" height="10" fill="#FF7A1A"/></pattern><pattern id="k-bien" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#242424"/><rect width="5" height="8" fill="#FF7A1A"/></pattern></defs></svg>'; R.appendChild(defs);
      var guarda = h('div', 'k-guarda'); guarda.hidden = true;
      if (pk) dibujaPicker(); else if (ed) dibujaEditor(); else { cabecera(); ({ hoy: vHoy, progreso: vProgreso, catalogo: vCatalogo })[vista]() }
      if (kc && !kcPuesto) { guarda.appendChild(kc); R.appendChild(guarda) }
      if (plan && sesion) entrenoV();
      if (finV && plan) finVista();
      if (K && K.sesion) K.sesion(!!(plan && (sesion || finV)));
      ec = R.querySelector ? R.querySelector('.e-cuerpo') : null; if (ec && recien == null) ec.scrollTop = sy;
      pideFirma(firmar);
    }
    function cabecera() {
      var r0 = rutinaHoy(), ante = plan ? (plan.rutina_id ? 'día de ' + minus(plan.nombre) : 'entreno libre') : r0 ? 'día de ' + minus(r0.nombre) : E.esDescanso(datos.rutinas, new Date()) ? 'día de descanso' : 'tu entrenador';
      var seg = h('div', 'seg'); seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Vista de Kai');
      [['hoy', 'hoy'], ['progreso', 'progreso'], ['catalogo', 'ejercicios']].forEach(function (v) { var b = boton('', v[1], function () { vista = v[0]; dibuja(); arriba() }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', vista === v[0] ? 'true' : 'false'); seg.appendChild(b) });
      R.appendChild(h('div', 'k-top', null, [logo(), h('span', 'k-canal', null, [h('i', 'pip'), h('span', 'mono', 'ch2 · kai')])]));   // cabecera de canal, como en la maqueta v3
      R.appendChild(h('header', 'k-cab', null, [h('div', 'k-t', null, [matrizT('kai'), h('p', 'mono ante', ante)]), seg]));
      if (pendientes || aviso) R.appendChild(h('p', 'k-red', aviso || (pendientes + (pendientes === 1 ? ' cambio sin subir' : ' cambios sin subir') + ' · se suben solos con red')));
    }
    var tit = function (t, s) { return h('div', 'tit', null, [h('h2', null, t), s != null ? h('span', null, s) : null]) };

    /* hoy: plan del mes, entreno de hoy, consejo, semana y tus rutinas */
    /* hoy (#2069, diseño v3): Kai habla con su aro de series, la sesión de hoy con su tecla, «esta semana» como secuenciador, el plan del mes y tus rutinas */
    function vHoy() {
      var ahora = new Date(), hoy = E.hoyISO(ahora), dp = E.diasPlan(datos.rutinas), s = ent.estado();
      var hechos = {}; datos.sesiones.forEach(function (x) { if (x && x.fecha) hechos[x.fecha] = 1 }); if (s) hechos[s.fecha] = 1;
      R.appendChild(tarjetaHoy(ahora, hoy));
      miSemana(ahora, hoy, hechos, dp);   // #2047: una sola tira de 7 días; #2069: secuenciador de pasos
      if (dp.length) {
        var dset = {}; dp.forEach(function (x) { dset[x.dia] = 1 });
        var ult = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0).getDate(), pts = h('div', 'puntos'), M = 0, n = 0;
        for (var k = 1; k <= ult; k++) { var f = new Date(ahora.getFullYear(), ahora.getMonth(), k), i = E.hoyISO(f); if (hechos[i]) n++; if (!dset[f.getDay()]) continue; M++; pts.appendChild(h('i', hechos[i] ? 'si' : i === hoy ? 'hoy' : '')) }
        pts.setAttribute('role', 'img'); pts.setAttribute('aria-label', n + ' de ' + M + ' entrenos este mes');
        R.appendChild(h('section', 'plan', null, [tit('tu plan', MESES[ahora.getMonth()]), h('div', 'plan-f', null, [led('plan-n', String(n), String(M), n + ' de ' + M + ' entrenos'), pts]), h('p', 's', dp.length + ' días por semana · un punto por día de entreno')]));
      }
      R.appendChild(tit('tus rutinas', null));
      var l = h('ul', 'lista k-ruts');
      pesas().forEach(function (x) {
        var ds = (x.dias || []).slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7) }).map(function (q) { return DC[q] }).join(' · '), n = itemsDe(x.id).length;
        var b = boton('fila', null, function () { abreEditor(x) }, 'Editar ' + x.nombre);
        b.appendChild(chipLetra(x)); b.appendChild(h('span', 'eje-t', null, [h('span', 't', x.nombre), h('span', 's', (ds || 'sin día') + ' · ' + n + (n === 1 ? ' ejercicio' : ' ejercicios'))])); b.appendChild(ico('lapiz', 'tenue'));
        l.appendChild(h('li', null, null, [b]));
      });
      if (!pesas().length) l.appendChild(h('li', 'vacio', 'Aún no tienes rutinas: crea una o entrena libre.'));
      R.appendChild(l);
      R.appendChild(h('div', 'k-dos', null, [teclaIco(pesas().length ? '' : 'prin', 'mas', 'nueva rutina', function () { abreEditor(null) }), teclaIco('', 'play', 'entreno libre', libre)]));
    }
    /* «mi semana» (#2047) como secuenciador (#2069): 7 pasos lunes a domingo; cada paso es un pad con la letra de su rutina en LED,
       correr o descanso, y un piloto que se enciende si ese día entrenaste. Tocar un pad abre la hoja con sus rutinas, correr y descanso.
       Se guarda al momento (copia local + cola: sin red espera y sube sola) y HOY se repinta. «deshacer» vuelve atrás el último cambio. */
    /* filas de canal del secuenciador (#2070, fase 2 del diseño v3): un pad por día. Hábitos (verde): lleno = todos, medio = alguno;
       agenda (amarillo): lo que cae ese día (recordatorios y apuntes con hora, por window.LiosApp de app.js); sueño (cian): lleno ≥ 7 h, medio menos.
       Solo lectura: tocar una fila abre su pestaña. Los días que no han llegado van en contorno si hay algo programado. */
    function canales(caja, lunes, hoy) {
      var A = W.LiosApp; if (!A) return;
      var hb = {}; try { hb = JSON.parse(localStorage.getItem('lios-habitos')) || {} } catch (e) {}
      var lh = Array.isArray(hb.lista) ? hb.lista.map(function (x) { return x.id }) : [], su = A.sueno();
      var fila = function (cls, nom, ir, f) {
        var b = boton('secu-c ' + cls, null, function () { A.ve(ir) }, null), pads = h('span', 'pads'), et = [];
        for (var i = 0; i < 7; i++) { var d = new Date(lunes); d.setDate(lunes.getDate() + i); var k = E.hoyISO(d), r = f(d, k, k > hoy); pads.appendChild(h('i', 'pad' + (r.c ? ' ' + r.c : '') + (k === hoy ? ' hoy' : ''))); et.push(DC[(i + 1) % 7] + ' ' + r.t) }
        b.setAttribute('aria-label', nom + ': ' + et.join(', ') + '. Abrir ' + nom);
        b.appendChild(h('span', 'mono', nom)); b.appendChild(pads); caja.appendChild(b);
      };
      if (lh.length) fila('c-hab', 'hábitos', 'habitos', function (d, k, fut) { var n = fut ? 0 : ((hb.hechos || {})[k] || []).filter(function (x) { return lh.indexOf(x) >= 0 }).length; return { c: n >= lh.length ? 'on' : n ? 'on m' : '', t: fut ? 'aún no' : n + ' de ' + lh.length } });
      fila('c-age', 'agenda', 'agenda', function (d, k, fut) { var n = A.dia(d).filter(function (x) { return x.k === 'rec' || x.k === 'cal' }).length; return { c: n ? (fut || k === hoy ? 'prog' : 'on') : '', t: n ? n + (n === 1 ? ' cosa' : ' cosas') : 'nada' } });
      fila('c-sal', 'sueño', 'salud', function (d, k, fut) { var x = su[k]; return { c: x == null || fut ? '' : x >= 7 ? 'on' : 'on m', t: x == null || fut ? 'sin dato' : String(x).replace('.', ',') + ' h' } });
    }
    function miSemana(ahora, hoy, hechos, dp) {
      var sem = E.semana(datos.rutinas), sin = typeof navigator !== 'undefined' && navigator.onLine === false;
      var lunes = new Date(ahora); lunes.setDate(ahora.getDate() - ((ahora.getDay() + 6) % 7));
      var hechas = dp.filter(function (x) { var f = new Date(lunes); f.setDate(lunes.getDate() + ((x.dia + 6) % 7)); return hechos[E.hoyISO(f)] }).length;
      var caja = h('section', 'secu'), usadas = [];
      caja.appendChild(tit('esta semana', dp.length ? hechas + ' de ' + dp.length : null));
      var fila = h('div', 'msem'); fila.setAttribute('role', 'group'); fila.setAttribute('aria-label', 'Qué toca cada día');
      sem.forEach(function (x) {
        var f = new Date(lunes); f.setDate(lunes.getDate() + ((x.dia + 6) % 7)); var i = E.hoyISO(f), ya = !!hechos[i], esHoy = i === hoy, antes = i < hoy;
        var corto = x.tipo === 'rutina' ? minus(x.rutina.nombre).split(/[\s,]+/)[0] : x.tipo === 'correr' ? 'correr' : x.tipo === 'turno' ? 'turno' : 'descanso';
        var nuevo = semRecien && semRecien.dia === x.dia && Date.now() - semRecien.t < 500;
        var b = boton('md md-' + x.tipo + (esHoy ? ' hoy' : '') + (ya ? ' ya' : '') + (antes ? ' antes' : '') + (nuevo ? ' recien' : ''), null, function () { semH = { dia: x.dia }; dibuja() },
          DIAS[x.dia] + ': ' + (x.tipo === 'rutina' ? minus(x.rutina.nombre) : x.tipo === 'turno' ? 'por turnos' : x.tipo) + (ya ? ', hecho' : esHoy ? ', hoy' : '') + '. Cambiar');
        if (x.tipo === 'rutina' && usadas.indexOf(x.rutina) < 0) usadas.push(x.rutina);
        b.appendChild(h('span', 'md-d', DC[x.dia]));
        b.appendChild(x.tipo === 'rutina' ? led('md-i md-l', letraDe(x.rutina)) : ico(x.tipo === 'correr' ? 'correr' : x.tipo === 'descanso' ? 'luna' : 'pesa', 'md-i'));
        b.appendChild(h('span', 'md-n sr', corto)); b.appendChild(h('i', 'md-p'));   // el nombre lo lleva la leyenda (en un pad de 40 px no cabe sin cortarse)
        if (nuevo) estilo(b, 'animation-delay', -(Date.now() - semRecien.t) + 'ms');   // un repintado (al subir) no repite el salto
        fila.appendChild(b);
      });
      caja.appendChild(fila);
      canales(caja, lunes, hoy);   // #2070: hábitos, agenda y sueño, una fila por canal en su color
      var ley = h('div', 'secu-ley');
      usadas.sort(function (a, b) { return letraDe(a).localeCompare(letraDe(b)) }).forEach(function (r) { ley.appendChild(h('span', null, null, [chipLetra(r), h('span', 't', minus(r.nombre))])) });
      if (sem.some(function (x) { return x.tipo === 'correr' })) ley.appendChild(h('span', null, null, [ico('correr', 'ley-i'), h('span', 't', 'correr')]));
      if (sem.some(function (x) { return x.tipo === 'turno' })) ley.appendChild(h('span', null, null, [ico('pesa', 'ley-i tenue'), h('span', 't', 'por turnos')]));
      if (sem.some(function (x) { return x.tipo === 'descanso' })) ley.appendChild(h('span', null, null, [ico('luna', 'ley-i tenue'), h('span', 't', 'descanso')]));
      ley.appendChild(h('span', 'ley-ya', null, [h('i', 'md-p'), h('span', 't', 'hecho')]));
      caja.appendChild(ley);
      R.appendChild(caja);
      if (pendientes && (sin || aviso)) R.appendChild(h('p', 'msem-red', sin ? 'sin red · se sube sola al volver' : 'sin subir · inicia sesión en hoy'));
      if (semUndo) avisoDeshacer();
      if (semH) hojaSemana(sem.filter(function (x) { return x.dia === semH.dia })[0]);
    }
    /* «deshacer» flotante sobre la barra, 5 s con su cuenta atrás (en <body>, como la hoja) */
    function avisoDeshacer() {
      var u = semUndo, pasado = Date.now() - u.t, av = h('div', 'msem-aviso', null, [h('span', 'ma-t', null, [h('b', null, DIAS[u.dia]), h('span', null, ' → ' + u.txt)]), conIco('deshaz tecla', 'vuelta', 'deshacer', deshazSemana, 'Deshacer el último cambio'), h('i', 'ma-barra')]);
      av.setAttribute('data-seccion', 'entrenador'); av.setAttribute('role', 'status'); estilo(av, '--ma-pasado', -pasado + 'ms');
      semFuera.push(av); (d.body || R).appendChild(av);
    }
    function hojaSemana(x) {
      /* en <body>: la página de Kai se desliza (transform) y un `fixed` dentro no llegaría a la pantalla; data-seccion para que sus estilos apliquen */
      var ov = h('div', 'msem-capa'); semFuera.push(ov); ov.setAttribute('data-seccion', 'entrenador'); ov.appendChild(boton('velo', null, function () { semH = null; dibuja() }, 'Cerrar'));
      var hj = h('div', 'hoja', null, [h('span', 'tirador'), h('p', 'mono ante', 'mi semana · paso ' + ((x.dia + 6) % 7 + 1) + ' de 7'), h('h3', 'h-tit', DIAS[x.dia])]);
      hj.setAttribute('role', 'dialog'); hj.setAttribute('aria-label', 'Qué toca el ' + DIAS[x.dia]);
      var l = h('ul', 'lista msem-ops');
      var op = function (destino, chip, cls, t, s, on) {
        var b = boton('fila' + (on ? ' on' : ''), null, function () { eligeDia(x.dia, destino) }, t + (on ? ', elegido' : ''));
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.appendChild(h('span', 'md-c ' + cls, null, [chip])); b.appendChild(h('span', 'eje-t', null, [h('span', 't', t), s ? h('span', 's', s) : null]));
        b.appendChild(h('i', 'piloto')); l.appendChild(h('li', null, null, [b]));
      };
      pesas().forEach(function (r) {
        var ids = itemsDe(r.id).map(function (q) { return q.ejercicio_id }), zs = nombresZonas(E.zonas(ids, datos.ejercicios));
        op(r.id, chipLetra(r), 'md-rutina', minus(r.nombre), zs || (ids.length ? ids.length + (ids.length === 1 ? ' ejercicio' : ' ejercicios') : 'sin ejercicios'), x.tipo === 'rutina' && x.rutina.id === r.id);
      });
      op('correr', ico('correr'), 'md-correr', 'correr', 'sin pesas: sale de la rotación', x.tipo === 'correr');
      op('descanso', ico('luna'), 'md-descanso', 'descanso', 'recuperar', x.tipo === 'descanso');
      hj.appendChild(l); ov.appendChild(hj); (d.body || R).appendChild(ov);
      if (ov.addEventListener) ov.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { semH = null; dibuja() } });
      hj.setAttribute('tabindex', '-1'); if (hj.focus) hj.focus({ preventScroll: true });   // el foco entra en la hoja (sin marco sobre una fila)
    }
    function cambiaSemana(c, dia, undo) {
      datos.rutinas = E.aplicaSemana(datos.rutinas, c); guardaCache();
      semUndo = undo; semRecien = { dia: dia, t: Date.now() }; semH = null;
      if (undo) { undo.t = Date.now(); if (typeof setTimeout === 'function') setTimeout(function () { if (semUndo === undo) { semUndo = null; dibuja() } }, 5000) }
      if (typeof navigator !== 'undefined' && navigator.vibrate && !quieto()) navigator.vibrate(8);   // toque corto, como al acabar el descanso
      if (W.dispatchEvent && typeof CustomEvent === 'function') W.dispatchEvent(new CustomEvent('lios-semana'));   // HOY lo lee de lios-ent-cache
      dibuja();
      return E.encolaSemana(cola, null, c).then(sube);
    }
    function eligeDia(dia, destino) {
      var c = E.asignaDia(datos.rutinas, dia, destino, { uuid: uuid, conTipo: datos.conTipo === true });
      if (!c) { semH = null; dibuja(); return Promise.resolve() }
      return cambiaSemana(c, dia, { antes: c.antes, dia: dia, txt: destino === 'correr' || destino === 'descanso' ? destino : minus((datos.rutinas.filter(function (r) { return r.id === destino })[0] || {}).nombre) });
    }
    function deshazSemana() { var u = semUndo; if (!u) return Promise.resolve(); return cambiaSemana(E.deshazSemana(u.antes), u.dia, null) }
    /* tarjeta de hoy: Kai habla (cara con aro de 24 trazos = series hechas), sus datos en mono, la sesión con dibujos y pilotos de serie y la tecla principal */
    function tarjetaHoy(ahora, hoy) {
      var c = h('article', 'hoycard'), s = ent.estado(), r0 = rutinaHoy(), its = r0 ? itemsDe(r0.id) : [], dia = DIAS[ahora.getDay()];
      var heroe = function (txt, datosTxt, p, cr) {
        var av = h('span', 'kai-av', null, [cara(cr || 'sonrisa')]); estilo(av, '--p', Math.round(Math.min(1, p || 0) * 100) + '%');
        c.appendChild(h('div', 'k-hero', null, [av, h('div', 'k-dice', null, [h('p', 'dice', txt), datosTxt ? h('p', 'mono', datosTxt) : null])]));
        if (kc) { c.appendChild(h('div', 'k-consejo', null, [kc])); kcPuesto = true }   // el consejo del día (index.html, lo pinta app.js), si lo hay
      };
      var pie = function (b) { c.appendChild(h('div', 'hc-pie', null, [b])) };
      if (plan) {
        var z = E.zonas(plan.items.map(function (q) { return q.ejercicio_id }), datos.ejercicios), hs = s ? s.orden : 0, tot = 0;
        plan.items.forEach(function (q) { tot += Math.max(q.series_obj || 3, hechasDe(q.ejercicio_id).length) });
        heroe('Vas por la serie ' + Math.min(tot, hs + 1) + ' de ' + tot + '. Sigue donde lo dejaste.', hs + (hs === 1 ? ' serie hecha' : ' series hechas') + (Object.keys(z).length ? ' · ' + nombresZonas(z) : ''), tot ? hs / tot : 0);
        c.appendChild(h('div', 'hc-cab', null, [h('i', 'pip late'), h('span', 'etq', 'en marcha'), h('h3', null, minus(plan.nombre))]));
        c.appendChild(listaSesion(plan.items));
        pie(teclaIco('prin ancha', 'play', 'seguir · ' + E.mm((Date.now() - (plan.t0 || Date.now())) / 1000), function () { sesion = true; dibuja() }, 'Seguir el entreno'));
        return c;
      }
      if (r0 && E.esCorrer(r0)) {   // #2047: día de correr (sin pesas)
        c.className += ' corre';
        heroe('Hoy toca correr. Las pesas descansan.', 'hoy · ' + dia, 0);
        c.appendChild(h('div', 'hc-cab', null, [h('span', 'etq', 'hoy · ' + dia), h('h3', null, 'correr')]));
        pie(teclaIco('ancha', 'play', 'entreno libre', libre));
        return c;
      }
      if (r0 && its.length) {
        var z2 = E.zonas(its.map(function (q) { return q.ejercicio_id }), datos.ejercicios), series = its.reduce(function (a, q) { return a + (+q.series_obj || 3) }, 0), ya = datos.sesiones.some(function (x) { return x.fecha === hoy && x.rutina_id === r0.id });
        var p0 = its[0] && E.propuestaKai(datos.ultima[its[0].ejercicio_id], its[0], false), e0 = its[0] && ej(its[0].ejercicio_id);
        heroe(ya ? 'Hoy ya hiciste ' + minus(r0.nombre) + '. Si te quedan ganas, otra vuelta.' : 'Hoy ' + minus(r0.nombre) + '.' + (p0 && p0.sube ? ' ' + e0.nombre + ' +' + E.kg(E.PASO_PESO) + ' kg: vas sobrado.' : nombresZonas(z2) ? ' Toca ' + nombresZonas(z2) + '.' : ''),
          Math.max(10, Math.round(series * 2.5 / 5) * 5) + ' min · ' + its.length + (its.length === 1 ? ' ejercicio' : ' ejercicios') + ' · ' + series + ' series', ya ? 1 : 0);
        c.appendChild(h('div', 'hc-cab', null, [h('i', 'pip'), h('span', 'etq', 'sesión de hoy · ' + dia + (ya ? ' · hecho' : ''))]));
        c.appendChild(listaSesion(its));
        pie(teclaIco('prin ancha', 'play', ya ? 'otra vez' : 'empezar', function () { empiezaPlan(planDe(r0)) }, 'Empezar ' + r0.nombre));
        return c;
      }
      var sig = null; for (var k = 1; k < 7 && !sig; k++) { var f = new Date(ahora); f.setDate(ahora.getDate() + k); var r = E.rutinaDelDia(datos.rutinas, datos.sesiones, f); if (r) sig = [k === 1 ? 'mañana' : 'el ' + DIAS[f.getDay()], r] }
      c.className += ' calma';
      if (E.esDescanso(datos.rutinas, ahora)) heroe('Hoy toca recuperar.' + (sig ? ' ' + sig[0].charAt(0).toUpperCase() + sig[0].slice(1) + ', ' + minus(sig[1].nombre) + '.' : ''), 'hoy · ' + dia + ' · descanso', 0, 'serio');
      else { heroe(r0 ? 'Hoy ' + minus(r0.nombre) + ', pero aún no tiene ejercicios: añádelos en «tus rutinas».' : 'Aún no hay plan. Crea una rutina abajo o entrena libre.', 'hoy · ' + dia + ' · ' + (r0 ? minus(r0.nombre) : 'sin rutina'), 0) }
      if (pesas().length) pie(teclaIco('ancha', 'play', 'entreno libre', libre));   // #2069: sin rutinas, «entreno libre» ya está abajo junto a «nueva rutina»
      return c;
    }
    /* la sesión: dibujo en naranja, nombre, objetivo y peso de la última vez, y un piloto por serie (encendido = hecha hoy) */
    function listaSesion(items) {
      var l = h('ul', 'sesion');
      items.forEach(function (q) {
        var e = ej(q.ejercicio_id), n = Math.max(q.series_obj || 3, 1), hs = hechasDe(q.ejercicio_id).length, u = datos.ultima[q.ejercicio_id];
        var dots = h('span', 'leds'); for (var k = 0; k < Math.min(Math.max(n, hs), 8); k++) dots.appendChild(h('i', k < hs ? 'on' : ''));
        dots.setAttribute('role', 'img'); dots.setAttribute('aria-label', hs + ' de ' + n + ' series hechas');
        l.appendChild(h('li', 'ej', null, [mini(e), h('span', 'n', null, [h('b', null, e.nombre), h('span', 'mono', n + ' × ' + (q.reps_obj || 8) + (u && u.peso_kg ? ' · ' + E.kg(u.peso_kg) + ' kg' : ''))]), dots]));
      });
      return l;
    }

    /* progreso: cuerpo de los últimos 7 días, récords y constancia */
    function vProgreso() {
      var ahora = new Date(), hoy = E.hoyISO(ahora), sem = E.semanaMusculos(datos.series, datos.sesiones, datos.ejercicios, hoy), niv = {};
      Object.keys(sem).forEach(function (m) { niv[m] = E.nivel(sem[m][0]) });
      var M = P.v === 'b' ? MB : MF;
      if (!P.m || !M[P.m]) P.m = Object.keys(M).filter(function (m) { return sem[m] }).sort(function (a, b) { return sem[b][0] - sem[a][0] })[0] || (P.v === 'b' ? 'espalda' : 'pecho');
      var x = sem[P.m] || [0, 0], nv = E.nivel(x[0]);
      var mc = cuerpo('m-cuerpo', P.v, niv, { toca: 1, sel: P.m }); tocable(mc, function (m) { P.m = m; dibuja() });
      var falta = ['pecho', 'espalda', 'pierna', 'hombro'].filter(function (m) { return !sem[m] }).map(function (m) { return E.NOMBRE_M[m] });
      var esc = h('div', 'm-esc'); esc.setAttribute('role', 'img'); esc.setAttribute('aria-label', 'Nivel ' + nv + ' de 3'); [1, 2, 3].forEach(function (k) { esc.appendChild(h('i', nv >= k ? 'n' + k : '')) });
      R.appendChild(h('div', 'mapa', null, [mc, conIco('e-ico gira-b', 'gira', null, function () { P.v = P.v === 'f' ? 'b' : 'f'; P.m = ''; dibuja() }, P.v === 'f' ? 'Ver la espalda' : 'Ver de frente'),
        h('div', 'm-dato', null, [h('p', 'ante', '7 días · ' + (P.v === 'f' ? 'frente' : 'espalda')), h('p', 'h-tit', E.NOMBRE_M[P.m]), h('p', 'm-n', null, [h('b', null, String(x[0])), h('span', null, x[0] === 1 ? 'serie' : 'series')]),
          h('p', 's', x[0] ? 'en ' + x[1] + (x[1] === 1 ? ' día' : ' días') + ' · ' + ['', 'poco', 'bien', 'mucho'][nv] : 'sin tocar esta semana'), esc, h('p', 'm-ley', null, [h('span', null, 'poco'), h('span', null, 'bien'), h('span', null, 'mucho')]),
          h('p', 'm-falta', null, falta.length ? [h('b', null, 'Te falta '), h('span', null, y(falta) + ' esta semana.')] : [h('span', null, 'Esta semana has tocado lo grande.')])])]));
      var mes = hoy.slice(0, 7), ant = (function () { var f = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1); return E.hoyISO(f).slice(0, 7) })(), ses = {}, sAnt = {};
      datos.sesiones.forEach(function (q) { if (!q || !q.fecha) return; if (q.fecha.slice(0, 7) === mes) ses[q.fecha] = 1; else if (q.fecha.slice(0, 7) === ant && q.fecha.slice(8) <= hoy.slice(8)) sAnt[q.fecha] = 1 });   // mismo tramo del mes anterior
      var nE = Object.keys(ses).length, dE = nE - Object.keys(sAnt).length, rc = E.records(datos.series, datos.sesiones, hoy), dR = rc.mes - rc.antes, mAnt = MESES[(ahora.getMonth() + 11) % 12];
      var cifra = function (icn, oro, n, t, dif) { return h('div', 'cifra2', null, [ico(icn, 'ic' + (oro ? ' oro' : '')), h('p', null, null, [h('b', null, String(n)), h('span', null, t)]), h('p', 's', null, [h('em', dif < 0 ? 'baja' : '', (dif > 0 ? '+' : '') + dif), h('span', null, ' que a estas alturas de ' + mAnt)])]) };
      R.appendChild(h('div', 'dos', null, [cifra('pesa', false, nE, nE === 1 ? 'entreno' : 'entrenos', dE), cifra('copa', true, rc.mes, rc.mes === 1 ? 'récord' : 'récords', dR)]));
      R.appendChild(tit('récords', rc.mes + ' este mes'));
      var l = h('ul', 'lista prs');
      rc.lista.slice(0, 5).forEach(function (r) { var e = ej(r.ejercicio_id), dias = Math.round((new Date(hoy) - new Date(r.fecha)) / 864e5);
        l.appendChild(h('li', 'fila', null, [foto(e, 'red'), h('span', 'tt', null, [h('b', null, e.nombre), h('span', 's', null, [ico('copa'), h('span', null, (r.peso_kg ? E.kg(r.peso_kg) + ' kg × ' : '× ') + r.reps + ' · ' + cuando(r.fecha, ahora))])]), dias <= 3 ? h('span', 'nuevo', 'nuevo') : null])) });
      if (!rc.lista.length) l.appendChild(h('li', 'vacio', 'Aún sin récords: llegan cuando superas una previa.'));
      R.appendChild(l);
      var cs = E.constancia(datos.sesiones.concat(ent.estado() ? [{ fecha: ent.estado().fecha }] : []), hoy), dp = E.diasPlan(datos.rutinas);
      R.appendChild(tit('constancia', cs.n + ' de 91 días'));
      var cm = h('div', 'c-mes', null, [h('span')]); cs.meses.forEach(function (m, k) { cm.appendChild(h('span', null, k === 0 || m !== cs.meses[k - 1] ? MESES[m].slice(0, 3) : '')) });
      var red = h('div', 'c-red', null, [h('div', 'c-dias', null, ['L', '', 'X', '', 'V', '', 'D'].map(function (t) { return h('span', null, t) }))]);
      cs.cols.forEach(function (c) { red.appendChild(h('div', null, null, c.map(function (v) { return h('i', v) }))) });
      red.setAttribute('role', 'img'); red.setAttribute('aria-label', cs.n + ' días entrenados en 13 semanas');
      R.appendChild(h('div', 'calor', null, [cm, red, h('p', 'c-pie', null, [h('b', null, E.kg(Math.round(cs.n / 13 * 10) / 10) + ' entrenos por semana'), h('span', null, ' de media en 3 meses.' + (dp.length ? ' Tu plan pide ' + dp.length + '.' : ''))])]));
    }
    function cuando(f, ahora) {
      var dd = Math.round((new Date(E.hoyISO(ahora)) - new Date(f)) / 864e5), x = new Date(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10));
      return dd <= 0 ? 'hoy' : dd === 1 ? 'ayer' : dd < 7 ? 'el ' + DIAS[x.getDay()] : DC[x.getDay()] + ' ' + x.getDate() + ' ' + MESES[x.getMonth()].slice(0, 3);
    }

    /* ejercicios: buscador y el cuerpo como filtro por grupo muscular */
    function vCatalogo() {
      var lista = h('ul', 'lista ejes'), info = h('div', 'elegido'), cuerpos = h('div', 'cuerpos'), mas = h('div', 'k-mas');
      var busca = campo('', cat.texto, 'Buscar ejercicio', function (v) { cat.texto = v; cat.n = 40; pinta() }, 'search');
      R.appendChild(h('label', 'busca', null, [ico('lupa'), busca]));
      R.appendChild(h('div', 'musculos', null, [cuerpos, info])); R.appendChild(lista); R.appendChild(mas);
      R.appendChild(h('p', 'credito', 'Dibujos: Everkinetic y wger.de · CC BY-SA · fotos: free-exercise-db'));
      tocable(cuerpos, function (m) { cat.filtro = cat.filtro === m ? '' : m; cat.n = 40; pinta() });
      function pinta() {
        firmar = [];
        cuerpos.innerHTML = cuerpoSvg('f', {}, { toca: 1, sel: cat.filtro }) + cuerpoSvg('b', {}, { toca: 1, sel: cat.filtro }) + '<p>frente</p><p>espalda</p>';
        var l = E.filtraEjercicios(datos.ejercicios, cat.texto).filter(function (e) { return !cat.filtro || E.musculo(e.grupo_muscular) === cat.filtro });
        info.innerHTML = ''; info.appendChild(h('p', 'ante', cat.filtro ? 'músculo elegido' : 'toca el cuerpo')); info.appendChild(h('p', 'h-tit', cat.filtro ? E.NOMBRE_M[cat.filtro] : 'todos'));
        info.appendChild(h('p', 's', l.length + (l.length === 1 ? ' ejercicio' : ' ejercicios'))); if (cat.filtro) info.appendChild(boton('plana', 'ver todos', function () { cat.filtro = ''; pinta() }));
        lista.innerHTML = '';
        l.slice(0, cat.n).forEach(function (e) {
          lista.appendChild(h('li', 'fila', null, [foto(e, 'red'), h('span', 'eje-t', null, [h('span', 't', e.nombre), h('span', 's', [minus(e.grupo_muscular), minus(e.equipo)].filter(Boolean).join(' · '))]),
            conIco('paso', 'mas', null, function () { anadeEj(e.id) }, (plan ? 'Añadir ' : 'Entrenar ') + e.nombre)]));
        });
        if (!l.length) lista.appendChild(h('li', 'vacio', null, [h('b', null, cat.texto ? 'Nada con «' + cat.texto + '».' : 'Aún no hay ejercicios de ' + E.NOMBRE_M[cat.filtro] + '.'), h('br'), h('span', null, 'Prueba otra palabra, otro músculo o «ver todos».')]));
        mas.innerHTML = ''; if (l.length > cat.n) mas.appendChild(boton('plana ancha', 'ver ' + Math.min(40, l.length - cat.n) + ' más', function () { cat.n += 40; pinta() }));
        pideFirma(firmar);
      }
      pinta();
    }
    function anadeEj(id) {
      if (!plan) { empiezaPlan({ rutina_id: null, nombre: 'Entreno libre', items: [{ ejercicio_id: id, series_obj: 3, reps_obj: 8 }] }); return }
      var k = plan.items.map(function (i) { return i.ejercicio_id }).indexOf(id);
      if (k < 0) { plan.items.push({ ejercicio_id: id, series_obj: 3, reps_obj: 8 }); k = plan.items.length - 1 }
      plan.ej = k; guardaPlan(); sesion = true; dibuja();
    }

    /* ---------- entreno a pantalla entera ---------- */
    function empiezaPlan(p) { plan = p; plan.ej = 0; plan.borr = {}; plan.t0 = Date.now(); guardaPlan(); sesion = true; finV = false; hoja = null; fin = 0; verDibujo = false; dibuja(); arranca() }
    var prevs = function () { var s = ent.estado(); return E.previas(datos.series, datos.sesiones, s && s.id) };
    /* filas de la tabla de un ítem: hechas (de la sesión) y pendientes (borrador o lo que propone Kai) */
    function filas(it, pv) {
      var id = it.ejercicio_id, hs = hechasDe(id), n = Math.max(it.series_obj || 3, hs.length), pend = (plan.borr && plan.borr[id]) || [];
      var u = hs.length ? hs[hs.length - 1] : datos.ultima[id] || (pv.length ? pv[pv.length - 1] : null), p = E.propuestaKai(u, it, hs.length > 0), r = [];
      for (var k = 0; k < n; k++) {
        if (k < hs.length) r.push({ hecha: true, id: hs[k].id, peso_kg: +hs[k].peso_kg || 0, reps: +hs[k].reps || 0, previa: pv[k] || null, pr: E.supera(hs[k], pv[k]) });
        else { var b = pend[k - hs.length] || {}; r.push({ hecha: false, j: k - hs.length, peso_kg: b.peso_kg != null ? b.peso_kg : p.peso_kg, reps: b.reps != null ? b.reps : p.reps, previa: pv[k] || null }) }
      }
      return { filas: r, hechas: hs.length, prop: p };
    }
    var prevTxt = function (p) { return p ? (p.peso_kg ? E.kg(p.peso_kg) + ' × ' : '× ') + p.reps : '–' };
    /* entreno en vivo (#2069, diseño v3): cabecera con reloj LED, nombre y ⇄, una tecla-paso por serie (previa o lo hecho; tocarla la registra o, la última, la deshace),
       el dibujo de Everkinetic en el naranja de Kai con su crédito, Kai con la previa, kilos y repes en LED con − y + a los lados y «Serie hecha». */
    var minimiza = function () { sesion = false; hoja = null; dibuja() };
    var kgLed = function (e, p) { return p || !corporal(e) ? E.kg(p) : '–' };
    var repLed = function (r) { return String(r).length < 2 ? '0' + r : String(r) };
    var golpe = function (n, dy) { if (n && n.animate && !quieto()) n.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.34,1.42,.5,1)' }) };
    var refrescaHoja = null;
    /* + y − (en el mando o en la hoja de ajuste) solo cambian los números: ni el entreno ni la hoja se vuelven a montar (#2052, LiOS-FOTOS) */
    function ajustaSerie(it, f, c) {
      var id = it.ejercicio_id, e = ej(id); plan.borr = plan.borr || {}; var b = plan.borr[id] = plan.borr[id] || []; b[f.j] = Object.assign({ peso_kg: f.peso_kg, reps: f.reps }, b[f.j] || {}, c); guardaPlan(); Object.assign(f, c);
      var x = celdas[f.j], arriba1 = (c.peso_kg != null ? c.peso_kg : c.reps) > (c.peso_kg != null ? x && x.kg : x && x.re) ? -5 : 5;
      if (x) { ponLed(x.ck, kgLed(e, f.peso_kg)); ponLed(x.cr, repLed(f.reps), null, f.reps + ' repeticiones'); golpe(c.peso_kg != null ? x.ck : x.cr, arriba1); x.kg = f.peso_kg; x.re = f.reps }
      if (pilDisco && pilDisco.j === f.j && pilDisco.txt) pilDisco.txt.textContent = txtDiscos(f.peso_kg);
      if (refrescaHoja) refrescaHoja();
    }
    function entrenoV() {
      var s = ent.estado(), its = plan.items, i = Math.max(0, Math.min(plan.ej || 0, its.length - 1)), it = its[i], pv = prevs();
      var total = 0, hechas = s ? s.orden : 0; its.forEach(function (q) { total += Math.max(q.series_obj || 3, hechasDe(q.ejercicio_id).length) });
      var ov = entra(h('section', 'entreno'), 'entreno'); ov.setAttribute('aria-label', 'Entreno en curso');
      tReloj = led('e-t', E.mm((Date.now() - (plan.t0 || Date.now())) / 1000), null, 'Tiempo de entreno');
      var pos = boton('e-pos', null, function () { hoja = { tipo: 'lista' }; dibuja() }, 'Ejercicios de hoy: ' + (it ? i + 1 : 0) + ' de ' + its.length);
      pos.appendChild(h('span', 'mono', (it ? i + 1 : 0) + ' de ' + its.length)); pos.appendChild(ico('lista'));
      ov.appendChild(h('div', 'k-top', null, [logo(), h('span', 'k-canal', null, [h('i', 'pip'), h('span', 'mono', 'ch2 · kai · en vivo')])]));
      ov.appendChild(h('header', 'e-cab', null, [teclaIco('e-ico', 'abajo', null, minimiza, 'Minimizar el entreno'), pos, tReloj, tecla('e-fin', 'terminar', function () { hoja = null; finV = true; dibuja() })]));
      var pr = h('div', 'e-prog'), bi = h('i'); pr.appendChild(bi); estilo(bi, '--p', (total ? hechas / total * 100 : 0).toFixed(1) + '%');
      pr.setAttribute('role', 'progressbar'); pr.setAttribute('aria-label', 'Series hechas'); pr.setAttribute('aria-valuemin', '0'); pr.setAttribute('aria-valuemax', String(total)); pr.setAttribute('aria-valuenow', String(hechas)); ov.appendChild(pr);
      var cu = h('div', 'e-cuerpo'); ov.appendChild(cu);
      if (!it) { cu.appendChild(h('p', 'vacio', 'Este entreno aún no tiene ejercicios. Elige uno del catálogo.')); cu.appendChild(teclaIco('prin ancha', 'mas', 'añadir ejercicio', function () { sesion = false; vista = 'catalogo'; dibuja() })); R.appendChild(ov); return }
      var e = ej(it.ejercicio_id), F = filas(it, pv[it.ejercicio_id] || []), conFoto = !!E.firmadas(fotos, e, Date.now());
      var toca = F.filas.filter(function (f) { return !f.hecha })[0], alts = E.alternativasDe(datos.alternativas, it.orig || it.ejercicio_id, datos.ejercicios.length ? datos.ejercicios : null).filter(function (a) { return a !== it.ejercicio_id });
      var conCopa = F.filas.some(function (f) { return f.pr });
      var nom = h('div', 'e-nombre', null, [h('h3', null, e.nombre)]);
      if (!F.hechas && (alts.length || it.orig)) { var bc = teclaIco('e-ico e-alt', 'cambia', null, function () { hoja = { tipo: 'cambia' }; dibuja() }, 'Cambiar ' + e.nombre + ' por otro (máquina ocupada)'); bc.appendChild(h('span', 'e-alt-n', String(alts.length + (it.orig ? 1 : 0)))); bc.appendChild(sr(alts.length + (alts.length === 1 ? ' alternativa' : ' alternativas'))); nom.appendChild(bc) }
      cu.appendChild(nom);
      cu.appendChild(h('p', 'e-sub', null, [h('span', 'mono', [minus(e.grupo_muscular), minus(e.equipo)].filter(Boolean).join(' · ')), h('span', 'mono k' + (F.prop.sube ? ' sube-kg' : ''), F.hechas ? (F.hechas >= F.filas.length ? 'series hechas' : 'sigue igual') : F.prop.sube ? 'sube ' + E.kg(E.PASO_PESO) + ' kg' : F.prop.peso_kg ? 'repite ' + E.kg(F.prop.peso_kg) + ' kg' : 'primera vez: elige el peso')]));
      /* una tecla por serie: hecha (su peso × repes; la última se deshace), la que toca (contorno) y las que faltan (con su previa) */
      var ultima = s && s.ultimas && s.ultimas.length ? s.ultimas[s.ultimas.length - 1].id : null;
      var pasos = h('div', 'pasos'); pasos.setAttribute('role', 'group'); pasos.setAttribute('aria-label', 'Series de ' + e.nombre);
      F.filas.forEach(function (f, k) {
        var et = f.hecha ? (f.id === ultima ? 'Deshacer la serie ' + (k + 1) : 'Serie ' + (k + 1) + ' hecha: ' + prevTxt(f)) : 'Registrar serie ' + (k + 1);
        var b = boton('paso' + (f.hecha ? ' hecha' : f === toca ? ' toca' : '') + (recien === f.id && f.id ? ' recien' : ''), null, function () { if (f.hecha) { if (f.id === ultima) deshace() } else registra(it, f) }, et);
        if (f.hecha && f.id !== ultima) b.setAttribute('aria-disabled', 'true');
        var marca = h('i', 'p-pip');
        if (f.pr) { marca = h('span', 'p-copa'); marca.setAttribute('role', 'img'); marca.setAttribute('aria-label', 'Serie ' + (k + 1) + ', récord: supera la previa'); marca.innerHTML = '<svg class="i"><use href="#i-copa"/></svg>' }
        b.appendChild(h('span', 'p-cab', null, [h('span', 'p-num', String(k + 1)), f.hecha && f.id === ultima ? ico('vuelta', 'p-undo') : null, marca]));
        b.appendChild(h('span', 'p-v', null, f.hecha ? [h('span', null, prevTxt(f))] : [sr('previa '), h('span', null, prevTxt(f.previa))]));
        pasos.appendChild(b);
      });
      cu.appendChild(pasos);
      var im = E.imagenDe(e, indice, fotos, Date.now()), linea = !!im && (im.tipo === 'wger' || (im.tipo === 'foto' && !!indice && indice._estilo === 'linea'));
      var esc = h('div', 'escena' + (linea ? ' linea' : ''), null, [foto(e, 'grande', true)]);
      if (conFoto && !(indice && indice._estilo === 'linea')) { var bf = teclaIco('e-ico suelta', 'foto', null, function () { verDibujo = !verDibujo; dibuja() }, verDibujo ? 'Ver la foto' : 'Ver el dibujo'); bf.setAttribute('aria-pressed', verDibujo ? 'false' : 'true'); esc.appendChild(bf) }
      var pf = toca ? toca.previa : null;
      esc.appendChild(h('div', 'previo', null, [cara(caraDe(conCopa ? { mejorQuePrevia: true } : {})), h('span', 'mono', pf ? 'anterior ' + prevTxt(pf) : toca ? F.prop.txt : 'todas hechas')]));
      if (linea) esc.appendChild(h('span', 'cred', 'Everkinetic · CC BY-SA'));
      cu.appendChild(esc);
      if (toca) {
        var f = toca, k = F.filas.indexOf(f), aj = function () { hoja = { tipo: 'ajuste', j: f.j }; dibuja() }, cam = function (c) { ajustaSerie(it, f, c) };
        var vk = led('m-v', kgLed(e, f.peso_kg)), vr = led('m-v', repLed(f.reps), null, f.reps + ' repeticiones');
        celdas[f.j] = { ck: vk, cr: vr, kg: f.peso_kg, re: f.reps };
        var ck = boton('cel', null, aj, 'Kilos de la serie ' + (k + 1)); ck.appendChild(vk);
        var cr = boton('cel', null, aj, 'Repeticiones de la serie ' + (k + 1)); cr.appendChild(vr);
        var cKg = h('div', 'm-centro', null, [ck, h('span', 'mono', 'kg')]);
        if (E.esBarra(e)) { pilDisco = boton('m-discos', null, aj, 'Discos por lado: ver y ajustar'); pilDisco.appendChild(ico('disco')); pilDisco.appendChild(pilDisco.txt = h('span', null, txtDiscos(f.peso_kg))); pilDisco.j = f.j; cKg.appendChild(pilDisco) }
        cu.appendChild(h('div', 'mando', null, [tecla('m-t', '−', function () { cam({ peso_kg: E.ajusta(f.peso_kg, -E.PASO_PESO, 0, 1000) }) }, 'Quitar 2,5 kg'), cKg, tecla('m-t', '+', function () { cam({ peso_kg: E.ajusta(f.peso_kg, E.PASO_PESO, 0, 1000) }) }, 'Sumar 2,5 kg')]));
        cu.appendChild(h('div', 'mando', null, [tecla('m-t', '−', function () { cam({ reps: E.ajusta(f.reps, -1, 0, 500) }) }, 'Una repe menos'), h('div', 'm-centro', null, [cr, h('span', 'mono', 'repes')]), tecla('m-t', '+', function () { cam({ reps: E.ajusta(f.reps, 1, 0, 500) }) }, 'Una repe más')]));
        var bh = tecla('prin ancha e-hecha', null, function () { registra(it, f) }, 'Registrar serie ' + (k + 1)); bh.appendChild(h('span', null, 'serie hecha')); cu.appendChild(bh);
      } else {
        var nx = its[i + 1];
        var bs = tecla('prin ancha e-hecha', null, nx ? function () { plan.ej = i + 1; guardaPlan(); verDibujo = false; dibuja() } : function () { hoja = null; finV = true; dibuja() }, nx ? 'Siguiente ejercicio: ' + ej(nx.ejercicio_id).nombre : 'Terminar el entreno');
        bs.appendChild(h('span', null, nx ? 'siguiente: ' + minus(ej(nx.ejercicio_id).nombre) : 'terminar el entreno')); cu.appendChild(bs);
      }
      cu.appendChild(h('div', 'e-mas', null, [teclaIco('', 'mas', 'añadir serie', function () { it.series_obj = F.filas.length + 1; guardaPlan(); dibuja() }), teclaIco('', 'lista', 'ejercicios', function () { hoja = { tipo: 'lista' }; dibuja() }, 'Ver los ejercicios de hoy')]));
      if (fin) ov.appendChild(vistaResto(it, F));
      if (hoja && hoja.tipo === 'ajuste') hojaAjuste(ov, it, e, F, pv[it.ejercicio_id] || []);
      if (hoja && hoja.tipo === 'cambia') hojaCambia(ov, i, it, e, alts);
      if (hoja && hoja.tipo === 'lista') hojaLista(ov, i);
      R.appendChild(ov); recien = null;
      if (fin && tResto) { tResto.ag = ov.querySelector ? ov.querySelector('.aguja') : null; tResto.arco = ov.querySelector ? ov.querySelector('.m-arco') : null; aguja(0) }
    }
    /* ---------- descanso: medidor analógico (ventana de VU, aguja con muelle que sigue al tiempo real), LED grande, −15/+15 s y saltar ---------- */
    var MCX = 170, MCY = 260, MR = 210, MA0 = -42, MA1 = 42, agA = null, agV = 0, agT = 0, agRaf = 0;
    var escala = function () { return Math.max(60, Math.ceil(desc / 15) * 15) };
    var angulo = function (r, max) { return MA0 + (Math.max(0, Math.min(max, r)) / max) * (MA1 - MA0) };
    var pto = function (a, rr) { return [(MCX + rr * Math.sin(a * Math.PI / 180)).toFixed(1), (MCY - rr * Math.cos(a * Math.PI / 180)).toFixed(1)] };
    function medidorSvg(max) {
      var paso = max <= 90 ? 5 : 10, mayor = max <= 90 ? 15 : 30, s = '<svg viewBox="0 0 340 212" aria-hidden="true"><g class="esc">';
      for (var v = 0; v <= max; v += paso) {
        var a = angulo(v, max), m = v % mayor === 0, p1 = pto(a, MR - (m ? 26 : 16)), p2 = pto(a, MR);
        s += '<line class="' + (m ? 'm' : '') + (v <= 10 ? ' r' : '') + '" x1="' + p1[0] + '" y1="' + p1[1] + '" x2="' + p2[0] + '" y2="' + p2[1] + '"/>';
        if (m) { var t = pto(a, MR + 16); s += '<text x="' + t[0] + '" y="' + (+t[1] + 4).toFixed(1) + '">' + v + '</text>' }
      }
      var p0 = pto(MA0, MR - 36), p9 = pto(MA1, MR - 36), arco = 'M' + p0[0] + ' ' + p0[1] + 'A' + (MR - 36) + ' ' + (MR - 36) + ' 0 0 1 ' + p9[0] + ' ' + p9[1];
      return s + '</g><path class="m-base" d="' + arco + '"/><path class="m-arco" d="' + arco + '" pathLength="100"/><text class="m-seg" x="170" y="186">segundos</text>' +
        '<g class="aguja"><line x1="170" y1="260" x2="170" y2="' + (MCY - MR + 52) + '"/><line class="punta" x1="170" y1="' + (MCY - MR + 52) + '" x2="170" y2="' + (MCY - MR + 6) + '"/></g></svg>';
    }
    function aguja(now) {
      agRaf = 0; if (!tResto || !tResto.ag || !fin) return;
      var rest = Math.max(0, (fin - Date.now()) / 1000), obj = angulo(rest, tResto.max);
      if (agA == null || quieto() || !now) { if (agA == null || quieto()) { agA = obj; agV = 0 } }
      else { var dt = Math.min(.05, (now - (agT || now)) / 1000) || .016; agV += (170 * (obj - agA) - 11 * agV) * dt; agA += agV * dt }
      agT = now || 0;
      estilo(tResto.ag, 'transform', 'rotate(' + agA.toFixed(2) + 'deg)');
      if (tResto.arco && tResto.arco.setAttribute) tResto.arco.setAttribute('stroke-dasharray', (Math.min(rest, tResto.max) / tResto.max * 100).toFixed(2) + ' 100');
      if (!quieto() && typeof requestAnimationFrame === 'function' && tResto.ag.isConnected !== false) agRaf = requestAnimationFrame(aguja);
    }
    function vistaResto(it, F) {
      var q = E.restante(fin, Date.now()), sig = F.filas.filter(function (f) { return !f.hecha })[0], k = plan.items.indexOf(it), nx = plan.items[k + 1];
      var med = h('div', 'medidor'), mk = h('span', 'mkai', null, [cara(q <= 10 ? 'sorpresa' : 'sonrisa')]); med.innerHTML = medidorSvg(escala()); med.appendChild(mk);
      var n = led('r-n', E.mm(q)), cuenta = h('div', 'cuenta' + (q <= 10 && q > 0 ? ' final' : ''), null, [n]);
      var dur = tecla('r-dur', null, function () { var l = E.DESCANSOS, v = l[(l.indexOf(desc) + 1) % l.length]; desc = v; ponLS('lios-ent-desc', v); finIni = Date.now(); fin = finIni + v * 1000; tResto.max = escala(); med.innerHTML = medidorSvg(tResto.max); med.appendChild(mk); if (med.querySelector) { tResto.ag = med.querySelector('.aguja'); tResto.arco = med.querySelector('.m-arco') } dur.txt.textContent = desc + ' s'; dur.setAttribute('aria-label', 'Descanso de ' + desc + ' s: cambiar'); pintaResto(); if (!agRaf) aguja(0) }, 'Descanso de ' + desc + ' s: cambiar');
      dur.appendChild(ico('crono')); dur.appendChild(dur.txt = h('span', null, desc + ' s'));
      var sigTxt = sig ? 'serie ' + (F.filas.indexOf(sig) + 1) + ' · ' + (sig.peso_kg ? E.kg(sig.peso_kg) + ' kg × ' : '× ') + sig.reps : nx ? minus(ej(nx.ejercicio_id).nombre) : 'terminar';
      tResto = { n: n, max: escala(), ag: null, arco: null, cuenta: cuenta, mk: mk, q: q };
      var rs = entra(h('section', 'resto', null, [
        h('div', 'k-top', null, [logo(), h('span', 'k-canal', null, [h('i', 'pip'), h('span', 'mono', 'ch2 · kai · descanso')])]),
        h('header', 'e-cab', null, [teclaIco('e-ico', 'abajo', null, minimiza, 'Minimizar el entreno'), h('span', 'mono r-tit', 'descanso'), dur]),
        med, cuenta, h('p', 'sig', null, [h('span', null, sig || nx ? 'descansa · luego, ' : 'último descanso · luego, '), h('b', null, sigTxt)]),
        h('div', 'botonera', null, [tecla('', '−15 s', function () { fin = Math.max(Date.now(), fin - 15000); pintaResto() }, 'Quitar 15 segundos'), tecla('', '+15 s', function () { fin += 15000; pintaResto() }, 'Sumar 15 segundos')]),
        (function () { var b = tecla('prin ancha', null, function () { finResto() }, 'Saltar el descanso'); b.appendChild(h('span', null, sig ? 'listo, siguiente serie' : 'listo')); return b })(),
        (function () { var l = h('span', 'leds'); F.filas.forEach(function (f) { l.appendChild(h('i', f.hecha ? 'on' : '')) }); l.setAttribute('role', 'img'); l.setAttribute('aria-label', F.filas.filter(function (f) { return f.hecha }).length + ' de ' + F.filas.length + ' series hechas'); return h('p', 'r-ej', null, [h('span', 't', ej(it.ejercicio_id).nombre), l]) })()]), 'resto');   // #2069: el ejercicio y sus series, abajo
      rs.setAttribute('aria-label', 'Descanso');
      return rs;
    }
    function velo(ov) { ov.appendChild(entra(boton('velo', null, function () { hoja = null; dibuja() }, 'Cerrar'), 'velo')) }
    var txtDiscos = function (p) { var ds = E.discos(p); return (ds.length ? ds.map(E.kg).join(' + ') : 'barra sola') + (ds.length ? ' por lado' : '') };
    /* #2052: el descanso (+15 s, −15 s, cambiar la duración) solo cambia sus números: cuenta, Kai y la aguja (que sigue sola) */
    function pintaResto() {
      if (!tResto) return; var q = E.restante(fin, Date.now()); ponLed(tResto.n, E.mm(q));
      var fn = q <= 10 && q > 0; if (tResto.cuenta.classList) tResto.cuenta.classList.toggle('final', fn);
      var c = fn ? 'sorpresa' : 'sonrisa', im = tResto.mk.hijos ? tResto.mk.hijos[0] : tResto.mk.firstChild;
      if (im && im.getAttribute && !(im.getAttribute('src') || '').match('cara-' + c)) { tResto.mk.innerHTML = ''; tResto.mk.appendChild(cara(c)); golpe(tResto.mk, -6) }
      if (q !== tResto.q && q <= 3 && q > 0 && typeof navigator !== 'undefined' && navigator.vibrate && !quieto()) navigator.vibrate(30);
      tResto.q = q;
    }
    function hojaAjuste(ov, it, e, F, pv) {
      var f = F.filas.filter(function (x) { return !x.hecha && x.j === hoja.j })[0]; if (!f) { hoja = null; return }
      var k = F.filas.indexOf(f), pon = function (c) { ajustaSerie(it, f, c) };   // #2052: solo cambian los números, el panel no se vuelve a montar
      velo(ov);
      var hj = entra(h('div', 'hoja', null, [h('span', 'tirador'), h('div', 'h-cab', null, [foto(e, 'red'), h('div', null, null, [h('p', 'h-nom', e.nombre), h('p', 'mono ante', 'serie ' + (k + 1) + ' de ' + F.filas.length + ' · previa ' + prevTxt(f.previa))])])]), 'ajuste-' + f.j);   // #2052: el nombre grande ya está arriba; aquí, miniatura y nombre pequeño
      hj.setAttribute('role', 'dialog'); hj.setAttribute('aria-label', 'Ajustar la serie ' + (k + 1));
      var ld = null, dn = null, antes = [];
      /* discos: los que ya estaban no se mueven; solo entra (o sale) el que cambia */
      var pintaDiscos = function () {
        var ds = E.discos(f.peso_kg), igual = 0; while (igual < ds.length && igual < antes.length && ds[igual] === antes[igual]) igual++;
        ld.innerHTML = ''; ld.appendChild(h('i', 'eje')); ld.appendChild(h('i', 'tope'));
        ds.forEach(function (p, n) { var x = h('i', 'disco dk' + String(p).replace('.', '-') + (n < igual && ld.puesto ? ' ya' : '')); estilo(x, '--n', String(n - (ld.puesto ? igual : 0))); ld.appendChild(x) }); ld.appendChild(h('i', 'punta'));
        dn.innerHTML = ''; if (ds.length) ds.forEach(function (p) { dn.appendChild(h('span', 'dk' + String(p).replace('.', '-'), E.kg(p))) }); else dn.textContent = f.peso_kg >= 20 ? 'sin discos' : 'menos que la barra';
        antes = ds; ld.puesto = true;
      };
      if (E.esBarra(e)) {
        ld = h('div', 'lado'); ld.setAttribute('aria-hidden', 'true'); dn = h('p', 'd-n'); pintaDiscos();
        hj.appendChild(h('div', 'discos', null, [ld, h('div', 'd-t', null, [h('p', 'mono ante', 'por lado'), dn, h('p', 's', 'barra de 20 kg')])]));
      }
      var cuenta = function (val, uni, menos, mas, fm, fM, et) { var v = led('m-v', val, null, et); return { v: v, n: h('div', 'mando', null, [teclaIco('m-t', 'menos', null, fm, menos), h('div', 'm-centro', null, [v, h('span', 'mono', uni)]), teclaIco('m-t', 'mas', null, fM, mas)]) } };
      var pasosH = h('div', 'pasos-h'), cKg = null, cRe;
      if (!corporal(e) || f.peso_kg) { cKg = cuenta(E.kg(f.peso_kg), 'kg', 'Quitar 2,5 kilos', 'Añadir 2,5 kilos', function () { pon({ peso_kg: E.ajusta(f.peso_kg, -E.PASO_PESO, 0, 1000) }) }, function () { pon({ peso_kg: E.ajusta(f.peso_kg, E.PASO_PESO, 0, 1000) }) }); pasosH.appendChild(cKg.n) }
      cRe = cuenta(repLed(f.reps), 'repes', 'Una repetición menos', 'Una repetición más', function () { pon({ reps: E.ajusta(f.reps, -1, 0, 500) }) }, function () { pon({ reps: E.ajusta(f.reps, 1, 0, 500) }) }, f.reps + ' repeticiones'); pasosH.appendChild(cRe.n);
      hj.appendChild(pasosH);
      var txtHecha = function () { return 'hecha · ' + (f.peso_kg ? E.kg(f.peso_kg) + ' × ' : '') + f.reps };
      var bH = conIco('tecla prin ancha', 'ok', txtHecha(), function () { hoja = null; refrescaHoja = null; registra(it, f) }, 'Registrar la serie ' + (k + 1));
      hj.appendChild(bH);
      /* #2052: + y − cambian el texto de los números (hoja, mando de detrás y píldora de discos) sin repintar */
      refrescaHoja = function () {
        if (cKg) ponLed(cKg.v, E.kg(f.peso_kg)); ponLed(cRe.v, repLed(f.reps), null, f.reps + ' repeticiones'); bH.txt.textContent = txtHecha();
        if (ld) pintaDiscos();
      };
      ov.appendChild(hj);
    }
    function hojaCambia(ov, i, it, e, alts) {
      velo(ov);
      var hj = entra(h('div', 'hoja', null, [h('span', 'tirador'), h('p', 'mono ante', '⇄ máquina ocupada'), h('h3', 'h-tit', 'cambiar ' + minus(e.nombre)), h('p', 's', 'Solo para este entreno, si la máquina está ocupada. Tu rutina no cambia.')]), 'cambia');
      hj.setAttribute('role', 'dialog'); hj.setAttribute('aria-label', 'Cambiar de ejercicio');
      var l = h('ul', 'lista ejes'), elige = function (a) { E.cambia(plan, i, a); guardaPlan(); hoja = null; verDibujo = false; dibuja() };
      var fila = function (x, s) { var b = boton('fila', null, function () { elige(x.id) }, 'Cambiar por ' + x.nombre); b.appendChild(mini(x)); b.appendChild(h('span', 'eje-t', null, [h('span', 't', x.nombre), h('span', 's', s)])); b.appendChild(ico('cambia', 'tenue')); l.appendChild(h('li', null, null, [b])) };
      if (it.orig) fila(ej(it.orig), 'volver al de tu rutina');
      alts.forEach(function (a) { var x = ej(a); fila(x, [minus(x.grupo_muscular), minus(x.equipo)].filter(Boolean).join(' · ')) });
      if (!alts.length && !it.orig) l.appendChild(h('li', 'vacio', 'Este ejercicio aún no tiene alternativas.'));
      hj.appendChild(l); ov.appendChild(hj);
    }
    /* «2 de 5»: la lista de ejercicios de hoy (antes, el carrusel) para saltar a otro o añadir uno */
    function hojaLista(ov, i) {
      velo(ov);
      var hj = entra(h('div', 'hoja', null, [h('span', 'tirador'), h('p', 'mono ante', minus(plan.nombre)), h('h3', 'h-tit', 'ejercicios de hoy')]), 'lista');
      hj.setAttribute('role', 'dialog'); hj.setAttribute('aria-label', 'Ejercicios de hoy');
      var l = h('ul', 'lista ejes');
      plan.items.forEach(function (q, k) {
        var e = ej(q.ejercicio_id), hs = hechasDe(q.ejercicio_id).length, n = q.series_obj || 3, ok = hs >= n;
        var b = boton('fila' + (k === i ? ' on' : '') + (ok ? ' hecho' : ''), null, function () { plan.ej = k; guardaPlan(); verDibujo = false; hoja = null; dibuja() }, e.nombre + (ok ? ', hecho' : '') + (k === i ? ', ahora' : ''));
        b.appendChild(mini(e)); b.appendChild(h('span', 'eje-t', null, [h('span', 't', e.nombre), h('span', 's', hs + ' de ' + n + ' series' + (k === i ? ' · ahora' : ''))])); b.appendChild(ok ? ico('ok', 'ok') : h('i', 'piloto'));
        l.appendChild(h('li', null, null, [b]));
      });
      hj.appendChild(l);
      hj.appendChild(teclaIco('ancha', 'mas', 'añadir ejercicio', function () { sesion = false; hoja = null; vista = 'catalogo'; dibuja() }, 'Añadir un ejercicio'));
      ov.appendChild(hj);
    }
    function registra(it, f) {
      var id = it.ejercicio_id, kgv = f.peso_kg, rp = f.reps;
      ent.empieza(plan.rutina_id).then(function () { return ent.serie(id, kgv, rp) }).then(function (x) {
        var s = ent.estado();
        datos.ultima[id] = { peso_kg: kgv, reps: rp };
        datos.series.push({ id: x.id, sesion_id: x.sesion_id, ejercicio_id: id, orden: x.orden, peso_kg: kgv, reps: rp, creado: new Date().toISOString() });
        if (!datos.sesiones.some(function (q) { return q.id === s.id })) datos.sesiones.unshift({ id: s.id, rutina_id: s.rutina_id, fecha: s.fecha });
        guardaCache();
        if (plan.borr && plan.borr[id] && f.j != null) { plan.borr[id].splice(f.j, 1); guardaPlan() }
        recien = x.id; descansa(); sube(); dibuja();
      });
    }
    function deshace() {
      ent.deshace().then(function (u) {
        if (!u) return; fin = 0; datos.series = datos.series.filter(function (q) { return q.id !== u.id }); guardaCache(); sube(); dibuja();
      });
    }
    function descansa() { finIni = Date.now(); fin = finIni + desc * 1000; agA = MA0; agV = 0; arranca() }   // la aguja sale de 0 y salta a su sitio con el muelle
    function finResto() {
      fin = 0; var it = plan && plan.items[plan.ej || 0];
      if (it && hechasDe(it.ejercicio_id).length >= (it.series_obj || 3) && plan.items[(plan.ej || 0) + 1]) { plan.ej = (plan.ej || 0) + 1; guardaPlan(); verDibujo = false }
      dibuja();
    }
    /* reloj: tiempo de entreno y descanso por hora de fin (sigue bien si la pestaña duerme); solo cambia los textos, no repinta */
    function arranca() {
      if (reloj || typeof setInterval === 'undefined') return;
      reloj = setInterval(function () {
        if (!plan) { clearInterval(reloj); reloj = 0; return }
        if (tReloj) ponLed(tReloj, E.mm((Date.now() - (plan.t0 || Date.now())) / 1000), null, 'Tiempo de entreno');
        if (fin) {
          var q = E.restante(fin, Date.now());
          if (q <= 0) { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([200, 100, 200]); finResto() }
          else if (tResto) { pintaResto(); if (!agRaf) aguja(0) }
        }
      }, 500);
    }
    /* resumen al terminar: el cuerpo con lo trabajado, series, kilos, ejercicios y el récord */
    function finVista() {
      var s = ent.estado(), ul = (s && s.ultimas) || [], ids = [], pv = prevs(), vol = 0, rec = null;
      ul.forEach(function (u) { if (ids.indexOf(u.ejercicio_id) < 0) ids.push(u.ejercicio_id); vol += (+u.peso_kg || 0) * (+u.reps || 0) });
      ids.forEach(function (id) { var hs = hechasDe(id), p = pv[id] || []; hs.forEach(function (x, k) { if (!rec && E.supera(x, p[k])) rec = { e: ej(id), s: x, p: p[k] } }) });
      var z = E.zonas(ids, datos.ejercicios), ahora = new Date(), mins = Math.max(1, Math.round((Date.now() - (plan.t0 || Date.now())) / 60000));
      var hechos = plan.items.filter(function (q) { return hechasDe(q.ejercicio_id).length >= (q.series_obj || 3) }).length;
      var ov = h('section', 'entreno fin'); ov.setAttribute('aria-label', 'Entreno terminado');
      ov.appendChild(h('div', 'k-top', null, [logo(), h('span', 'k-canal', null, [h('i', 'pip'), h('span', 'mono', 'ch2 · kai · resumen')])]));
      ov.appendChild(h('header', 'f-cab', null, [h('p', 'mono ante', DC[ahora.getDay()] + ' ' + ahora.getDate() + ' ' + MESES[ahora.getMonth()].slice(0, 3) + ' · ' + mins + ' min'), h('h2', 'f-tit', minus(plan.nombre) + ' hecho')]));
      ov.appendChild(h('div', 'f-cuerpos', null, [h('figure', null, null, [cuerpo('', 'f', z), h('figcaption', null, 'frente')]), h('figure', null, null, [cuerpo('', 'b', z), h('figcaption', null, 'espalda')])]));
      var dato = function (v, t) { return h('div', null, null, [h('dd', null, null, [v]), h('dt', 'mono', t)]) }, kgs = Math.round(vol / 10) * 10;   // #2069: cifras en LED
      ov.appendChild(h('dl', 'f-datos', null, [dato(led('f-v', String(ul.length)), 'series'), dato(led('f-v', String(kgs), null, String(kgs).replace(/\B(?=(\d{3})+$)/g, '.') + ' kilos'), 'kilos movidos'), dato(led('f-v', String(hechos), String(plan.items.length), hechos + ' de ' + plan.items.length), 'ejercicios')]));
      var fl = h('ul', 'f-lista'); ids.forEach(function (id) { var e = ej(id); fl.appendChild(h('li', null, null, [mini(e), h('span', 'tt', null, [h('b', null, e.nombre), h('span', null, E.seriesDe(s, id).join(' · '))])])) }); if (ids.length) ov.appendChild(fl);   // #2069: lo que hiciste, ejercicio a ejercicio
      if (rec) ov.appendChild(h('div', 'f-pr', null, [ico('copa', 'copa'), h('span', 'tt', null, [h('b', null, 'Récord en ' + minus(rec.e.nombre)), h('span', 's', (rec.s.peso_kg ? E.kg(rec.s.peso_kg) + ' kg × ' : '× ') + rec.s.reps + ' · antes, ' + prevTxt(rec.p))]), cara(caraDe({ mejorQuePrevia: true }))]));
      var pie = h('div', 'f-pie', null, [conIco('tecla prin ancha', 'ok', 'guardar entreno', termina)]);
      if (!plan.rutina_id && plan.items.length) pie.appendChild(tecla('', 'guardar como rutina', function () { var its = plan.items.slice(); termina(); abreEditor(null, its) }));
      pie.appendChild(tecla('', 'seguir entrenando', function () { finV = false; dibuja() }));
      ov.appendChild(pie); R.appendChild(ov);
    }
    function termina() {
      var s = ent.estado(); finV = false; sesion = false; fin = 0; hoja = null;
      (s ? ent.termina() : Promise.resolve()).then(function () { plan = null; ponLS('lios-ent-plan', null); clearInterval(reloj); reloj = 0; vista = 'progreso'; sube(); dibuja(); arriba() });
    }

    /* ---------- red ---------- */
    function sube() {
      if (!api || (typeof navigator !== 'undefined' && navigator.onLine === false)) return cola.todos().then(function (t) { pendientes = t.length; dibuja() });
      return sb.auth.getSession().then(function (r) {
        if (!r.data.session) { aviso = 'Inicia sesión en hoy para subir.'; return cola.todos().then(function (t) { return t.length }) }
        aviso = ''; return E.subir(cola, api);
      }).then(function (n) { pendientes = n; dibuja() }, function () { return cola.todos().then(function (t) { pendientes = t.length; dibuja() }) });
    }
    /* Solo se pisa la copia local con la del servidor si no hay nada sin subir (si no, se perdería una rutina o serie recién creada).
       Columnas nuevas (foto #1905, dias): si aún no existen, se piden sin ellas. */
    function carga() {
      if (!sb || pendientes) return;
      var tipoOk = false, q = function (t, s) { return sb.from(t).select(s) }, o = function (p, b) { return p.then(function (x) { return x.error && b ? b() : x }) };
      var ejs = function (c) { return q('ejercicios', c).eq('activo', true).limit(1000) }, rts = function (c) { return q('rutinas', c).eq('activa', true) };
      Promise.all([o(ejs('id,nombre,grupo_muscular,equipo,propio,foto'), function () { return ejs('id,nombre,grupo_muscular,equipo,propio') }), o(rts('id,nombre,creado,dias,tipo').then(function (x) { tipoOk = !x.error; return x }), function () { return o(rts('id,nombre,creado,dias'), function () { return rts('id,nombre,creado') }) }),
        q('rutina_ejercicios', 'rutina_id,ejercicio_id,orden,series_obj,reps_obj'), q('sesiones', 'id,rutina_id,fecha').order('fecha', { ascending: false }).limit(400),
        q('series', 'id,sesion_id,ejercicio_id,orden,peso_kg,reps,creado').order('creado', { ascending: false }).limit(1500), o(q('ejercicio_alternativas', 'ejercicio_id,alternativa_id,orden'), function () { return Promise.resolve({ data: [] }) })]).then(function (r) {
        if (r.slice(0, 5).some(function (x) { return x.error })) return;
        cola.todos().then(function (t) {
          if (t.length) return;
          var ult = {}; r[4].data.forEach(function (s) { if (!ult[s.ejercicio_id]) ult[s.ejercicio_id] = { peso_kg: s.peso_kg, reps: s.reps } });
          datos = { ejercicios: r[0].data, rutinas: r[1].data, items: r[2].data, sesiones: r[3].data, series: r[4].data.slice().reverse(), alternativas: r[5].data || [], ultima: ult, conTipo: tipoOk }; guardaCache(); dibuja();
        });
      }).catch(function () {});
    }

    /* ---------- entreno libre y editor de rutinas (#1809): elegir del catálogo, crear ejercicio propio ---------- */
    function libre() { abrePicker({ inicial: [], etiqueta: 'Empezar', cancela: function () { dibuja() }, ok: function (ids) {
      empiezaPlan({ rutina_id: null, nombre: 'Entreno libre', items: ids.map(function (id) { return { ejercicio_id: id, series_obj: 3, reps_obj: 8 } }) }) } }) }
    function cabV(titulo, atras) {
      R.appendChild(h('div', 'k-top', null, [logo(), h('span', 'k-canal', null, [h('i', 'pip'), h('span', 'mono', 'ch2 · kai · ' + minus(titulo))])]));
      var cab = h('div', 'ent-cab');
      if (atras) cab.appendChild(teclaIco('ent-atras', 'atras', null, atras, 'Volver'));
      cab.appendChild(h('h2', 'ent-tit', titulo));
      var sinRed = typeof navigator !== 'undefined' && navigator.onLine === false;
      cab.appendChild(h('span', 'ent-chapa mono' + (pendientes ? ' pend' : sinRed ? ' pend' : ''), null, [h('i', 'pip'), h('span', null, pendientes ? pendientes + ' sin subir' : sinRed ? 'sin red' : 'al día')]));
      R.appendChild(cab);
      if (aviso) R.appendChild(h('p', 'ent-aviso', aviso));
    }
    function chips(valores, actual, etiqueta, f, cls) {
      var c = h('div', 'ent-chips' + (cls ? ' ' + cls : ''));
      valores.forEach(function (v) { var b = boton('tecla ent-chip' + (v === actual ? ' on' : ''), etiqueta(v), function () { f(v) }); b.setAttribute('aria-pressed', v === actual ? 'true' : 'false'); c.appendChild(b) });
      return c;
    }
    function abrePicker(o) { pk = { sel: o.inicial.slice(), texto: '', grupo: '', crear: false, msg: '', ok: o.ok, cancela: o.cancela, etiqueta: o.etiqueta, nuevoG: '' }; dibuja(); arriba() }
    function dibujaPicker() {
      if (pk.crear) { cabV('Ejercicio propio', function () { pk.crear = false; dibuja() }); R.appendChild(formEjercicio()); if (pk.msg) R.appendChild(h('p', 'ent-aviso', pk.msg)); return }
      cabV('Ejercicios', function () { var c = pk.cancela; pk = null; c() });
      var zona = h('div', 'ent-zona');
      var buscador = campo('ent-busca', pk.texto, 'Buscar ejercicio', function (v) { pk.texto = v; pintaLista() }, 'search');
      var gr = h('div'), lista = h('ul', 'ent-lista');
      function pintaLista() {
        gr.innerHTML = ''; gr.appendChild(chips([''].concat(E.grupos(datos.ejercicios)), pk.grupo, function (v) { return v || 'Todos' }, function (v) { pk.grupo = v; pintaLista() }, 'ent-grupos'));
        lista.innerHTML = '';
        var r = E.filtraEjercicios(datos.ejercicios, pk.texto, pk.grupo);
        if (!r.length) lista.appendChild(h('li', 'ent-vacio', 'Nada con ese nombre. Puedes crearlo abajo.'));
        r.slice(0, 80).forEach(function (e) {
          var on = pk.sel.indexOf(e.id) >= 0, b = boton('ent-fila' + (on ? ' sel' : ''), null, function () { var i = pk.sel.indexOf(e.id); if (i >= 0) pk.sel.splice(i, 1); else pk.sel.push(e.id); pintaLista(); pintaPie() }, e.nombre);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.appendChild(mini(e)); b.appendChild(h('span', 'eje-t', null, [h('span', 't ent-nom', e.nombre), h('span', 's ent-prog', [minus(e.grupo_muscular), e.propio ? 'propio' : ''].filter(Boolean).join(' · '))])); b.appendChild(h('i', 'piloto')); lista.appendChild(h('li', null, null, [b]));
        });
      }
      var pie = h('div', 'ent-pie');
      function pintaPie() {
        pie.innerHTML = '';
        pie.appendChild(conIco('tecla ent-sec', 'mas', 'propio', function () { pk.crear = true; pk.nuevoN = pk.texto; pk.msg = ''; dibuja() }, '+ Crear ejercicio propio'));
        pie.appendChild(boton('tecla prin ent-reg', pk.etiqueta + ' (' + pk.sel.length + ')', function () { if (!pk.sel.length) { pk.msg = 'Elige al menos un ejercicio.'; dibuja(); return } var ok = pk.ok, ids = pk.sel.slice(); pk = null; ok(ids) }));
        if (pk.msg) pie.appendChild(h('p', 'ent-aviso', pk.msg));
      }
      zona.appendChild(buscador); zona.appendChild(gr); zona.appendChild(lista); R.appendChild(zona); R.appendChild(pie);
      pintaLista(); pintaPie();
    }
    function formEjercicio() {
      var f = h('section', 'ent-form'), nom = pk.nuevoN || '', eq = pk.nuevoE || '';
      f.appendChild(h('p', 'ent-musc', 'Ejercicio propio'));
      f.appendChild(campo('ent-in', nom, 'Nombre', function (v) { pk.nuevoN = v }));
      f.appendChild(h('p', 'ent-musc ent-rot', 'Grupo muscular'));
      f.appendChild(chips(E.grupos(datos.ejercicios), pk.nuevoG, String, function (v) { pk.nuevoG = v; dibuja() }, 'ent-grupos'));
      f.appendChild(campo('ent-in', eq, 'Equipo (opcional)', function (v) { pk.nuevoE = v }));
      f.appendChild(h('div', 'ent-acc', null, [boton('tecla ent-sec', 'Cancelar', function () { pk.crear = false; dibuja() }), boton('tecla prin ent-reg', 'Crear y añadir', creaEjercicio)]));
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
    function abreEditor(r, items) {
      ed = { id: r ? r.id : null, nombre: r ? r.nombre : '', creado: r && r.creado, dias: (r && r.dias || []).map(Number), msg: '', items: (r ? itemsDe(r.id) : items || []).map(function (i) { return { ejercicio_id: i.ejercicio_id, series_obj: i.series_obj || 3, reps_obj: i.reps_obj || 8 } }) };
      dibuja(); arriba();
    }
    /* ---------- editor de rutinas (#2069): una pieza de hardware ----------
       El nombre va en una pantalla; los días son 7 teclas con piloto; cada ejercicio es un módulo con su número en LED, el dibujo,
       el nombre entero (hasta dos líneas, nunca cortado), dos steppers en LED (series y repes) y, en el riel de la izquierda, ↑ y ↓.
       × quita el módulo y deja «deshacer» 5 s. + y − y los días solo cambian su cifra o su piloto: el editor no se vuelve a montar. */
    var dos = function (n) { return n < 10 ? '0' + n : String(n) };
    function dibujaEditor() {
      cabV(ed.id ? 'Editar rutina' : 'Nueva rutina', function () { ed = null; dibuja() });
      R.appendChild(h('label', 'ed-pantalla', null, [h('span', 'mono', 'nombre'), campo('ent-in', ed.nombre, 'Nombre de la rutina', function (v) { ed.nombre = v })]));
      /* días (#1941), lunes primero; sin ninguno, va por turnos */
      var tDias = h('span', 'mono ent-dias-t'), nDias = h('span', 'mono ed-n');
      var pintaDias = function () { var n = ed.dias.length; tDias.textContent = n ? 'días de entreno' : 'días de entreno · sin días, va por turnos'; nDias.textContent = n ? n + (n === 1 ? ' día' : ' días') : '' };
      pintaDias();
      R.appendChild(h('div', 'ed-lbl', null, [h('i', 'pip'), tDias, nDias]));
      R.appendChild(h('div', 'ent-dias', null, [1, 2, 3, 4, 5, 6, 0].map(function (x) {
        var b = boton('tecla ent-dia' + (ed.dias.indexOf(x) >= 0 ? ' on' : ''), 'DLMXJVS'[x], function () {
          var on = ed.dias.indexOf(x) >= 0; ed.dias = on ? ed.dias.filter(function (y) { return y !== x }) : ed.dias.concat([x]);
          b.className = 'tecla ent-dia' + (on ? '' : ' on'); b.setAttribute('aria-pressed', on ? 'false' : 'true'); pintaDias();
        }, 'Entrena el ' + DIAS[x]);
        b.setAttribute('aria-pressed', ed.dias.indexOf(x) >= 0 ? 'true' : 'false'); b.appendChild(h('i', 'piloto')); return b;
      })));
      var its = ed.items;
      R.appendChild(h('div', 'ed-lbl', null, [h('i', 'pip'), h('span', 'mono', 'ejercicios'), h('span', 'mono ed-n', its.length ? its.length + (its.length === 1 ? ' módulo' : ' módulos') : '')]));
      var lista = h('ol', 'ed-mods');
      if (!its.length) R.appendChild(h('p', 'ent-vacio', 'Sin ejercicios todavía. Añádelos del catálogo: cada uno será un módulo con sus series y repeticiones.'));
      its.forEach(function (it, k) { lista.appendChild(modulo(it, k)) });
      R.appendChild(lista);
      R.appendChild(conIco('ed-anade', 'mas', 'añadir ejercicios', function () {
        var e0 = ed; ed = null;
        abrePicker({ inicial: its.map(function (i) { return i.ejercicio_id }), etiqueta: 'Hecho', cancela: function () { ed = e0; dibuja() }, ok: function (ids) {
          ed = e0; ed.items = ids.map(function (id) { return its.filter(function (i) { return i.ejercicio_id === id })[0] || { ejercicio_id: id, series_obj: 3, reps_obj: 8 } }); dibuja() } }) }, 'Añadir ejercicios del catálogo'));
      if (ed.msg) { var m = h('p', 'ent-aviso', ed.msg); m.setAttribute('role', 'alert'); R.appendChild(m) }
      var pie = h('div', 'ed-pie');   // pegado abajo, sobre la barra: «deshacer» (si acabas de quitar uno), guardar y archivar
      if (ed.quitado) {
        var q = ed.quitado, av = h('div', 'ed-deshaz', null, [h('span', 'ma-t', null, [h('b', null, 'quitado '), h('span', null, ej(q.it.ejercicio_id).nombre)]), conIco('tecla', 'vuelta', 'deshacer', function () { its.splice(Math.min(q.k, its.length), 0, q.it); ed.quitado = null; ed.movido = { k: q.k, dir: 'vuelve', t: Date.now() }; dibuja() }, 'Deshacer: volver a poner ' + ej(q.it.ejercicio_id).nombre)]);
        av.setAttribute('role', 'status'); pie.appendChild(av);
      }
      var acc = h('div', 'ed-acc', null, [tecla('prin ancha', 'Guardar rutina', guardaEditor)]);
      if (ed.id) acc.appendChild(tecla('ed-arch', 'Archivar rutina', function () {
        var id = ed.id; E.archivaRutina(cola, null, id).then(function () { datos.rutinas = datos.rutinas.filter(function (x) { return x.id !== id }); guardaCache(); ed = null; sube(); dibuja() }) }));
      pie.appendChild(acc); R.appendChild(pie);
    }
    function modulo(it, k) {
      var its = ed.items, e = ej(it.ejercicio_id), mv = ed.movido && ed.movido.k === k && Date.now() - ed.movido.t < 500 ? ed.movido.dir : '';
      var li = h('li', 'ed-mod' + (mv ? ' ' + mv : ''));
      var mueve = function (dx) { var t = its[k + dx]; if (!t) return; its[k + dx] = it; its[k] = t; ed.quitado = null; ed.movido = { k: k + dx, dir: dx < 0 ? 'sube' : 'baja', t: Date.now() }; dibuja() };
      var sb = teclaIco('ed-mv', 'flecha', null, function () { mueve(-1) }, 'Subir ' + e.nombre), bj = teclaIco('ed-mv baja', 'flecha', null, function () { mueve(1) }, 'Bajar ' + e.nombre);
      if (!k) sb.setAttribute('aria-disabled', 'true'); if (k === its.length - 1) bj.setAttribute('aria-disabled', 'true');
      li.appendChild(h('div', 'ed-rail', null, [sb, led('ed-num', dos(k + 1), null, 'Ejercicio ' + (k + 1) + ' de ' + its.length), bj]));
      /* stepper: la cifra en LED entre − y +; solo cambia la cifra (y el tope apaga su tecla) */
      var stepper = function (lbl, clave, min, max, et) {
        var v = led('ed-v', dos(it[clave]), null, et(it[clave])), mn, mx;
        var paso = function (dx) {
          var nv = E.ajusta(it[clave], dx, min, max); if (nv === it[clave]) return; it[clave] = nv;
          ponLed(v, dos(nv), null, et(nv)); golpe(v, dx > 0 ? -4 : 4); topes();
        };
        var topes = function () { mn.setAttribute('aria-disabled', it[clave] <= min ? 'true' : 'false'); mx.setAttribute('aria-disabled', it[clave] >= max ? 'true' : 'false') };
        mn = teclaIco('ed-pm', 'menos', null, function () { paso(-1) }, 'Menos ' + lbl + ' en ' + e.nombre); mx = teclaIco('ed-pm', 'mas', null, function () { paso(1) }, 'Más ' + lbl + ' en ' + e.nombre); topes();
        return h('div', 'ed-st ed-' + clave, null, [h('span', 'mono', lbl), h('div', 'ed-st-c', null, [mn, v, mx])]);
      };
      li.appendChild(h('div', 'ed-cuerpo', null, [
        h('div', 'ed-mcab', null, [mini(e), h('span', 'ed-nom', null, [h('b', 'ent-nom', e.nombre), h('span', 'mono', [minus(e.grupo_muscular), minus(e.equipo)].filter(Boolean).join(' · '))]),
          teclaIco('ed-x', 'x', null, function () { ed.quitado = { it: it, k: k, t: Date.now() }; ed.movido = null; its.splice(k, 1); dibuja(); var q = ed && ed.quitado; if (typeof setTimeout === 'function') setTimeout(function () { if (ed && ed.quitado === q) { ed.quitado = null; dibuja() } }, 5000) }, 'Quitar ' + e.nombre)]),
        h('div', 'ed-sts', null, [stepper('series', 'series_obj', 1, 20, function (n) { return n + (n === 1 ? ' serie' : ' series') }), stepper('repes', 'reps_obj', 1, 200, function (n) { return n + (n === 1 ? ' repetición' : ' repeticiones') })])]));
      return li;
    }
    function guardaEditor() {
      E.guardaRutina({ cola: cola, uuid: uuid, id: ed.id, nombre: ed.nombre, items: ed.items, creado: ed.creado, dias: ed.dias }).then(function (r) {
        datos.rutinas = datos.rutinas.filter(function (x) { return x.id !== r.rutina.id }).concat([r.rutina]);
        datos.items = datos.items.filter(function (i) { return i.rutina_id !== r.rutina.id }).concat(r.items); guardaCache();
        ed = null; vista = 'hoy'; sube(); dibuja();
      }, function (e) { ed.msg = e.message; dibuja() });
    }

    /* ---------- arranque ---------- */
    if (!plan && ent.estado()) { var s0 = ent.estado(), r0 = datos.rutinas.filter(function (x) { return x.id === s0.rutina_id })[0]; plan = r0 ? planDe(r0) : { rutina_id: s0.rutina_id, nombre: 'Entreno libre', items: Object.keys(s0.hechas).map(function (id) { return { ejercicio_id: id, series_obj: 3, reps_obj: 8 } }) }; plan.t0 = s0.t0 || Date.now(); guardaPlan() }
    if (plan && !ent.estado() && plan.t0 && E.hoyISO(new Date(plan.t0)) !== E.hoyISO()) { plan = null; ponLS('lios-ent-plan', null) }   // un entreno de otro día sin series no se arrastra
    if (plan) { plan.borr = plan.borr || {}; arranca() }
    if (W.addEventListener) W.addEventListener('online', sube);
    if (W.fetch) W.fetch('ejercicios/indice.json').then(function (x) { return x.ok ? x.json() : null }).then(function (j) { if (j && typeof j === 'object') { indice = j; dibuja() } }).catch(function () {});
    /* fotogramas 0 y 1 de todas las fotos a la vez, cada 0,8 s; quietas con menos movimiento */
    if (!quieto() && typeof setInterval !== 'undefined') setInterval(function () { fase = 1 - fase; R.className = fase ? 'k-raiz f1' : 'k-raiz' }, E.FOTO_MS);
    W.LiosKaiVista = function (v) { if (v === 'entreno') { if (plan) sesion = true; else { var r = rutinaHoy(); if (r && itemsDe(r.id).length) { empiezaPlan(planDe(r)); return } } } else if (v) vista = v; dibuja() };
    if (W.LiosKaiPide) { var pide = W.LiosKaiPide; W.LiosKaiPide = null; W.LiosKaiVista(pide) } else dibuja();
    Promise.resolve(sube()).then(carga);
  }
});

var LiosEntrenador = (function () {
  var PASO_PESO = 2.5, DESCANSO = 90;
  var hoyISO = function (d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var mm = function (s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
  var kg = function (n) { return String(Math.round(n * 100) / 100).replace('.', ',') };

  function porDias(act, d) {
    if (!d) return undefined;
    var con = act.filter(function (r) { return Array.isArray(r.dias) && r.dias.length });
    if (!con.length) return undefined;
    return con.filter(function (r) { return r.dias.map(Number).indexOf(d.getDay()) >= 0 })[0] || null;
  }
  var activas = function (rutinas) { return (rutinas || []).filter(function (r) { return r.activa !== false }).sort(function (a, b) { return String(a.creado || a.nombre).localeCompare(String(b.creado || b.nombre)) }) };
  var esDescanso = function (rutinas, d) { return porDias(activas(rutinas), d) === null };
  var esCorrer = function (r) { return !!r && (r.tipo === 'correr' || (String(r.nombre || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() === 'correr')) };
  function rutinaDelDia(rutinas, sesiones, d) {
    var act = activas(rutinas);
    if (!act.length) return null;
    var pd = porDias(act, d); if (pd !== undefined) return pd;
    act = act.filter(function (r) { return !esCorrer(r) }); if (!act.length) return null;
    var ult = (sesiones || []).slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) }).filter(function (s) { return s.rutina_id })[0];
    var i = ult ? act.map(function (r) { return r.id }).indexOf(ult.rutina_id) : -1;
    return act[(i + 1) % act.length];
  }
  function propuesta(ultima, ej) { return ultima ? { peso_kg: ultima.peso_kg, reps: ultima.reps } : { peso_kg: 0, reps: (ej && ej.reps_obj) || 8 } }
  function ajusta(v, delta, min, max) { return Math.min(max, Math.max(min, Math.round((v + delta) * 100) / 100)) }
  var restante = function (fin, ahora) { return Math.max(0, Math.ceil((fin - ahora) / 1000)) };

  var norm = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() };
  var limpia = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim() };
  function filtraEjercicios(lista, texto, grupo) {
    var t = norm(texto), g = norm(grupo);
    return (lista || []).filter(function (e) { return e.activo !== false && (!g || norm(e.grupo_muscular) === g) && (!t || norm(e.nombre).indexOf(t) >= 0 || norm(e.equipo).indexOf(t) >= 0) })
      .sort(function (a, b) { return estira(a) - estira(b) || String(a.nombre).localeCompare(String(b.nombre), 'es') });
  }
  var estira = function (e) { var n = norm(e && e.nombre); return norm(e && e.equipo) === 'rodillo' || n.indexOf('estiramiento') === 0 || n.indexOf('liberacion') === 0 ? 1 : 0 };
  function grupos(lista) {
    var v = {}; (lista || []).forEach(function (e) { if (e.grupo_muscular && e.activo !== false) v[e.grupo_muscular] = 1 });
    return Object.keys(v).sort(function (a, b) { return a.localeCompare(b, 'es') });
  }
  function nuevoEjercicio(lista, nombre, grupo, equipo, uuid) {
    nombre = limpia(nombre); grupo = limpia(grupo); equipo = limpia(equipo);
    if (nombre.length < 2 || nombre.length > 120) return { error: 'Pon un nombre (2 a 120 letras).' };
    if (!grupo) return { error: 'Elige el grupo muscular.' };
    var ya = (lista || []).filter(function (e) { return e.activo !== false && norm(e.nombre) === norm(nombre) })[0];
    if (ya) return { existente: ya };
    return { fila: { id: uuid(), nombre: nombre, grupo_muscular: grupo.slice(0, 60), equipo: (equipo || 'ninguno').slice(0, 60), propio: true, activo: true } };
  }
  var DISCOS = [20, 10, 5, 2.5, 1.25];
  function discos(total) { var q = (Number(total) - 20) / 2, l = []; DISCOS.forEach(function (p) { while (q >= p - 1e-6) { l.push(p); q -= p } }); return l }
  var pasoDe = function (e) {
    var P = typeof window !== 'undefined' && window.LiosPrivado ? window.LiosPrivado.dame('entreno') : null, q = norm(e && e.equipo) + ' ' + norm(e && e.nombre);
    var x = (P && Array.isArray(P.pasos) ? P.pasos : []).filter(function (p) { return Array.isArray(p) && +p[1] > 0 && new RegExp(p[0]).test(q) })[0]; return x ? +x[1] : PASO_PESO;
  };
  var esBarra = function (e) { var q = norm(e && e.equipo); return q.indexOf('barra') >= 0 || q.indexOf('barbell') >= 0 };
  function propuestaKai(ultima, it, ya, o) {
    var obj = (it && it.reps_obj) || 8; o = o || {};
    if (!ultima) return { peso_kg: 0, reps: obj, txt: 'primera vez: elige el peso', pista: 'Primera vez: elige un peso cómodo', sube: false };
    if (ya) return { peso_kg: ultima.peso_kg, reps: ultima.reps, txt: 'sigue con ' + kg(ultima.peso_kg) + ' × ' + ultima.reps, pista: +ultima.peso_kg > 0 ? 'Sigue con ' + kg(ultima.peso_kg) + ' kg' : '', sube: false };
    var pv = (o.previas || []).filter(function (p) { return p && p.reps != null }), llega = pv.length ? pv.every(function (p) { return +p.reps >= obj }) : ultima.reps >= obj;
    var s = +o.sensacion || 0, PASO = +o.paso || PASO_PESO;
    if (ultima.peso_kg > 0 && s === 1) { var b = Math.max(0, Math.round(ultima.peso_kg * 0.9 / PASO) * PASO); return { peso_kg: b, reps: obj, txt: 'Kai propone bajar a ' + kg(b) + ' kg', pista: 'Hoy vas justo: baja a ' + kg(b) + ' kg', sube: false, baja: true } }
    if (ultima.peso_kg > 0 && llega && s === 2) return { peso_kg: ultima.peso_kg, reps: obj, txt: 'Kai propone repetir ' + kg(ultima.peso_kg) + ' kg', pista: 'Tocaba subir, pero vas cansado: mantén ' + kg(ultima.peso_kg) + ' kg', sube: false };
    var rs = pv.filter(function (p) { return p.rpe != null && +p.rpe > 0 }).map(function (p) { return +p.rpe }), rmax = rs.length ? Math.max.apply(null, rs) : 0;
    if (ultima.peso_kg > 0 && llega && rmax >= 9.5) return { peso_kg: ultima.peso_kg, reps: obj, txt: 'Kai propone repetir ' + kg(ultima.peso_kg) + ' kg', pista: 'Fue a duras penas: repite ' + kg(ultima.peso_kg) + ' kg y busca que salga limpio', sube: false };
    if (ultima.peso_kg > 0 && llega && rmax && rmax <= 7) { var n7 = ajusta(ultima.peso_kg, PASO, 0, 1000); return { peso_kg: n7, reps: obj, txt: 'Kai propone subir ' + kg(PASO) + ' kg', pista: 'Te sobró: sube a ' + kg(n7) + ' kg', sube: true } }
    if (ultima.peso_kg > 0 && llega) { var n = ajusta(ultima.peso_kg, PASO, 0, 1000); return { peso_kg: n, reps: obj, txt: 'Kai propone subir ' + kg(PASO) + ' kg', pista: 'Sube a ' + kg(n) + ' kg: llegaste a ' + obj + ' repes', sube: true } }
    return { peso_kg: ultima.peso_kg, reps: obj, txt: 'Kai propone repetir ' + kg(ultima.peso_kg) + ' kg', pista: ultima.peso_kg > 0 ? 'Repite ' + kg(ultima.peso_kg) + ' kg hasta hacer ' + obj + ' repes' : 'Busca ' + obj + ' repes', sube: false };
  }
  var COMO = [{ k: 'sobrado', t: 'sobrado', rpe: 7 }, { k: 'normal', t: 'normal', rpe: 8 }, { k: 'duras', t: 'a duras penas', rpe: 10 }];
  function pideComo(hechas, it) { var obj = (it && it.reps_obj) || 8, n = (it && it.series_obj) || 3; hechas = hechas || []; return hechas.length >= n && hechas.every(function (h) { return +h.reps >= obj }) }
  function comoDe(hechas) { var r = null; (hechas || []).forEach(function (h) { if (h.rpe != null && +h.rpe > 0) r = +h.rpe }); if (r == null) return null; return r >= 9.5 ? 'duras' : r <= 7 ? 'sobrado' : 'normal' }
  function seriesDe(est, id) { return ((est && est.ultimas) || []).filter(function (u) { return u.ejercicio_id === id }).map(function (u) { return u.peso_kg != null ? kg(u.peso_kg) + ' × ' + u.reps : '✓' }) }
  var DESCANSOS = [60, 90, 120, 180];
  var descansoValido = function (v) { return DESCANSOS.indexOf(Number(v)) >= 0 ? Number(v) : DESCANSO };

  var SEQ = 0;
  function encola(cola, ahora, tabla, op, fila, clave) {
    var f = { id: clave || fila.id, tabla: tabla, op: op, fila: fila, creado: ahora().toISOString(), n: SEQ++ };
    if (op !== 'update' || !cola.todos) return cola.pon(f);
    return cola.todos().then(function (t) {
      var ya = t.filter(function (x) { return x.op === 'update' && x.id === f.id && x.tabla === tabla })[0];
      if (ya) f.fila = { id: fila.id, cambios: Object.assign({}, ya.fila.cambios, fila.cambios) };
      return cola.pon(f);
    });
  }
  function memoria() { var m = {}; return { todos: function () { return Promise.resolve(Object.keys(m).map(function (k) { return m[k] })) }, pon: function (f) { m[f.id + '|' + f.op] = f; return Promise.resolve() }, quita: function (f) { delete m[f.id + '|' + f.op]; return Promise.resolve() } } }
  function indexedDb() {
    var bd = null;
    var abre = function () { return bd || (bd = new Promise(function (ok, no) { var r = indexedDB.open('lios-entrenador', 1); r.onupgradeneeded = function () { r.result.createObjectStore('cola', { keyPath: 'k' }) }; r.onsuccess = function () { ok(r.result) }; r.onerror = function () { no(r.error) } })) };
    var tx = function (modo, f) { return abre().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('cola', modo), q = f(t.objectStore('cola')); t.oncomplete = function () { ok(q.result) }; t.onerror = function () { no(t.error) } }) }) };
    return { todos: function () { return tx('readonly', function (s) { return s.getAll() }) }, pon: function (f) { return tx('readwrite', function (s) { return s.put(Object.assign({ k: f.id + '|' + f.op }, f)) }) }, quita: function (f) { return tx('readwrite', function (s) { return s.delete(f.id + '|' + f.op) }) } };
  }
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
  function entreno(o) {
    var ahora = o.ahora || function () { return new Date() }, uuid = o.uuid, est = o.estado || null;
    var guarda = function () { if (o.guarda) o.guarda(est) };
    var enc = function (tabla, op, fila, clave) { return encola(o.cola, ahora, tabla, op, fila, clave) };
    var deSerie = function (t, id) { return t.filter(function (f) { return f.tabla === 'series' && f.id === id }) };
    var pend = null; if (est && cierre(est, ahora())) { pend = est; est = null }
    function quitaSesion(s) {
      var ids = {}; (s.ultimas || []).forEach(function (u) { ids[u.id] = 1 });
      return o.cola.todos().then(function (t) {
        var subida = !t.some(function (f) { return f.tabla === 'sesiones' && f.id === s.id && f.op === 'insert' });
        var mias = t.filter(function (f) { return (f.tabla === 'sesiones' && f.id === s.id) || (f.tabla === 'series' && (ids[f.id] || (f.fila && f.fila.sesion_id === s.id))) });
        return Promise.all(mias.map(function (f) { return o.cola.quita(f) })).then(function () {
          if (!subida) return { descartada: true, subida: false };
          var ini = new Date(s.t0 || ahora().getTime()).toISOString();
          return encola(o.cola, ahora, 'series', 'delete', { filtro: { sesion_id: s.id } }, 'descarta-' + s.id)
            .then(function () { return enc('sesiones', 'update', { id: s.id, cambios: { notas: 'descartado', fin: ini } }) }).then(function () { return { descartada: true, subida: true } });
        });
      });
    }
    function cierra(s) {
      var c = cierre(s, ahora()) || { fin: ahora().toISOString(), vacio: !(s.ultimas || []).length };
      if (c.vacio) return quitaSesion(s).then(function (r) { r.id = s.id; return r });
      return enc('sesiones', 'update', { id: s.id, cambios: { fin: c.fin } }).then(function () { return { cerrada: true, id: s.id, fin: c.fin } });
    }
    return {
      estado: function () { return est },
      empieza: function (rutinaId, extra) {
        if (est) return Promise.resolve(est);
        extra = extra || {};
        est = { id: uuid(), fecha: hoyISO(ahora()), rutina_id: rutinaId || null, orden: 0, hechas: {}, ultimas: [], t0: ahora().getTime() };
        var fila = { id: est.id, fecha: est.fecha, rutina_id: est.rutina_id, inicio: ahora().toISOString() };
        if (GIMNASIOS[extra.gimnasio]) fila.gimnasio = est.gimnasio = extra.gimnasio;
        if (+extra.sensacion >= 1 && +extra.sensacion <= 5) fila.sensacion = est.sensacion = +extra.sensacion;
        guarda();
        return enc('sesiones', 'insert', fila).then(function () { return est });
      },
      revisa: function () {
        if (pend) { var p = pend; pend = null; guarda(); return cierra(p) }
        if (est && cierre(est, ahora())) { var s = est; est = null; guarda(); return cierra(s) }
        return Promise.resolve(null);
      },
      descarta: function () { if (!est) return Promise.resolve(null); var s = est; est = null; guarda(); return quitaSesion(s).then(function (r) { r.id = s.id; return r }) },
      serie: function (ejercicioId, peso, reps, rpe) {
        return this.empieza(null).then(function () {
          var f = { id: uuid(), sesion_id: est.id, ejercicio_id: ejercicioId, orden: est.orden + 1, peso_kg: peso, reps: reps, rpe: rpe || null };
          est.orden++; est.hechas[ejercicioId] = (est.hechas[ejercicioId] || 0) + 1; (est.ultimas = est.ultimas || []).push({ id: f.id, ejercicio_id: ejercicioId, peso_kg: peso, reps: reps, rpe: f.rpe, t: ahora().getTime() }); guarda();
          return enc('series', 'insert', f).then(function () { return f });
        });
      },
      deshace: function () {
        var u = est && est.ultimas && est.ultimas.pop(); if (!u) return Promise.resolve(null);
        est.orden = Math.max(0, est.orden - 1); est.hechas[u.ejercicio_id] = Math.max(0, (est.hechas[u.ejercicio_id] || 1) - 1); guarda();
        return o.cola.todos().then(function (t) {
          var mias = deSerie(t, u.id), subida = !mias.some(function (f) { return f.op === 'insert' });
          return Promise.all(mias.map(function (f) { return o.cola.quita(f) })).then(function () { return subida ? enc('series', 'delete', { filtro: { id: u.id } }, u.id) : null }).then(function () { return u });
        });
      },
      rpe: function (v) {
        var u = est && est.ultimas && est.ultimas[est.ultimas.length - 1]; if (!u) return Promise.resolve(null);
        return o.cola.todos().then(function (t) {
          var ins = deSerie(t, u.id).filter(function (f) { return f.op === 'insert' })[0];
          if (ins) { ins.fila.rpe = v; return o.cola.pon(ins) }
          return enc('series', 'update', { id: u.id, cambios: { rpe: v } });
        }).then(function () { return u });
      },
      como: function (ejercicioId, v) {
        var us = ((est && est.ultimas) || []).filter(function (x) { return x.ejercicio_id === ejercicioId }); if (!us.length) return Promise.resolve([]);
        v = v == null ? null : Math.max(1, Math.min(10, +v)); us.forEach(function (u) { u.rpe = v }); guarda();
        return o.cola.todos().then(function (t) {
          return us.reduce(function (p, u) {
            return p.then(function () { var ins = deSerie(t, u.id).filter(function (f) { return f.op === 'insert' })[0]; if (ins) { ins.fila.rpe = v; return o.cola.pon(ins) } return enc('series', 'update', { id: u.id, cambios: { rpe: v } }) });
          }, Promise.resolve());
        }).then(function () { return us });
      },
      termina: function () { if (!est) return Promise.resolve(); var id = est.id; est = null; guarda(); return enc('sesiones', 'update', { id: id, cambios: { fin: ahora().toISOString() } }) },
      edita: function (id, c) {
        var u = est && (est.ultimas || []).filter(function (x) { return x.id === id })[0]; if (!u) return Promise.resolve(null);
        var cb = {}; if (+c.peso_kg >= 0 && +c.peso_kg <= 1000) cb.peso_kg = Math.round(c.peso_kg * 100) / 100; if (+c.reps >= 0 && +c.reps <= 500) cb.reps = Math.round(c.reps);
        if (!Object.keys(cb).length) return Promise.resolve(null);
        Object.assign(u, cb); guarda();
        return o.cola.todos().then(function (t) {
          var ins = deSerie(t, id).filter(function (f) { return f.op === 'insert' })[0];
          if (ins) { Object.assign(ins.fila, cb); return o.cola.pon(ins) }
          return enc('series', 'update', { id: id, cambios: cb });
        }).then(function () { return u });
      },
      borra: function (id) {
        var us = (est && est.ultimas) || [], i = us.map(function (x) { return x.id }).indexOf(id); if (i < 0) return Promise.resolve(null);
        var u = us.splice(i, 1)[0]; est.hechas[u.ejercicio_id] = Math.max(0, (est.hechas[u.ejercicio_id] || 1) - 1); guarda();
        return o.cola.todos().then(function (t) {
          var mias = deSerie(t, id), ins = mias.filter(function (f) { return f.op === 'insert' })[0], x = { u: u, i: i, subida: !ins, fila: ins ? ins.fila : null };
          return Promise.all(mias.map(function (f) { return o.cola.quita(f) })).then(function () { return ins ? null : enc('series', 'delete', { filtro: { id: id } }, id) }).then(function () { return x });
        });
      },
      repone: function (x) {
        if (!est || !x || !x.u) return Promise.resolve(null);
        var u = x.u; est.ultimas = est.ultimas || []; est.ultimas.splice(Math.min(x.i, est.ultimas.length), 0, u); est.hechas[u.ejercicio_id] = (est.hechas[u.ejercicio_id] || 0) + 1; guarda();
        var f = x.fila || { id: u.id, sesion_id: est.id, ejercicio_id: u.ejercicio_id, orden: x.orden || est.orden, peso_kg: u.peso_kg, reps: u.reps, rpe: u.rpe || null };
        Object.assign(f, { peso_kg: u.peso_kg, reps: u.reps, rpe: u.rpe == null ? null : u.rpe });
        return o.cola.todos().then(function (t) {
          var del = deSerie(t, u.id).filter(function (q) { return q.op === 'delete' })[0];
          return del ? o.cola.quita(del) : enc('series', 'insert', f);
        }).then(function () { return u });
      },
      nota: function (txt) {
        txt = limpia(txt).slice(0, 300); if (!est || !txt) return Promise.resolve(null);
        est.notas = ((est.notas ? est.notas + ' · ' : '') + txt).slice(-2000); guarda();
        return enc('sesiones', 'update', { id: est.id, cambios: { notas: est.notas } }).then(function () { return est.notas });
      }
    };
  }
  function guardaRutina(o) {
    var nombre = limpia(o.nombre).slice(0, 120), ahora = o.ahora || function () { return new Date() };
    if (!nombre) return Promise.reject(new Error('Pon un nombre a la rutina.'));
    if (!(o.items || []).length) return Promise.reject(new Error('Añade al menos un ejercicio.'));
    var id = o.id || o.uuid(), pasos = [], cambios = { nombre: nombre }, fila = { id: id, nombre: nombre, activa: true };
    var dias = Array.isArray(o.dias) ? [0, 1, 2, 3, 4, 5, 6].filter(function (x) { return o.dias.map(Number).indexOf(x) >= 0 }) : null;
    if (dias) cambios.dias = fila.dias = dias;
    pasos.push(o.id ? function () { return encola(o.cola, ahora, 'rutinas', 'update', { id: id, cambios: cambios }) } : function () { return encola(o.cola, ahora, 'rutinas', 'insert', fila) });
    if (o.id) pasos.push(function () { return encola(o.cola, ahora, 'rutina_ejercicios', 'delete', { filtro: { rutina_id: id } }, 'rehace-' + id) });
    var items = o.items.map(function (it, i) { return { id: o.uuid(), rutina_id: id, ejercicio_id: it.ejercicio_id, orden: i + 1, series_obj: ajusta(it.series_obj || 3, 0, 1, 20), reps_obj: ajusta(it.reps_obj || 8, 0, 1, 200) } });
    items.forEach(function (f) { pasos.push(function () { return encola(o.cola, ahora, 'rutina_ejercicios', 'insert', f) }) });
    return pasos.reduce(function (p, f) { return p.then(f) }, Promise.resolve()).then(function () { var ru = { id: id, nombre: nombre, activa: true, creado: o.creado || ahora().toISOString() }; if (dias) ru.dias = dias; return { rutina: ru, items: items } });
  }
  function archivaRutina(cola, ahora, id) { return encola(cola, ahora || function () { return new Date() }, 'rutinas', 'update', { id: id, cambios: { activa: false } }) }

  var FOTO_MS = 800, FIRMA_S = 86400, FIRMA_MARGEN = 3600000;
  var GRUPO_SVG = { pecho: 'pecho', espalda: 'espalda', dorsal: 'espalda', hombro: 'hombro', hombros: 'hombro', trapecio: 'trapecio', biceps: 'biceps', triceps: 'triceps', brazos: 'biceps',
    pierna: 'pierna', piernas: 'pierna', cuadriceps: 'pierna', femoral: 'pierna', isquios: 'pierna', gluteo: 'gluteo', gluteos: 'gluteo', gemelo: 'gemelo', gemelos: 'gemelo',
    core: 'core', abdomen: 'core', abdominales: 'core', cardio: 'cardio' };
  var rutasFoto = function (e) { var f = e && e.foto; return typeof f === 'string' && f.length <= 80 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(f) ? [f + '/0.webp', f + '/1.webp'] : null };
  var urlValida = function (u) { return typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) };
  function firmadas(cache, e, ahora) { var c = rutasFoto(e) && cache && cache[e.foto]; return c && c.hasta > ahora && c.u && c.u.length === 2 && c.u.every(urlValida) ? c.u.slice() : null }
  function guardaFirma(cache, foto, urls, ahora) {
    cache = cache || {}; Object.keys(cache).forEach(function (k) { if (!(cache[k] && cache[k].hasta > ahora)) delete cache[k] });
    if (urls && urls.length === 2 && urls.every(urlValida)) cache[foto] = { u: urls.slice(), hasta: ahora + FIRMA_S * 1000 - FIRMA_MARGEN };
    return cache;
  }
  function imagenDe(e, indice, cache, ahora, o) {
    if (!e) return null;
    var u = firmadas(cache, e, ahora); if (u) return { tipo: 'foto', src: u };
    if (o && o.espera && rutasFoto(e)) return { tipo: 'espera', src: [] };
    var f = null; Object.keys(indice || {}).forEach(function (k) { if (!f && norm(k) === norm(e.nombre)) f = indice[k] });
    f = typeof f === 'string' && /^[a-z0-9-]+\.(webp|svg)$/.test(f) ? f : null;
    if (f && /\.webp$/.test(f)) return { tipo: 'wger', src: ['ejercicios/' + f] };
    var g = GRUPO_SVG[norm(e.grupo_muscular)];
    return f ? { tipo: 'grupo', src: ['ejercicios/' + f] } : g ? { tipo: 'grupo', src: ['ejercicios/grupo-' + g + '.svg'] } : null;
  }
  var fotograma = function (t0, ahora, quieto) { return quieto ? 0 : Math.floor(Math.max(0, ahora - t0) / FOTO_MS) % 2 };

  var MUSCULO = { pecho: 'pecho', pectoral: 'pecho', pectorales: 'pecho', chest: 'pecho', espalda: 'espalda', dorsal: 'espalda', dorsales: 'espalda', lats: 'espalda', 'espalda baja': 'espalda', lumbar: 'espalda', lumbares: 'espalda',
    hombro: 'hombro', hombros: 'hombro', deltoides: 'hombro', shoulders: 'hombro', trapecio: 'trapecio', trapecios: 'trapecio', traps: 'trapecio', biceps: 'biceps', triceps: 'triceps', antebrazo: 'antebrazo', antebrazos: 'antebrazo', forearms: 'antebrazo',
    brazos: 'biceps', core: 'core', abdomen: 'core', abdominales: 'core', abs: 'core', oblicuos: 'core', pierna: 'pierna', piernas: 'pierna', cuadriceps: 'pierna', femoral: 'pierna', femorales: 'pierna', isquios: 'pierna', isquiotibiales: 'pierna', aductores: 'pierna', abductores: 'pierna', quadriceps: 'pierna', hamstrings: 'pierna',
    gluteo: 'gluteo', gluteos: 'gluteo', glutes: 'gluteo', gemelo: 'gemelo', gemelos: 'gemelo', pantorrilla: 'gemelo', calves: 'gemelo' };
  var musculo = function (g) { return MUSCULO[norm(g)] || null };
  var NOMBRE_M = { pecho: 'pecho', hombro: 'hombro', biceps: 'bíceps', triceps: 'tríceps', antebrazo: 'antebrazo', core: 'core', espalda: 'espalda', trapecio: 'trapecio', gluteo: 'glúteo', pierna: 'pierna', gemelo: 'gemelo' };
  var DETRAS = { espalda: 1, triceps: 1, gluteo: 1 };
  function supera(s, p) { if (!s || !p) return false; var a = +s.peso_kg || 0, b = +p.peso_kg || 0; return a > b + 1e-9 || (Math.abs(a - b) < 1e-9 && (+s.reps || 0) > (+p.reps || 0)) }
  var fechaDe = function (porSesion, s) { var x = porSesion[s.sesion_id]; return (x && x.fecha) || String(s.creado || '').slice(0, 10) };
  function previas(series, sesiones, actual) {
    var ps = {}; (sesiones || []).forEach(function (x) { ps[x.id] = x });
    var mejor = {}, r = {};
    (series || []).forEach(function (s) {
      if (!s || s.sesion_id === actual) return;
      var f = fechaDe(ps, s), m = mejor[s.ejercicio_id];
      if (!m || f > m.f || (f === m.f && String(s.creado || '') > m.c)) mejor[s.ejercicio_id] = { f: f, sid: s.sesion_id, c: String(s.creado || '') };
    });
    (series || []).forEach(function (s) { var m = s && mejor[s.ejercicio_id]; if (m && s.sesion_id === m.sid) (r[s.ejercicio_id] = r[s.ejercicio_id] || []).push(s) });
    Object.keys(r).forEach(function (k) { r[k] = r[k].sort(function (a, b) { return a.orden - b.orden }).map(function (s) { var x = { peso_kg: +s.peso_kg || 0, reps: +s.reps || 0 }; if (s.rpe != null) x.rpe = +s.rpe; return x }) });
    return r;
  }
  function alternativasDe(alts, id, ejercicios) {
    var hay = {}; (ejercicios || []).forEach(function (e) { if (e.activo !== false) hay[e.id] = 1 });
    return (alts || []).filter(function (a) { return a.ejercicio_id === id && a.alternativa_id !== id && (!ejercicios || hay[a.alternativa_id]) })
      .sort(function (a, b) { return (a.orden || 1) - (b.orden || 1) }).map(function (a) { return a.alternativa_id });
  }
  function cambia(plan, i, alt) {
    var it = plan.items[i]; if (!it || !alt) return plan;
    var orig = it.orig || it.ejercicio_id;
    plan.items[i] = { ejercicio_id: alt, series_obj: it.series_obj, reps_obj: it.reps_obj, orig: alt === orig ? undefined : orig };
    if (plan.borr) delete plan.borr[it.ejercicio_id];
    return plan;
  }
  function quitaDelPlan(plan, ejercicioId, j, hechasN) {
    var it = plan && (plan.items || []).filter(function (q) { return q.ejercicio_id === ejercicioId })[0]; if (!it) return null;
    var so = it.series_obj || 3, b = plan.borr && plan.borr[ejercicioId], antes = { ejercicio_id: ejercicioId, series_obj: it.series_obj, borr: b ? JSON.parse(JSON.stringify(b)) : null };
    if (j != null) { if (so - 1 < Math.max(1, hechasN || 0)) return null; it.series_obj = so - 1; if (b) b.splice(j, 1) }
    else if (so > 1 && so - 1 >= (hechasN || 0)) it.series_obj = so - 1;
    return antes;
  }
  function reponPlan(plan, antes) {
    var it = plan && antes && (plan.items || []).filter(function (q) { return q.ejercicio_id === antes.ejercicio_id })[0]; if (!it) return false;
    it.series_obj = antes.series_obj; plan.borr = plan.borr || {}; if (antes.borr) plan.borr[antes.ejercicio_id] = antes.borr; else delete plan.borr[antes.ejercicio_id];
    return true;
  }
  function aplicaKai(plan, hechas, lista) {
    var p = JSON.parse(JSON.stringify(plan || { items: [] })), r = { plan: p, editar: [], notas: [], hechos: [] };
    p.borr = p.borr || {};
    var idx = function (id) { return p.items.map(function (i) { return i.ejercicio_id }).indexOf(id) };
    var num = function (v, a, b) { v = Number(v); return isFinite(v) && v >= a && v <= b ? v : null };
    (Array.isArray(lista) ? lista : []).slice(0, 12).forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      if (c.tipo === 'nota') { var t = limpia(c.texto).slice(0, 300); if (t) { r.notas.push(t); r.hechos.push({ tipo: 'nota', texto: t }) } return }
      var k = idx(c.ejercicio_id); if (k < 0) return;
      var it = p.items[k], hs = (hechas && hechas(it.ejercicio_id)) || [];
      if (c.tipo === 'serie') {
        var n = num(c.serie, 1, 20), kgv = c.peso_kg == null ? null : num(c.peso_kg, 0, 1000), rp = c.reps == null ? null : num(c.reps, 0, 500);
        if (!n || (kgv == null && rp == null)) return; n = Math.round(n) - 1;
        var cb = {}; if (kgv != null) cb.peso_kg = Math.round(kgv * 100) / 100; if (rp != null) cb.reps = Math.round(rp);
        if (n < hs.length) { var h = hs[n]; r.editar.push({ id: h.id, antes: { peso_kg: +h.peso_kg || 0, reps: +h.reps || 0 }, ahora: Object.assign({ peso_kg: +h.peso_kg || 0, reps: +h.reps || 0 }, cb) }) }
        else { var b = p.borr[it.ejercicio_id] = p.borr[it.ejercicio_id] || [], j = n - hs.length; for (var q = 0; q < j; q++) b[q] = b[q] || null; b[j] = Object.assign({}, b[j] || {}, cb); if (n + 1 > (it.series_obj || 3)) it.series_obj = n + 1 }
        r.hechos.push({ tipo: 'serie', ejercicio_id: it.ejercicio_id, serie: n + 1, hecha: n < hs.length, peso_kg: cb.peso_kg, reps: cb.reps });
      } else if (c.tipo === 'series') {
        var so = num(c.series_obj, 1, 20); if (!so) return; it.series_obj = Math.max(Math.round(so), hs.length);
        r.hechos.push({ tipo: 'series', ejercicio_id: it.ejercicio_id, series_obj: it.series_obj });
      } else if (c.tipo === 'sustituir') {
        if (!c.por_id || c.por_id === it.ejercicio_id || idx(c.por_id) >= 0) return;
        if (!hs.length) cambia(p, k, c.por_id);
        else { var resto = Math.max(1, (it.series_obj || 3) - hs.length); it.series_obj = hs.length; p.items.splice(k + 1, 0, { ejercicio_id: c.por_id, series_obj: resto, reps_obj: it.reps_obj, orig: it.orig || it.ejercicio_id }) }
        r.hechos.push({ tipo: 'sustituir', ejercicio_id: it.ejercicio_id, por_id: c.por_id });
      }
    });
    return r;
  }
  var CORRIGE_MS = 12 * 3600e3;
  function correccionesKai(m, actual, ahora) {
    var l = m && m.cambios && Array.isArray(m.cambios.lista) ? m.cambios.lista : [], t = Date.parse(m && m.creado), out = [], vistas = {};
    if (!isFinite(t) || Math.abs((ahora || Date.now()) - t) > CORRIGE_MS) return out;
    var esNum = function (v) { return typeof v === 'number' && isFinite(v) };
    l.forEach(function (c) {
      if (!c || c.tipo !== 'corrige_serie' || typeof c.serie_id !== 'string' || !c.serie_id || vistas[c.serie_id]) return;
      var cb = {};
      if (c.peso_kg != null) { if (!esNum(c.peso_kg) || c.peso_kg < 0 || c.peso_kg > 400 || c.peso_kg * 2 !== Math.round(c.peso_kg * 2)) return; cb.peso_kg = c.peso_kg }
      if (c.reps != null) { if (!esNum(c.reps) || c.reps < 0 || c.reps > 100 || c.reps !== Math.round(c.reps)) return; cb.reps = c.reps }
      if (!Object.keys(cb).length) return;
      var a = (actual && actual(c.serie_id)) || c.antes || {}, antes = { peso_kg: +a.peso_kg || 0, reps: +a.reps || 0 }, nuevo = Object.assign({}, antes, cb);
      if (nuevo.peso_kg === antes.peso_kg && nuevo.reps === antes.reps) return;
      vistas[c.serie_id] = 1;
      out.push({ id: c.serie_id, ejercicio_id: c.ejercicio_id, n: +c.n || 0, fecha: typeof c.fecha === 'string' ? c.fecha.slice(0, 10) : '', antes: antes, ahora: nuevo });
    });
    return out;
  }
  function textoCorrige(x, nombre, hoy) {
    var p = []; if (x.antes.peso_kg !== x.ahora.peso_kg) p.push(kg(x.antes.peso_kg) + '→' + kg(x.ahora.peso_kg) + ' kg'); if (x.antes.reps !== x.ahora.reps) p.push(x.antes.reps + '→' + x.ahora.reps + ' repes');
    var f = x.fecha && x.fecha !== hoy ? ' (' + (+x.fecha.slice(8, 10)) + '/' + (+x.fecha.slice(5, 7)) + ')' : '';
    return nombre + (x.n ? ' serie ' + x.n : '') + f + ' · ' + p.join(' · ');
  }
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
  function zonas(ids, ejercicios) { var r = {}; (ids || []).forEach(function (id) { var e = (ejercicios || []).filter(function (x) { return x.id === id })[0], m = e && musculo(e.grupo_muscular); if (m) r[m] = 3 }); return r }
  function diasPlan(rutinas) { var v = {}; activas(rutinas).forEach(function (r) { if (esCorrer(r)) return; (r.dias || []).forEach(function (x) { v[+x] = r }) }); return [1, 2, 3, 4, 5, 6, 0].filter(function (x) { return v[x] }).map(function (x) { return { dia: x, rutina: v[x] } }) }

  var GIMNASIOS = {}, TINTES = ['#9DB4FF', '#FFC9A3', '#C9B8FF', '#BDEBD6'], MAX_GYM = TINTES.length;
  function ponGimnasios(priv, sesiones) {
    var n = priv && typeof priv === 'object' && !Array.isArray(priv) ? priv : {}, vale = function (k) { return /^[a-z0-9-]{1,20}$/.test(k) }, ks = Object.keys(n).filter(vale);
    if (!ks.length) (sesiones || []).forEach(function (s) { var k = s && s.gimnasio; if (typeof k === 'string' && vale(k) && ks.indexOf(k) < 0) ks.push(k) });
    Object.keys(GIMNASIOS).forEach(function (k) { delete GIMNASIOS[k] });
    ks.sort().slice(0, MAX_GYM).forEach(function (k, i) {
      var x = n[k] || {}, t = function (c) { return typeof x[c] === 'string' ? x[c].trim().slice(0, 40) : '' }, col = function (c) { return /^#[0-9a-f]{6}$/i.test(x[c] || '') ? x[c] : null }, nom = t('nombre') || 'Gimnasio ' + (i + 1);
      GIMNASIOS[k] = { i: i + 1, nombre: nom, corto: t('corto') || nom, color: col('color') || TINTES[i], oscuro: col('oscuro') };
    });
    return GIMNASIOS;
  }
  var claseGym = function (k) { return GIMNASIOS[k] ? ' g-gym' + GIMNASIOS[k].i : '' };
  var DURA_MAX = 2 * 3600 * 1000;
  function cierre(est, ahora) {
    if (!est) return null;
    var ah = +ahora, t0 = +est.t0 || 0, otro = !!est.fecha && est.fecha !== hoyISO(new Date(ah));
    if (!otro && t0 && ah - t0 < DURA_MAX) return null;
    if (!otro && !t0) return null;
    var ult = (est.ultimas || []).reduce(function (m, u) { return Math.max(m, +u.t || 0) }, 0), lim = t0 ? t0 + DURA_MAX : ah;
    var fin = ult && ult >= t0 ? Math.min(ult, lim) : lim;
    return { fin: new Date(Math.min(fin, ah)).toISOString(), vacio: !(est.ultimas || []).length };
  }
  var valida = function (sesiones) { return (sesiones || []).filter(function (s) { return s && s.notas !== 'descartado' }) };
  function ultimoGimnasio(sesiones) {
    var l = valida(sesiones).filter(function (s) { return GIMNASIOS[s.gimnasio] }).sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) || String(b.inicio || '').localeCompare(String(a.inicio || '')) });
    return l.length ? l[0].gimnasio : null;
  }
  function previasEn(series, sesiones, actual, gym) {
    var todas = previas(series, sesiones, actual); if (!GIMNASIOS[gym]) return todas;
    var ok = {}; valida(sesiones).forEach(function (s) { if (s.gimnasio === gym) ok[s.id] = 1 });
    var aqui = previas((series || []).filter(function (s) { return s && ok[s.sesion_id] }), sesiones, actual);
    Object.keys(aqui).forEach(function (k) { todas[k] = aqui[k] });
    return todas;
  }
  function recomendados(ejercicios, alts, id, n) {
    var l = (ejercicios || []).filter(function (e) { return e.activo !== false }), por = {}; l.forEach(function (e) { por[e.id] = e });
    var e0 = por[id] || null, r = [], visto = {}; visto[id] = 1;
    alternativasDe(alts, id, l).forEach(function (a) { if (!visto[a] && por[a]) { visto[a] = 1; r.push(por[a]) } });
    if (e0) { var g = norm(e0.grupo_muscular), m = musculo(e0.grupo_muscular);
      l.filter(function (e) { return !visto[e.id] && (norm(e.grupo_muscular) === g || (m && musculo(e.grupo_muscular) === m)) }).sort(function (a, b) { return estira(a) - estira(b) || String(a.nombre).localeCompare(String(b.nombre), 'es') })
        .forEach(function (e) { visto[e.id] = 1; r.push(e) }) }
    return r.slice(0, n || 8);
  }
  function rm1(peso, reps) { peso = +peso || 0; reps = +reps || 0; if (peso <= 0 || reps <= 0) return 0; return reps === 1 ? peso : Math.round(peso * (1 + reps / 30) * 2) / 2 }
  function historialEj(series, sesiones, id) {
    var ps = {}, g = {}; valida(sesiones).forEach(function (x) { ps[x.id] = x });
    (series || []).forEach(function (s) {
      if (!s || s.ejercicio_id !== id) return; var x = ps[s.sesion_id]; if (!x && (sesiones || []).some(function (q) { return q && q.id === s.sesion_id })) return;
      var f = fechaDe(ps, s); if (!f) return;
      var k = g[s.sesion_id] = g[s.sesion_id] || { sesion_id: s.sesion_id, fecha: f, gimnasio: x && x.gimnasio || null, series: [], volumen: 0, rm: 0, c: '' };
      k.series.push({ peso_kg: +s.peso_kg || 0, reps: +s.reps || 0, orden: +s.orden || 0 }); k.volumen += (+s.peso_kg || 0) * (+s.reps || 0); k.rm = Math.max(k.rm, rm1(s.peso_kg, s.reps)); if (String(s.creado || '') > k.c) k.c = String(s.creado || '');
    });
    return Object.keys(g).map(function (k) { var x = g[k]; x.series.sort(function (a, b) { return a.orden - b.orden }); x.series = x.series.map(function (s) { return { peso_kg: s.peso_kg, reps: s.reps } }); x.volumen = Math.round(x.volumen * 10) / 10; delete x.c; return x })
      .sort(function (a, b) { return b.fecha.localeCompare(a.fecha) });
  }
  function recordsEj(hist) {
    var r = { peso: null, serie: null, rm: null, sesion: null };
    (hist || []).forEach(function (x) {
      x.series.forEach(function (s) {
        if (!r.peso || s.peso_kg > r.peso.peso_kg || (s.peso_kg === r.peso.peso_kg && s.reps > r.peso.reps)) r.peso = { peso_kg: s.peso_kg, reps: s.reps, fecha: x.fecha };
        if (!r.serie || s.peso_kg * s.reps > r.serie.peso_kg * r.serie.reps) r.serie = { peso_kg: s.peso_kg, reps: s.reps, fecha: x.fecha };
        var q = rm1(s.peso_kg, s.reps); if (q && (!r.rm || q > r.rm.kg)) r.rm = { kg: q, fecha: x.fecha };
      });
      if (!r.sesion || x.volumen > r.sesion.volumen) r.sesion = { volumen: x.volumen, fecha: x.fecha };
    });
    return r;
  }
  var lunesDe = function (iso) { var d = dia0(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return hoyISO(d) };
  function semanas(series, sesiones, hoy, n) {
    n = n || 8; var l = [], idx = {}, d = dia0(lunesDe(hoy)); d.setDate(d.getDate() - 7 * (n - 1));
    for (var i = 0; i < n; i++) { var x = new Date(d); x.setDate(d.getDate() + 7 * i); var k = hoyISO(x); idx[k] = l.length; l.push({ lunes: k, entrenos: 0, volumen: 0, dias: {} }) }
    var ps = {}; valida(sesiones).forEach(function (s) { ps[s.id] = s; if (!s.fecha || s.fecha > hoy) return; var w = idx[lunesDe(s.fecha)]; if (w != null) l[w].dias[s.fecha] = 1 });
    (series || []).forEach(function (s) { var x = ps[s.sesion_id]; var f = x ? x.fecha : null; if (!f || f > hoy) return; var w = idx[lunesDe(f)]; if (w != null) { l[w].volumen += (+s.peso_kg || 0) * (+s.reps || 0); l[w].dias[f] = 1 } });
    return l.map(function (w) { return { lunes: w.lunes, entrenos: Object.keys(w.dias).length, volumen: Math.round(w.volumen) } });
  }
  function racha(sesiones, hoy) {
    var sem = {}; valida(sesiones).forEach(function (s) { if (s.fecha && s.fecha <= hoy) sem[lunesDe(s.fecha)] = 1 });
    var d = dia0(lunesDe(hoy)), n = 0; if (!sem[hoyISO(d)]) d.setDate(d.getDate() - 7);
    while (sem[hoyISO(d)]) { n++; d.setDate(d.getDate() - 7) }
    return n;
  }

  function semana(rutinas) {
    var act = activas(rutinas);
    return [1, 2, 3, 4, 5, 6, 0].map(function (x) {
      var d = new Date(2026, 11, 13 + x), r = porDias(act, d);
      return { dia: x, tipo: r === undefined ? 'turno' : r === null ? 'descanso' : esCorrer(r) ? 'correr' : 'rutina', rutina: r || null };
    });
  }
  var diasDe = function (r) { return [0, 1, 2, 3, 4, 5, 6].filter(function (x) { return (r.dias || []).map(Number).indexOf(x) >= 0 }) };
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
  function encolaSemana(cola, ahora, c) {
    ahora = ahora || function () { return new Date() };
    var pasos = []; if (c.nueva) pasos.push(function () { var f = {}; Object.keys(c.nueva).forEach(function (k) { if (k !== 'creado') f[k] = c.nueva[k] }); return encola(cola, ahora, 'rutinas', 'insert', f) });
    c.cambios.forEach(function (x) { pasos.push(function () { return encola(cola, ahora, 'rutinas', 'update', { id: x.id, cambios: { dias: x.dias } }) }) });
    return pasos.reduce(function (p, f) { return p.then(f) }, Promise.resolve());
  }
  var deshazSemana = function (antes) { return { cambios: antes.map(function (x) { return { id: x.id, dias: x.dias.slice() } }), nueva: null, antes: [] } };
  function aplicaSemana(rutinas, c) {
    var l = (rutinas || []).slice(); if (c.nueva) l.push(Object.assign({}, c.nueva));
    return l.map(function (r) { var x = c.cambios.filter(function (y) { return y.id === r.id })[0]; return x ? Object.assign({}, r, { dias: x.dias.slice() }) : r });
  }


  var ICONOS_RUTINA = {
    pecho: '<path d="M12 6.5c-2-2-6-2.2-8 .5-.6 3 0 6.5 3 7.5 2 .6 4 0 5-1.5 1 1.5 3 2.1 5 1.5 3-1 3.6-4.5 3-7.5-2-2.7-6-2.5-8-.5z"/><path d="M12 6.5V13M8.5 18c1 .6 2.2 1 3.5 1s2.5-.4 3.5-1"/>',
    espalda: '<path d="M8.5 4 12 5.5 15.5 4"/><path d="M4.5 7.5c2.5-1.5 5-1.5 7.5 0 2.5-1.5 5-1.5 7.5 0L17 16l-3 4h-4l-3-4z"/><path d="M12 7.5V20"/>',
    hombro: '<circle cx="12" cy="5" r="2.5"/><path d="M4 20v-5.5A5.5 5.5 0 0 1 9.5 9h5a5.5 5.5 0 0 1 5.5 5.5V20"/><path d="M4 14.5c0-2.5 1.500-4.500 4-5.200M20 14.5c0-2.5-1.500-4.500-4-5.200"/>',
    core: '<rect x="6.5" y="3.5" width="11" height="17" rx="4"/><path d="M12 3.5v17M6.5 9h11M6.5 14.5h11"/>',
    torso: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
    brazos: '<path d="M12.409 13.017A5 5 0 0 1 22 15c0 3.866-4 7-9 7-4.077 0-8.153-.82-10.371-2.462-.426-.316-.631-.832-.62-1.362C2.118 12.723 2.627 2 10 2a3 3 0 0 1 3 3 2 2 0 0 1-2 2c-1.105 0-1.64-.444-2-1"/><path d="M15 14a5 5 0 0 0-7.584 2"/><path d="M9.964 6.825C8.019 7.977 9.5 13 8 15"/>',
    pierna: '<path d="M8.5 2.5 8 9l2.2 4.5L9 20.5h7.5v-1.200l-3.700-1L14.200 13 13 8.500l.5-6"/><path d="M10.200 13.500h4"/>',
    correr: '<circle cx="15.5" cy="4.5" r="2"/><path d="M5 10.5l3.5-2.5h5l2.5 3.5h3M13.5 8L10.5 14l3.5 2.5-1.5 4.5M10.5 14l-2 3.5H4"/>',
    bici: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    pesa: '<path d="M2.500 9.500v5M6 6.500v11M18 6.500v11M21.500 9.500v5M6 12h12"/>'
  };
  var NOMBRE_ICONO = { pecho: 'pecho', espalda: 'espalda', hombro: 'hombro', core: 'core', torso: 'torso', brazos: 'brazos', pierna: 'pierna y glúteo', correr: 'correr', bici: 'bici', pesa: 'general' };
  var ZONA_ICONO = { pecho: 'pecho', espalda: 'espalda', trapecio: 'espalda', hombro: 'hombro', core: 'core', biceps: 'brazos', triceps: 'brazos', antebrazo: 'brazos', pierna: 'pierna', gluteo: 'pierna', gemelo: 'pierna' };
  var PALABRAS_ICONO = [['bici', /bici|cicl|spinning|bike/], ['correr', /correr|carrera|running|\brun\b/], ['torso', /torso|superior|upper/], ['pierna', /pierna|glute|leg|inferior|cuadricep|femoral/],
    ['pecho', /pecho|pectoral|push|empuje|chest/], ['espalda', /espalda|pull|tiron|dorsal|back/], ['hombro', /hombro|deltoid|shoulder/], ['brazos', /brazo|bicep|tricep|\barms?\b/], ['core', /core|abdom|\babs\b|oblicu/]];
  function iconoRutina(r, items, ejercicios, elegido) {
    if (elegido && ICONOS_RUTINA[elegido]) return elegido;
    if (!r) return 'pesa';
    if (esCorrer(r)) return 'correr';
    var n = norm(r.nombre);
    for (var i = 0; i < PALABRAS_ICONO.length; i++) if (PALABRAS_ICONO[i][1].test(n)) return PALABRAS_ICONO[i][0];
    var por = {}, c = {}, t = 0; (ejercicios || []).forEach(function (e) { por[e.id] = e });
    (items || []).forEach(function (it) { var z = ZONA_ICONO[musculo(por[it.ejercicio_id] && por[it.ejercicio_id].grupo_muscular)]; if (z) { c[z] = (c[z] || 0) + 1; t++ } });
    if (!t) return 'pesa';
    var l = Object.keys(c).sort(function (a, b) { return c[b] - c[a] }), arriba = (c.pecho || 0) + (c.espalda || 0) + (c.hombro || 0) + (c.brazos || 0);
    if (c[l[0]] / t >= 0.6) return l[0];
    if (c.pecho && c.espalda && arriba / t >= 0.75) return 'torso';
    return c[l[0]] / t >= 0.4 ? l[0] : 'pesa';
  }

  var milesP = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.') };
  function mejora(hoy, antes) {
    if (!antes || !antes.length || !hoy || !hoy.length) return null;
    var top = function (l) { return l.reduce(function (m, x) { return Math.max(m, +x.peso_kg || 0) }, 0) }, rep = function (l, p) { return l.reduce(function (m, x) { return Math.abs((+x.peso_kg || 0) - p) < 1e-9 ? Math.max(m, +x.reps || 0) : m }, 0) };
    var vol = function (l) { return l.reduce(function (a, x) { return a + (+x.peso_kg || 0) * (+x.reps || 0) }, 0) };
    var a = top(hoy), b = top(antes);
    if (a > b + 1e-9) return '+' + kg(a - b) + ' kg';
    if (Math.abs(a - b) < 1e-9) { var ra = rep(hoy, a), rb = rep(antes, b); if (ra > rb) return '+' + (ra - rb) + (ra - rb === 1 ? ' repe' : ' repes') }
    return vol(hoy) > vol(antes) + 1e-9 ? 'más volumen' : null;
  }
  function resumenDia(d, hoy, reloj) {
    d = d || {}; reloj = reloj || {};
    var rn = {}, en = {}; (d.rutinas || []).forEach(function (r) { rn[r.id] = r }); (d.ejercicios || []).forEach(function (e) { en[e.id] = e });
    var ses = valida(d.sesiones).filter(function (s) { return s && s.fecha === hoy }).sort(function (a, b) { return String(a.inicio || '').localeCompare(String(b.inicio || '')) });
    var out = [];
    ses.forEach(function (s) {
      var ss = (d.series || []).filter(function (q) { return q && q.sesion_id === s.id }).sort(function (a, b) { return String(a.creado || '').localeCompare(String(b.creado || '')) || (+a.orden || 0) - (+b.orden || 0) });
      if (!ss.length) return;
      var orden = [], por = {};
      ss.forEach(function (q) { if (!por[q.ejercicio_id]) { por[q.ejercicio_id] = []; orden.push(q.ejercicio_id) } por[q.ejercicio_id].push({ peso_kg: +q.peso_kg || 0, reps: +q.reps || 0 }) });
      var ejs = orden.map(function (id) {
        var l = por[id], ant = historialEj(d.series, d.sesiones, id).filter(function (x) { return x.fecha < hoy })[0];
        return { id: id, nombre: (en[id] && en[id].nombre) || 'Ejercicio', series: l, volumen: Math.round(l.reduce(function (a, x) { return a + x.peso_kg * x.reps }, 0) * 10) / 10, mejora: mejora(l, ant && ant.series) };
      });
      var w = (reloj.fuerza || {})[s.id] || null, t0 = Date.parse(s.inicio), t1 = Date.parse(s.fin), min = null;
      if (!isNaN(t0) && !isNaN(t1) && t1 > t0) min = Math.round((t1 - t0) / 6e4);
      else if (w && w.dur) min = Math.round(w.dur / 60);
      else { var c0 = Date.parse(ss[0].creado), c1 = Date.parse(ss[ss.length - 1].creado); if (!isNaN(c0) && !isNaN(c1) && c1 > c0) min = Math.round((c1 - c0) / 6e4) }
      if (min != null && !(min > 0 && min <= 300)) min = null;
      out.push({ id: s.id, rutina_id: s.rutina_id || null, nombre: (s.rutina_id && rn[s.rutina_id] && rn[s.rutina_id].nombre) || 'Entreno libre', gimnasio: s.gimnasio || null, min: min,
        series: ss.length, volumen: Math.round(ejs.reduce(function (a, e) { return a + e.volumen }, 0)), subidas: ejs.filter(function (e) { return /^\+/.test(e.mejora || '') }).length,
       
        fc: w && w.fc || null, kcal: w && w.kcal || null, ejercicios: ejs });
    });
    var car = (reloj.cardio || []).filter(function (a) { return a && a.fecha === hoy }).map(function (a) {
      return { nombre: a.nombre || 'Actividad', tipo: a.tipo || '', carrera: !!a.carrera, min: a.dur ? Math.round(a.dur / 60) : null, km: a.km || null, fc: a.fc || null, kcal: a.kcal || null } });
    return out.length || car.length ? { fecha: hoy, sesiones: out, cardio: car } : null;
  }
  var seriesTxt = function (l) { return l.map(function (x) { return (x.peso_kg ? kg(x.peso_kg) : '0') + '×' + x.reps }).join(', ') };
  var actTxt = function (a) { return [a.nombre, a.km ? kg(a.km) + ' km' : null, a.min ? a.min + ' min' : null, a.fc ? a.fc + ' ppm' : null, a.kcal ? a.kcal + ' kcal' : null].filter(Boolean).join(' · ') };
  var sesTxt = function (s) { return [s.min ? s.min + ' min' : null, s.series + (s.series === 1 ? ' serie' : ' series'), milesP(s.volumen) + ' kg', s.fc ? s.fc + ' ppm' : null, s.kcal ? s.kcal + ' kcal' : null].filter(Boolean).join(' · ') };
  function lineaResumen(r) {
    if (!r) return '';
    return r.sesiones.map(function (s) { var n = s.ejercicios.length; return [s.nombre, n + (n === 1 ? ' ejercicio' : ' ejercicios'), milesP(s.volumen) + ' kg', s.subidas ? s.subidas + (s.subidas === 1 ? ' sube' : ' suben') : null].filter(Boolean).join(' · ') })
      .concat(r.cardio.map(function (a) { return a.nombre + (a.min ? ' ' + a.min + ' min' : '') })).join(' · ');
  }
  function textoResumen(r) {
    if (!r) return '';
    var l = [];
    r.sesiones.forEach(function (s) { l.push(s.nombre + ' · ' + sesTxt(s)); s.ejercicios.forEach(function (e) { l.push('- ' + e.nombre + ': ' + seriesTxt(e.series) + (e.mejora ? ' (' + e.mejora + ' frente a la vez anterior)' : '')) }) });
    r.cardio.forEach(function (a) { l.push('Reloj: ' + actTxt(a)) });
    return l.join('\n').slice(0, 3000);
  }

  return { ICONOS_RUTINA: ICONOS_RUTINA, NOMBRE_ICONO: NOMBRE_ICONO, iconoRutina: iconoRutina, mejora: mejora, resumenDia: resumenDia, lineaResumen: lineaResumen, textoResumen: textoResumen, seriesTxt: seriesTxt, actTxt: actTxt, sesTxt: sesTxt, milesP: milesP,
    quitaDelPlan: quitaDelPlan, reponPlan: reponPlan, aplicaKai: aplicaKai, correccionesKai: correccionesKai, textoCorrige: textoCorrige, GIMNASIOS: GIMNASIOS, ponGimnasios: ponGimnasios, claseGym: claseGym, DURA_MAX: DURA_MAX, cierre: cierre, valida: valida, ultimoGimnasio: ultimoGimnasio, previasEn: previasEn, recomendados: recomendados, rm1: rm1, historialEj: historialEj, recordsEj: recordsEj, semanas: semanas, racha: racha, lunesDe: lunesDe,
    esCorrer: esCorrer, semana: semana, asignaDia: asignaDia, encolaSemana: encolaSemana, deshazSemana: deshazSemana, aplicaSemana: aplicaSemana, porDias: porDias, esDescanso: esDescanso, musculo: musculo, NOMBRE_M: NOMBRE_M, DETRAS: DETRAS, supera: supera, previas: previas, alternativasDe: alternativasDe, cambia: cambia, records: records, constancia: constancia, semanaMusculos: semanaMusculos, nivel: nivel, zonas: zonas, diasPlan: diasPlan,
    rutasFoto: rutasFoto, firmadas: firmadas, guardaFirma: guardaFirma, imagenDe: imagenDe, fotograma: fotograma, FOTO_MS: FOTO_MS, FIRMA_S: FIRMA_S, hoyISO: hoyISO, mm: mm, kg: kg, rutinaDelDia: rutinaDelDia, propuesta: propuesta, ajusta: ajusta, restante: restante, memoria: memoria, indexedDb: indexedDb, subir: subir, entreno: entreno,
    filtraEjercicios: filtraEjercicios, estira: estira, grupos: grupos, discos: discos, esBarra: esBarra, pasoDe: pasoDe, propuestaKai: propuestaKai, COMO: COMO, pideComo: pideComo, comoDe: comoDe, seriesDe: seriesDe, nuevoEjercicio: nuevoEjercicio, guardaRutina: guardaRutina, archivaRutina: archivaRutina, encola: encola, descansoValido: descansoValido, norm: norm, PASO_PESO: PASO_PESO, DESCANSO: DESCANSO, DESCANSOS: DESCANSOS };
})();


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
    var ponGyms = function () {
      var g = E.ponGimnasios(LS && leeLS('lios-ent-gimnasios'), datos.sesiones), st = d.documentElement && d.documentElement.style;
      if (st && st.setProperty) Object.keys(g).forEach(function (k) { st.setProperty('--gym-' + g[k].i, g[k].color); if (g[k].oscuro) st.setProperty('--gym-' + g[k].i + 'b', g[k].oscuro); else if (st.removeProperty) st.removeProperty('--gym-' + g[k].i + 'b') });
    };
    ponGyms();
    var gymUsado = function () { var g = leeLS('lios-ent-gym'); return E.GIMNASIOS[g] ? g : E.ultimoGimnasio(datos.sesiones) };
    var plan = LS && leeLS('lios-ent-plan');
    var desc = E.descansoValido(LS && leeLS('lios-ent-desc'));
    var resto = (LS && leeLS('lios-ent-resto')) || null, fin = resto && +resto.fin > Date.now() ? +resto.fin : 0;
    var K = W.LiosKai || null, kc = d.getElementById ? d.getElementById('kai-ent') : null;
    var fotos = (LS && leeLS('lios-ent-fotos2')) || {}, indice = null, pidiendo = {}, firmar = [], fase = 0;
    var vista = 'hoy', sesion = false, finV = false, pk = null, ed = null, ficha = null, inicio = null, cambio = null, confirma = false;
    var reloj = 0, pendientes = 0, aviso = '', avisoT = 0, kcPuesto = false, semH = null, semUndo = null, semRecien = null, semFuera = [], fuera = [], tReloj = null, fl = null, porRepintar = false;
    var cat = { texto: '', grupo: '', n: 40 }, capasAntes = [], capasAhora = [], kaiAjuste = null;
    var verEjs = false, dock = null, dockF = null, dockTxt = '';
    var iconosR = (LS && leeLS('lios-ent-iconos')) || {}, verPlan = false, histAbierto = false, vz = (LS && leeLS('lios-kai-vistazo')) || null, vzT = null;
    var buscaQuieto = /[?&]quieto/.test((W.location && W.location.search) || '');
    var quieto = function () { return buscaQuieto || !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches) };
    var R = el.appendChild(h('div', 'k-raiz'));

    function h(tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n }
    var boton = function (cls, txt, f, etiqueta) { var b = h('button', cls, txt); b.type = 'button'; if (etiqueta) b.setAttribute('aria-label', etiqueta); if (b.addEventListener) b.addEventListener('click', f); return b };
    var campo = function (cls, valor, ph, f, tipo) { var i = h('input', cls); i.type = tipo || 'text'; i.value = valor || ''; i.setAttribute('placeholder', ph); i.setAttribute('aria-label', ph); i.setAttribute('autocomplete', 'off'); if (i.addEventListener) i.addEventListener('input', function () { f(i.value) }); return i };
    var ico = function (n, cls) { var s = h('span', 'ico' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg class="i"><use href="#i-' + n + '"/></svg>'; return s };
    var conIco = function (cls, n, txt, f, et) { var b = boton(cls, null, f, et); b.appendChild(ico(n)); if (txt) b.appendChild(b.txt = h('span', null, txt)); return b };
    var estilo = function (n, k, v) { if (n.style && n.style.setProperty) n.style.setProperty(k, v) };
    var ej = function (id) { return datos.ejercicios.filter(function (e) { return e.id === id })[0] || { id: id, nombre: 'Ejercicio' } };
    var itemsDe = function (rid) { return datos.items.filter(function (i) { return i.rutina_id === rid }).sort(function (a, b) { return a.orden - b.orden }) };
    var planDe = function (r) { return { rutina_id: r.id, nombre: r.nombre, items: itemsDe(r.id).map(function (i) { return { ejercicio_id: i.ejercicio_id, series_obj: i.series_obj, reps_obj: i.reps_obj } }) } };
    var guardaCache = function () { datos.series = datos.series.slice(-3000); ponLS('lios-ent-cache', datos) };
    var guardaPlan = function () { ponLS('lios-ent-plan', plan) };
    var minus = function (s) { return String(s || '').toLowerCase() };
    var mayus = function (s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1) };
    var rutinaHoy = function () { return E.rutinaDelDia(datos.rutinas, datos.sesiones, new Date()) };
    var hechasDe = function (id) { var s = ent.estado(); return ((s && s.ultimas) || []).filter(function (u) { return u.ejercicio_id === id }) };
    var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], DC = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    var y = function (l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] };
    var nombresZonas = function (z) { return y(Object.keys(z).map(function (m) { return E.NOMBRE_M[m] })) };
    var corporal = function (e) { var q = E.norm(e && e.equipo); return !q || q === 'ninguno' || q.indexOf('corporal') >= 0 || q.indexOf('body') >= 0 };
    var arriba = function () { if (K && K.arriba) K.arriba() };
    function ponLed(s, t, den, et) { s.textContent = String(t) + (den ? ' de ' + den : ''); if (et) s.setAttribute('aria-label', et); return s }
    var led = function (cls, t, den, et) { return ponLed(h('span', 'num' + (cls ? ' ' + cls : '')), t, den, et) };
    var tecla = function (cls, txt, f, et) { return boton('tecla' + (cls ? ' ' + cls : ''), txt, f, et) };
    var teclaIco = function (cls, n, txt, f, et) { return conIco('tecla' + (cls ? ' ' + cls : ''), n, txt, f, et) };
    var golpe = function () {};
    var mini = function (e) { return foto(e, 'mini') };
    var cara = function (c, cls) { var s = h('span', 'kai-c' + (cls ? ' ' + cls : '')), i = h('img'); i.setAttribute('src', 'kai/cara-' + c + '-96.webp'); i.setAttribute('alt', ''); i.setAttribute('decoding', 'async'); s.setAttribute('aria-hidden', 'true'); s.appendChild(i); return s };
    var etiqueta = function (n, t) { n.setAttribute('aria-label', t); n.setAttribute('role', 'img'); return n };
    var recien = null;
    var rutIco = function (n, cls) { var s = h('span', 'ico k-ri' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg class="i" viewBox="0 0 24 24">' + (E.ICONOS_RUTINA[n] || E.ICONOS_RUTINA.pesa) + '</svg>'; return s };
    var icoDe = function (r) { return E.iconoRutina(r, r ? itemsDe(r.id) : [], datos.ejercicios, r && iconosR[r.id]) };
    var tit = function (t, s) { return h('div', 'tit', null, [h('h2', null, t), s != null ? h('span', null, s) : null]) };
    var kgTxt = function (p) { return (p && p.peso_kg ? E.kg(p.peso_kg) + ' kg × ' : '× ') + (p ? p.reps : 0) };
    var corto = function (p) { return p ? (p.peso_kg ? E.kg(p.peso_kg) + ' × ' : '× ') + p.reps : '–' };
    var miles = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.') };
    var gym = function (g) { return E.GIMNASIOS[g] || null };
    var kaiActiva = function () { var p = d.getElementById ? d.getElementById('p-kai') : null; return !p || !p.classList || p.classList.contains('activa') };
    var CU = function () { return W.LiosCuerpo || null };
    var cuerpoHoy = function () { var C = CU(), g = C && C.datos(); return g ? C.listo(g, new Date()) : null };
    function kvReloj(r, pre) { return h('div', 'cu-kv ' + r.canal, null, [h('i', 'pip'), h('div', null, null, [h('b', null, (pre || 'Tu reloj: ') + minus(r.titulo.charAt(0)) + r.titulo.slice(1) + (r.viejo ? ' (datos de ayer)' : '')), h('span', null, r.razones.join(' · '))])]) }
    var marco = function () { return (d.getElementById && d.getElementById('app')) || d.body || R };
    function capa(cls, et, cerrar) {
      var ya = capasAntes.indexOf(cls) >= 0; capasAhora.push(cls);
      var ov = h('div', 'k-capa ' + (cls || '') + (ya ? ' ya' : '')); ov.setAttribute('data-seccion', 'entrenador'); fuera.push(ov);
      ov.appendChild(boton('velo', null, cerrar, 'Cerrar'));
      var hj = h('div', 'hoja'); hj.setAttribute('role', 'dialog'); hj.setAttribute('aria-label', et); ov.appendChild(hj);
      if (ov.addEventListener) ov.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') cerrar() });
      marco().appendChild(ov); return hj;
    }
    function marcaGym(g, cls) {
      var s = h('span', 'gym-m' + E.claseGym(g) + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); s.appendChild(h('i', 'gym-dot'));
      return s;
    }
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
    function tocable(n, f) {
      var g = function (ev) { var t = ev.target && ev.target.closest ? ev.target.closest('[data-m]') : null; if (t) f(t.getAttribute('data-m')) };
      if (n.addEventListener) { n.addEventListener('click', g); n.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); g(ev) } }) }
    }


    var rotas = 0;
    function foto(e, cls) {
      var espera = !!(sb && sb.storage && E.rutasFoto(e) && pidiendo[e.foto] !== 'mal');
      var im = E.imagenDe(e, indice, fotos, Date.now(), { espera: espera }); if (!im || im.tipo !== 'foto') firmar.push(e);
      var f = h('span', 'foto ' + (cls || '') + ' t-' + (im ? im.tipo : 'nada') + (im && im.src.length === 2 ? ' dos' : ''));
      if (im && im.tipo === 'espera') { f.appendChild(ico('pesa')); return f }
      var zg = (!im || im.tipo === 'grupo') ? E.musculo(e.grupo_muscular) : null;
      if (zg) { var nz = {}; nz[zg] = 3; f.className += ' t-cuerpo'; f.innerHTML = cuerpoSvg(E.DETRAS[zg] ? 'b' : 'f', nz); return f }
      if (im) im.src.forEach(function (u, k) {
        var i = h('img', 'ent-foto ent-foto-' + im.tipo); i.setAttribute('src', u); i.setAttribute('alt', k ? '' : (e.nombre || 'Ejercicio')); i.setAttribute('decoding', 'async'); i.setAttribute('loading', 'lazy');
        if (im.tipo === 'foto' && i.addEventListener) i.addEventListener('error', function () { if (pidiendo[e.foto] === 'mal') return; pidiendo[e.foto] = 'mal'; delete fotos[e.foto]; ponLS('lios-ent-fotos2', fotos); if (!rotas++ && typeof setTimeout === 'function') setTimeout(function () { rotas = 0; repinta() }, 300) });
        f.appendChild(i) });
      else f.appendChild(ico('pesa'));
      return f;
    }

    function repinta() { var a = d.activeElement; if (a && a.tagName === 'INPUT' && R.contains && R.contains(a)) { porRepintar = true; return } dibuja() }
    if (R.addEventListener) R.addEventListener('focusout', function () { if (porRepintar && typeof setTimeout === 'function') setTimeout(function () { var a = d.activeElement; if (porRepintar && !(a && a.tagName === 'INPUT' && R.contains(a))) { porRepintar = false; dibuja() } }, 150) });
    function dibuja() {
      porRepintar = false; capasAntes = capasAhora; capasAhora = [];
      R.innerHTML = ''; firmar = []; tReloj = null; kcPuesto = false; dock = null; dockF = null; dockTxt = '';
      semFuera.concat(fuera).forEach(function (n) { if (n.parentNode && n.parentNode !== R && n.parentNode.removeChild) n.parentNode.removeChild(n) }); semFuera = []; fuera = [];
      var guarda = h('div', 'k-guarda'); guarda.hidden = true;
      if (pk) dibujaPicker(); else if (ed) dibujaEditor(); else if (finV && plan) finVista(); else if (ficha) vFicha(ficha); else if (plan && sesion) entrenoV();
      else { cabecera(); var pkF = placaKai(); if (pkF) R.appendChild(pkF); ({ hoy: vHoy, progreso: vProgreso, catalogo: vCatalogo, rutinas: vRutinas })[vista]() }
      R.className = 'k-raiz' + (fase ? ' f1' : '') + (plan ? E.claseGym(plan.gimnasio) : '');
      if (kc && !kcPuesto) { guarda.appendChild(kc); R.appendChild(guarda) }
      if (inicio) hojaInicio(); if (cambio) hojaCambio(); if (confirma) hojaDescarta();
      if (K && K.sesion) K.sesion(false);
      flota();
      pideFirma(firmar);
    }
    function abreChat() {
      var va = function () { W.LiosKaiChat.abre({ sb: sb, E: E, gimnasio: E.ultimoGimnasio(datos.sesiones), alCambios: aplicaDeKai, yaAplicado: yaAplicado }) };
      if (W.LiosKaiChat) return va();
      var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = 'secciones/kai_chat.css'; d.head.appendChild(l);
      var s = d.createElement('script'); s.src = 'secciones/kai_chat.js'; s.onload = va; d.head.appendChild(s);
    }
    function botonKaiVivo() { var b = boton('e-kai-b', null, chatVivo, 'Hablar con Kai sin salir del entreno'); b.appendChild(cara('sonrisa')); var i = h('span', 'ico'); i.setAttribute('aria-hidden', 'true'); i.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/></svg>'; b.appendChild(i); return b }
    function botonChat() { var b = boton('k-chat', null, abreChat, 'Hablar con Kai'), i = h('span', 'ico'); i.setAttribute('aria-hidden', 'true'); i.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></svg>'; b.appendChild(i); b.appendChild(h('span', null, 'chat')); return b }
    function botonRutinas() {
      var b = boton('k-rutb' + (vista === 'rutinas' ? ' on' : ''), null, function () { vista = 'rutinas'; dibuja(); arriba() }, 'Tus rutinas');
      b.setAttribute('aria-pressed', vista === 'rutinas' ? 'true' : 'false'); b.appendChild(ico('lista')); return b;
    }
    function cabecera() {
      var r0 = rutinaHoy(), ahora = new Date();
      var ante = DIAS[ahora.getDay()] + ' ' + ahora.getDate() + ' de ' + MESES[ahora.getMonth()];
      var seg = h('div', 'seg'); seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Vista de Kai');
      [['hoy', 'hoy'], ['progreso', 'progreso'], ['catalogo', 'ejercicios']].forEach(function (v) { var b = boton('', v[1], function () { vista = v[0]; dibuja(); arriba() }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', vista === v[0] ? 'true' : 'false'); seg.appendChild(b) });
      R.appendChild(h('header', 'k-cab', null, [h('div', 'k-t', null, [h('div', 'k-h1f', null, [cara('sonrisa', 'cab'), h('h1', 'k-h1', 'Kai'), botonRutinas(), botonChat()]), h('p', 'ante', mayus(ante) + (plan ? ' · entreno en marcha' : r0 ? ' · día de ' + minus(r0.nombre) : E.esDescanso(datos.rutinas, ahora) ? ' · día de descanso' : ''))]), seg]));
      if (aviso && avisoT && Date.now() > avisoT) { aviso = ''; avisoT = 0 }
      if (pendientes || aviso) R.appendChild(h('p', 'k-red', aviso || (pendientes + (pendientes === 1 ? ' cambio sin subir' : ' cambios sin subir') + ' · se suben solos con red')));
    }

    function vHoy() {
      var ahora = new Date(), hoy = E.hoyISO(ahora), dp = E.diasPlan(datos.rutinas), s = ent.estado();
      var hechos = {}; datos.sesiones.forEach(function (x) { if (x && x.fecha) hechos[x.fecha] = 1 }); if (s) hechos[s.fecha] = 1;
      var res = plan ? null : resumenHoy(hoy);
      if (res) R.appendChild(tarjetaResumen(res));
      if (res && res.sesiones.length && !verPlan) R.appendChild(conIco('k-verplan', 'chev', 'ver plan', function () { verPlan = true; dibuja() }, 'Ver el plan de hoy'));
      else R.appendChild(tarjetaHoy(ahora, hoy));
      if (!plan) { var cv = curva(hoy); if (cv) R.appendChild(cv) }
      miSemana(ahora, hoy, hechos, dp);
      var su = sueno(); if (su) R.appendChild(su);
    }
    function curva(hoy) {
      var r0 = rutinaHoy(), ids = (r0 ? itemsDe(r0.id).map(function (q) { return q.ejercicio_id }) : []), elegido = null, hist = null;
      var ultimas = E.valida(datos.sesiones).filter(function (x) { return x && x.rutina_id }).sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) });
      ultimas.forEach(function (s) { if (!r0 || s.rutina_id === r0.id) return; itemsDe(s.rutina_id).forEach(function (q) { if (ids.indexOf(q.ejercicio_id) < 0) ids.push(q.ejercicio_id) }) });
      ids.some(function (id) { var x = E.historialEj(datos.series, datos.sesiones, id).filter(function (s) { return s.fecha <= hoy && s.series.some(function (q) { return q.peso_kg > 0 }) }); if (x.length >= 2) { elegido = id; hist = x; return true } return false });
      if (!elegido) {
        var e0 = ids.length ? ej(ids[0]) : null; if (!e0 || !e0.nombre) return null;
        return h('section', 'k-curva vacia', null, [h('p', 'kc-ante', minus(e0.nombre) + ' · tu curva'), h('p', 'kc-vac', 'Sale tras dos entrenos con peso. Apunta los kilos y aquí verás cómo subes.')]);
      }
      var pts = hist.slice(0, 8).reverse().map(function (s) { return { f: s.fecha, v: Math.max.apply(null, s.series.map(function (q) { return q.peso_kg })) } });
      var e = ej(elegido), v0 = pts[0].v, v1 = pts[pts.length - 1].v, dif = Math.round((v1 - v0) * 100) / 100, sem = Math.max(1, Math.round((dia0(pts[pts.length - 1].f) - dia0(pts[0].f)) / 6048e5));
      var lo = Math.min.apply(null, pts.map(function (p) { return p.v })), hi = Math.max.apply(null, pts.map(function (p) { return p.v })), span = Math.max(hi - lo, 2.5);
      var X = function (i) { return pts.length === 1 ? 160 : 6 + i * 308 / (pts.length - 1) }, Y = function (v) { return 74 - (v - lo) / span * 58 };
      var linea = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1) }).join(' ');
      var svg = '<svg viewBox="0 0 320 84" preserveAspectRatio="none" class="kc-graf" aria-hidden="true"><path class="gu" d="M0 74H320M0 45H320M0 16H320"/><path class="a" d="' + linea + ' L' + X(pts.length - 1).toFixed(1) + ' 84 L' + X(0).toFixed(1) + ' 84Z"/><path class="l" pathLength="1" d="' + linea + '"/></svg>';
      var punto = h('i', 'kc-pt'); estilo(punto, 'left', (X(pts.length - 1) / 320 * 100).toFixed(1) + '%'); estilo(punto, 'top', (Y(v1) / 84 * 100).toFixed(1) + '%');
      var g = h('div', 'kc-g'); g.innerHTML = svg;
      pts.slice(0, -1).forEach(function (p, i) { var m = h('i', 'kc-pm'); estilo(m, 'left', (X(i) / 320 * 100).toFixed(1) + '%'); estilo(m, 'top', (Y(p.v) / 84 * 100).toFixed(1) + '%'); g.appendChild(m) });
      g.appendChild(punto);
      var val = h('span', 'led brilla kc-led'); if (W.LiosLed) W.LiosLed.pon(val, E.kg(v1), null, E.kg(v1) + ' kilos'); else val.textContent = E.kg(v1); val.appendChild(h('span', 'uni', 'kg'));
      var b = boton('k-curva', null, function () { ficha = elegido; dibuja(); arriba() }, 'Progreso de ' + e.nombre + ': ' + E.kg(v1) + ' kg, ' + (dif > 0 ? 'sube ' + E.kg(dif) + ' kg' : dif < 0 ? 'baja ' + E.kg(-dif) + ' kg' : 'igual') + ' en ' + sem + (sem === 1 ? ' semana' : ' semanas') + '. Abrir su progreso');
      b.appendChild(h('div', 'kc-cab', null, [h('div', 'kc-iz', null, [h('p', 'kc-ante', minus(e.nombre) + ' · ' + sem + (sem === 1 ? ' semana' : ' semanas')), val]),
        h('span', 'kc-dif' + (dif > 0 ? ' sube' : dif < 0 ? ' baja' : ''), (dif > 0 ? '+' : dif < 0 ? '−' : '= ') + E.kg(Math.abs(dif)) + ' kg')]));
      b.appendChild(g);
      return b;
    }
    function vRutinas() {
      R.appendChild(conIco('k-volver', 'atras', 'tus rutinas', function () { vista = 'hoy'; dibuja(); arriba() }, 'Volver a hoy'));
      var l = h('ul', 'lista k-ruts');
      pesas().forEach(function (x) {
        var ds = (x.dias || []).slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7) }).map(function (q) { return DC[q] }).join(' · '), n = itemsDe(x.id).length;
        var b = boton('fila', null, function () { abreEditor(x) }, 'Editar ' + x.nombre);
        b.appendChild(rutIco(icoDe(x)));
        b.appendChild(h('span', 'eje-t', null, [h('span', 't', x.nombre), h('span', 's', (ds || 'sin día') + ' · ' + n + (n === 1 ? ' ejercicio' : ' ejercicios'))])); b.appendChild(ico('lapiz', 'tenue'));
        l.appendChild(h('li', null, null, [b]));
      });
      if (!pesas().length) l.appendChild(h('li', 'vacio', 'Aún no tienes rutinas: crea una o entrena libre.'));
      R.appendChild(l);
      R.appendChild(h('div', 'k-dos', null, [conIco('btn sec', 'mas', 'Nueva rutina', function () { abreEditor(null) }, 'nueva rutina'), conIco('btn sec', 'play', 'Entreno libre', libre, 'entreno libre')]));
      if (!pesas().length) return;
      var hoyD = new Date().getDay(), sem = h('ul', 'k-rsem'); sem.setAttribute('aria-label', 'Tu semana de rutinas');
      [1, 2, 3, 4, 5, 6, 0].forEach(function (q) {
        var r = pesas().filter(function (x) { return (x.dias || []).indexOf(q) >= 0 })[0], li = h('li', 'k-rsd' + (q === hoyD ? ' hoy' : '') + (r ? '' : ' libre'));
        var b = r ? boton('k-rsb', null, function () { abreEditor(r) }, DIAS[q] + ': ' + r.nombre + '. Editar') : h('div', 'k-rsb');
        b.appendChild(h('span', 'k-rsl', DC[q])); b.appendChild(h('span', 'k-rsn', r ? r.nombre : 'descanso')); if (q === hoyD) b.appendChild(h('span', 'k-rsh', 'hoy'));
        li.appendChild(b);
        sem.appendChild(li);
      });
      R.appendChild(h('p', 'h-pre k-rsem-t', 'tu semana'));
      R.appendChild(sem);
    }
    var pesas = function () { return datos.rutinas.filter(function (r) { return r.activa !== false && !E.esCorrer(r) }).sort(function (a, b) { return String(a.creado || a.nombre).localeCompare(String(b.creado || b.nombre)) }) };
    function sueno() {
      var sh = leeLS('lios-salud-hoy'), s = sh && sh.sueno, hoy = E.hoyISO(), hs = null, q = null;
      if (s && s.noche === hoy && s.horas != null) { hs = +s.horas; q = s.calidad } else { var m = leeLS('lios-sueno-7') || {}; if (m[hoy] != null) hs = +m[hoy] }
      if (hs == null || !(hs >= 0)) return null;
      var mins = Math.round(hs * 60), txt = Math.floor(mins / 60) + ' h ' + String(mins % 60).padStart(2, '0') + ' min';
      var b = boton('k-sueno', null, function () { if (W.LiosApp && W.LiosApp.ve) W.LiosApp.ve('salud') }, 'Anoche dormiste ' + txt + '. Abrir salud');
      b.appendChild(ico('luna')); b.appendChild(h('span', 'eje-t', null, [h('span', 't', 'Anoche dormiste ' + txt), h('span', 's', (q ? 'calidad ' + q + ' de 5 · ' : '') + (hs < 6 ? 'poco: hoy no fuerces récords' : hs >= 7 ? 'bien descansado' : 'algo justo'))]));
      return b;
    }
    function resumenPlan(nombre, its, g, sens) {
      var pv = E.previasEn(datos.series, datos.sesiones, null, g), sube = [];
      its.forEach(function (q) { var p = E.propuestaKai(ultimaDe(q.ejercicio_id, pv), q, false, { previas: pv[q.ejercicio_id], sensacion: sens, paso: E.pasoDe(ej(q.ejercicio_id)) }); if (p.sube) sube.push(minus(ej(q.ejercicio_id).nombre)) });
      var t = 'Hoy: ' + nombre + ' · ' + its.length + (its.length === 1 ? ' ejercicio' : ' ejercicios');
      return t + (sube.length ? ' · sube ' + E.kg(E.PASO_PESO) + ' kg en ' + y(sube.slice(0, 2)) + (sube.length > 2 ? ' y ' + (sube.length - 2) + ' más' : '') : '');
    }
    var ultimaDe = function (id, pv) { var l = pv && pv[id]; return l && l.length ? l[l.length - 1] : datos.ultima[id] || null };
    function resumenHoy(hoy) {
      var C = CU(), gd = C && C.datos(), hoyS = datos.sesiones.filter(function (x) { return x && x.fecha === hoy });
      return E.resumenDia(datos, hoy, gd ? { cardio: C.cardio(gd.acts), fuerza: C.empareja(hoyS, gd.acts) } : null);
    }
    var esBici = function (t) { return t === 'bici' };
    function tarjetaResumen(res) {
      var c = h('article', 'hoycard k-res'), pon = function (n) { c.appendChild(n) };
      pon(h('p', 'ante', null, [h('i', 'pip'), h('span', null, 'Hoy · ' + (res.sesiones.length ? 'hecho' : 'tu reloj'))]));
      res.sesiones.forEach(function (s) {
        var r = datos.rutinas.filter(function (x) { return x.id === s.rutina_id })[0];
        pon(h('div', 'hc-tf', null, [rutIco(r ? icoDe(r) : 'pesa'), h('h2', 'hc-t', s.nombre), s.subidas ? h('span', 'kr-sube', s.subidas + (s.subidas === 1 ? ' sube' : ' suben')) : null]));
        pon(h('p', 's', E.sesTxt(s)));
        var l = h('ul', 'kr-ejs');
        s.ejercicios.forEach(function (e) { l.appendChild(h('li', null, null, [h('span', 'kr-n', null, [h('b', null, e.nombre), h('span', 'kr-sr', E.seriesTxt(e.series).replace(/, /g, ' · '))]), e.mejora ? h('span', 'kr-up' + (/^\+/.test(e.mejora) ? '' : ' vol'), e.mejora) : null])) });
        pon(l);
      });
      if (res.cardio.length) {
        var lc = h('ul', 'kr-car');
        res.cardio.forEach(function (a) { var i = a.carrera ? rutIco('correr') : esBici(a.tipo) ? rutIco('bici') : ico('crono'); lc.appendChild(h('li', null, null, [i, h('span', null, E.actTxt(a))])) });
        pon(lc);
      }
      pon(vistazo(res));
      return c;
    }
    function vistazo(res) {
      var txt = E.textoResumen(res), mio = vz && vz.fecha === res.fecha ? vz : null, caja = h('div', 'kr-vz');
      if (mio && mio.texto) caja.appendChild(h('div', 'kr-kai', null, [cara('sonrisa'), h('p', null, mio.texto)]));
      else if (mio && mio.estado === 'esperando') caja.appendChild(h('div', 'kr-kai espera', null, [cara('serio'), h('p', null, Date.now() - mio.t > 120000 ? 'Kai lo mira en cuanto pueda.' : 'Kai está mirando tu entreno…')]));
      else if (mio && mio.estado === 'error') caja.appendChild(h('p', 'kr-err', 'No se pudo pedir. Prueba con red.'));
      if (!(mio && mio.estado === 'esperando') && !(mio && mio.texto && mio.firma === txt)) caja.appendChild(conIco('btn sec kr-vz-b', 'kai', mio && mio.texto ? 'otro vistazo' : 'vistazo de Kai', function () { pideVistazo(res.fecha, txt) }, 'Pedir a Kai un vistazo rápido al entreno de hoy'));
      if (mio && mio.estado === 'esperando') sigueVistazo();
      return caja;
    }
    function pideVistazo(fecha, txt) {
      if (!sb) { vz = { fecha: fecha, estado: 'error', t: Date.now() }; dibuja(); return }
      var id = uuid(); vz = { fecha: fecha, id: id, firma: txt, estado: 'esperando', t: Date.now() }; ponLS('lios-kai-vistazo', vz); dibuja();
      Promise.resolve(sb.from('kai_chat').insert({ id: id, de: 'dueno', texto: 'Vistazo rápido a mi entreno de hoy', estado: 'nuevo', contexto: { modo: 'rapido', resumen: txt } })).then(function (r) {
        if (r && r.error) { vz = { fecha: fecha, estado: 'error', t: Date.now() }; ponLS('lios-kai-vistazo', vz); repinta() }
      }, function () { vz = { fecha: fecha, estado: 'error', t: Date.now() }; ponLS('lios-kai-vistazo', vz); repinta() });
    }
    function sigueVistazo() {
      if (vzT || !sb || typeof setTimeout !== 'function') return;
      vzT = setTimeout(function () {
        vzT = null; var v = vz; if (!v || v.estado !== 'esperando' || !v.id) return;
        Promise.resolve(sb.from('kai_chat').select('texto').eq('responde_a', v.id).eq('de', 'kai').limit(1)).then(function (r) {
          var f = r && !r.error && r.data && r.data[0];
          if (f && vz === v) { vz = Object.assign({}, v, { estado: 'listo', texto: String(f.texto || '').slice(0, 700) }); ponLS('lios-kai-vistazo', vz); repinta() }
          else if (vz === v && Date.now() - v.t < 600000) sigueVistazo()
        }, function () { if (vz === v && Date.now() - v.t < 600000) sigueVistazo() });
      }, 4000);
    }
    function tarjetaHoy(ahora, hoy) {
      var gc = (plan && plan.gimnasio) || gymUsado();
      var c = h('article', 'hoycard' + E.claseGym(gc)), s = ent.estado(), r0 = rutinaHoy(), its = r0 ? itemsDe(r0.id) : [], dia = DIAS[ahora.getDay()];
      var pon = function (n) { c.appendChild(n) }, consejo = function () { if (kc) { pon(h('div', 'k-consejo', null, [kc])); kcPuesto = true } };
      if (plan) {
        var hs = s ? (s.ultimas || []).length : 0, g = gym(plan.gimnasio);
        pon(h('p', 'ante', null, [h('i', 'pip late'), h('span', null, 'En marcha' + (g ? ' · ' + g.corto : ''))]));
        pon(h('h2', 'hc-t', plan.nombre));
        pon(h('p', 's', hs + (hs === 1 ? ' serie hecha' : ' series hechas') + ' · ' + E.mm((Date.now() - (plan.t0 || Date.now())) / 1000)));
        pon(listaSesion(plan.items, true));
        pon(conIco('btn prin ancha', 'play', 'Volver al entreno', function () { sesion = true; dibuja(); arriba() }, 'Seguir el entreno'));
        return c;
      }
      if (r0 && E.esCorrer(r0)) {
        pon(h('p', 'ante', 'Hoy · ' + dia)); pon(h('div', 'hc-tf', null, [rutIco('correr'), h('h2', 'hc-t', 'Correr')])); pon(h('p', 's', 'Hoy toca correr. Las pesas descansan.')); consejo();
        return c;
      }
      if (r0 && its.length) {
        var ya = datos.sesiones.some(function (x) { return x.fecha === hoy && x.rutina_id === r0.id }), series = its.reduce(function (a, q) { return a + (+q.series_obj || 3) }, 0);
        var rr = cuerpoHoy(), mins = Math.max(15, Math.round(series * 3 / 5) * 5), e1 = ej(its[0].ejercicio_id);
        var rp = resumenPlan(r0.nombre, its, E.ultimoGimnasio(datos.sesiones), rr && !rr.viejo ? rr.sens : null), sube = rp.split(' · sube ')[1];
        c.className += ' k-heroe';
        pon(h('div', 'kh-dib', null, [foto(e1, 'kh-f'), h('div', 'kh-enc', null, [h('div', 'kh-tt', null, [h('p', 'kh-ante', 'hoy · ' + dia + (ya ? ' · ya hecho' : '')), h('h2', 'hc-t', r0.nombre)]), rutIco(icoDe(r0), 'kh-ri')])]));
        var cu = h('div', 'kh-cu'), dato = function (i, t) { return h('span', 'kh-chip', null, [i ? ico(i) : null, h('span', null, t)]) };
        var ve = boton('kh-chip k-verejs' + (verEjs ? ' on' : ''), null, function () { verEjs = !verEjs; dibuja() }, verEjs ? 'Ocultar los ejercicios de hoy' : 'Ver los ejercicios de hoy');
        ve.appendChild(ico('pesa')); ve.appendChild(h('span', null, its.length + (its.length === 1 ? ' ejercicio' : ' ejercicios'))); ve.appendChild(ico('chev', 'kv-chev'));
        ve.setAttribute('aria-expanded', verEjs ? 'true' : 'false');
        cu.appendChild(h('div', 'kh-chips', null, [ve, dato('crono', 'unos ' + mins + ' min'), dato(null, series + ' series')]));
        if (verEjs) cu.appendChild(listaSesion(its, false));
        if (kc) { cu.appendChild(h('div', 'k-consejo', null, [kc])); kcPuesto = true }
        else if (sube && !ya) cu.appendChild(h('div', 'kh-dice', null, [cara('guino'), h('p', null, 'Hoy sube ' + sube + '.')]));
        else if (rr && !ya) cu.appendChild(kvReloj(rr));
        cu.appendChild(conIco('btn prin ancha', 'play', ya ? 'Otra vez' : 'Empezar', function () { empiezaPlan(planDe(r0)) }, 'Empezar ' + r0.nombre));
        pon(cu);
        return c;
      }
      var sig = null; for (var k = 1; k < 7 && !sig; k++) { var f = new Date(ahora); f.setDate(ahora.getDate() + k); var r = E.rutinaDelDia(datos.rutinas, datos.sesiones, f); if (r) sig = [k === 1 ? 'mañana' : 'el ' + DIAS[f.getDay()], r] }
      if (E.esDescanso(datos.rutinas, ahora)) { pon(h('p', 'ante', 'Hoy · ' + dia)); pon(h('h2', 'hc-t', 'Descanso')); pon(h('p', 's', 'Hoy toca recuperar.' + (sig ? ' ' + mayus(sig[0]) + ', ' + minus(sig[1].nombre) + '.' : ''))); pon(conIco('btn sec ancha', 'play', 'Entreno libre', libre, 'entreno libre')) }
      else {
        pon(h('p', 'ante', 'Hoy · ' + dia)); pon(h('h2', 'hc-t', r0 ? r0.nombre : 'Sin plan')); pon(h('p', 's', r0 ? 'Esta rutina aún no tiene ejercicios: añádelos en «tus rutinas» (arriba a la derecha).' : 'Aún no hay plan. Crea tu primera rutina o entrena libre.'));
        if (!pesas().length) pon(h('div', 'k-dos', null, [conIco('btn sec', 'mas', 'Nueva rutina', function () { abreEditor(null) }, 'nueva rutina'), conIco('btn sec', 'play', 'Entreno libre', libre, 'entreno libre')]));
      }
      consejo();
      return c;
    }
    function listaSesion(items, conHechas) {
      var l = h('ul', 'sesion'), pv = E.previasEn(datos.series, datos.sesiones, ent.estado() && ent.estado().id, (plan && plan.gimnasio) || E.ultimoGimnasio(datos.sesiones));
      items.forEach(function (q) {
        var e = ej(q.ejercicio_id), n = Math.max(q.series_obj || 3, 1), hs = hechasDe(q.ejercicio_id).length, u = ultimaDe(q.ejercicio_id, pv);
        var p = !conHechas && E.propuestaKai(u, q, false, { previas: pv[q.ejercicio_id], paso: E.pasoDe(ej(q.ejercicio_id)) });
        l.appendChild(h('li', 'ej', null, [mini(e), h('span', 'n', null, [h('span', 'so', n + ' series × ' + (q.reps_obj || 8)), h('b', null, e.nombre),
          conHechas ? h('span', 's', hs + ' de ' + n + ' hechas') : u && u.peso_kg ? h('span', 's' + (p && p.sube ? ' sube' : ''), p && p.sube ? 'sube a ' + E.kg(p.peso_kg) + ' kg' : 'última: ' + E.kg(u.peso_kg) + ' kg') : null])]));
      });
      return l;
    }
    function pideFirma(lista) {
      if (!sb || !sb.storage) return;
      var t = Date.now(), visto = {}, faltan = lista.filter(function (e) { var ok = e && E.rutasFoto(e) && !pidiendo[e.foto] && !visto[e.foto] && !E.firmadas(fotos, e, t); if (ok) visto[e.foto] = 1; return ok });
      for (var i = 0; i < faltan.length; i += 100) (function (l) {
        var rutas = []; l.forEach(function (e) { pidiendo[e.foto] = 1; rutas = rutas.concat(E.rutasFoto(e)) });
        Promise.resolve(sb.storage.from('ejercicios').createSignedUrls(rutas, E.FIRMA_S)).then(function (x) {
          var u = !x || x.error || !x.data ? [] : x.data.map(function (q) { return q && q.signedUrl }), ahora = Date.now(), alguna = false;
          l.forEach(function (e, k) { var par = u.slice(2 * k, 2 * k + 2); fotos = E.guardaFirma(fotos, e.foto, par.length === 2 && par[0] && par[1] ? par : null, ahora); var ok = !!E.firmadas(fotos, e, ahora); pidiendo[e.foto] = ok ? 1 : 'mal'; alguna = true });
          ponLS('lios-ent-fotos2', fotos); if (alguna) repinta();
        }).catch(function () { l.forEach(function (e) { pidiendo[e.foto] = 'mal' }); repinta() });
      })(faltan.slice(i, i + 100));
    }

    function miSemana(ahora, hoy, hechos, dp) {
      var sem = E.semana(datos.rutinas), sin = typeof navigator !== 'undefined' && navigator.onLine === false;
      var lunes = new Date(ahora); lunes.setDate(ahora.getDate() - ((ahora.getDay() + 6) % 7));
      var hechas = dp.filter(function (x) { var f = new Date(lunes); f.setDate(lunes.getDate() + ((x.dia + 6) % 7)); return hechos[E.hoyISO(f)] }).length;
      var caja = h('section', 'secu');
      caja.appendChild(tit('esta semana', dp.length ? hechas + ' de ' + dp.length : null));
      var fila = h('div', 'msem'); fila.setAttribute('role', 'group'); fila.setAttribute('aria-label', 'Qué toca cada día');
      sem.forEach(function (x) {
        var f = new Date(lunes); f.setDate(lunes.getDate() + ((x.dia + 6) % 7)); var i = E.hoyISO(f), ya = !!hechos[i], esHoy = i === hoy, antes = i < hoy;
        var corto = x.tipo === 'rutina' ? minus(x.rutina.nombre).split(/[\s,]+/)[0] : x.tipo === 'correr' ? 'correr' : x.tipo === 'turno' ? 'turno' : 'descanso';
        var nuevo = semRecien && semRecien.dia === x.dia && Date.now() - semRecien.t < 500;
        var b = boton('md md-' + x.tipo + (esHoy ? ' hoy' : '') + (ya ? ' ya' : '') + (antes ? ' antes' : '') + (nuevo ? ' recien' : ''), null, function () { semH = { dia: x.dia }; dibuja() },
          DIAS[x.dia] + ': ' + (x.tipo === 'rutina' ? minus(x.rutina.nombre) : x.tipo === 'turno' ? 'por turnos' : x.tipo) + (ya ? ', hecho' : esHoy ? ', hoy' : '') + '. Cambiar');
        b.appendChild(h('span', 'md-d', DC[x.dia]));
        b.appendChild(x.tipo === 'rutina' ? rutIco(icoDe(x.rutina), 'md-i') : ico(x.tipo === 'correr' ? 'correr' : x.tipo === 'descanso' ? 'luna' : 'pesa', 'md-i'));
        b.appendChild(h('span', 'md-n', corto)); b.appendChild(h('i', 'md-p'));
        if (nuevo) estilo(b, 'animation-delay', -(Date.now() - semRecien.t) + 'ms');
        fila.appendChild(b);
      });
      caja.appendChild(fila);
      R.appendChild(caja);
      if (pendientes && (sin || aviso)) R.appendChild(h('p', 'msem-red', sin ? 'sin red · se sube sola al volver' : 'sin subir · inicia sesión en hoy'));
      if (semUndo) avisoDeshacer();
      if (semH) hojaSemana(sem.filter(function (x) { return x.dia === semH.dia })[0]);
    }
    function avisoDeshacer() {
      var u = semUndo, pasado = Date.now() - u.t, av = h('div', 'msem-aviso', null, [h('span', 'ma-t', null, [h('b', null, DIAS[u.dia]), h('span', null, ' → ' + u.txt)]), conIco('deshaz tecla', 'vuelta', 'deshacer', deshazSemana, 'Deshacer el último cambio'), h('i', 'ma-barra')]);
      av.setAttribute('data-seccion', 'entrenador'); av.setAttribute('role', 'status'); estilo(av, '--ma-pasado', -pasado + 'ms');
      semFuera.push(av); (d.body || R).appendChild(av);
    }
    function hojaSemana(x) {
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
        op(r.id, ico('pesa'), 'md-rutina', minus(r.nombre), zs || (ids.length ? ids.length + (ids.length === 1 ? ' ejercicio' : ' ejercicios') : 'sin ejercicios'), x.tipo === 'rutina' && x.rutina.id === r.id);
      });
      op('correr', ico('correr'), 'md-correr', 'correr', 'sin pesas: sale de la rotación', x.tipo === 'correr');
      op('descanso', ico('luna'), 'md-descanso', 'descanso', 'recuperar', x.tipo === 'descanso');
      hj.appendChild(l); ov.appendChild(hj); (d.body || R).appendChild(ov);
      if (ov.addEventListener) ov.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { semH = null; dibuja() } });
      hj.setAttribute('tabindex', '-1'); if (hj.focus) hj.focus({ preventScroll: true });
    }
    function cambiaSemana(c, dia, undo) {
      datos.rutinas = E.aplicaSemana(datos.rutinas, c); guardaCache();
      semUndo = undo; semRecien = { dia: dia, t: Date.now() }; semH = null;
      if (undo) { undo.t = Date.now(); if (typeof setTimeout === 'function') setTimeout(function () { if (semUndo === undo) { semUndo = null; dibuja() } }, 5000) }
      if (typeof navigator !== 'undefined' && navigator.vibrate && !quieto()) navigator.vibrate(8);
      if (W.dispatchEvent && typeof CustomEvent === 'function') W.dispatchEvent(new CustomEvent('lios-semana'));
      dibuja();
      return E.encolaSemana(cola, null, c).then(sube);
    }
    function eligeDia(dia, destino) {
      var c = E.asignaDia(datos.rutinas, dia, destino, { uuid: uuid, conTipo: datos.conTipo === true });
      if (!c) { semH = null; dibuja(); return Promise.resolve() }
      return cambiaSemana(c, dia, { antes: c.antes, dia: dia, txt: destino === 'correr' || destino === 'descanso' ? destino : minus((datos.rutinas.filter(function (r) { return r.id === destino })[0] || {}).nombre) });
    }
    function deshazSemana() { var u = semUndo; if (!u) return Promise.resolve(); return cambiaSemana(E.deshazSemana(u.antes), u.dia, null) }

    var SENS = ['', 'Fatal', 'Cansado', 'Normal', 'Bien', 'Genial'];
    function empiezaPlan(p) { if (plan) { sesion = true; dibuja(); return } var rr = cuerpoHoy(), rs = rr && !rr.viejo ? rr : null; inicio = { p: p, g: gymUsado() || Object.keys(E.GIMNASIOS)[0] || null, s: rs ? rs.sens : null, r: rs, auto: !!rs }; dibuja() }
    function hojaInicio() {
      var marca = function (grupo, b) { (grupo.hijos || grupo.childNodes || []).forEach(function (x) { var on = x === b; x.className = x.className.replace(/ on\b/g, '') + (on ? ' on' : ''); x.setAttribute('aria-checked', on ? 'true' : 'false') }) };
      var notaTxt = function () { if (inicio.auto && inicio.r && inicio.s === inicio.r.sens) return 'Kai lo ha marcado por tu reloj' + (inicio.s <= 2 ? ': hoy no sube pesos.' : inicio.s >= 4 ? ': si llegas a las repes, sube.' : '.') + ' Cámbialo si no es así.';
        return inicio.s && inicio.s <= 2 ? 'Kai no subirá pesos hoy' + (inicio.s === 1 ? ' y bajará un 10 %.' : '.') : 'Opcional: si vas cansado, Kai no sube pesos.' };
      var hj = capa('k-inicio', 'Empezar el entreno', function () { inicio = null; dibuja() });
      hj.appendChild(h('p', 'ante', 'Empezar'));
      hj.appendChild(h('h3', 'h-tit', inicio.p.nombre));
      var gs = h('div', 'gyms'); gs.setAttribute('role', 'radiogroup'); gs.setAttribute('aria-label', 'Gimnasio');
      Object.keys(E.GIMNASIOS).forEach(function (k) {
        var b = boton('gym' + E.claseGym(k) + (inicio.g === k ? ' on' : ''), null, function () { inicio.g = k; marca(gs, b) }, E.GIMNASIOS[k].nombre);
        b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', inicio.g === k ? 'true' : 'false');
        b.appendChild(h('span', 'gym-t', null, [h('i', 'gym-dot'), h('b', null, E.GIMNASIOS[k].corto)])); gs.appendChild(b);
      });
      if (Object.keys(E.GIMNASIOS).length) { hj.appendChild(h('p', 'h-pre', '¿Dónde entrenas hoy?')); hj.appendChild(gs) }
      hj.appendChild(h('p', 'h-pre', '¿Cómo te encuentras?'));
      if (inicio.r) hj.appendChild(kvReloj(inicio.r, 'Reloj: '));
      var ss = h('div', 'sens'); ss.setAttribute('role', 'radiogroup'); ss.setAttribute('aria-label', 'Cómo te encuentras');
      [1, 2, 3, 4, 5].forEach(function (v) {
        var b = boton('sen' + (inicio.s === v ? ' on' : ''), null, function () { inicio.s = inicio.s === v ? null : v; marca(ss, inicio.s ? b : null); nota.textContent = notaTxt() }, v + ' de 5: ' + SENS[v]);
        b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', inicio.s === v ? 'true' : 'false');
        b.appendChild(h('b', null, String(v))); b.appendChild(h('span', null, SENS[v])); ss.appendChild(b);
      });
      hj.appendChild(ss);
      var nota = hj.appendChild(h('p', 's', notaTxt()));
      hj.appendChild(conIco('btn prin ancha', 'play', 'Empezar', arrancaPlan, 'Empezar el entreno'));
    }
    function arrancaPlan() {
      var p = inicio.p, g = inicio.g, s = inicio.s; inicio = null; ponLS('lios-ent-gym', g);
      plan = p; plan.ej = 0; plan.borr = {}; plan.t0 = Date.now(); plan.gimnasio = g; plan.sensacion = s; guardaPlan();
      sesion = true; finV = false; fin = 0; ponLS('lios-ent-resto', null); nativo('sesion', plan.t0);
      return ent.empieza(p.rutina_id, { gimnasio: g, sensacion: s }).then(function (st) {
        if (st.t0 && st.t0 !== plan.t0) nativo('sesion', st.t0);
        plan.t0 = st.t0 || plan.t0; guardaPlan();
        if (!datos.sesiones.some(function (q) { return q.id === st.id })) datos.sesiones.unshift({ id: st.id, rutina_id: st.rutina_id, fecha: st.fecha, gimnasio: st.gimnasio || null, sensacion: st.sensacion || null });
        guardaCache(); dibuja(); arranca(); arriba(); sube();
      });
    }

    var prevs = function () { var s = ent.estado(); return E.previasEn(datos.series, datos.sesiones, s && s.id, plan && plan.gimnasio) };
    function filas(it, pv) {
      var id = it.ejercicio_id, hs = hechasDe(id), n = Math.max(it.series_obj || 3, hs.length), pend = (plan.borr && plan.borr[id]) || [];
      var u = hs.length ? hs[hs.length - 1] : (pv.length ? pv[pv.length - 1] : datos.ultima[id] || null), p = E.propuestaKai(u, it, hs.length > 0, { previas: hs.length ? null : pv, sensacion: plan.sensacion, paso: E.pasoDe(ej(id)) }), r = [];
      for (var k = 0; k < n; k++) {
        if (k < hs.length) r.push({ hecha: true, id: hs[k].id, peso_kg: +hs[k].peso_kg || 0, reps: +hs[k].reps || 0, previa: pv[k] || null, pr: E.supera(hs[k], pv[k]) });
        else { var b = pend[k - hs.length] || {}; r.push({ hecha: false, j: k - hs.length, peso_kg: b.peso_kg != null ? b.peso_kg : p.peso_kg, reps: b.reps != null ? b.reps : p.reps, previa: pv[k] || null }) }
      }
      return { filas: r, hechas: hs.length, prop: p };
    }
    var minimiza = function () { sesion = false; dibuja(); arriba() };
    var numero = function (v) { var t = String(v == null ? '' : v).replace(',', '.').trim(); return t === '' || !/^\d*\.?\d*$/.test(t) ? NaN : Number(t) };
    function numIn(cls, valor, et, modo, f) {
      var i = h('input', 'num-in ' + cls); i.type = 'text'; i.value = valor; i.setAttribute('inputmode', modo); i.setAttribute('enterkeyhint', 'done'); i.setAttribute('autocomplete', 'off'); i.setAttribute('aria-label', et);
      if (i.addEventListener) { i.addEventListener('input', function () { f(i.value) }); i.addEventListener('focus', function () { if (i.select) i.select() }) }
      return i;
    }
    function entrenoV() {
      var s = ent.estado(), its = plan.items, cur = Math.max(0, Math.min(plan.ej || 0, its.length - 1)), pv = prevs(), g = gym(plan.gimnasio);
      var total = 0, hechas = s ? (s.ultimas || []).length : 0; its.forEach(function (q) { total += Math.max(q.series_obj || 3, hechasDe(q.ejercicio_id).length) });
      var ov = h('section', 'entreno' + E.claseGym(plan.gimnasio)); ov.setAttribute('aria-label', 'Entreno en curso');
      tReloj = h('span', 'e-reloj', E.mm((Date.now() - (plan.t0 || Date.now())) / 1000)); tReloj.setAttribute('aria-label', 'Tiempo de entreno');
      var pr = h('div', 'e-prog' + (total > 40 ? ' liso' : ''));
      if (total > 40) { var bi = h('i'); pr.appendChild(bi); estilo(bi, 'width', (hechas / total * 100).toFixed(1) + '%') }
      else for (var q = 0; q < total; q++) pr.appendChild(h('i', q < hechas ? 'ya' + (recien && q === hechas - 1 && Date.now() - recien.t < 900 ? ' recien' : '') : q === hechas ? 'toca' : null));
      pr.setAttribute('role', 'progressbar'); pr.setAttribute('aria-label', 'Series hechas'); pr.setAttribute('aria-valuemin', '0'); pr.setAttribute('aria-valuemax', String(total)); pr.setAttribute('aria-valuenow', String(hechas));
      ov.appendChild(h('header', 'e-top', null, [
        h('div', 'e-l1', null, [conIco('btn ico-b', 'abajo', null, minimiza, 'Minimizar el entreno'),
          etiqueta(h('span', 'e-gym', null, [plan.gimnasio ? marcaGym(plan.gimnasio, 'medio') : null, h('span', 'e-gym-n', g ? g.corto : 'Entreno libre')]), g ? g.nombre : 'Entreno libre'),
          tReloj, botonKaiVivo(), boton('btn prin peq', 'Terminar', function () { finV = true; dibuja(); arriba() }, 'terminar')]),
        h('div', 'e-l2', null, [h('h2', null, plan.nombre), h('span', 'e-cuenta', null, [h('b', null, String(hechas)), h('span', null, ' de ' + total + ' series')])]),
        pr]));
      var pk3 = placaKai(); if (pk3) ov.appendChild(pk3);
      if (plan.sensacion && plan.sensacion <= 2) ov.appendChild(h('p', 'e-fatiga', plan.sensacion === 1 ? 'Vas justo hoy: Kai baja un 10 % y no busca récords.' : 'Vas cansado: Kai mantiene los pesos hoy.'));
      if (!its.length) ov.appendChild(h('p', 'vacio', 'Este entreno aún no tiene ejercicios.'));
      var l = h('ol', 'e-lista');
      its.forEach(function (it, k) { l.appendChild(tarjetaEj(it, k, k === cur, pv)) });
      ov.appendChild(l);
      ov.appendChild(h('div', 'e-pie', null, [conIco('btn sec ancha', 'mas', 'Añadir ejercicio', anadirEnEntreno, 'Añadir un ejercicio'),
        boton('btn peligro', 'Descartar entreno', function () { confirma = true; dibuja() }, 'Descartar entreno')]));
      R.appendChild(ov);
      if (serUndo) avisoSerie();
    }
    function tarjetaEj(it, k, abierto, pv) {
      var e = ej(it.ejercicio_id), P = pv[it.ejercicio_id] || [], F = filas(it, P), n = F.filas.length, ok = F.hechas >= (it.series_obj || 3);
      var li = h('li', 'e-ej' + (abierto ? ' on' : '') + (ok ? ' hecho' : ''));
      var cab = boton('e-ej-cab', null, function () { plan.ej = k; guardaPlan(); dibuja() }, e.nombre + ': ' + F.hechas + ' de ' + n + ' series' + (abierto ? ', abierto' : '. Abrir'));
      if (abierto) {
        var ult = P.reduce(function (a, s) { return !a || E.supera(s, a) ? s : a }, null), sig = F.filas.filter(function (f) { return !f.hecha })[0];
        dock = h('div', 'e-dib', null, [foto(e, 'e-dibf'), h('span', 'e-dib-n', ult && (ult.peso_kg || ult.reps) ? 'la última vez · ' + corto(ult) : 'primera vez'), h('span', 'e-dib-k', (k + 1) + ' de ' + plan.items.length)]);
        dockTxt = sig ? 'luego: serie ' + (F.filas.indexOf(sig) + 1) + (sig.peso_kg || sig.reps ? ' · ' + corto(sig) : '') : 'luego: ' + (plan.items[k + 1] ? minus(ej(plan.items[k + 1].ejercicio_id).nombre) : 'terminar');
        li.appendChild(dock);
        dockF = h('div', 'e-resto'); li.appendChild(dockF);
      } else cab.appendChild(foto(e, 'mini'));
      cab.appendChild(h('span', 'n', null, [h('span', 'so', (it.series_obj || 3) + ' series × ' + (it.reps_obj || 8) + (it.orig ? ' · cambiado' : '')), h('b', null, e.nombre),
        h('span', 's' + (ok ? ' ok' : ''), ok ? 'hecho · ' + F.hechas + ' de ' + n : F.hechas + ' de ' + n + ' hechas')]));
      if (ok) cab.appendChild(ico('ok', 'e-ok'));
      li.appendChild(h('div', 'e-ej-f', null, [cab, conIco('btn ico-b', 'cambia', null, function () { abreCambio('entreno', k) }, 'Cambiar ' + e.nombre + ' por otro')]));
      if (!abierto) {
        if (F.hechas) li.appendChild(h('p', 'e-hechas', F.filas.filter(function (f) { return f.hecha }).map(corto).join(' · ')));
        var cq = preguntaComo(it); if (cq) { li.appendChild(cq); if (cq.className.indexOf('dado') < 0) li.className += ' pide' }
        return li;
      }
      var hechasF = F.filas.filter(function (f) { return f.hecha }), gana = hechasF.length && hechasF[hechasF.length - 1].pr;
      var pista = gana ? '¡Mejor que la última vez! Sigue así.' : F.hechas ? (ok ? 'Series hechas. Puedes añadir otra o pasar al siguiente.' : F.prop.pista) : F.prop.pista;
      var tono = gana ? 'guino' : F.prop.baja && !F.hechas ? 'serio' : F.prop.sube && !F.hechas ? 'sorpresa' : 'sonrisa';
      if (pista) li.appendChild(h('p', 'e-pista' + (gana ? ' gana' : F.prop.sube && !F.hechas ? ' sube' : F.prop.baja && !F.hechas ? ' baja' : ''), null, [cara(tono), h('span', null, pista), F.prop.sube && !F.hechas && !gana ? ico('flecha', 'e-sube') : null]));
      var tb = h('div', 'e-tabla'); tb.setAttribute('role', 'group'); tb.setAttribute('aria-label', 'Series de ' + e.nombre);
      tb.appendChild(h('div', 'e-fila e-th', null, [h('span', null, 'Serie'), h('span', null, 'Anterior'), h('span', null, 'kg'), h('span', null, 'Repes'), h('span', null, '')]));
      var s = ent.estado(), ultima = s && s.ultimas && s.ultimas.length ? s.ultimas[s.ultimas.length - 1].id : null, toca = F.filas.filter(function (f) { return !f.hecha })[0];
      F.filas.forEach(function (f, q) {
        var fila = h('div', 'e-fila' + (f.hecha ? ' hecha' : '') + (f === toca ? ' toca' : '') + (f.hecha && recien && recien.id === f.id && Date.now() - recien.t < 900 ? ' recien' : ''));
        fila.appendChild(h('span', 'e-n', null, [h('b', null, String(q + 1)), f.pr ? ico('copa', 'copa') : null]));
        fila.appendChild(h('span', 'e-ant', corto(f.previa)));
        if (f.hecha) {
          var hk = numIn('kg hecha', f.peso_kg || !corporal(e) ? E.kg(f.peso_kg) : '', 'Kilos hechos en la serie ' + (q + 1), 'decimal', function () {}), hr = numIn('rep hecha', String(f.reps), 'Repeticiones hechas en la serie ' + (q + 1), 'numeric', function () {});
          if (corporal(e)) hk.setAttribute('placeholder', '0');
          (function (f, hk, hr) { var cambia = function () { var x = hk.value === '' ? 0 : numero(hk.value), y = numero(hr.value); if (!(x >= 0 && x <= 1000)) { hk.className = 'num-in kg hecha mal'; return } if (!(y >= 0 && y <= 500)) { hr.className = 'num-in rep hecha mal'; return } hk.className = 'num-in kg hecha'; hr.className = 'num-in rep hecha'; editaSerie(f.id, { peso_kg: x, reps: y }) }; if (hk.addEventListener) { hk.addEventListener('change', cambia); hr.addEventListener('change', cambia) } })(f, hk, hr);
          fila.appendChild(hk); fila.appendChild(hr);
          var et = f.id === ultima ? 'Deshacer la serie ' + (q + 1) : 'Serie ' + (q + 1) + ' hecha: ' + corto(f);
          var bk = conIco('e-check on' + (recien && recien.id === f.id && Date.now() - recien.t < 900 ? ' recien' : ''), 'ok', null, function () { if (f.id === ultima) deshace() }, et); if (f.id !== ultima) bk.setAttribute('aria-disabled', 'true');
          if (f.pr) fila.setAttribute('aria-label', 'Serie ' + (q + 1) + ', récord: supera la anterior');
          fila.appendChild(bk);
        } else {
          var guarda = function (c) { plan.borr = plan.borr || {}; var b = plan.borr[it.ejercicio_id] = plan.borr[it.ejercicio_id] || []; b[f.j] = Object.assign({ peso_kg: f.peso_kg, reps: f.reps }, b[f.j] || {}, c); Object.assign(f, c); guardaPlan() };
          var ik = numIn('kg', f.peso_kg || !corporal(e) ? E.kg(f.peso_kg) : '', 'Kilos de la serie ' + (q + 1), 'decimal', function (v) { var x = numero(v); if (x >= 0 && x <= 1000) guarda({ peso_kg: Math.round(x * 100) / 100 }) });
          if (corporal(e)) ik.setAttribute('placeholder', '0');
          var ir = numIn('rep', String(f.reps), 'Repeticiones de la serie ' + (q + 1), 'numeric', function (v) { var x = numero(v); if (x >= 0 && x <= 500) guarda({ reps: Math.round(x) }) });
          fila.appendChild(ik); fila.appendChild(ir);
          fila.appendChild(conIco('e-check', 'ok', null, function () {
            var pk2 = ik.value === '' ? 0 : numero(ik.value), rp = numero(ir.value), mal = false;
            if (!(pk2 >= 0 && pk2 <= 1000)) { ik.className = 'num-in kg mal'; mal = true } if (!(rp >= 1 && rp <= 500)) { ir.className = 'num-in rep mal'; mal = true }
            if (mal) return;
            f.peso_kg = Math.round(pk2 * 100) / 100; f.reps = Math.round(rp); registra(it, f);
          }, 'Registrar serie ' + (q + 1)));
        }
        tb.appendChild(deslizable(fila, f, it, q, e, F.hechas));
      });
      li.appendChild(tb);
      var cq2 = preguntaComo(it); if (cq2) li.appendChild(cq2);
      if (E.esBarra(e) && toca && toca.peso_kg >= 20) li.appendChild(h('p', 'e-discos', null, [ico('disco'), h('span', null, txtDiscos(toca.peso_kg) + ' (barra de 20)')]));
      li.appendChild(h('div', 'e-acc', null, [conIco('btn txt', 'mas', 'Añadir serie', function () { it.series_obj = F.filas.length + 1; guardaPlan(); dibuja() }, 'añadir serie'),
        conIco('btn txt', 'copa', 'Progreso', function () { ficha = it.ejercicio_id; dibuja(); arriba() }, 'Ver el progreso de ' + e.nombre)]));
      return li;
    }
    var txtDiscos = function (p) { var ds = E.discos(p); return (ds.length ? ds.map(E.kg).join(' + ') + ' por lado' : 'barra sola') };
    function anadirEnEntreno() {
      abrePicker({ inicial: [], etiqueta: 'Añadir', cancela: function () { sesion = true; dibuja() }, ok: function (ids) {
        ids.forEach(function (id) { if (!plan.items.some(function (i) { return i.ejercicio_id === id })) plan.items.push({ ejercicio_id: id, series_obj: 3, reps_obj: 10 }) });
        plan.ej = Math.max(0, plan.items.length - ids.length); guardaPlan(); sesion = true; dibuja() } });
    }
    function registra(it, f) {
      var id = it.ejercicio_id, kgv = f.peso_kg, rp = f.reps;
      return ent.empieza(plan.rutina_id, { gimnasio: plan.gimnasio, sensacion: plan.sensacion }).then(function () { return ent.serie(id, kgv, rp) }).then(function (x) {
        var s = ent.estado(); recien = { id: x.id, t: Date.now() };
        datos.ultima[id] = { peso_kg: kgv, reps: rp };
        datos.series.push({ id: x.id, sesion_id: x.sesion_id, ejercicio_id: id, orden: x.orden, peso_kg: kgv, reps: rp, creado: new Date().toISOString() });
        if (!datos.sesiones.some(function (q) { return q.id === s.id })) datos.sesiones.unshift({ id: s.id, rutina_id: s.rutina_id, fecha: s.fecha, gimnasio: s.gimnasio || null, sensacion: s.sensacion || null });
        guardaCache();
        if (plan.borr && plan.borr[id] && f.j != null) { plan.borr[id].splice(f.j, 1) }
        var k = plan.items.indexOf(it);
        if (hechasDe(id).length >= (it.series_obj || 3)) { for (var q = 1; q <= plan.items.length; q++) { var z = plan.items[(k + q) % plan.items.length]; if (hechasDe(z.ejercicio_id).length < (z.series_obj || 3)) { plan.ej = (k + q) % plan.items.length; break } } }
        guardaPlan(); sonido('serie'); descansa(); sube(); dibuja();
      });
    }
    function preguntaComo(it) {
      var hs = hechasDe(it.ejercicio_id); if (!E.pideComo(hs, it)) return null;
      var ya = E.comoDe(hs), g = h('div', 'e-como' + (ya ? ' dado' : '')); g.setAttribute('role', 'group'); g.setAttribute('aria-label', '¿Cómo fue ' + ej(it.ejercicio_id).nombre + '?');
      g.appendChild(h('span', 'e-como-p', ya ? 'Apuntado' : '¿Cómo fue?'));
      E.COMO.forEach(function (c) {
        var b = boton('e-como-b c-' + c.k + (ya === c.k ? ' on' : ''), c.t, function () { guardaComo(it.ejercicio_id, ya === c.k ? null : c.rpe) }, 'Fue ' + c.t + (ya === c.k ? ', elegido: toca para quitarlo' : ''));
        b.setAttribute('aria-pressed', ya === c.k ? 'true' : 'false'); g.appendChild(b);
      });
      return g;
    }
    function guardaComo(id, v) {
      return ent.como(id, v).then(function (us) {
        var m = {}; us.forEach(function (u) { m[u.id] = 1 }); datos.series.forEach(function (q) { if (m[q.id]) q.rpe = v }); guardaCache();
        if (v != null) sonido('tap'); sube(); repinta();
      });
    }
    function editaSerie(id, c) {
      return ent.edita(id, c).then(function (u) {
        if (!u) return u;
        datos.series.forEach(function (q) { if (q.id === id) { q.peso_kg = u.peso_kg; q.reps = u.reps } }); recalculaUltima(); guardaCache();
        golpe(); sube(); repinta(); return u;
      });
    }
    function contextoVivo() {
      var s = ent.estado(); if (!plan) return null;
      return { sesion_id: s ? s.id : null, rutina: String(plan.nombre || '').slice(0, 80), gimnasio: plan.gimnasio || null, sensacion: plan.sensacion || null, actual: plan.ej || 0,
        ejercicios: plan.items.slice(0, 15).map(function (it) {
          var F = filas(it, prevs()[it.ejercicio_id] || []);
          return { id: it.ejercicio_id, nombre: String(ej(it.ejercicio_id).nombre).slice(0, 80), series_obj: it.series_obj || 3, reps_obj: it.reps_obj || 8,
            hechas: F.filas.filter(function (f) { return f.hecha }).map(function (f) { return { peso_kg: f.peso_kg, reps: f.reps } }),
            plan: F.filas.filter(function (f) { return !f.hecha }).map(function (f) { return { peso_kg: f.peso_kg, reps: f.reps } }) };
        }) };
    }
    function chatVivo() {
      var va = function () { W.LiosKaiChat.abre({ sb: sb, E: E, gimnasio: plan && plan.gimnasio, hoja: true, contexto: contextoVivo, alCambios: aplicaDeKai, yaAplicado: yaAplicado }) };
      if (W.LiosKaiChat) return va();
      var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = 'secciones/kai_chat.css'; d.head.appendChild(l);
      var sc = d.createElement('script'); sc.src = 'secciones/kai_chat.js'; sc.onload = va; d.head.appendChild(sc);
    }
    var yaAplicado = function (id) { return ((LS && leeLS('lios-kai-aplicados')) || []).indexOf(id) >= 0 };
    function aplicaDeKai(m) {
      var c = m && m.cambios, s = ent.estado();
      if (!c || !Array.isArray(c.lista) || yaAplicado(m.id)) return null;
      var corr = E.correccionesKai(m, actualDe, Date.now()), resto = c.lista.filter(function (x) { return x && x.tipo !== 'corrige_serie' });
      var vivo = !!plan && resto.length > 0 && !(c.sesion_id && (!s || c.sesion_id !== s.id));
      if (!corr.length && !vivo) return null;
      var hechos = ((LS && leeLS('lios-kai-aplicados')) || []).concat([m.id]).slice(-40); ponLS('lios-kai-aplicados', hechos);
      (c.nombres || []).forEach(function (x) { if (x && x.id && !datos.ejercicios.some(function (e) { return e.id === x.id })) datos.ejercicios.push({ id: x.id, nombre: String(x.nombre || 'Ejercicio').slice(0, 120) }) });
      var r = vivo ? E.aplicaKai(plan, hechasDe, resto) : { hechos: [], editar: [], notas: [] }; if (!r.hechos.length && !corr.length) return null;
      var antes = r.hechos.length ? JSON.stringify(plan) : null;
      if (antes) { plan = r.plan; guardaPlan() }
      var pasos = r.editar.map(function (x) { return function () { return editaSerie(x.id, x.ahora) } });
      corr.forEach(function (x) { pasos.push(function () { return corrigeSerie(x.id, x.ahora) }) });
      r.notas.forEach(function (t) { pasos.push(function () { return ent.nota('Kai: ' + t) }) });
      var hoy = E.hoyISO(new Date()), txt = resumenKai(r.hechos).concat(corr.map(function (x) { return E.textoCorrige(x, ej(x.ejercicio_id).nombre, hoy) }));
      kaiAjuste = { titulo: r.hechos.length ? 'Kai ajustó' : 'Kai corrigió', txt: txt, antes: antes, editar: r.editar, corr: corr, t: Date.now() };
      var base = antes ? ent.empieza(plan.rutina_id, { gimnasio: plan.gimnasio, sensacion: plan.sensacion }) : Promise.resolve();
      return pasos.reduce(function (p, f) { return p.then(f) }, base).then(function () { avisaHoy(); sube(); dibuja(); return txt });
    }
    function actualDe(id) {
      var s = ent.estado(), u = s && (s.ultimas || []).filter(function (x) { return x.id === id })[0] || datos.series.filter(function (q) { return q.id === id })[0];
      return u ? { peso_kg: u.peso_kg, reps: u.reps } : null;
    }
    function corrigeSerie(id, v) {
      var s = ent.estado();
      if (s && (s.ultimas || []).some(function (u) { return u.id === id })) return editaSerie(id, v);
      var cb = { peso_kg: v.peso_kg, reps: v.reps };
      datos.series.forEach(function (q) { if (q.id === id) Object.assign(q, cb) }); recalculaUltima(); guardaCache();
      return E.encola(cola, function () { return new Date() }, 'series', 'update', { id: id, cambios: cb }).then(function () { repinta() });
    }
    var avisaHoy = function () { if (W.dispatchEvent && typeof CustomEvent === 'function') W.dispatchEvent(new CustomEvent('lios-semana')) };
    function resumenKai(l0) {
      var l = []; l0.forEach(function (x) { var p = l[l.length - 1]; if (p && x.tipo === 'serie' && p.tipo === 'serie' && p.ejercicio_id === x.ejercicio_id && p.peso_kg === x.peso_kg && p.reps === x.reps && x.serie === p.hasta + 1) p.hasta = x.serie; else l.push(Object.assign({ hasta: x.serie }, x)) });
      return l.map(function (x) {
        var n = minus(ej(x.ejercicio_id).nombre);
        if (x.tipo === 'nota') return 'apunta: ' + x.texto;
        if (x.tipo === 'series') return n + ' a ' + x.series_obj + ' series';
        if (x.tipo === 'sustituir') return n + ' → ' + minus(ej(x.por_id).nombre);
        return n + ' · ' + (x.hasta > x.serie ? 'series ' + x.serie + ' a ' + x.hasta : 'serie ' + x.serie) + ': ' + (x.peso_kg != null ? E.kg(x.peso_kg) + ' kg' : '') + (x.peso_kg != null && x.reps != null ? ' × ' : '') + (x.reps != null ? x.reps + ' repes' : '');
      });
    }
    function deshazKai() {
      var k = kaiAjuste; if (!k) return Promise.resolve(); kaiAjuste = null;
      if (k.antes) { plan = JSON.parse(k.antes); guardaPlan() }
      var p0 = k.editar.reduce(function (p, x) { return p.then(function () { return editaSerie(x.id, x.antes) }) }, Promise.resolve());
      return (k.corr || []).reduce(function (p, x) { return p.then(function () { return corrigeSerie(x.id, x.antes) }) }, p0).then(function () { avisaHoy(); sube(); dibuja() });
    }
    function placaKai() {
      var k = kaiAjuste; if (!k) return null;
      var c = h('section', 'e-kai'); c.setAttribute('role', 'status');
      c.appendChild(h('div', 'e-kai-c', null, [cara('guino'), h('div', 'e-kai-t', null, [h('b', null, k.titulo || 'Kai ajustó'), h('ul', null, null, k.txt.slice(0, 5).map(function (t) { return h('li', null, t) }))])]));
      c.appendChild(h('div', 'e-kai-a', null, [boton('btn txt', 'Deshacer', deshazKai, k.titulo === 'Kai corrigió' ? 'Deshacer lo que corrigió Kai' : 'Deshacer lo que ajustó Kai'), boton('btn txt', 'Vale', function () { kaiAjuste = null; dibuja() }, 'Vale, quitar el aviso')]));
      return c;
    }
    function deslizable(fila, f, it, q, e, nHechas) {
      var puede = f.hecha || (it.series_obj || 3) - 1 >= Math.max(1, nHechas);
      var w = h('div', 'e-desl'); if (!puede) { w.appendChild(fila); return w }
      var tras = h('span', 'e-borra', null, [ico('x'), h('span', null, 'borrar')]); tras.setAttribute('aria-hidden', 'true');
      w.appendChild(tras); w.appendChild(fila);
      fila.setAttribute('role', 'group');
      fila.setAttribute('aria-label', 'Serie ' + (q + 1) + (f.pr ? ', récord: supera la anterior' : f.hecha ? ' hecha: ' + corto(f) : ' pendiente') + '. Desliza a la izquierda para borrarla');
      if (!fila.addEventListener) return w;
      var pid = null, x0 = 0, y0 = 0, t0 = 0, dx = 0, va = false, movido = false, ancho = 320;
      var pon = function (v, anim) {
        estilo(fila, 'transition', anim && !quieto() ? 'transform .2s ease-out' : 'none'); estilo(fila, 'transform', v ? 'translateX(' + Math.round(v) + 'px)' : 'none');
        estilo(tras, 'opacity', Math.min(1, -v / (ancho * 0.4)).toFixed(2));
        if (w.classList) w.classList.toggle('arr', !!v);
      };
      var escribe = function (t) { var a = d.activeElement; return (t && t.tagName === 'INPUT') || (a && a.tagName === 'INPUT' && fila.contains && fila.contains(a)) };
      fila.addEventListener('pointerdown', function (ev) { if (ev.button > 0 || escribe(ev.target)) return; pid = ev.pointerId; x0 = ev.clientX; y0 = ev.clientY; t0 = Date.now(); dx = 0; va = false; ancho = fila.offsetWidth || 320 });
      fila.addEventListener('pointermove', function (ev) {
        if (pid !== ev.pointerId) return; var mx = ev.clientX - x0, my = ev.clientY - y0;
        if (!va) {
          if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { pid = null; return }
          if (mx < -10 && -mx > Math.abs(my)) { va = true; movido = true; try { fila.setPointerCapture(pid) } catch (_) { } } else return;
        }
        dx = Math.min(0, mx); pon(dx);
      });
      var suelta = function (ev) {
        if (pid !== ev.pointerId) return; pid = null; if (!va) return; va = false;
        var vel = -dx / Math.max(1, Date.now() - t0);
        if (ev.type === 'pointerup' && (-dx > ancho * 0.4 || (vel > 0.6 && -dx > 40))) { pon(-ancho * 1.1, true); tarde(function () { borraSerie(it, f) }, quieto() ? 0 : 180) }
        else pon(0, true);
        tarde(function () { movido = false }, 0);
      };
      fila.addEventListener('pointerup', suelta); fila.addEventListener('pointercancel', suelta);
      fila.addEventListener('click', function (ev) { if (movido) { ev.stopPropagation(); ev.preventDefault() } }, true);
      return w;
    }
    var tarde = function (f, ms) { if (typeof setTimeout === 'function') setTimeout(f, ms); else f() };
    var serUndo = null;
    function borraSerie(it, f) {
      var id = it.ejercicio_id, nom = ej(id).nombre, n = F0(it, f); sonido('tap');
      var listo = function (u) { serUndo = u; u.t = Date.now(); if (typeof setTimeout === 'function') setTimeout(function () { if (serUndo === u) { serUndo = null; dibuja() } }, 5000); guardaPlan(); sube(); dibuja() };
      if (!f.hecha) { var a = E.quitaDelPlan(plan, id, f.j, hechasDe(id).length); if (!a) { dibuja(); return Promise.resolve() } listo({ txt: nom + ' · serie ' + n, antes: a }); return Promise.resolve() }
      var k = datos.series.map(function (q) { return q.id }).indexOf(f.id), ds = k >= 0 ? datos.series[k] : null;
      return ent.borra(f.id).then(function (x) {
        if (!x) return dibuja(); x.orden = ds ? ds.orden : null;
        if (fin && x.i === (ent.estado().ultimas || []).length) finResto();
        if (k >= 0) datos.series.splice(k, 1); recalculaUltima(); guardaCache();
        listo({ txt: nom + ' · serie ' + n, x: x, ds: ds, k: k, antes: E.quitaDelPlan(plan, id, null, hechasDe(id).length) });
      });
    }
    var F0 = function (it, f) { return f.hecha ? hechasDe(it.ejercicio_id).map(function (u) { return u.id }).indexOf(f.id) + 1 : hechasDe(it.ejercicio_id).length + f.j + 1 };
    function deshazSerie() {
      var u = serUndo; if (!u) return Promise.resolve(); serUndo = null;
      if (u.antes) E.reponPlan(plan, u.antes); guardaPlan();
      if (!u.x) { dibuja(); return Promise.resolve() }
      return ent.repone(u.x).then(function () {
        if (u.ds && !datos.series.some(function (q) { return q.id === u.ds.id })) datos.series.splice(Math.min(u.k, datos.series.length), 0, u.ds);
        recalculaUltima(); guardaCache(); sube(); dibuja();
      });
    }
    function avisoSerie() {
      var u = serUndo, av = h('div', 'msem-aviso', null, [h('span', 'ma-t', null, [h('b', null, 'Borrada '), h('span', null, u.txt)]), conIco('deshaz tecla', 'vuelta', 'Deshacer', deshazSerie, 'Deshacer: volver a poner ' + u.txt), h('i', 'ma-barra')]);
      av.setAttribute('data-seccion', 'entrenador'); av.setAttribute('role', 'status'); estilo(av, '--ma-pasado', -(Date.now() - u.t) + 'ms');
      semFuera.push(av); (d.body || R).appendChild(av);
    }
    function deshace() {
      return ent.deshace().then(function (u) {
        if (!u) return; fin = 0; ponLS('lios-ent-resto', null); if (W.LiosSonido) W.LiosSonido.cancela(); nativo('descanso', 0); datos.series = datos.series.filter(function (q) { return q.id !== u.id }); guardaCache();
        var k = plan.items.map(function (i) { return i.ejercicio_id }).indexOf(u.ejercicio_id); if (k >= 0) { plan.ej = k; guardaPlan() }
        sube(); dibuja();
      });
    }
    function hojaDescarta() {
      var hj = capa('k-dialogo', 'Descartar el entreno', function () { confirma = false; dibuja() });
      var s = ent.estado(), n = s ? (s.ultimas || []).length : 0;
      hj.appendChild(h('h3', 'h-tit', '¿Descartar el entreno?'));
      hj.appendChild(h('p', 's', 'Se borra' + (n ? 'n sus ' + n + (n === 1 ? ' serie' : ' series') : '') + ' y no cuenta, como si no hubieras empezado.'));
      hj.appendChild(h('div', 'k-dos', null, [boton('btn sec', 'Seguir entrenando', function () { confirma = false; dibuja() }, 'No descartar'), boton('btn peligro-f', 'Descartar', descarta, 'Sí, descartar')]));
    }
    function descarta() {
      confirma = false; var s = ent.estado(), id = s && s.id;
      return (s ? ent.descarta() : Promise.resolve(null)).then(function () {
        if (id) { datos.sesiones = datos.sesiones.filter(function (q) { return q.id !== id }); datos.series = datos.series.filter(function (q) { return q.sesion_id !== id }); recalculaUltima(); guardaCache() }
        cierraPlan(); aviso = ''; vista = 'hoy'; sube(); dibuja(); arriba();
      });
    }
    function cierraPlan() { if (W.LiosSonido) W.LiosSonido.cancela(); nativo('para'); kaiAjuste = null; plan = null; ponLS('lios-ent-plan', null); fin = 0; ponLS('lios-ent-resto', null); sesion = false; finV = false; if (reloj) { clearInterval(reloj); reloj = 0 } }
    function recalculaUltima() { var u = {}; datos.series.forEach(function (s) { u[s.ejercicio_id] = { peso_kg: s.peso_kg, reps: s.reps } }); datos.ultima = u }

    function abreCambio(modo, i) { cambio = { modo: modo, i: i, texto: '', n: 30 }; dibuja() }
    function hojaCambio() {
      var it = cambio.modo === 'editor' ? ed && ed.items[cambio.i] : plan && plan.items[cambio.i]; if (!it) { cambio = null; return }
      var e = ej(it.ejercicio_id), cerrar = function () { cambio = null; dibuja() };
      var hj = capa('k-cambio', 'Cambiar de ejercicio', cerrar);
      hj.appendChild(h('div', 'h-cab', null, [h('div', null, null, [h('p', 'ante', cambio.modo === 'editor' ? 'En la rutina' : 'Solo en este entreno'), h('h3', 'h-tit', 'Cambiar ' + e.nombre)]), conIco('btn ico-b', 'x', null, cerrar, 'Cerrar sin cambiar')]));
      var elige = function (x) {
        if (cambio.modo === 'editor') { ed.items[cambio.i] = Object.assign({}, it, { ejercicio_id: x }) }
        else { E.cambia(plan, cambio.i, x); plan.ej = cambio.i; guardaPlan() }
        cambio = null; dibuja();
      };
      var fila = function (l, x, s) { var b = boton('fila', null, function () { elige(x.id) }, 'Cambiar por ' + x.nombre); b.appendChild(mini(x)); b.appendChild(h('span', 'eje-t', null, [h('span', 't', x.nombre), h('span', 's', s)])); l.appendChild(h('li', null, null, [b])) };
      var gq = function (x) { return [minus(x.grupo_muscular), minus(x.equipo)].filter(Boolean).join(' · ') };
      var rec = h('ul', 'lista ejes');
      if (cambio.modo !== 'editor' && it.orig) fila(rec, ej(it.orig), 'volver al de tu rutina');
      E.recomendados(datos.ejercicios, datos.alternativas, it.orig || it.ejercicio_id, 8).filter(function (x) { return x.id !== it.ejercicio_id && x.id !== it.orig }).forEach(function (x) { fila(rec, x, gq(x)) });
      if (rec.hijos ? rec.hijos.length : rec.childNodes.length) { hj.appendChild(h('p', 'h-pre', 'Recomendados')); hj.appendChild(rec) }
      hj.appendChild(h('p', 'h-pre', 'Todos los ejercicios'));
      var todos = h('ul', 'lista ejes'), mas = h('div', 'k-mas');
      var pinta = function () {
        firmar = []; todos.innerHTML = ''; mas.innerHTML = '';
        var l = E.filtraEjercicios(datos.ejercicios, cambio.texto).filter(function (x) { return x.id !== it.ejercicio_id });
        l.slice(0, cambio.n).forEach(function (x) { fila(todos, x, gq(x)) });
        if (!l.length) todos.appendChild(h('li', 'vacio', 'Nada con «' + cambio.texto + '».'));
        if (l.length > cambio.n) mas.appendChild(boton('btn txt', 'Ver ' + Math.min(30, l.length - cambio.n) + ' más', function () { cambio.n += 30; pinta() }));
        pideFirma(firmar);
      };
      hj.appendChild(h('label', 'busca', null, [ico('lupa'), campo('', cambio.texto, 'Buscar ejercicio', function (v) { cambio.texto = v; cambio.n = 30; pinta() }, 'search')]));
      hj.appendChild(todos); hj.appendChild(mas); pinta();
    }

    var modoFlota = function () { if (!plan || pk || ed) return ''; if (kaiActiva() && sesion && !finV && !ficha) return fin ? 'resto' : ''; return 'pildora' };
    function flota() {
      var m = modoFlota();
      if (fl && fl.n.parentNode && fl.n.parentNode.removeChild) fl.n.parentNode.removeChild(fl.n);
      fl = null; if (dock && dock.classList) dock.classList.remove('reposa'); if (!m) return;
      var aco = m === 'resto' && dockF && dockF.parentNode;
      var n = h('div', 'k-flota ' + m + (aco ? ' acoplado' : '') + E.claseGym(plan.gimnasio)); n.setAttribute('data-seccion', 'entrenador');
      fl = { n: n, modo: m };
      if (m === 'resto') {
        n.setAttribute('role', 'timer'); n.setAttribute('aria-label', 'Descanso');
        if (aco && dockTxt) n.appendChild(h('p', 'f-luego', dockTxt));
        fl.t = h('b', 'f-t', E.mm(E.restante(fin, Date.now())));
        var dur = boton('f-dur', 'descanso · ' + desc + ' s', function () { var l = E.DESCANSOS, v = l[(l.indexOf(desc) + 1) % l.length]; desc = v; ponLS('lios-ent-desc', v); ponResto(Date.now() + v * 1000); dur.textContent = 'descanso · ' + v + ' s'; dur.setAttribute('aria-label', 'Descanso de ' + v + ' s: cambiar'); pintaFlota() }, 'Descanso de ' + desc + ' s: cambiar');
        n.appendChild(h('div', 'f-fila', null, [h('div', 'f-iz', null, [dur, fl.t]),
          boton('f-b', '−15', function () { ponResto(Math.max(Date.now(), fin - 15000)); pintaFlota() }, 'Quitar 15 segundos'),
          boton('f-b', '+15', function () { ponResto(fin + 15000); pintaFlota() }, 'Sumar 15 segundos'),
          boton('f-b f-salta', 'Saltar', finResto, 'Saltar el descanso')]));
        fl.barra = h('i'); n.appendChild(h('div', 'f-prog', null, [fl.barra]));
      } else {
        var b = boton('f-pil', null, volver, 'Volver al entreno'); n.appendChild(b);
        b.appendChild(plan.gimnasio ? marcaGym(plan.gimnasio, 'chico') : ico('pesa'));
        b.appendChild(h('span', 'f-nom', plan.nombre));
        fl.ts = h('b', 'f-ses', E.mm((Date.now() - (plan.t0 || Date.now())) / 1000)); b.appendChild(fl.ts);
        fl.t = h('span', 'f-res'); b.appendChild(fl.t);
      }
      if (aco) { dockF.appendChild(n); if (dock && dock.classList) dock.classList.add('reposa') } else marco().appendChild(n);
      pintaFlota();
    }
    function pintaFlota() {
      if (!fl) return; var q = fin ? E.restante(fin, Date.now()) : 0;
      if (fl.modo === 'resto') { fl.t.textContent = E.mm(q); var max = (resto && resto.max) || desc; estilo(fl.barra, 'width', Math.min(100, q / max * 100).toFixed(1) + '%'); if (fl.n.classList) fl.n.classList.toggle('final', q <= 10) }
      else { fl.ts.textContent = E.mm((Date.now() - (plan.t0 || Date.now())) / 1000); fl.t.textContent = q ? 'descanso ' + E.mm(q) : ''; if (fl.n.classList) fl.n.classList.toggle('desc', !!q) }
    }
    function volver() { sesion = true; ficha = null; vista = 'hoy'; if (W.LiosApp && W.LiosApp.ve && !kaiActiva()) W.LiosApp.ve('kai'); dibuja(); arriba() }
    function ponResto(t, local) { fin = t; resto = { fin: t, max: Math.max(desc, Math.round((t - Date.now()) / 1000)) }; ponLS('lios-ent-resto', resto); if (W.LiosSonido) W.LiosSonido.programa(t); if (!local) nativo('descanso', t, ejDescanso()) }
    function descansa() { ponResto(Date.now() + desc * 1000); arranca() }
    function finResto(local) { fin = 0; resto = null; ponLS('lios-ent-resto', null); if (W.LiosSonido) W.LiosSonido.cancela(); if (local !== true) nativo('descanso', 0); flota() }
    function nativo(m) { var n = W.LiosNativo, a = [].slice.call(arguments, 1); if (!n || typeof n[m] !== 'function') return null; try { return n[m].apply(n, a) } catch (e) { return null } }
    function ejDescanso() { var s = ent.estado(), u = (s && s.ultimas) || [], x = u[u.length - 1], it = plan && plan.items && plan.items[plan.ej]; return String(x ? ej(x.ejercicio_id).nombre : it ? ej(it.ejercicio_id).nombre : '').slice(0, 60) }
    function syncNativo() {
      if (!W.LiosNativo) return; var e = null; try { e = JSON.parse(nativo('estado')) } catch (x) {} e = e || {};
      if (!plan) { if (e.sesion) nativo('para'); return }
      if (!e.sesion) nativo('sesion', plan.t0 || Date.now());
      var df = e.descanso && +e.descanso.fin > Date.now() ? +e.descanso.fin : 0;
      if (df && df !== fin) { ponResto(df, true); arranca(); flota() } else if (!df && fin) { if (e.sesion) finResto(true); else nativo('descanso', fin, ejDescanso()) }
      else flota();
    }
    function alNativo(ev) {
      var x = (ev && ev.detail) || {}; if (!plan) return;
      if (x.tipo === 'descanso-mas30' && +x.fin > Date.now()) { ponResto(+x.fin, true); arranca(); flota() }
      else if (x.tipo === 'descanso-saltado' || x.tipo === 'descanso-fin') { if (fin) finResto(true) }
    }
    var sonido = function (n) { if (W.LiosSonido) W.LiosSonido.toca(n) };
    function arranca() {
      if (reloj || typeof setInterval === 'undefined') return;
      reloj = setInterval(tic, 1000);
    }
    function tic() {
      if (!plan) { clearInterval(reloj); reloj = 0; flota(); return }
      if (E.cierre(ent.estado(), Date.now())) { autoCierre(); return }
      if (tReloj) tReloj.textContent = E.mm((Date.now() - (plan.t0 || Date.now())) / 1000);
      if (fin && E.restante(fin, Date.now()) <= 0) { if (!W.LiosNativo && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([200, 100, 200]); fin = 0; resto = null; ponLS('lios-ent-resto', null); flota() }
      if ((fl ? fl.modo : '') !== modoFlota()) flota(); else pintaFlota();
    }
    function autoCierre() {
      return ent.revisa().then(function (r) {
        if (!r) return;
        if (r.descartada) { datos.sesiones = datos.sesiones.filter(function (q) { return q.id !== r.id }); guardaCache() }
        else datos.sesiones.forEach(function (q) { if (q.id === r.id) q.fin = r.fin });
        cierraPlan(); aviso = r.descartada ? 'El entreno sin series se descartó solo.' : 'Tu entreno se cerró solo a las 2 h.'; avisoT = Date.now() + 20000; guardaCache(); sube(); dibuja();
      });
    }

    function finVista() {
      var s = ent.estado(), ul = (s && s.ultimas) || [], ids = [], pv = prevs(), vol = 0, rec = null, g = gym(plan.gimnasio);
      ul.forEach(function (u) { if (ids.indexOf(u.ejercicio_id) < 0) ids.push(u.ejercicio_id); vol += (+u.peso_kg || 0) * (+u.reps || 0) });
      ids.forEach(function (id) { var hs = hechasDe(id), p = pv[id] || []; hs.forEach(function (x, k) { if (!rec && E.supera(x, p[k])) rec = { e: ej(id), s: x, p: p[k] } }) });
      var ahora = new Date(), mins = Math.max(1, Math.round((Date.now() - (plan.t0 || Date.now())) / 60000));
      var hechos = plan.items.filter(function (q) { return hechasDe(q.ejercicio_id).length >= (q.series_obj || 3) }).length;
      var ov = h('section', 'entreno fin'); ov.setAttribute('aria-label', 'Entreno terminado');
      ov.appendChild(h('header', 'f-cab', null, [h('p', 'ante', DC[ahora.getDay()] + ' ' + ahora.getDate() + ' ' + MESES[ahora.getMonth()].slice(0, 3) + ' · ' + mins + ' min' + (g ? ' · ' + g.corto : '')), h('h2', 'f-tit', plan.nombre + ' hecho')]));
      var dato = function (v, t) { return h('div', null, null, [h('dd', null, v), h('dt', null, t)]) };
      ov.appendChild(h('dl', 'f-datos', null, [dato(String(ul.length), 'series'), dato(miles(Math.round(vol / 10) * 10), 'kilos movidos'), dato(hechos + ' de ' + plan.items.length, 'ejercicios')]));
      if (rec) ov.appendChild(h('div', 'f-pr', null, [cara('guino', 'grande'), h('span', 'tt', null, [h('b', null, 'Récord en ' + minus(rec.e.nombre)), h('span', 's', kgTxt(rec.s) + ' · antes, ' + corto(rec.p))])]));
      var fl2 = h('ul', 'f-lista'); ids.forEach(function (id) { var e = ej(id); fl2.appendChild(h('li', null, null, [mini(e), h('span', 'tt', null, [h('b', null, e.nombre), h('span', 's', E.seriesDe(s, id).join(' · '))])])) }); if (ids.length) ov.appendChild(fl2);
      if (!ul.length) ov.appendChild(h('p', 'vacio', 'Sin series: si lo guardas, no contará. Mejor descártalo.'));
      var pie = h('div', 'f-pie', null, [conIco('btn prin ancha', 'ok', 'Guardar entreno', termina, 'guardar entreno')]);
      if (!plan.rutina_id && plan.items.length) pie.appendChild(boton('btn sec ancha', 'Guardar como rutina', function () { var its = plan.items.slice(); termina(); abreEditor(null, its) }, 'guardar como rutina'));
      pie.appendChild(boton('btn sec ancha', 'Seguir entrenando', function () { finV = false; dibuja() }, 'seguir entrenando'));
      pie.appendChild(boton('btn peligro', 'Descartar entreno', function () { confirma = true; dibuja() }, 'Descartar entreno'));
      ov.appendChild(pie); R.appendChild(ov);
    }
    function termina() {
      var s = ent.estado();
      if (s && !(s.ultimas || []).length) return descarta();
      var id = s && s.id;
      return (s ? ent.termina() : Promise.resolve()).then(function () { datos.sesiones.forEach(function (q) { if (q.id === id) q.fin = new Date().toISOString() }); guardaCache(); cierraPlan(); sonido('fin'); vista = 'progreso'; sube(); dibuja(); arriba() });
    }

    var cuando = function (f, ahora) {
      var dd = Math.round((dia0(E.hoyISO(ahora)) - dia0(f)) / 864e5), x = dia0(f);
      return dd <= 0 ? 'hoy' : dd === 1 ? 'ayer' : dd < 7 ? 'el ' + DIAS[x.getDay()] : DC[x.getDay()] + ' ' + x.getDate() + ' ' + MESES[x.getMonth()].slice(0, 3);
    };
    var dia0 = function (iso) { return new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) };
    function barras(vals, etq, fmt, cls) {
      var max = Math.max.apply(null, vals.concat([1])), n = vals.length, W0 = 320, H0 = 120, bw = W0 / n, s = '<svg viewBox="0 0 ' + W0 + ' ' + (H0 + 18) + '" class="graf" aria-hidden="true">';
      vals.forEach(function (v, i) { var hh = Math.round(v / max * (H0 - 16)), x = (i * bw + bw * 0.18).toFixed(1); s += '<rect class="' + (i === n - 1 ? 'b ult' : 'b') + '" x="' + x + '" y="' + (H0 - hh) + '" width="' + (bw * 0.64).toFixed(1) + '" height="' + Math.max(hh, v ? 2 : 0) + '" rx="3"/>' + (v ? '<text class="v" x="' + (i * bw + bw / 2).toFixed(1) + '" y="' + (H0 - hh - 4) + '">' + String(fmt(v)).replace(/[<>&"]/g, '') + '</text>' : '') + '<text class="e" x="' + (i * bw + bw / 2).toFixed(1) + '" y="' + (H0 + 14) + '">' + String(etq[i]).replace(/[<>&"]/g, '') + '</text>' });
      var c = h('div', 'graf-c' + (cls ? ' ' + cls : '')); c.innerHTML = s + '</svg>'; return c;
    }
    var kilos = function (v) { return v >= 10000 ? Math.round(v / 1000) + 'k' : v >= 1000 ? (Math.round(v / 100) / 10 + 'k').replace('.', ',') : String(v) };
    function vProgreso() {
      var ahora = new Date(), hoy = E.hoyISO(ahora), sem = E.semanas(datos.series, datos.sesiones, hoy, 8), est = sem[sem.length - 1], ra = E.racha(datos.sesiones, hoy), dp = E.diasPlan(datos.rutinas);
      var cifra = function (n, t, s) { return h('div', 'cifra', null, [h('b', null, n), h('span', null, t), s ? h('span', 's', s) : null]) };
      R.appendChild(h('div', 'cifras', null, [cifra(String(est.entrenos), est.entrenos === 1 ? 'entreno esta semana' : 'entrenos esta semana', dp.length ? 'tu plan: ' + dp.length : null),
        cifra(String(ra), ra === 1 ? 'semana seguida' : 'semanas seguidas', 'entrenando'), cifra(kilos(est.volumen), 'kg esta semana', 'kilos × repes')]));
      var etq = sem.map(function (w) { var x = dia0(w.lunes); return x.getDate() + '/' + (x.getMonth() + 1) });
      R.appendChild(tit('Entrenos por semana', 'últimas 8'));
      R.appendChild(barras(sem.map(function (w) { return w.entrenos }), etq, String));
      R.appendChild(tit('Volumen por semana', 'kg × repes'));
      R.appendChild(barras(sem.map(function (w) { return w.volumen }), etq, kilos, 'vol'));
      var rn = {}; datos.rutinas.forEach(function (r) { rn[r.id] = r.nombre });
      var ses = E.valida(datos.sesiones).filter(function (x) { return x && x.fecha }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha) }).slice(0, 8);
      var C = CU(), gd = C && C.datos(), par = gd ? C.empareja(ses, gd.acts) : {}, car = gd ? C.cardio(gd.acts) : [];
      var desde = ses.length >= 8 ? ses[ses.length - 1].fecha : E.hoyISO(new Date(ahora.getTime() - 120 * 864e5));
      var hl = ses.map(function (x) { return { f: x.fecha, s: x } }).concat(car.filter(function (a) { return a.fecha >= desde }).map(function (a) { return { f: a.fecha, a: a } }))
        .sort(function (a, b) { return b.f.localeCompare(a.f) }).slice(0, 10);
      var bh = conIco('k-mas' + (histAbierto ? ' on' : ''), 'chev', histAbierto ? 'ocultar historial' : 'historial', function () { histAbierto = !histAbierto; dibuja() }, histAbierto ? 'Ocultar el historial' : 'Ver el historial');
      bh.setAttribute('aria-expanded', histAbierto ? 'true' : 'false'); R.appendChild(bh);
      var l = h('ul', 'lista hist');
      var linReloj = function (m) { return h('span', 'cu-k', null, [h('span', 'reloj', 'reloj'), h('b', null, C.minutos(m.dur)), m.fc ? h('span', null, m.fc + ' ppm') : null, m.kcal ? h('span', null, m.kcal + ' kcal') : null]) };
      hl.forEach(function (it) {
        var a = it.a;
        if (a) {
          var ci = h('span', 'cu-cardio'); ci.appendChild(ico(a.carrera ? 'correr' : 'crono'));
          l.appendChild(h('li', 'fila', null, [ci, h('span', 'eje-t', null, [h('span', 't', a.nombre), h('span', 's', [mayus(cuando(a.fecha, ahora)), a.km ? E.kg(a.km) + ' km' : null, C.minutos(a.dur), a.ritmoTxt].filter(Boolean).join(' · ')),
            h('span', 'cu-k', null, [h('span', 'reloj', 'reloj'), a.fc ? h('b', null, a.fc + ' ppm') : null, a.kcal ? h('span', null, a.kcal + ' kcal') : null])])]));
          return;
        }
        var x = it.s, ss = datos.series.filter(function (q) { return q.sesion_id === x.id }), v = ss.reduce(function (a, q) { return a + (+q.peso_kg || 0) * (+q.reps || 0) }, 0), g = gym(x.gimnasio);
        var ejs = []; ss.forEach(function (q) { if (ejs.indexOf(q.ejercicio_id) < 0) ejs.push(q.ejercicio_id) });
        l.appendChild(h('li', 'fila', null, [x.gimnasio ? marcaGym(x.gimnasio, 'chico') : h('i', 'gym-dot nada'), h('span', 'eje-t', null, [h('span', 't', (x.rutina_id && rn[x.rutina_id]) || 'Entreno libre'),
          h('span', 's', mayus(cuando(x.fecha, ahora)) + (g ? ' · ' + g.corto : '') + ' · ' + ss.length + (ss.length === 1 ? ' serie' : ' series') + ' · ' + miles(v) + ' kg'), h('span', 's2', ejs.slice(0, 4).map(function (id) { return ej(id).nombre }).join(' · ')),
          par[x.id] ? linReloj(par[x.id]) : null])]));
      });
      if (!hl.length) l.appendChild(h('li', 'vacio', 'Aún no hay entrenos guardados.'));
      if (histAbierto) { if (gd) R.appendChild(h('p', 'k-mas-s', 'con tu reloj')); R.appendChild(l) }
      var ri = gd ? C.ritmos(gd.acts) : null;
      if (ri && ri.lista.length) {
        var ul = ri.lista.slice(-12), U = C.ui(d), u0 = ul[ul.length - 1];
        var dd = function (f) { var q = dia0(f); return q.getDate() + '/' + (q.getMonth() + 1) };
        R.appendChild(tit('Correr', ri.lista.length + (ri.lista.length === 1 ? ' carrera' : ' carreras')));
        R.appendChild(h('div', 'cu-ritmo', null, [h('div', 'cu-rt', null, [h('b', null, C.mmss(u0.s) + ' /km'), h('span', null, 'última · ' + E.kg(u0.km) + ' km')]),
          ul.length > 1 ? U.linea(ul.map(function (x) { return { v: -x.s } }), { alto: 84, min: 30, cls: 'kai' }) : null,
          ul.length > 1 ? h('div', 'cu-eje', null, [h('span', null, dd(ul[0].fecha)), h('span', null, 'más arriba = más rápido'), h('span', null, dd(u0.fecha))]) : null,
          ri.txt ? h('p', null, ri.txt + '.') : null]));
      }
      var ult = {}, ps = {}; datos.sesiones.forEach(function (x) { ps[x.id] = x });
      datos.series.forEach(function (q) { var f = (ps[q.sesion_id] && ps[q.sesion_id].fecha) || String(q.creado || '').slice(0, 10); if (f && (!ult[q.ejercicio_id] || f > ult[q.ejercicio_id])) ult[q.ejercicio_id] = f });
      var ids = Object.keys(ult).sort(function (a, b) { return ult[b].localeCompare(ult[a]) });
      if (ids.length) {
        R.appendChild(tit('Tus ejercicios', ids.length + ''));
        var le = h('ul', 'lista ejes');
        ids.slice(0, 30).forEach(function (id) {
          var e = ej(id), r = E.recordsEj(E.historialEj(datos.series, datos.sesiones, id));
          var b = boton('fila', null, function () { ficha = id; dibuja(); arriba() }, 'Ver el progreso de ' + e.nombre);
          b.appendChild(mini(e)); b.appendChild(h('span', 'eje-t', null, [h('span', 't', e.nombre), h('span', 's', (r.peso ? 'mejor ' + kgTxt(r.peso) + ' · ' : '') + cuando(ult[id], ahora))])); b.appendChild(ico('chev', 'tenue'));
          le.appendChild(h('li', null, null, [b]));
        });
        R.appendChild(le);
      }
    }
    function vFicha(id) {
      var e = ej(id), hist = E.historialEj(datos.series, datos.sesiones, id), r = E.recordsEj(hist), ahora = new Date();
      R.appendChild(h('div', 'ent-cab', null, [conIco('btn ico-b', 'atras', null, function () { ficha = null; dibuja(); arriba() }, 'Volver'), h('h2', 'ent-tit', e.nombre)]));
      R.appendChild(h('div', 'fi-cab', null, [foto(e, 'grande'), h('div', 'eje-t', null, [h('span', 's', [mayus(minus(e.grupo_muscular)), minus(e.equipo)].filter(Boolean).join(' · ')), h('span', 's', hist.length + (hist.length === 1 ? ' sesión' : ' sesiones'))])]));
      var pvG = E.previasEn(datos.series, datos.sesiones, null, (plan && plan.gimnasio) || E.ultimoGimnasio(datos.sesiones)), it = { reps_obj: 8 };
      datos.items.forEach(function (q) { if (q.ejercicio_id === id) it = q });
      var p = E.propuestaKai(ultimaDe(id, pvG), it, false, { previas: pvG[id], paso: E.pasoDe(ej(id)) });
      R.appendChild(h('p', 'e-pista' + (p.sube ? ' sube' : ''), null, [ico(p.sube ? 'flecha' : 'kai'), h('span', null, 'Próxima vez: ' + minus(p.pista.charAt(0)) + p.pista.slice(1))]));
      R.appendChild(tit('Récords', null));
      var fila = function (t, v, f) { return h('li', 'rec', null, [h('span', null, t), h('b', null, v), f ? h('span', 's', cuando(f, ahora)) : null]) };
      R.appendChild(h('ul', 'lista recs', null, [fila('Mayor peso', r.peso ? kgTxt(r.peso) : '–', r.peso && r.peso.fecha), fila('Mejor serie', r.serie ? kgTxt(r.serie) : '–', r.serie && r.serie.fecha),
        fila('1 repe máxima (estimada)', r.rm ? E.kg(r.rm.kg) + ' kg' : '–', r.rm && r.rm.fecha), fila('Sesión de más volumen', r.sesion ? miles(r.sesion.volumen) + ' kg' : '–', r.sesion && r.sesion.fecha)]));
      if (hist.length) {
        var ult = hist.slice(0, 10).reverse();
        R.appendChild(tit('Volumen por sesión', 'kg × repes'));
        R.appendChild(barras(ult.map(function (x) { return Math.round(x.volumen) }), ult.map(function (x) { var d0 = dia0(x.fecha); return d0.getDate() + '/' + (d0.getMonth() + 1) }), kilos, 'vol'));
        R.appendChild(tit('1 repe máxima estimada', 'kg'));
        R.appendChild(barras(ult.map(function (x) { return x.rm }), ult.map(function (x) { var d0 = dia0(x.fecha); return d0.getDate() + '/' + (d0.getMonth() + 1) }), function (v) { return E.kg(v) }));
      }
      R.appendChild(tit('Historial', null));
      var l = h('ul', 'lista hist');
      hist.forEach(function (x) { var g = gym(x.gimnasio); l.appendChild(h('li', 'fila', null, [x.gimnasio ? marcaGym(x.gimnasio, 'chico') : h('i', 'gym-dot nada'), h('span', 'eje-t', null, [h('span', 't', mayus(cuando(x.fecha, ahora)) + (g ? ' · ' + g.corto : '')), h('span', 's', x.series.map(corto).join(' · '))])])) });
      if (!hist.length) l.appendChild(h('li', 'vacio', 'Aún no lo has hecho. Tu primera serie aparecerá aquí.'));
      R.appendChild(l);
    }

    function vCatalogo() {
      var lista = h('ul', 'lista ejes'), mas = h('div', 'k-mas'), gr = h('div', 'ent-chips ent-grupos'), cuenta = h('p', 's');
      R.appendChild(h('label', 'busca', null, [ico('lupa'), campo('', cat.texto, 'Buscar ejercicio', function (v) { cat.texto = v; cat.n = 40; pinta() }, 'search')]));
      R.appendChild(gr); R.appendChild(cuenta); R.appendChild(lista); R.appendChild(mas);
      R.appendChild(h('p', 'credito', 'Dibujos: Everkinetic y wger.de · CC BY-SA · fotos: free-exercise-db'));
      function pinta() {
        firmar = [];
        gr.innerHTML = ''; [''].concat(E.grupos(datos.ejercicios)).forEach(function (v) { var b = boton('chip' + (v === cat.grupo ? ' on' : ''), v || 'Todos', function () { cat.grupo = v; cat.n = 40; pinta() }); b.setAttribute('aria-pressed', v === cat.grupo ? 'true' : 'false'); gr.appendChild(b) });
        var l = E.filtraEjercicios(datos.ejercicios, cat.texto, cat.grupo);
        cuenta.textContent = l.length + (l.length === 1 ? ' ejercicio' : ' ejercicios');
        lista.innerHTML = '';
        l.slice(0, cat.n).forEach(function (e) {
          var b = boton('fila', null, function () { ficha = e.id; dibuja(); arriba() }, 'Ver ' + e.nombre);
          b.appendChild(mini(e)); b.appendChild(h('span', 'eje-t', null, [h('span', 't', e.nombre), h('span', 's', [minus(e.grupo_muscular), minus(e.equipo)].filter(Boolean).join(' · '))]));
          lista.appendChild(h('li', 'fila-d', null, [b, conIco('btn ico-b', 'mas', null, function () { anadeEj(e.id) }, (plan ? 'Añadir ' : 'Entrenar ') + e.nombre)]));
        });
        if (!l.length) lista.appendChild(h('li', 'vacio', null, [h('b', null, cat.texto ? 'Nada con «' + cat.texto + '».' : 'Aún no hay ejercicios aquí.'), h('br'), h('span', null, 'Prueba otra palabra u otro grupo.')]));
        mas.innerHTML = ''; if (l.length > cat.n) mas.appendChild(boton('btn sec ancha', 'Ver ' + Math.min(40, l.length - cat.n) + ' más', function () { cat.n += 40; pinta() }));
        pideFirma(firmar);
      }
      pinta();
    }
    function anadeEj(id) {
      if (!plan) { empiezaPlan({ rutina_id: null, nombre: 'Entreno libre', items: [{ ejercicio_id: id, series_obj: 3, reps_obj: 10 }] }); return }
      var k = plan.items.map(function (i) { return i.ejercicio_id }).indexOf(id);
      if (k < 0) { plan.items.push({ ejercicio_id: id, series_obj: 3, reps_obj: 10 }); k = plan.items.length - 1 }
      plan.ej = k; guardaPlan(); sesion = true; dibuja();
    }

    function sube() {
      if (!api || (typeof navigator !== 'undefined' && navigator.onLine === false)) return cola.todos().then(function (t) { pendientes = t.length; repinta() });
      return sb.auth.getSession().then(function (r) {
        if (!r.data.session) { aviso = 'Inicia sesión en hoy para subir.'; return cola.todos().then(function (t) { return t.length }) }
        if (/^Inicia sesión/.test(aviso)) aviso = ''; return E.subir(cola, api);
      }).then(function (n) { pendientes = n; repinta() }, function () { return cola.todos().then(function (t) { pendientes = t.length; repinta() }) });
    }
    function carga() {
      if (!sb || pendientes) return;
      sb.from('dueno').select('gimnasios').limit(1).then(function (r) { var n = !r.error && r.data && r.data[0] && r.data[0].gimnasios; if (n && JSON.stringify(n) !== JSON.stringify(leeLS('lios-ent-gimnasios'))) { ponLS('lios-ent-gimnasios', n); ponGyms(); repinta() } }, function () {});
      var tipoOk = false, q = function (t, s) { return sb.from(t).select(s) }, o = function (p, b) { return p.then(function (x) { return x.error && b ? b() : x }) };
      var ejs = function (c) { return q('ejercicios', c).eq('activo', true).limit(3000) }, rts = function (c) { return q('rutinas', c).eq('activa', true) };
      var ses = function (c) { return q('sesiones', c).order('fecha', { ascending: false }).limit(600) }, sers = function (c) { return q('series', c).order('creado', { ascending: false }).limit(3000) };
      var pc = Promise.all([o(ejs('id,nombre,grupo_muscular,equipo,propio,foto'), function () { return ejs('id,nombre,grupo_muscular,equipo,propio') }), o(rts('id,nombre,creado,dias,tipo').then(function (x) { tipoOk = !x.error; return x }), function () { return o(rts('id,nombre,creado,dias'), function () { return rts('id,nombre,creado') }) }),
        q('rutina_ejercicios', 'rutina_id,ejercicio_id,orden,series_obj,reps_obj'), o(ses('id,rutina_id,fecha,inicio,fin,notas,gimnasio,sensacion'), function () { return ses('id,rutina_id,fecha,inicio,fin,notas') }),
        o(sers('id,sesion_id,ejercicio_id,orden,peso_kg,reps,rpe,creado'), function () { return sers('id,sesion_id,ejercicio_id,orden,peso_kg,reps,creado') }), o(q('ejercicio_alternativas', 'ejercicio_id,alternativa_id,orden'), function () { return Promise.resolve({ data: [] }) })]).then(function (r) {
        if (r.slice(0, 5).some(function (x) { return x.error })) return;
        return cola.todos().then(function (t) {
          if (t.length) return;
          var malas = {}; r[3].data.forEach(function (s) { if (s.notas === 'descartado') malas[s.id] = 1 });
          var sr = r[4].data.filter(function (s) { return !malas[s.sesion_id] }), ult = {}; sr.forEach(function (s) { if (!ult[s.ejercicio_id]) ult[s.ejercicio_id] = { peso_kg: s.peso_kg, reps: s.reps } });
          datos = { ejercicios: r[0].data, rutinas: r[1].data, items: r[2].data, sesiones: E.valida(r[3].data), series: sr.slice().reverse(), alternativas: r[5].data || [], ultima: ult, conTipo: tipoOk }; ponGyms(); guardaCache(); repinta();
        });
      }).catch(function () {});
      if (W.LiosCarga) W.LiosCarga.con('kai', pc);
    }

    function libre() { abrePicker({ inicial: [], etiqueta: 'Empezar', cancela: function () { dibuja() }, ok: function (ids) {
      empiezaPlan({ rutina_id: null, nombre: 'Entreno libre', items: ids.map(function (id) { return { ejercicio_id: id, series_obj: 3, reps_obj: 10 } }) }) } }) }
    function cabV(titulo, atras) {
      var cab = h('div', 'ent-cab');
      if (atras) cab.appendChild(conIco('btn ico-b', 'atras', null, atras, 'Volver'));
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
      ed = { icono: r && iconosR[r.id] || null, id: r ? r.id : null, nombre: r ? r.nombre : '', creado: r && r.creado, dias: (r && r.dias || []).map(Number), msg: '', items: (r ? itemsDe(r.id) : items || []).map(function (i) { return { ejercicio_id: i.ejercicio_id, series_obj: i.series_obj || 3, reps_obj: i.reps_obj || 8 } }) };
      dibuja(); arriba();
    }
    var dos = function (n) { return n < 10 ? '0' + n : String(n) };
    function dibujaEditor() {
      cabV(ed.id ? 'Editar rutina' : 'Nueva rutina', function () { ed = null; dibuja() });
      R.appendChild(h('label', 'ed-pantalla', null, [h('span', 'mono', 'nombre'), campo('ent-in', ed.nombre, 'Nombre de la rutina', function (v) { ed.nombre = v })]));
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
      var auto = E.iconoRutina({ nombre: ed.nombre, tipo: null }, ed.items, datos.ejercicios, null);
      R.appendChild(h('div', 'ed-lbl', null, [h('i', 'pip'), h('span', 'mono', 'icono'), h('span', 'mono ed-n', ed.icono ? E.NOMBRE_ICONO[ed.icono] : 'auto · ' + E.NOMBRE_ICONO[auto])]));
      R.appendChild(h('div', 'ed-icos', null, [null].concat(Object.keys(E.ICONOS_RUTINA)).map(function (n) {
        var on = (ed.icono || null) === n, b = boton('tecla ed-ico' + (on ? ' on' : '') + (n ? '' : ' auto'), n ? null : 'auto', function () { ed.icono = n; dibuja() }, n ? 'Icono ' + E.NOMBRE_ICONO[n] : 'Icono automático');
        if (n) b.appendChild(rutIco(n)); b.setAttribute('aria-pressed', on ? 'true' : 'false'); return b;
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
      var pie = h('div', 'ed-pie');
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
          conIco('btn ico-b ed-cambia', 'cambia', null, function () { abreCambio('editor', k) }, 'Cambiar ' + e.nombre), teclaIco('ed-x', 'x', null, function () { ed.quitado = { it: it, k: k, t: Date.now() }; ed.movido = null; its.splice(k, 1); dibuja(); var q = ed && ed.quitado; if (typeof setTimeout === 'function') setTimeout(function () { if (ed && ed.quitado === q) { ed.quitado = null; dibuja() } }, 5000) }, 'Quitar ' + e.nombre)]),
        h('div', 'ed-sts', null, [stepper('series', 'series_obj', 1, 20, function (n) { return n + (n === 1 ? ' serie' : ' series') }), stepper('repes', 'reps_obj', 1, 200, function (n) { return n + (n === 1 ? ' repetición' : ' repeticiones') })])]));
      return li;
    }
    function guardaEditor() {
      E.guardaRutina({ cola: cola, uuid: uuid, id: ed.id, nombre: ed.nombre, items: ed.items, creado: ed.creado, dias: ed.dias }).then(function (r) {
        datos.rutinas = datos.rutinas.filter(function (x) { return x.id !== r.rutina.id }).concat([r.rutina]);
        if (ed.icono) iconosR[r.rutina.id] = ed.icono; else delete iconosR[r.rutina.id]; ponLS('lios-ent-iconos', iconosR);
        datos.items = datos.items.filter(function (i) { return i.rutina_id !== r.rutina.id }).concat(r.items); guardaCache();
        ed = null; vista = 'hoy'; sube(); dibuja();
      }, function (e) { ed.msg = e.message; dibuja() });
    }


    if (!plan && ent.estado()) { var s0 = ent.estado(), r0 = datos.rutinas.filter(function (x) { return x.id === s0.rutina_id })[0]; plan = r0 ? planDe(r0) : { rutina_id: s0.rutina_id, nombre: 'Entreno libre', items: Object.keys(s0.hechas).map(function (id) { return { ejercicio_id: id, series_obj: 3, reps_obj: 8 } }) }; plan.t0 = s0.t0 || Date.now(); plan.gimnasio = s0.gimnasio || null; plan.sensacion = s0.sensacion || null; guardaPlan() }
    if (plan && !ent.estado() && (!plan.t0 || Date.now() - plan.t0 >= E.DURA_MAX || E.hoyISO(new Date(plan.t0)) !== E.hoyISO())) { plan = null; ponLS('lios-ent-plan', null) }
    if (plan) { plan.borr = plan.borr || {}; arranca(); if (fin && W.LiosSonido) W.LiosSonido.programa(fin) }
    if (!plan && fin) { fin = 0; ponLS('lios-ent-resto', null) }
    if (W.LiosNativo) { syncNativo(); if (W.addEventListener) { W.addEventListener('lios-nativo', alNativo); W.addEventListener('lios-nativo-vuelve', syncNativo) } }
    ent.revisa().then(function (r) {
      if (!r) return;
      if (r.descartada) datos.sesiones = datos.sesiones.filter(function (q) { return q.id !== r.id }); else datos.sesiones.forEach(function (q) { if (q.id === r.id) q.fin = r.fin });
      guardaCache(); if (plan && !ent.estado()) cierraPlan(); if (!r.descartada) aviso = 'Tu último entreno se cerró solo a las 2 h.'; avisoT = Date.now() + 20000; sube(); dibuja();
    });
    if (W.addEventListener) { W.addEventListener('online', sube); W.addEventListener('lios-reloj', function () { if (!(plan && sesion) && !inicio) repinta() }) }
    if (W.fetch) W.fetch('ejercicios/indice.json').then(function (x) { return x.ok ? x.json() : null }).then(function (j) { if (j && typeof j === 'object') { indice = j; repinta() } }).catch(function () {});
    if (!quieto() && typeof setInterval !== 'undefined') setInterval(function () { fase = 1 - fase; if (R.classList) R.classList.toggle('f1', !!fase); else R.className = fase ? 'k-raiz f1' : 'k-raiz' }, E.FOTO_MS);
    W.LiosKaiVista = function (v) { if (v === 'entreno') { if (plan) sesion = true; else { var r = rutinaHoy(); if (r && itemsDe(r.id).length) { empiezaPlan(planDe(r)); return } } } else if (v) vista = v; dibuja() };
    if (W.LiosKaiPide) { var pide = W.LiosKaiPide; W.LiosKaiPide = null; W.LiosKaiVista(pide) } else dibuja();
    Promise.resolve(sube()).then(carga);
  }
});

/* LiOS · sección Salud (IDEA_19). Diseño: diseno/SALUD_REGISTRO.md · claves y formato .lsf: salud/FICHA_MEDICA.md §2-3.
   Comida en 1-2 toques (con merienda), agua en vasos, sueño arrastrando la luna y el sol, ficha médica como carné cifrado y documentos cifrados (#1912, maqueta lios2).
   Cifrado: AES-256-GCM con una DEK aleatoria; la DEK solo sale del móvil envuelta (con la frase o con el código de recuperación).
   Campos de texto: 'v1.<sal>.<iv>.<texto+etiqueta>' como «Solo yo»; aquí la clave es la DEK y la sal (16 B) solo mantiene la forma.
   La lógica pura cuelga de LiosSalud y se prueba con node (prueba_salud.js). Cola sin red como la del Entrenador. */
var LiosSalud = (function () {
  var enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null, dec = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null, VUELTAS = 600000, BLOQUE = 1048576, MAX = 26214400, C = typeof crypto !== 'undefined' ? crypto : null;
  var aB64 = function (u8) { var s = ''; for (var i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
  var deB64 = function (s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0) }) };
  var alea = function (n) { return C.getRandomValues(new Uint8Array(n)) };
  var hoyISO = function (d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var limpia = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim() };

  /* ---------- claves ---------- */
  function kekFrase(frase, sal) {
    return C.subtle.importKey('raw', enc.encode(String(frase).normalize('NFC').trim()), 'PBKDF2', false, ['deriveKey']).then(function (b) {
      return C.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VUELTAS }, b, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) });
  }
  /* Código de recuperación: 32 B aleatorios en base32 (52 letras/cifras, 13 grupos de 4). La KEK sale por HKDF-SHA256. */
  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function codigoNuevo() {
    var b = alea(32), bits = '', s = '';
    for (var i = 0; i < b.length; i++) bits += ('0000000' + b[i].toString(2)).slice(-8);
    bits += '0000';
    for (var j = 0; j < 260; j += 5) s += B32[parseInt(bits.slice(j, j + 5), 2)];
    return s.match(/.{4}/g).join('-');
  }
  function bytesDeCodigo(codigo) {
    var s = String(codigo).toUpperCase().replace(/[^A-Z2-7]/g, '');
    if (s.length !== 52) throw new Error('codigo');
    var bits = ''; for (var i = 0; i < s.length; i++) bits += ('00000' + B32.indexOf(s[i]).toString(2)).slice(-5);
    var o = new Uint8Array(32); for (var k = 0; k < 32; k++) o[k] = parseInt(bits.slice(k * 8, k * 8 + 8), 2);
    return o;
  }
  function kekCodigo(codigo, sal) {
    return Promise.resolve().then(function () { return C.subtle.importKey('raw', bytesDeCodigo(codigo), 'HKDF', false, ['deriveKey']) }).then(function (b) {
      return C.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: sal, info: enc.encode('lios-salud-recup-v1') }, b, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) });
  }
  function envuelve(kek, sal, rawDek) {
    var iv = alea(12);
    return C.subtle.encrypt({ name: 'AES-GCM', iv: iv }, kek, rawDek).then(function (ct) { return 'v1.' + aB64(sal) + '.' + aB64(iv) + '.' + aB64(new Uint8Array(ct)) });
  }
  function desenvuelve(kekDe, env) {
    var p = String(env).split('.');
    if (p.length !== 4 || p[0] !== 'v1') return Promise.reject(new Error('formato'));
    var sal = deB64(p[1]), iv = deB64(p[2]);
    return kekDe(sal).then(function (k) { return C.subtle.decrypt({ name: 'AES-GCM', iv: iv }, k, deB64(p[3])) })
      .then(function (raw) { return C.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']) });
  }
  var palabras = function (f) { return limpia(f).split(' ').filter(Boolean).length };
  /* Primera vez: DEK aleatoria + dos envolturas. Devuelve {dek (CryptoKey), envoltura_frase, envoltura_recup, codigo}. La DEK en claro no se guarda en ningún sitio. */
  function nuevaClave(frase) {
    if (palabras(frase) < 5) return Promise.reject(new Error('frase corta'));
    var raw = alea(32), codigo = codigoNuevo(), s1 = alea(16), s2 = alea(16), r = {};
    return kekFrase(frase, s1).then(function (k) { return envuelve(k, s1, raw) }).then(function (e) { r.envoltura_frase = e; return kekCodigo(codigo, s2) })
      .then(function (k) { return envuelve(k, s2, raw) }).then(function (e) { r.envoltura_recup = e; return C.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']) })
      .then(function (dek) { r.dek = dek; r.codigo = codigo; return r });
  }
  var abreConFrase = function (frase, env) { return desenvuelve(function (sal) { return kekFrase(frase, sal) }, env) };
  var abreConCodigo = function (codigo, env) { return desenvuelve(function (sal) { return kekCodigo(codigo, sal) }, env) };

  /* ---------- campos de texto 'v1.' (notas de comida) ---------- */
  function cifraCampo(dek, texto) {
    var sal = alea(16), iv = alea(12);
    return C.subtle.encrypt({ name: 'AES-GCM', iv: iv }, dek, enc.encode(String(texto))).then(function (ct) {
      var t = 'v1.' + aB64(sal) + '.' + aB64(iv) + '.' + aB64(new Uint8Array(ct));
      if (t.length > 8000) throw new Error('nota larga');
      return t;
    });
  }
  function descifraCampo(dek, token) {
    var p = String(token).split('.');
    if (p.length !== 4 || p[0] !== 'v1') return Promise.reject(new Error('formato'));
    return C.subtle.decrypt({ name: 'AES-GCM', iv: deB64(p[2]) }, dek, deB64(p[3])).then(function (b) { return dec.decode(b) });
  }

  /* ---------- fichero .lsf (FICHA_MEDICA.md §3): cabecera de 20 B + bloques de 1 MiB con AAD = cabecera ‖ contador ‖ último ---------- */
  var u32 = function (u8, off, v) { new DataView(u8.buffer, u8.byteOffset).setUint32(off, v) };
  var ivDe = function (pre, i) { var iv = new Uint8Array(12); iv.set(pre, 0); u32(iv, 8, i); return iv };
  var aadDe = function (cab, i, ultimo) { var a = new Uint8Array(25); a.set(cab, 0); u32(a, 20, i); a[24] = ultimo ? 1 : 0; return a };
  function cifraFichero(dek, contenido, meta) {
    var json = enc.encode(JSON.stringify({ n: limpia(meta.n).slice(0, 200), t: meta.t, z: contenido.length, f: meta.f })), plano = new Uint8Array(4 + json.length + contenido.length);
    u32(plano, 0, json.length); plano.set(json, 4); plano.set(contenido, 4 + json.length);
    var nb = Math.max(1, Math.ceil(plano.length / BLOQUE));
    if (20 + plano.length + 16 * nb > MAX) return Promise.reject(new Error('fichero grande'));
    var cab = new Uint8Array(20), pre = alea(8); cab.set([76, 83, 70, 49, 1, 1, 0, 0], 0); u32(cab, 8, BLOQUE); cab.set(pre, 12);
    var trozos = [cab], p = Promise.resolve();
    for (var i = 0; i < nb; i++) (function (i) {
      p = p.then(function () { return C.subtle.encrypt({ name: 'AES-GCM', iv: ivDe(pre, i), additionalData: aadDe(cab, i, i === nb - 1) }, dek, plano.subarray(i * BLOQUE, (i + 1) * BLOQUE)) })
        .then(function (ct) { trozos.push(new Uint8Array(ct)) });
    })(i);
    return p.then(function () { var o = new Uint8Array(trozos.reduce(function (a, t) { return a + t.length }, 0)), off = 0; trozos.forEach(function (t) { o.set(t, off); off += t.length }); return o });
  }
  function descifraFichero(dek, datos) {
    if (datos.length < 40 || datos[0] !== 76 || datos[1] !== 83 || datos[2] !== 70 || datos[3] !== 49 || datos[4] !== 1 || datos[5] !== 1) return Promise.reject(new Error('formato'));
    var cab = datos.subarray(0, 20), pre = cab.subarray(12, 20), cuerpo = datos.subarray(20), paso = BLOQUE + 16, nb = Math.ceil(cuerpo.length / paso), partes = [], p = Promise.resolve();
    for (var i = 0; i < nb; i++) (function (i) {
      p = p.then(function () { return C.subtle.decrypt({ name: 'AES-GCM', iv: ivDe(pre, i), additionalData: aadDe(cab, i, i === nb - 1) }, dek, cuerpo.subarray(i * paso, (i + 1) * paso)) })
        .then(function (pt) { partes.push(new Uint8Array(pt)) });
    })(i);
    return p.then(function () {
      var plano = new Uint8Array(partes.reduce(function (a, t) { return a + t.length }, 0)), off = 0; partes.forEach(function (t) { plano.set(t, off); off += t.length });
      var n = new DataView(plano.buffer).getUint32(0), meta = JSON.parse(dec.decode(plano.subarray(4, 4 + n)));
      return { meta: meta, contenido: plano.subarray(4 + n) };
    });
  }

  /* ---------- comida, agua y sueño ---------- */
  /* Franja por la hora (la hora decide, SALUD_REGISTRO §2; merienda desde #1912): antes de 11:30 desayuno, hasta 17:00 comida, hasta 19:00 merienda, después cena. */
  var FRANJAS = ['desayuno', 'comida', 'merienda', 'cena'];
  function franjaPorHora(d) { var m = d.getHours() * 60 + d.getMinutes(); return m < 690 ? 'desayuno' : m < 1020 ? 'comida' : m < 1140 ? 'merienda' : 'cena' }
  var RACIONES = { 1: '½', 2: '1', 4: '2' }, RACION_TXT = { 1: 'poco', 2: 'normal', 4: 'mucho' };
  /* Sueño: «me dormí» y «me desperté» como HH:MM. El despertar es de hoy; si dormir cae después, fue ayer. noche = día del despertar.
     La calidad (1-5) es opcional desde #1912: arrastrar la luna y el sol guarda la noche sin inventar cómo dormiste. */
  function calculaSueno(ahora, dormir, despertar, calidad) {
    var m = /^(\d{1,2}):(\d{2})$/, a = m.exec(dormir || ''), b = m.exec(despertar || '');
    if (!a || !b || +a[1] > 23 || +b[1] > 23 || +a[2] > 59 || +b[2] > 59) return { error: 'Pon las dos horas.' };
    var q = calidad == null ? null : Number(calidad); if (q !== null && (!(q >= 1 && q <= 5) || q % 1)) return { error: 'Elige la calidad de 1 a 5.' };
    var d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), +b[1], +b[2]), s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +a[1], +a[2]);
    if (s >= d) s = new Date(s.getFullYear(), s.getMonth(), s.getDate() - 1, +a[1], +a[2]);
    var horas = Math.round((d - s) / 36000) / 100;
    return { noche: hoyISO(d), dormir: s.toISOString(), despertar: d.toISOString(), horas: horas, calidad: q, raro: horas > 16 };
  }
  var durac = function (h) { var m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') };
  /* pista del sueño de la maqueta: de 20:00 a 12:00 (960 min), a saltos de 15 min. aPista('23:30') = 210 */
  var aPista = function (hm) { var p = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); if (!p) return null; return ((+p[1] * 60 + +p[2]) - 1200 + 1440) % 1440 };
  var dePista = function (m) { var x = (1200 + m) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0') };
  var horaLocal = function (iso) { var d = new Date(iso); return isNaN(d) ? null : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
  /* Consejo de Kai de hoy: solo el de la fecha de hoy, texto plano y ≤200 caracteres. */
  function consejoDeHoy(filas, hoy) {
    var f = (filas || []).filter(function (x) { return x && x.dia === hoy && typeof x.consejo === 'string' && x.consejo })[0];
    return f ? f.consejo.slice(0, 200) : null;
  }

  /* ---------- cola (como la del Entrenador): filas {id, tabla, op, fila, alt?, creado, n}. op: insert | update | delete | subir (Storage) ---------- */
  var SEQ = 0;
  function encola(cola, ahora, tabla, op, fila, clave, alt) { var f = { id: clave || fila.id, tabla: tabla, op: op, fila: fila, creado: ahora().toISOString(), n: SEQ++ }; if (alt) f.alt = alt; return cola.pon(f) }
  function memoria() { var m = {}; return { todos: function () { return Promise.resolve(Object.keys(m).map(function (k) { return m[k] })) }, pon: function (f) { m[f.id + '|' + f.op] = f; return Promise.resolve() }, quita: function (f) { delete m[f.id + '|' + f.op]; return Promise.resolve() } } }
  function indexedDb() {
    var bd = null;
    var abre = function () { return bd || (bd = new Promise(function (ok, no) { var r = indexedDB.open('lios-salud', 1); r.onupgradeneeded = function () { r.result.createObjectStore('cola', { keyPath: 'k' }) }; r.onsuccess = function () { ok(r.result) }; r.onerror = function () { no(r.error) } })) };
    var tx = function (modo, f) { return abre().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('cola', modo), q = f(t.objectStore('cola')); t.oncomplete = function () { ok(q.result) }; t.onerror = function () { no(t.error) } }) }) };
    return { todos: function () { return tx('readonly', function (s) { return s.getAll() }) }, pon: function (f) { return tx('readwrite', function (s) { return s.put(Object.assign({ k: f.id + '|' + f.op }, f)) }) }, quita: function (f) { return tx('readwrite', function (s) { return s.delete(f.id + '|' + f.op) }) } };
  }
  var yaExiste = function (e) { return !!e && (e.code === '23505' || String(e.statusCode) === '409' || /already exists|Duplicate/i.test(e.message || '')) };
  /* Sube en orden de creación. Un duplicado (23505 / 409) cuenta como subido; un 23505 con `alt` (sueño de esa noche, agua del día, carné) cae a update. Otro error o fallo de red: para y deja el resto. Devuelve cuántas quedan. */
  function subir(almacen, api) {
    return almacen.todos().then(function (todas) {
      var orden = todas.sort(function (a, b) { return a.creado.localeCompare(b.creado) || a.n - b.n });
      return orden.reduce(function (p, f) {
        return p.then(function (ok) {
          if (!ok) return false;
          var r = f.op === 'subir' ? api.sube(f.fila.ruta, f.fila.datos) : f.op === 'update' ? api.update(f.tabla, f.fila.filtro, f.fila.cambios) : f.op === 'delete' ? api.delete(f.tabla, f.fila.filtro) : api.insert(f.tabla, f.fila);
          return Promise.resolve(r).then(function (res) {
            var e = res && res.error;
            if (e && f.op === 'insert' && e.code === '23505' && f.alt) return Promise.resolve(api.update(f.tabla, f.alt.filtro, f.alt.cambios)).then(function (r2) { return r2 && r2.error ? false : almacen.quita(f).then(function () { return true }) });
            if (e && !yaExiste(e)) return false;
            return almacen.quita(f).then(function () { return true });
          }, function () { return false });
        });
      }, Promise.resolve(true)).then(function () { return almacen.todos() }).then(function (r) { return r.length });
    });
  }
  /* Comida: apunta (franja, ración 1/2/4, nota opcional ya cifrada), cambia la ración y deshace. Lo que aún no subió se cambia o se saca de la cola;
     lo ya subido encola un update o un delete. */
  function comida(o) {
    var ahora = o.ahora || function () { return new Date() };
    var mias = function (id) { return o.cola.todos().then(function (t) { return t.filter(function (f) { return f.tabla === 'comidas' && f.id === id }) }) };
    return {
      apunta: function (franja, racion, nota) {
        if (FRANJAS.indexOf(franja) < 0 || !RACIONES[racion]) return Promise.reject(new Error('comida no válida'));
        var f = { id: o.uuid(), momento: ahora().toISOString(), franja: franja, racion: racion, notas: nota || null };
        return encola(o.cola, ahora, 'comidas', 'insert', f).then(function () { return f });
      },
      racion: function (id, racion) {
        if (!RACIONES[racion]) return Promise.reject(new Error('comida no válida'));
        return mias(id).then(function (m) {
          var ins = m.filter(function (f) { return f.op === 'insert' })[0];
          if (ins) { ins.fila.racion = racion; return o.cola.pon(ins) }
          return encola(o.cola, ahora, 'comidas', 'update', { filtro: { id: id }, cambios: { racion: racion } }, id);
        });
      },
      deshace: function (id) {
        return mias(id).then(function (m) {
          var subida = !m.some(function (f) { return f.op === 'insert' });
          return Promise.all(m.map(function (f) { return o.cola.quita(f) })).then(function () { return subida ? encola(o.cola, ahora, 'comidas', 'delete', { filtro: { id: id } }, id) : null });
        });
      }
    };
  }
  function guardaSueno(cola, ahora, s) {
    var f = { noche: s.noche, origen: 'mano', dormir: s.dormir, despertar: s.despertar, horas: s.horas, calidad: s.calidad };
    return encola(cola, ahora, 'sueno', 'insert', f, 'sueno-' + s.noche, { filtro: { noche: s.noche, origen: 'mano' }, cambios: { dormir: s.dormir, despertar: s.despertar, horas: s.horas, calidad: s.calidad } }).then(function () { return f });
  }
  /* Agua (lios.agua, migración 20261215300000): una fila por día; el último número gana (la cola guarda uno por día). */
  function ponAgua(cola, ahora, dia, vasos) {
    var v = Math.max(0, Math.min(30, Math.round(vasos)));
    return encola(cola, ahora, 'agua', 'insert', { dia: dia, vasos: v }, 'agua-' + dia, { filtro: { dia: dia }, cambios: { vasos: v, cambiado: ahora().toISOString() } }).then(function () { return v });
  }
  /* Carné médico (lios.salud_carne): grupo, alergias, lo que toma, médico y a quién avisar, cifrado entero con la DEK en un campo 'v1.'. */
  var CARNE = ['grupo', 'alergias', 'tomo', 'medico', 'contacto', 'tel'], CARNE_MAX = { grupo: 6, tel: 20 };
  function limpiaCarne(o) { var r = {}; CARNE.forEach(function (k) { var v = limpia(o && o[k]).slice(0, CARNE_MAX[k] || 120); if (k === 'tel') v = v.replace(/[^\d+ ]/g, '').trim(); r[k] = v }); return r }
  function guardaCarne(cola, ahora, dek, datos) {
    return cifraCampo(dek, JSON.stringify(limpiaCarne(datos))).then(function (t) {
      return encola(cola, ahora, 'salud_carne', 'insert', { id: 1, datos: t }, 'carne-1', { filtro: { id: 1 }, cambios: { datos: t, cambiado: ahora().toISOString() } }).then(function () { return t });
    });
  }
  function leeCarne(dek, token) { return descifraCampo(dek, token).then(function (s) { return limpiaCarne(JSON.parse(s)) }) }
  var resumenCarne = function (c) { return c ? [c.grupo && 'grupo ' + c.grupo, c.alergias && (/^(no|ninguna|nada)$/i.test(c.alergias) ? 'sin alergias' : 'alergia: ' + c.alergias.toLowerCase())].filter(Boolean).join(' · ') : '' };
  /* Ficha: cifra en el móvil y encola primero el blob y luego la fila (mismo orden de subida). Solo PDF o imagen. Devuelve {id, ruta, bytes}. */
  function ponFichero(o) {
    var ahora = o.ahora || function () { return new Date() }, tipo = String(o.tipo || '');
    if (tipo !== 'application/pdf' && tipo.indexOf('image/') !== 0) return Promise.reject(new Error('Solo PDF o foto.'));
    if (!o.uid) return Promise.reject(new Error('Inicia sesión para subir.'));
    return cifraFichero(o.dek, o.bytes, { n: o.nombre, t: tipo, f: hoyISO(ahora()) }).then(function (datos) {
      var id = o.uuid(), ruta = o.uid + '/' + id + '.lsf';
      return encola(o.cola, ahora, 'storage', 'subir', { ruta: ruta, datos: datos }, id).then(function () {
        return encola(o.cola, ahora, 'salud_ficheros', 'insert', { id: id, ruta: ruta, bytes: datos.length, kai_lee: true });
      }).then(function () { return { id: id, ruta: ruta, bytes: datos.length } });
    });
  }
  /* Estado de hoy: lo del servidor más lo que espera en la cola (lo local gana mientras no ha subido). Puro: lo prueba prueba_salud.js.
     srv = {comidas, agua, sueno} del servidor (o null sin red); loc = el estado guardado en el móvil; cola = filas pendientes. */
  function mezclaHoy(srv, loc, cola, dia) {
    loc = loc && loc.dia === dia ? loc : { dia: dia, comidas: [], agua: 0, sueno: loc && loc.sueno || null };
    if (!srv) return loc;
    var pend = function (tabla, op, id) { return (cola || []).some(function (f) { return f.tabla === tabla && f.op === op && (id == null || f.id === id) }) };
    var ids = {}, com = (srv.comidas || []).filter(function (c) { return !pend('comidas', 'delete', c.id) }).map(function (c) {
      ids[c.id] = 1; var u = (cola || []).filter(function (f) { return f.tabla === 'comidas' && f.op === 'update' && f.id === c.id })[0];
      return { id: c.id, franja: c.franja, racion: u ? u.fila.cambios.racion : c.racion, momento: c.momento } });
    loc.comidas.forEach(function (c) { if (!ids[c.id] && pend('comidas', 'insert', c.id)) com.push(c) });
    var agua = pend('agua', 'insert', 'agua-' + dia) ? loc.agua : (srv.agua == null ? 0 : srv.agua);
    var su = srv.sueno && !(loc.sueno && pend('sueno', 'insert', 'sueno-' + loc.sueno.noche) && loc.sueno.noche >= srv.sueno.noche) ? srv.sueno : loc.sueno;
    return { dia: dia, comidas: com.sort(function (a, b) { return String(a.momento).localeCompare(String(b.momento)) }), agua: agua, sueno: su };
  }

  /* Servicio compartido (uno por página) entre la sección y HOY (#1912): cliente, cola sin red y estado de hoy. HOY lo usa para la comida, el agua y el sueño
     de un toque; la sección se repinta con `oye`. Sin sesión o sin red, todo espera en la cola. */
  var SRV = null;
  function servicio(W) {
    if (SRV) return SRV;
    W = W || (typeof window !== 'undefined' ? window : {});
    var cfg = W.LIOS_CONFIG || {}, LS = typeof localStorage !== 'undefined' ? localStorage : null;
    var leeLS = function (k) { try { return JSON.parse(LS.getItem(k)) } catch (e) { return null } };
    var ponLS = function (k, v) { try { LS.setItem(k, JSON.stringify(v)) } catch (e) {} };
    var sb = cfg.url && cfg.anonKey && W.supabase ? W.supabase.createClient(cfg.url, cfg.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } }) : null;
    var api = sb && {
      insert: function (t, f) { return sb.from(t).insert(f) }, update: function (t, filtro, c) { return sb.from(t).update(c).match(filtro) }, delete: function (t, filtro) { return sb.from(t).delete().match(filtro) },
      sube: function (ruta, datos) { return sb.storage.from('salud').upload(ruta, new Blob([datos], { type: 'application/octet-stream' }), { contentType: 'application/octet-stream', upsert: false }) } };
    var cola = typeof indexedDB !== 'undefined' ? indexedDb() : memoria(), uuid = function () { return crypto.randomUUID() }, ahora = function () { return new Date() };
    var oyentes = [], com = comida({ cola: cola, uuid: uuid });
    var s = { sb: sb, api: api, cola: cola, uuid: uuid, pend: 0, uid: leeLS('lios-salud-uid'), hoy: mezclaHoy(null, leeLS('lios-salud-hoy'), [], hoyISO()), leeLS: leeLS, ponLS: ponLS };
    var cambia = function () { ponLS('lios-salud-hoy', s.hoy); oyentes.forEach(function (f) { try { f() } catch (e) {} }) };
    s.oye = function (f) { oyentes.push(f) };
    s.alDia = function () { if (s.hoy.dia !== hoyISO()) { s.hoy = mezclaHoy(null, s.hoy, [], hoyISO()); cambia() } return s.hoy };
    s.sube = function () {
      var fin = function (n) { s.pend = n; cambia(); return n };
      if (!api || (typeof navigator !== 'undefined' && navigator.onLine === false)) return cola.todos().then(function (t) { return fin(t.length) });
      return sb.auth.getSession().then(function (r) {
        var x = r && r.data && r.data.session; if (x) { s.uid = x.user.id; ponLS('lios-salud-uid', s.uid) }
        return x ? subir(cola, api) : cola.todos().then(function (t) { return t.length });
      }).then(fin, function () { return s.pend });
    };
    /* lo de hoy del servidor; si algo falla, se queda lo del móvil */
    s.refresca = function () {
      if (!sb) return Promise.resolve(s.hoy);
      var d = new Date(), cero = new Date(d.getFullYear(), d.getMonth(), d.getDate()), dia = hoyISO(d);
      var q = function (p) { return p.then(function (r) { if (!r || r.error) throw new Error('lectura'); return r.data }) };
      return Promise.all([q(sb.from('comidas').select('id,franja,racion,momento').gte('momento', cero.toISOString()).order('momento')),
        q(sb.from('agua').select('vasos').eq('dia', dia)).catch(function () { return null }),
        q(sb.from('sueno').select('noche,dormir,despertar,horas,calidad').order('noche', { ascending: false }).limit(1)), cola.todos()]).then(function (r) {
        s.hoy = mezclaHoy({ comidas: r[0], agua: r[1] && r[1][0] ? r[1][0].vasos : (r[1] ? 0 : s.hoy.agua), sueno: r[2][0] || null }, s.alDia(), r[3], dia); cambia(); return s.hoy;
      }, function () { return s.hoy });
    };
    s.apuntaComida = function (franja, racion, nota) { return com.apunta(franja, racion, nota).then(function (f) { s.alDia().comidas.push({ id: f.id, franja: f.franja, racion: f.racion, momento: f.momento }); cambia(); s.sube(); return f }) };
    s.racionComida = function (id, r) { return com.racion(id, r).then(function () { s.hoy.comidas.forEach(function (c) { if (c.id === id) c.racion = r }); cambia(); s.sube() }) };
    s.deshaceComida = function (id) { return com.deshace(id).then(function () { s.hoy.comidas = s.hoy.comidas.filter(function (c) { return c.id !== id }); cambia(); s.sube() }) };
    s.ponAgua = function (n) { var h = s.alDia(); return ponAgua(cola, ahora, h.dia, n).then(function (v) { h.agua = v; cambia(); s.sube(); return v }) };
    s.guardaSueno = function (x) { return guardaSueno(cola, ahora, x).then(function (f) { s.hoy.sueno = { noche: f.noche, dormir: f.dormir, despertar: f.despertar, horas: f.horas, calidad: f.calidad }; cambia(); s.sube(); return f }) };
    if (typeof addEventListener === 'function') addEventListener('online', function () { s.sube().then(s.refresca) });
    SRV = s; return s;
  }
  return { hoyISO: hoyISO, nuevaClave: nuevaClave, abreConFrase: abreConFrase, abreConCodigo: abreConCodigo, cifraCampo: cifraCampo, descifraCampo: descifraCampo, cifraFichero: cifraFichero, descifraFichero: descifraFichero,
    franjaPorHora: franjaPorHora, calculaSueno: calculaSueno, durac: durac, consejoDeHoy: consejoDeHoy, encola: encola, memoria: memoria, indexedDb: indexedDb, subir: subir, comida: comida, guardaSueno: guardaSueno, ponFichero: ponFichero,
    ponAgua: ponAgua, guardaCarne: guardaCarne, leeCarne: leeCarne, limpiaCarne: limpiaCarne, resumenCarne: resumenCarne, mezclaHoy: mezclaHoy, servicio: servicio, aPista: aPista, dePista: dePista, horaLocal: horaLocal,
    FRANJAS: FRANJAS, RACIONES: RACIONES, RACION_TXT: RACION_TXT, MAX: MAX, palabras: palabras };
})();

/* Pantalla (maqueta lios2, #1912): comida con dibujo por franja y ración en plato, agua en vasos, sueño arrastrando la luna y el sol, y la ficha médica como carné.
   Solo se toca el DOM aquí. La frase de salud y el código de recuperación siguen como vistas aparte. Iconos: los <symbol> de index.html. */
LiosSecciones.registra({
  id: 'salud', titulo: 'Salud', icono: 'salud',
  monta: function (el) {
    var S = LiosSalud, d = el.ownerDocument, W = typeof window !== 'undefined' ? window : {};
    var srv = S.servicio(W), sb = srv.sb, api = srv.api, cola = srv.cola, uuid = srv.uuid, leeLS = srv.leeLS, ponLS = srv.ponLS, ahora = function () { return new Date() };
    var cache = leeLS('lios-salud-cache') || { ficheros: [] };
    var estado = { vista: 'inicio', dek: null, env: leeLS('lios-salud-clave'), racion: 2, ultima: null, frase: null, codigo: null, ocupado: '', aviso: '',
      carne: null, carneCif: leeLS('lios-salud-carne'), edita: null, su: null, tocado: false, cu: { dia: null } };
    var NS = 'http://www.w3.org/2000/svg';
    var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { if (x) n.appendChild(x) }); return n };
    var ico = function (nombre, cls) { if (!d.createElementNS) return h('i'); var s = d.createElementNS(NS, 'svg'), u = d.createElementNS(NS, 'use'); s.setAttribute('class', 'i' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + nombre); s.appendChild(u); return s };
    var en = function (n, ev, f) { if (n.addEventListener) n.addEventListener(ev, f); return n };
    var boton = function (cls, txt, f, etiqueta, hijos) { var b = h('button', cls, txt, hijos); b.type = 'button'; if (etiqueta) b.setAttribute('aria-label', etiqueta); return en(b, 'click', f) };
    var campo = function (cls, valor, ph, f, tipo) { var i = h('input', cls); i.type = tipo || 'text'; i.value = valor || ''; i.setAttribute('aria-label', ph); if (ph) i.setAttribute('placeholder', ph); i.setAttribute('autocomplete', 'off'); return en(i, 'input', function () { f(i.value) }) };
    var avisa = function (t) { estado.aviso = t; dibuja() };
    srv.oye(function () { if (estado.arrastra) return; if (!estado.tocado) estado.su = null; dibuja() });

    function refrescaDocs() {
      if (!sb) return;
      sb.from('salud_ficheros').select('id,bytes,kai_lee,subido').order('subido', { ascending: false }).then(function (r) { if (r && !r.error && r.data) { cache.ficheros = r.data; ponLS('lios-salud-cache', cache); dibuja() } }, function () {});
      sb.from('salud_carne').select('datos').eq('id', 1).maybeSingle().then(function (r) { if (r && !r.error && r.data && r.data.datos !== estado.carneCif) { estado.carneCif = r.data.datos; ponLS('lios-salud-carne', estado.carneCif); abreCarne() } }, function () {});
    }
    /* La clave de salud (envolturas): de la caché, o del servidor. null = confirmado que aún no existe; error = no se sabe (sin red). */
    function traeClave() {
      if (estado.env) return Promise.resolve(estado.env);
      if (!sb) return Promise.reject(new Error('sin conexión'));
      return sb.from('salud_clave').select('envoltura_frase,envoltura_recup').eq('id', 1).maybeSingle().then(function (r) {
        if (!r || r.error) throw new Error('sin conexión');
        if (r.data) { estado.env = r.data; ponLS('lios-salud-clave', r.data) } return r.data;
      });
    }
    /* Asegura la DEK en memoria y sigue con `luego`. Pide la frase (o la crea la primera vez). */
    function conClave(luego) {
      if (estado.dek) return luego();
      estado.aviso = ''; estado.ocupado = 'Mirando tu clave…'; dibuja();
      traeClave().then(function (env) { estado.ocupado = ''; estado.frase = { crear: !env, luego: luego, texto: '', otra: '', codigo: '', usaCodigo: false, error: '' }; dibuja() },
        function () { estado.ocupado = ''; avisa('Sin red: no sé si ya tienes clave. Prueba con cobertura.') });
    }
    function enviaFrase() {
      var f = estado.frase; f.error = '';
      if (f.crear) {
        if (S.palabras(f.texto) < 5) { f.error = 'Usa una frase de al menos 5 palabras.'; return dibuja() }
        if (f.texto !== f.otra) { f.error = 'Las dos frases no coinciden.'; return dibuja() }
        estado.ocupado = 'Creando la clave…'; dibuja();
        S.nuevaClave(f.texto).then(function (k) {
          return (api ? sb.from('salud_clave').insert({ id: 1, envoltura_frase: k.envoltura_frase, envoltura_recup: k.envoltura_recup }) : Promise.resolve({ error: { message: 'sin conexión' } })).then(function (r) {
            if (r.error) throw new Error('subida');
            estado.env = { envoltura_frase: k.envoltura_frase, envoltura_recup: k.envoltura_recup }; ponLS('lios-salud-clave', estado.env); estado.dek = k.dek;
            estado.codigo = { texto: k.codigo, luego: f.luego }; estado.frase = null; estado.ocupado = ''; dibuja();
          });
        }).catch(function () { estado.ocupado = ''; f.error = 'No se pudo guardar la clave (¿sin red?). No se ha creado nada.'; dibuja() });
      } else {
        estado.ocupado = 'Abriendo…'; dibuja();
        (f.usaCodigo ? S.abreConCodigo(f.codigo, estado.env.envoltura_recup) : S.abreConFrase(f.texto, estado.env.envoltura_frase)).then(function (dek) {
          estado.dek = dek; estado.ocupado = ''; estado.frase = null; f.luego();
        }, function () { estado.ocupado = ''; f.error = f.usaCodigo ? 'Ese código no abre la clave.' : 'Esa frase no abre la clave.'; dibuja() });
      }
    }
    /* el carné se descifra solo en memoria (nunca en claro en el móvil ni en el servidor) */
    function abreCarne() {
      if (!estado.dek || !estado.carneCif) return dibuja();
      S.leeCarne(estado.dek, estado.carneCif).then(function (c) { estado.carne = c; dibuja() }, function () { avisa('No se pudo abrir el carné con esta clave.') });
    }
    function abreFicha() { conClave(function () { estado.vista = 'ficha'; abreCarne(); dibuja() }) }

    /* ---------- acciones ---------- */
    function tocaComida(franja) {
      var c = srv.alDia().comidas.filter(function (x) { return x.franja === franja })[0];
      if (!c) return srv.apuntaComida(franja, estado.racion, null).then(function (f) { estado.ultima = f.id }, function () { avisa('No se ha guardado la comida.') });
      if (estado.ultima !== c.id) { estado.ultima = c.id; estado.racion = c.racion; return dibuja() }
      estado.ultima = null; srv.deshaceComida(c.id);
    }
    function eligeRacion(r) { estado.racion = r; if (estado.ultima) srv.racionComida(estado.ultima, r); else dibuja() }
    function vasos(n) { var a = srv.alDia().agua; srv.ponAgua(n === a ? n - 1 : n) }
    /* sueño en la pista (min desde las 20:00): la luna y el sol se arrastran a saltos de 15 min, con 2 h como mínimo entre las dos */
    function sueno() {
      if (estado.su) return estado.su;
      var x = srv.alDia().sueno, hoy = S.hoyISO();
      if (x && x.noche === hoy && x.dormir && x.despertar) return { a: S.aPista(S.horaLocal(x.dormir)), b: S.aPista(S.horaLocal(x.despertar)), q: x.calidad, guardado: true };
      return { a: 30, b: 540, q: null, guardado: false };   // 20:30 → 05:00, el sueño objetivo del dueño (HORARIO_DUENO.md); no se guarda hasta que lo toques
    }
    var CARAS = [['mal', 1, 'cara1'], ['regular', 3, 'cara2'], ['bien', 5, 'cara3']];
    var caraDe = function (q) { return q == null ? null : q <= 2 ? 'mal' : q >= 4 ? 'bien' : 'regular' };
    var tGuarda = 0;
    function guardaSueno() {
      var u = estado.su; if (!u) return;
      var x = S.calculaSueno(ahora(), S.dePista(u.a), S.dePista(u.b), u.q);
      if (x.error) return avisa(x.error);
      srv.guardaSueno(x).then(function () { estado.su = null; estado.tocado = false }, function () { avisa('No se ha guardado el sueño.') });
    }
    function eligeFichero(archivo) {
      if (!archivo) return;
      var tipo = archivo.type || '';
      if (tipo !== 'application/pdf' && tipo.indexOf('image/') !== 0) return avisa('Solo PDF o foto.');
      if (archivo.size > S.MAX - 4096) return avisa('Pesa más de 25 MB. No se ha enviado nada.');
      conClave(function () {
        estado.ocupado = 'Cifrando en este móvil…'; estado.aviso = ''; dibuja();
        archivo.arrayBuffer().then(function (b) { return S.ponFichero({ dek: estado.dek, bytes: new Uint8Array(b), nombre: archivo.name, tipo: tipo, uid: srv.uid, cola: cola, uuid: uuid }) })
          .then(function () { estado.ocupado = ''; estado.aviso = 'Cifrada y guardada. Se envía en cuanto haya red.'; return srv.sube() }, function (e) { estado.ocupado = ''; avisa(/sesión|grande/.test(e && e.message) ? e.message : 'No se ha podido cifrar. No se ha enviado nada.') });
      });
    }
    function cambiaKai(f) {
      var v = !f.kai_lee; f.kai_lee = v; ponLS('lios-salud-cache', cache); dibuja();
      if (api) api.update('salud_ficheros', { id: f.id }, { kai_lee: v }).then(function (r) { if (r && r.error) { f.kai_lee = !v; ponLS('lios-salud-cache', cache); avisa('No se pudo cambiar. Prueba con red.') } });
    }
    function guardaCarne() {
      var datos = S.limpiaCarne(estado.edita);
      estado.ocupado = 'Cifrando en este móvil…'; dibuja();
      S.guardaCarne(cola, ahora, estado.dek, datos).then(function (t) { estado.carneCif = t; ponLS('lios-salud-carne', t); estado.carne = datos; estado.edita = null; estado.ocupado = ''; dibuja(); srv.sube() },
        function () { estado.ocupado = ''; avisa('No se ha podido cifrar el carné.') });
    }

    /* ---------- pintado ---------- */
    function losa(cls, hijos) { return h('section', 'sal-losa' + (cls ? ' ' + cls : ''), null, hijos) }
    function tit(t, dato, cls) { return h('div', 'sal-tit', null, [h('h2', null, t), dato != null ? h('span', cls || null, dato) : null]) }
    function dibuja() {
      el.textContent = '';
      if (estado.codigo) return dibujaCodigo();
      if (estado.frase) return dibujaFrase();
      if (estado.ocupado) el.appendChild(h('p', 'sal-ocupado', estado.ocupado));
      if (estado.vista === 'ficha') dibujaFicha(); else dibujaInicio();
      if (srv.pend) el.appendChild(h('p', 'sal-pend', srv.pend === 1 ? '1 cambio espera red' : srv.pend + ' cambios esperan red'));
      if (estado.aviso) el.appendChild(h('p', 'sal-aviso', estado.aviso));
    }
    function dibujaInicio() {
      var hoy = srv.alDia(), toca = S.franjaPorHora(ahora()), ult = hoy.comidas.filter(function (c) { return c.id === estado.ultima })[0];
      if (!ult) estado.ultima = null;
      /* el reloj (17/12, cuerpo.js): veredicto de hoy, anoche, 4 semanas de sueño (toca un día), HRV, pulso, semana de pasos y batería */
      if (W.LiosCuerpo) { var cu = W.LiosCuerpo.salud(d, W.LiosCuerpo.datos(), ahora(), estado.cu, dibuja); if (cu) el.appendChild(cu) }
      /* comida: un botón con dibujo por franja; la ración, en plato */
      var hechas = {}; hoy.comidas.forEach(function (c) { if (!hechas[c.franja]) hechas[c.franja] = c });
      var grid = h('div', 'sal-comidas'); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'Apuntar una comida');
      S.FRANJAS.forEach(function (f) {
        var c = hechas[f], b = boton('sal-com' + (!c && f === toca ? ' toca' : '') + (c && c.id === estado.ultima ? ' elegida' : ''), null, function () { tocaComida(f) }, f + (c ? ', apuntada, ración ' + S.RACION_TXT[c.racion] : ''), [ico(LiosSaludIco[f]), h('span', null, f)]);
        b.setAttribute('aria-pressed', c ? 'true' : 'false'); if (c) b.appendChild(h('span', 'sal-rc sal-pl p' + c.racion)); grid.appendChild(b);
      });
      var rac = h('div', 'sal-raciones'); rac.setAttribute('role', 'radiogroup'); rac.setAttribute('aria-label', 'Cuánto has comido');
      [1, 2, 4].forEach(function (r) { var b = boton(null, null, function () { eligeRacion(r) }, null, [h('span', 'sal-pl p' + r), h('span', null, S.RACION_TXT[r])]); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', estado.racion === r ? 'true' : 'false'); rac.appendChild(b) });
      el.appendChild(losa('', [tit('comida', ult ? ult.franja + ' apuntada · ' + S.RACION_TXT[ult.racion] + ' · otro toque la quita' : Object.keys(hechas).length + ' de 4'), grid, rac]));
      /* agua: 6 vasos; tocar uno llena hasta él, tocar el último lleno lo vacía */
      var vs = h('div', 'sal-vasos'); vs.setAttribute('role', 'group'); vs.setAttribute('aria-label', 'Vasos de agua');
      for (var i = 1; i <= 6; i++) (function (n) { var b = boton(null, null, function () { vasos(n) }, n + (n === 1 ? ' vaso' : ' vasos'), [h('span', 'sal-vaso' + (n <= hoy.agua ? ' lleno' : ''), null, [h('i')])]); b.setAttribute('aria-pressed', n <= hoy.agua ? 'true' : 'false'); vs.appendChild(b) })(i);
      el.appendChild(losa('sal-agua', [h('div', null, null, [h('h2', null, 'agua'), h('span', 'sal-s', hoy.agua + ' de 6 vasos')]), vs]));
      /* sueño */
      var u = estado.su || sueno(), dur = u.b - u.a, cielo = h('div', 'sal-cielo' + (u.guardado || estado.tocado ? '' : ' sin'));
      var pos = function (m) { return (7 + m / 960 * 86).toFixed(2) + '%' };
      if (cielo.style && cielo.style.setProperty) { cielo.style.setProperty('--a', pos(u.a)); cielo.style.setProperty('--b', pos(u.b)) }
      cielo.appendChild(h('div', 'sal-noche'));
      [['luna', 'a', 'Hora de dormir'], ['sol', 'b', 'Hora de despertar']].forEach(function (x) {
        var asa = boton('sal-asa ' + x[0], null, function () {}, x[2], [ico(x[0]), h('b', null, S.dePista(u[x[1]]))]);
        asa.setAttribute('role', 'slider'); asa.setAttribute('aria-valuetext', S.dePista(u[x[1]])); asa.setAttribute('aria-valuemin', '0'); asa.setAttribute('aria-valuemax', '960'); asa.setAttribute('aria-valuenow', String(u[x[1]]));
        var fija = function (v) { var w = Object.assign({}, estado.su || sueno()); v = Math.round(v / 15) * 15; if (x[1] === 'a') w.a = Math.max(0, Math.min(w.b - 120, v)); else w.b = Math.min(960, Math.max(w.a + 120, v)); estado.su = w; estado.tocado = true; dibujaSoloSueno() };
        en(asa, 'pointerdown', function (e) { if (asa.setPointerCapture) asa.setPointerCapture(e.pointerId); asa.dataset.arrastra = '1'; estado.arrastra = true });
        en(asa, 'pointermove', function (e) { if (!asa.dataset.arrastra) return; var r = asa.parentNode.getBoundingClientRect(); fija(((e.clientX - r.left) / r.width - .07) / .86 * 960) });
        var suelta = function () { if (!asa.dataset.arrastra) return; delete asa.dataset.arrastra; estado.arrastra = false; guardaSueno() };
        en(asa, 'pointerup', suelta); en(asa, 'pointercancel', suelta);
        en(asa, 'keydown', function (e) { var k = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -15 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 15 : 0; if (!k) return; e.preventDefault(); fija((estado.su || sueno())[x[1]] + k); clearTimeout(tGuarda); tGuarda = setTimeout(guardaSueno, 700) });
        cielo.appendChild(asa);
      });
      var caras = h('div', 'sal-raciones sal-caras'); caras.setAttribute('role', 'radiogroup'); caras.setAttribute('aria-label', 'Cómo dormiste');
      CARAS.forEach(function (c) { var b = boton(null, null, function () { estado.su = Object.assign({}, estado.su || sueno(), { q: c[1] }); estado.tocado = true; guardaSueno() }, 'Dormí ' + c[0], [ico(c[2])]); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', caraDe(u.q) === c[0] ? 'true' : 'false'); caras.appendChild(b) });
      var horasEje = h('div', 'sal-horas'); ['20', '0', '4', '8', '12'].forEach(function (x) { horasEje.appendChild(h('span', null, x)) });
      el.appendChild(losa('sal-sueno', [tit('sueño', S.durac(dur / 60), 'sal-dato' + (u.guardado || estado.tocado ? '' : ' tenue')), cielo, horasEje,
        h('div', 'sal-racion', null, [h('span', 'sal-rt', u.q == null ? (u.guardado ? '¿cómo dormiste?' : 'arrastra la luna y el sol') : 'dormí ' + caraDe(u.q)), caras])]));
      /* ficha médica: fila que abre el carné */
      var res = estado.carne ? S.resumenCarne(estado.carne) : '';
      el.appendChild(boton('sal-losa sal-carnet-fila', null, abreFicha, null, [h('span', 'sal-ficha', null, [ico('cruz')]), h('span', 'sal-ct', null, [h('b', null, 'ficha médica'), h('span', 'sal-s', res || (estado.dek ? 'toca para rellenar tu carné' : 'cifrada · toca para abrirla'))]), ico('chev', 'tenue')]));
    }
    /* repinta solo la losa del sueño mientras se arrastra (no se pierde la captura del dedo) */
    function dibujaSoloSueno() {
      var u = estado.su, c = el.querySelector && el.querySelector('.sal-cielo'); if (!c || !u) return dibuja();
      var pos = function (m) { return (7 + m / 960 * 86).toFixed(2) + '%' }; c.style.setProperty('--a', pos(u.a)); c.style.setProperty('--b', pos(u.b)); c.classList.remove('sin');
      var as = c.querySelectorAll('.sal-asa'); [u.a, u.b].forEach(function (m, i) { as[i].querySelector('b').textContent = S.dePista(m); as[i].setAttribute('aria-valuetext', S.dePista(m)); as[i].setAttribute('aria-valuenow', String(m)) });
      var dt = el.querySelector('.sal-sueno .sal-dato'); if (dt) { dt.textContent = S.durac((u.b - u.a) / 60); dt.classList.remove('tenue') }
    }
    function dibujaFicha() {
      el.appendChild(boton('sal-atras', null, function () { estado.vista = 'inicio'; estado.edita = null; dibuja() }, 'Volver a salud', [ico('atras'), h('span', null, 'salud')]));
      var c = estado.carne;
      if (estado.edita) {
        var e = estado.edita, f = h('div', 'sal-form');
        [['grupo', 'Grupo sanguíneo (A+, 0−…)'], ['alergias', 'Alergias'], ['tomo', 'Lo que tomas a diario'], ['medico', 'Tu médico o centro de salud'], ['contacto', 'A quién avisar'], ['tel', 'Su teléfono']].forEach(function (x) {
          f.appendChild(h('label', 'sal-campo-et', null, [h('span', null, x[1]), campo('sal-campo', e[x[0]], x[1], function (v) { e[x[0]] = v }, x[0] === 'tel' ? 'tel' : 'text')]));
        });
        f.appendChild(boton('sal-lima', 'guardar cifrado', guardaCarne)); f.appendChild(boton('sal-plana', 'cancelar', function () { estado.edita = null; dibuja() }));
        el.appendChild(f); return;
      }
      var dl = h('dl'), fila = function (k, v, cls) { dl.appendChild(h('dt', null, k)); dl.appendChild(h('dd', cls || null, v || '—')) };
      if (c) { fila('grupo', c.grupo, 'sal-grupo'); fila('alergias', c.alergias); fila('tomo', c.tomo); fila('médico', c.medico) }
      el.appendChild(h('div', 'sal-carnet', null, [h('p', 'sal-ccab', null, [ico('cruz'), h('span', null, 'ficha médica')]), c ? dl : h('p', 'sal-cvacio', estado.carneCif ? 'Abriendo…' : 'Aún vacío. Rellénalo una vez: grupo, alergias, lo que tomas y a quién avisar.')]));
      if (c && c.contacto) {
        var tel = h('a', 'sal-lima sal-redonda'); tel.setAttribute('href', 'tel:' + c.tel.replace(/\s/g, '')); tel.setAttribute('aria-label', 'Llamar a ' + c.contacto); tel.appendChild(ico('tel'));
        el.appendChild(h('div', 'sal-llama', null, [h('div', null, null, [h('b', null, c.contacto), h('span', 'sal-s', 'a quién avisar')]), c.tel ? tel : null]));
      }
      el.appendChild(boton('sal-plana sal-ancha', c ? 'editar el carné' : 'rellenar el carné', function () { estado.edita = Object.assign({}, c || S.limpiaCarne({})); dibuja() }));
      /* documentos (PDF o foto), cifrados como antes */
      el.appendChild(h('h2', 'sal-h2', 'documentos'));
      el.appendChild(h('p', 'sal-s', 'Se cifran en este móvil antes de salir. Kai los lee salvo los que apartes; lo que lee pasa por el modelo.'));
      var lab = h('label', 'sal-plana sal-ancha sal-archivo', 'añadir PDF o foto'), inp = h('input'); inp.type = 'file'; inp.setAttribute('accept', 'application/pdf,image/*'); inp.setAttribute('aria-label', 'Elegir PDF o foto');
      en(inp, 'change', function () { eligeFichero(inp.files && inp.files[0]); inp.value = '' });
      lab.appendChild(inp); el.appendChild(lab);
      var ul = h('ul', 'sal-lista');
      cache.ficheros.forEach(function (f) { ul.appendChild(h('li', 'sal-doc', null, [h('span', null, 'documento · ' + String(f.subido || '').slice(0, 10) + ' · ' + Math.max(1, Math.round(f.bytes / 1024)) + ' KB'), boton('sal-chip' + (f.kai_lee ? ' on' : ''), f.kai_lee ? 'kai lo lee' : 'apartado', function () { cambiaKai(f) }, 'Cambiar si Kai lo lee')])) });
      if (!cache.ficheros.length) ul.appendChild(h('li', 'sal-s', 'Aún no hay documentos.'));
      el.appendChild(ul);
      el.appendChild(h('p', 'sal-s', 'Solo tu frase de salud o el código de recuperación abren la ficha.'));
    }
    function dibujaFrase() {
      var f = estado.frase;
      el.appendChild(h('h2', 'sal-h2', f.crear ? 'crea tu frase de salud' : 'abre tu salud'));
      el.appendChild(h('p', 'sal-s', f.crear ? 'Protege la ficha médica y los documentos. Mínimo 5 palabras. Si la pierdes y pierdes también el código de recuperación, nada se puede recuperar: ni yo, ni Kai, ni Supabase.' : (f.usaCodigo ? 'Escribe tu código de recuperación.' : 'Escribe tu frase de salud.')));
      if (estado.ocupado) el.appendChild(h('p', 'sal-ocupado', estado.ocupado));
      if (f.usaCodigo) el.appendChild(campo('sal-campo', f.codigo, 'Código de recuperación', function (v) { f.codigo = v }));
      else { el.appendChild(campo('sal-campo', f.texto, 'Frase', function (v) { f.texto = v }, 'password')); if (f.crear) el.appendChild(campo('sal-campo', f.otra, 'Repite la frase', function (v) { f.otra = v }, 'password')) }
      if (f.error) el.appendChild(h('p', 'sal-aviso', f.error));
      el.appendChild(boton('sal-lima', f.crear ? 'crear clave' : 'abrir', enviaFrase));
      if (!f.crear) el.appendChild(boton('sal-plana sal-ancha', f.usaCodigo ? 'usar mi frase' : 'he olvidado la frase', function () { f.usaCodigo = !f.usaCodigo; f.error = ''; dibuja() }));
      el.appendChild(boton('sal-plana sal-ancha', 'cancelar', function () { estado.frase = null; dibuja() }));
    }
    function dibujaCodigo() {
      var c = estado.codigo;
      el.appendChild(h('h2', 'sal-h2', 'código de recuperación'));
      el.appendChild(h('p', 'sal-s', 'Se muestra una sola vez. Apúntalo en papel y guárdalo lejos del móvil: es la única forma de recuperar tu clave si olvidas la frase.'));
      el.appendChild(h('p', 'sal-codigo', c.texto));
      el.appendChild(boton('sal-lima', 'ya lo he apuntado', function () { var l = c.luego; estado.codigo = null; dibuja(); l() }));
    }
    var LiosSaludIco = { desayuno: 'taza', comida: 'cubiertos', merienda: 'manzana', cena: 'cuenco' };
    dibuja(); srv.sube().then(srv.refresca, srv.refresca).then(refrescaDocs, refrescaDocs);
    if (typeof addEventListener === 'function') { addEventListener('online', refrescaDocs); addEventListener('lios-garmin', function () { if (!estado.arrastra && estado.vista === 'inicio' && !estado.frase && !estado.codigo) dibuja() }) }
  }
});

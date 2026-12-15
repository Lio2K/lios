/* LiOS · sección Salud (IDEA_19). Diseño: diseno/SALUD_REGISTRO.md · claves y formato .lsf: salud/FICHA_MEDICA.md §2-3.
   Comida en 1-2 toques, sueño a mano, ficha médica cifrada en el móvil y consejo de hoy de Kai (lios.kai_hoy).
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

  /* ---------- comida y sueño ---------- */
  /* Franja por la hora: la hora decide (SALUD_REGISTRO §2). Antes de 11:30 desayuno, hasta las 17:00 comida, después cena. */
  function franjaPorHora(d) { var m = d.getHours() * 60 + d.getMinutes(); return m < 690 ? 'desayuno' : m < 1020 ? 'comida' : 'cena' }
  var RACIONES = { 1: '½', 2: '1', 4: '2' };
  /* Sueño a mano: «me dormí» y «me desperté» como HH:MM. El despertar es de hoy; si dormir cae después, fue ayer. noche = día del despertar. */
  function calculaSueno(ahora, dormir, despertar, calidad) {
    var m = /^(\d{1,2}):(\d{2})$/, a = m.exec(dormir || ''), b = m.exec(despertar || '');
    if (!a || !b || +a[1] > 23 || +b[1] > 23 || +a[2] > 59 || +b[2] > 59) return { error: 'Pon las dos horas.' };
    var q = Number(calidad); if (!(q >= 1 && q <= 5) || q % 1) return { error: 'Elige la calidad de 1 a 5.' };
    var d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), +b[1], +b[2]), s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +a[1], +a[2]);
    if (s >= d) s = new Date(s.getFullYear(), s.getMonth(), s.getDate() - 1, +a[1], +a[2]);
    var horas = Math.round((d - s) / 36000) / 100;
    return { noche: hoyISO(d), dormir: s.toISOString(), despertar: d.toISOString(), horas: horas, calidad: q, raro: horas > 16 };
  }
  var durac = function (h) { var m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') };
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
  /* Sube en orden de creación. Un duplicado (23505 / 409) cuenta como subido; un 23505 con `alt` (sueño de esa noche) cae a update. Otro error o fallo de red: para y deja el resto. Devuelve cuántas quedan. */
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
  /* Comida: apunta (franja, ración 1/2/4, nota opcional ya cifrada) y deshace. Deshacer una que aún no subió la saca de la cola; si ya subió, encola un delete. */
  function comida(o) {
    var ahora = o.ahora || function () { return new Date() };
    return {
      apunta: function (franja, racion, nota) {
        if (['desayuno', 'comida', 'cena'].indexOf(franja) < 0 || !RACIONES[racion]) return Promise.reject(new Error('comida no válida'));
        var f = { id: o.uuid(), momento: ahora().toISOString(), franja: franja, racion: racion, notas: nota || null };
        return encola(o.cola, ahora, 'comidas', 'insert', f).then(function () { return f });
      },
      deshace: function (id) {
        return o.cola.todos().then(function (t) {
          var mias = t.filter(function (f) { return f.tabla === 'comidas' && f.id === id }), subida = !mias.some(function (f) { return f.op === 'insert' });
          return Promise.all(mias.map(function (f) { return o.cola.quita(f) })).then(function () { return subida ? encola(o.cola, ahora, 'comidas', 'delete', { filtro: { id: id } }, id) : null });
        });
      }
    };
  }
  function guardaSueno(cola, ahora, s) {
    var f = { noche: s.noche, origen: 'mano', dormir: s.dormir, despertar: s.despertar, horas: s.horas, calidad: s.calidad };
    return encola(cola, ahora, 'sueno', 'insert', f, 'sueno-' + s.noche, { filtro: { noche: s.noche, origen: 'mano' }, cambios: { dormir: s.dormir, despertar: s.despertar, horas: s.horas, calidad: s.calidad } }).then(function () { return f });
  }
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
  return { hoyISO: hoyISO, nuevaClave: nuevaClave, abreConFrase: abreConFrase, abreConCodigo: abreConCodigo, cifraCampo: cifraCampo, descifraCampo: descifraCampo, cifraFichero: cifraFichero, descifraFichero: descifraFichero,
    franjaPorHora: franjaPorHora, calculaSueno: calculaSueno, durac: durac, consejoDeHoy: consejoDeHoy, encola: encola, memoria: memoria, indexedDb: indexedDb, subir: subir, comida: comida, guardaSueno: guardaSueno, ponFichero: ponFichero,
    RACIONES: RACIONES, MAX: MAX, palabras: palabras };
})();

/* Pantalla. Solo se toca el DOM aquí. Una sola vista con tres bloques (Comida, Sueño, Ficha) y la frase de salud como vista aparte. */
LiosSecciones.registra({
  id: 'salud', titulo: 'Salud', icono: 'salud',
  monta: function (el) {
    var S = LiosSalud, d = el.ownerDocument, W = typeof window !== 'undefined' ? window : {};
    var cfg = W.LIOS_CONFIG || {}, LS = typeof localStorage !== 'undefined' ? localStorage : null;
    var leeLS = function (k) { try { return JSON.parse(LS.getItem(k)) } catch (e) { return null } };
    var ponLS = function (k, v) { try { LS.setItem(k, JSON.stringify(v)) } catch (e) {} };
    var sb = cfg.url && cfg.anonKey && W.supabase ? W.supabase.createClient(cfg.url, cfg.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } }) : null;
    var api = sb && {
      insert: function (t, f) { return sb.from(t).insert(f) }, update: function (t, filtro, c) { return sb.from(t).update(c).match(filtro) }, delete: function (t, filtro) { return sb.from(t).delete().match(filtro) },
      sube: function (ruta, datos) { return sb.storage.from('salud').upload(ruta, new Blob([datos], { type: 'application/octet-stream' }), { contentType: 'application/octet-stream', upsert: false }) } };
    var cola = typeof indexedDB !== 'undefined' ? S.indexedDb() : S.memoria();
    var uuid = function () { return crypto.randomUUID() };
    var ahora = function () { return new Date() };
    var com = S.comida({ cola: cola, uuid: uuid });
    var cache = (LS && leeLS('lios-salud-cache')) || { ficheros: [], kai: [] };
    var estado = { dek: null, env: LS && leeLS('lios-salud-clave'), uid: LS && leeLS('lios-salud-uid'), racion: 2, nota: '', dormir: '23:30', despertar: '07:00', calidad: 3, raro: false,
      pend: 0, aviso: '', ultima: null, ultSueno: LS && leeLS('lios-salud-ultsueno'), frase: null, codigo: null, ocupado: '' };
    var h = function (tag, cls, txt, hijos) { var n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; (hijos || []).forEach(function (x) { n.appendChild(x) }); return n };
    var boton = function (cls, txt, f, etiqueta) { var b = h('button', cls, txt); b.type = 'button'; if (etiqueta) b.setAttribute('aria-label', etiqueta); if (b.addEventListener) b.addEventListener('click', f); return b };
    var campo = function (cls, valor, ph, f, tipo) { var i = h('input', cls); i.type = tipo || 'text'; i.value = valor || ''; i.setAttribute('aria-label', ph); if (ph) i.setAttribute('placeholder', ph); i.setAttribute('autocomplete', 'off'); if (i.addEventListener) i.addEventListener('input', function () { f(i.value) }); return i };
    var avisa = function (t) { estado.aviso = t; dibuja() };

    function sube() {
      if (!api || (typeof navigator !== 'undefined' && navigator.onLine === false)) return cola.todos().then(function (t) { estado.pend = t.length; dibuja() });
      return sb.auth.getSession().then(function (r) {
        var s = r && r.data && r.data.session; if (s) { estado.uid = s.user.id; ponLS('lios-salud-uid', estado.uid) }
        return s ? S.subir(cola, api) : cola.todos().then(function (t) { return t.length });
      }).then(function (n) { estado.pend = n; dibuja() }, function () {});
    }
    function refresca() {
      if (!sb) return;
      sb.from('salud_ficheros').select('id,bytes,kai_lee,subido').order('subido', { ascending: false }).then(function (r) { if (r && !r.error && r.data) { cache.ficheros = r.data; ponLS('lios-salud-cache', cache); dibuja() } }, function () {});
      sb.from('kai_hoy').select('dia,consejo').eq('dia', S.hoyISO()).then(function (r) { if (r && !r.error && r.data) { cache.kai = r.data; ponLS('lios-salud-cache', cache); dibuja() } }, function () {});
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

    /* ---------- acciones ---------- */
    function apuntaComida() {
      var franja = S.franjaPorHora(ahora()), nota = estado.nota.trim();
      var cifra = nota ? conClaveP().then(function () { return S.cifraCampo(estado.dek, nota) }) : Promise.resolve(null);
      cifra.then(function (n) { return com.apunta(franja, estado.racion, n) }).then(function (f) {
        estado.ultima = { id: f.id, franja: franja, en: Date.now() }; estado.nota = ''; estado.aviso = ''; sube(); dibuja();
        setTimeout(dibuja, 8100);
      }, function (e) { if (e && e.message !== 'espera') avisa('No se ha guardado la comida.') });
    }
    /* promesa que se resuelve cuando hay DEK; si hay que pedir la frase, se rechaza con 'espera' y se reintenta al abrirla */
    function conClaveP() { return estado.dek ? Promise.resolve() : (conClave(apuntaComida), Promise.reject(new Error('espera'))) }
    function deshaceComida() {
      var u = estado.ultima; if (!u) return; estado.ultima = null;
      com.deshace(u.id).then(function () { sube(); dibuja() });
    }
    function guardaSueno() {
      var s = S.calculaSueno(ahora(), estado.dormir, estado.despertar, estado.calidad);
      if (s.error) return avisa(s.error);
      if (s.raro && !estado.raro) { estado.raro = true; return avisa('¿Seguro? son ' + S.durac(s.horas) + '. Pulsa otra vez para guardar.') }
      estado.raro = false;
      S.guardaSueno(cola, ahora, s).then(function () { estado.ultSueno = { noche: s.noche, horas: s.horas, calidad: s.calidad }; ponLS('lios-salud-ultsueno', estado.ultSueno); estado.aviso = ''; sube(); dibuja() });
    }
    function eligeFichero(archivo) {
      if (!archivo) return;
      var tipo = archivo.type || '';
      if (tipo !== 'application/pdf' && tipo.indexOf('image/') !== 0) return avisa('Solo PDF o foto.');
      if (archivo.size > S.MAX - 4096) return avisa('Pesa más de 25 MB. No se ha enviado nada.');
      var sigue = function () {
        estado.ocupado = 'Cifrando en este móvil…'; estado.aviso = ''; dibuja();
        archivo.arrayBuffer().then(function (b) { return S.ponFichero({ dek: estado.dek, bytes: new Uint8Array(b), nombre: archivo.name, tipo: tipo, uid: estado.uid, cola: cola, uuid: uuid }) })
          .then(function () { estado.ocupado = ''; estado.aviso = 'Cifrada y guardada. Se envía en cuanto haya red.'; return sube() }, function (e) { estado.ocupado = ''; avisa(/sesión|grande/.test(e && e.message) ? e.message : 'No se ha podido cifrar. No se ha enviado nada.') });
      };
      conClave(sigue);
    }
    function cambiaKai(f) {
      var v = !f.kai_lee; f.kai_lee = v; ponLS('lios-salud-cache', cache); dibuja();
      if (api) api.update('salud_ficheros', { id: f.id }, { kai_lee: v }).then(function (r) { if (r && r.error) { f.kai_lee = !v; ponLS('lios-salud-cache', cache); avisa('No se pudo cambiar. Prueba con red.') } });
    }

    /* ---------- pintado ---------- */
    function cabecera(t, sub) { el.appendChild(h('div', 'sal-cab', null, [h('h2', 'sal-tit', t), h('span', 'sal-chapa' + (estado.pend ? ' pend' : ''), estado.pend ? estado.pend + ' en cola' : 'solo yo')])); if (sub) el.appendChild(h('p', 'sal-sub', sub)) }
    function dibuja() {
      el.innerHTML = '';
      if (estado.codigo) return dibujaCodigo();
      if (estado.frase) return dibujaFrase();
      cabecera('Salud');
      if (estado.ocupado) el.appendChild(h('p', 'sal-ocupado', estado.ocupado));
      var kai = S.consejoDeHoy(cache.kai, S.hoyISO());
      if (kai) el.appendChild(h('div', 'sal-kai', null, [h('small', null, 'Kai · hoy'), h('p', null, kai)]));
      /* comida */
      var fr = S.franjaPorHora(ahora()), bloque = h('section', 'sal-bloque', null, [h('h3', 'sal-h3', 'Comida')]), rs = h('div', 'sal-fila');
      [1, 2, 4].forEach(function (r) { var b = boton('sal-chip' + (estado.racion === r ? ' sel' : ''), S.RACIONES[r], function () { estado.racion = r; dibuja() }, 'Ración ' + S.RACIONES[r]); rs.appendChild(b) });
      bloque.appendChild(rs);
      bloque.appendChild(campo('sal-campo', estado.nota, 'Qué has comido (opcional, va cifrado)', function (v) { estado.nota = v }));
      bloque.appendChild(boton('sal-reg', 'Apuntar ' + fr, apuntaComida));
      if (estado.ultima && Date.now() - estado.ultima.en < 8000) bloque.appendChild(h('div', 'sal-deshacer', null, [h('span', null, 'Apuntado · ' + estado.ultima.franja), boton('sal-sec', 'Deshacer', deshaceComida)]));
      el.appendChild(bloque);
      /* sueño */
      var sue = h('section', 'sal-bloque', null, [h('h3', 'sal-h3', 'Sueño')]), hs = h('div', 'sal-fila');
      hs.appendChild(h('label', 'sal-hora', null, [h('small', null, 'Me dormí'), campo('sal-campo', estado.dormir, 'Hora a la que me dormí', function (v) { estado.dormir = v; estado.raro = false }, 'time')]));
      hs.appendChild(h('label', 'sal-hora', null, [h('small', null, 'Me desperté'), campo('sal-campo', estado.despertar, 'Hora a la que me desperté', function (v) { estado.despertar = v; estado.raro = false }, 'time')]));
      sue.appendChild(hs);
      var cs = h('div', 'sal-fila'); [1, 2, 3, 4, 5].forEach(function (q) { cs.appendChild(boton('sal-chip' + (estado.calidad === q ? ' sel' : ''), String(q), function () { estado.calidad = q; dibuja() }, 'Calidad ' + q)) });
      sue.appendChild(h('small', 'sal-sub', 'Calidad (1 mal · 5 muy bien)')); sue.appendChild(cs);
      sue.appendChild(boton('sal-reg', 'Guardar sueño', guardaSueno));
      if (estado.ultSueno) sue.appendChild(h('p', 'sal-sub', 'Última noche apuntada: ' + estado.ultSueno.noche + ' · ' + S.durac(estado.ultSueno.horas) + ' · calidad ' + estado.ultSueno.calidad));
      el.appendChild(sue);
      /* ficha */
      var fi = h('section', 'sal-bloque', null, [h('h3', 'sal-h3', 'Ficha médica')]);
      fi.appendChild(h('p', 'sal-sub', 'Se cifra en este móvil antes de salir. Kai la lee entera salvo los documentos que apartes; lo que lee pasa por el modelo. Sin tu frase y sin el código de recuperación no se puede abrir.'));
      var lab = h('label', 'sal-reg sal-archivo', 'Añadir PDF o foto'), inp = h('input'); inp.type = 'file'; inp.setAttribute('accept', 'application/pdf,image/*'); inp.setAttribute('aria-label', 'Elegir PDF o foto');
      if (inp.addEventListener) inp.addEventListener('change', function () { eligeFichero(inp.files && inp.files[0]); inp.value = '' });
      lab.appendChild(inp); fi.appendChild(lab);
      var ul = h('ul', 'sal-lista');
      cache.ficheros.forEach(function (f) {
        ul.appendChild(h('li', 'sal-doc', null, [h('span', null, 'Documento · ' + String(f.subido || '').slice(0, 10) + ' · ' + Math.max(1, Math.round(f.bytes / 1024)) + ' KB'), boton('sal-sec', f.kai_lee ? 'Kai lo lee' : 'Apartado', function () { cambiaKai(f) }, 'Cambiar si Kai lo lee')]));
      });
      if (!cache.ficheros.length) ul.appendChild(h('li', 'sal-vacio', 'Aún no hay documentos. Sube el primero: PDF o foto.'));
      fi.appendChild(ul); el.appendChild(fi);
      if (estado.aviso) el.appendChild(h('p', 'sal-aviso', estado.aviso));
    }
    function dibujaFrase() {
      var f = estado.frase;
      cabecera(f.crear ? 'Crea tu frase de salud' : 'Abre tu salud', f.crear ? 'Protege los documentos y las notas. Mínimo 5 palabras. Si la pierdes y pierdes también el código de recuperación, nada se puede recuperar: ni yo, ni Kai, ni Supabase.' : (f.usaCodigo ? 'Escribe tu código de recuperación.' : 'Escribe tu frase de salud.'));
      if (estado.ocupado) el.appendChild(h('p', 'sal-ocupado', estado.ocupado));
      if (f.usaCodigo) el.appendChild(campo('sal-campo', f.codigo, 'Código de recuperación', function (v) { f.codigo = v }));
      else { el.appendChild(campo('sal-campo', f.texto, 'Frase', function (v) { f.texto = v }, 'password')); if (f.crear) el.appendChild(campo('sal-campo', f.otra, 'Repite la frase', function (v) { f.otra = v }, 'password')) }
      if (f.error) el.appendChild(h('p', 'sal-aviso', f.error));
      el.appendChild(boton('sal-reg', f.crear ? 'Crear clave' : 'Abrir', enviaFrase));
      if (!f.crear) el.appendChild(boton('sal-sec sal-ancho', f.usaCodigo ? 'Usar mi frase' : 'He olvidado la frase', function () { f.usaCodigo = !f.usaCodigo; f.error = ''; dibuja() }));
      el.appendChild(boton('sal-sec sal-ancho', 'Cancelar', function () { estado.frase = null; dibuja() }));
    }
    function dibujaCodigo() {
      var c = estado.codigo;
      cabecera('Código de recuperación', 'Se muestra una sola vez. Apúntalo en papel y guárdalo lejos del móvil: es la única forma de recuperar tu clave si olvidas la frase.');
      el.appendChild(h('p', 'sal-codigo', c.texto));
      el.appendChild(boton('sal-reg', 'Ya lo he apuntado', function () { var l = c.luego; estado.codigo = null; dibuja(); l() }));
    }
    dibuja(); sube().then(refresca, refresca);
    if (typeof addEventListener === 'function') addEventListener('online', function () { sube(); refresca() });
  }
});

const LiosCripto = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder(), VUELTAS = 600000;
  const aB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
  const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const claves = new Map();
  let fraseVista = null;
  async function clave(frase, sal) {
    if (frase !== fraseVista) { claves.clear(); fraseVista = frase }
    const k = aB64(sal);
    if (!claves.has(k)) {
      const base = await crypto.subtle.importKey('raw', enc.encode(frase.normalize('NFC').trim()), 'PBKDF2', false, ['deriveKey']);
      claves.set(k, await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VUELTAS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']));
    }
    return claves.get(k);
  }
  async function cifrar(frase, texto) {
    const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await clave(frase, sal), enc.encode(texto)));
    return 'v1.' + aB64(sal) + '.' + aB64(iv) + '.' + aB64(ct);
  }
  async function descifrar(frase, token) {
    const p = String(token).split('.');
    if (p.length !== 4 || p[0] !== 'v1') throw new Error('formato');
    const sal = deB64(p[1]), iv = deB64(p[2]), ct = deB64(p[3]);
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await clave(frase, sal), ct));
  }
  return { cifrar, descifrar };
})();

const LiosTexto = (() => {
  const WA = /^\s*(?:\[\d{1,2}\/\d{1,2}(?:\/\d{2,4})?,?\s+\d{1,2}:\d{2}(?::\d{2})?\]|\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\s+-)\s*[^:\n]{1,60}?:\s*/;
  const lineas = t => String(t).split(/[\n\r\u2028\u2029]+/).map(l => l.replace(WA, '').trim()).filter(Boolean);
  const DIAS = { lunes: 'lun', martes: 'mar', 'miércoles': 'mié', jueves: 'jue', viernes: 'vie', 'sábado': 'sáb', domingo: 'dom', 'mañana': 'mañana' };
  const hhmm = h => { const m = Math.round(h * 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  function destino(v) {
    const a = v.match(/\ba las? (\d{1,2})(?:[:.](\d{2}))?\b/i), b = v.match(/\b(\d{1,2})[:.](\d{2})\b/), m = a || b;
    if (!m) return { k: 'not', mod: 'Notas', ic: 'notas', titulo: v, donde: 'Notas · sin ordenar' };
    const h = +m[1] + (+m[2] || 0) / 60, d = (v.toLowerCase().match(/lunes|martes|miércoles|jueves|viernes|sábado|domingo|mañana/) || [])[0], cuando = (d ? DIAS[d] : 'hoy') + ' ' + hhmm(h);
    return { k: 'cal', mod: 'Calendario', ic: 'calendario', h: d ? null : h, cuando, donde: 'Calendario · ' + cuando, titulo: v.replace(/\s*(hoy|mañana|el \S+)?\s*a las? \d{1,2}(?:[:.]\d{2})?\b/i, '').trim() || v };
  }
  return { lineas, destino, hhmm };
})();

const LiosCola = (() => {
  let bd = null;
  const abre = () => bd || (bd = new Promise((ok, mal) => {
    const r = indexedDB.open('lios', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('cola', { keyPath: 'id' }) };
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  }));
  const tx = async (modo, f) => { const d = await abre(); return new Promise((ok, mal) => { const t = d.transaction('cola', modo), q = f(t.objectStore('cola')); t.oncomplete = () => ok(q.result); t.onerror = () => mal(t.error) }) };
  return {
    pon: fila => tx('readwrite', s => s.put(fila)),
    todos: () => tx('readonly', s => s.getAll()),
    quita: id => tx('readwrite', s => s.delete(id)),
  };
})();

const LiosCarga = (() => {
  const cuenta = {};
  function con(nombre, p, max, raiz) {
    raiz = raiz || (typeof document !== 'undefined' ? document.documentElement : null);
    const c = 'carga-' + nombre;
    if (!raiz) return Promise.resolve(p);
    cuenta[c] = (cuenta[c] || 0) + 1; raiz.classList.add(c);
    let hecho = false;
    const fin = () => { if (hecho) return; hecho = true; clearTimeout(t); cuenta[c]--; if (cuenta[c] <= 0) { cuenta[c] = 0; raiz.classList.remove(c) } };
    const t = setTimeout(fin, max || 12000);
    return Promise.resolve(p).then(v => { fin(); return v }, x => { fin(); throw x });
  }
  return { con };
})();
if (typeof window !== 'undefined') window.LiosCarga = LiosCarga;

const LiosPrivado = (() => {
  const K = 'lios-privado', KT = 'lios-privado-taller', RELOJ = 'lios-reloj', MARCA = 'lios-reloj-marca', VALE = /^[a-z]{2,20}$/;
  const lee = k => { try { const x = JSON.parse(localStorage.getItem(k)); return x && typeof x === 'object' && !Array.isArray(x) ? x : null } catch (e) { return null } };
  const pon = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) } catch (e) {} };
  let d = null, t = null, copiado = false;
  const todo = () => d || (d = lee(K) || {});
  const dame = k => { const x = todo()[k]; return x == null ? null : x };
  const avisa = () => { if (typeof dispatchEvent === 'function' && typeof Event === 'function') dispatchEvent(new Event('lios-privado')) };
  async function pide(sb, col, clave, tengo) {
    const { data, error } = await sb.from('dueno').select(col).limit(1), n = !error && data && data[0] && data[0][col];
    if (!n || typeof n !== 'object' || JSON.stringify(n) === JSON.stringify(tengo)) return null;
    pon(clave, n); return n;
  }
  async function trae(sb) { const n = await pide(sb, 'privado', K, todo()); if (!n) return false; d = n; avisa(); return true }
  const taller = () => t || (t = lee(KT));
  async function traeTaller(sb) { const n = await pide(sb, 'taller', KT, taller()); if (!n) return false; t = n; return true }
  function reloj() {
    const g = lee(RELOJ); if (g || copiado) return g; copiado = true;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i), m = /^lios-([a-z]{2,20})$/.exec(k || ''), x = m && lee(k);
        if (x && Array.isArray(x.dias) && Array.isArray(x.noches) && Array.isArray(x.acts)) { pon(RELOJ, x); pon(MARCA, m[1]); localStorage.removeItem(k); return x }
      }
    } catch (e) {}
    return null;
  }
  function marca() {
    const r = dame('reloj'), m = r && r.marca; if (VALE.test(m || '')) return m; reloj();
    try { const x = localStorage.getItem(MARCA); return VALE.test(x || '') ? x : null } catch (e) { return null }
  }
  const ponMarca = m => { if (VALE.test(m || '')) pon(MARCA, m) };
  const COPIAS = [K, KT, RELOJ, MARCA].concat(['horario', 'recs', 'apuntes', 'hechos', 'kingdom', 'kai-hoy', 'kai-vistazo', 'kai-chat', 'panel', 'salud-hoy', 'salud-cache', 'salud-uid', 'salud-clave', 'salud-carne', 'sueno-7', 'kmandar-ultimas', 'ent-cache', 'ent-gimnasios', 'ent-gym', 'ent-fotos2'].map(x => 'lios-' + x));
  function borra() {
    try {
      copiado = false; reloj();
      const espera = k => { const x = localStorage.getItem(k); return !!x && !/^(\[\]|false|null)$/.test(x) };
      COPIAS.concat(espera('lios-bloques-pend') ? [] : ['lios-bloques'], espera('lios-taller-cola') ? [] : ['lios-taller']).forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }
  function olvida() { d = {}; t = null; borra(); if (typeof addEventListener === 'function') addEventListener('pagehide', borra) }
  return { dame, trae, taller, traeTaller, reloj, ponReloj: g => pon(RELOJ, g), marca, ponMarca, olvida };
})();
if (typeof window !== 'undefined') window.LiosPrivado = LiosPrivado;

const LiosNube = (() => {
  const cfg = window.LIOS_CONFIG || {};
  const listo = !!(cfg.url && cfg.anonKey && window.supabase);
  const sb = listo ? window.supabase.createClient(cfg.url, cfg.anonKey, {
    db: { schema: 'lios' },
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'lios-sesion' },
  }) : null;
  const uuid = () => crypto.randomUUID();
  async function sesion() { if (!sb) return null; const { data } = await sb.auth.getSession(); return data.session }
  async function enlace(correo) { const { error } = await sb.auth.signInWithOtp({ email: correo, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: false } }); if (error) throw error }
  function deEnlace(t) { try { var u = new URL(t); var h = u.searchParams.get('token') || u.searchParams.get('token_hash'); return h ? { token_hash: h, type: u.searchParams.get('type') || 'magiclink' } : null } catch (e) { return null } }
  async function llave() { const s = await sesion(); return s ? 'lios-llave:' + s.refresh_token : '' }
  async function codigo(correo, token) { if (/^lios-llave:/.test(token)) { const { error } = await sb.auth.refreshSession({ refresh_token: token.slice(11).trim() }); if (error) throw error; return } const l = deEnlace(token); const { error } = await (l ? sb.auth.verifyOtp(l) : sb.auth.verifyOtp({ email: correo, token, type: 'email' })); if (error) throw error }
  async function subir() {
    if (!sb || !navigator.onLine || !(await sesion())) return (await LiosCola.todos()).length;
    for (const f of (await LiosCola.todos()).sort((a, b) => a.creado.localeCompare(b.creado))) {
      const { error } = await sb.from('apuntes').insert({ id: f.id, creado: f.creado, texto: f.texto, solo_yo: f.solo_yo });
      if (error && error.code !== '23505') break;
      await LiosCola.quita(f.id);
    }
    return (await LiosCola.todos()).length;
  }
  async function apuntar(texto, soloYo, frase) {
    const t0 = Date.now(), filas = [];
    for (const [i, l] of LiosTexto.lineas(texto).entries())
      filas.push({ id: uuid(), creado: new Date(t0 + i).toISOString(), solo_yo: !!soloYo, texto: soloYo ? await LiosCripto.cifrar(frase, l) : l });
    for (const f of filas) await LiosCola.pon(f);
    subir().catch(() => {});
    return filas;
  }
  const AP = 'lios-apuntes';
  function apuntesGuardados(d) { try { const x = JSON.parse(localStorage.getItem(AP)); return x && x.dia === LiosDia.iso(d || new Date()) && Array.isArray(x.l) ? x.l : [] } catch (e) { return [] } }
  async function apuntesHoy() {
    if (!sb || !navigator.onLine || !(await sesion())) return apuntesGuardados();
    const d = new Date(); d.setHours(0, 0, 0, 0);
    const { data, error } = await sb.from('apuntes').select('id,creado,texto,solo_yo').gte('creado', d.toISOString()).order('creado', { ascending: false }).limit(200);
    if (error) throw error;
    try { localStorage.setItem(AP, JSON.stringify({ dia: LiosDia.iso(new Date()), l: data || [] })) } catch (e) {}
    return data || [];
  }
  async function vista() {
    const guardada = () => { try { return JSON.parse(localStorage.getItem('lios-kingdom')) } catch (e) { return null } };
    if (!sb) return guardada();
    try {
      const { data, error } = await sb.from('kingdom_vista').select('vista,actualizado').eq('id', 1).maybeSingle();
      if (error || !data) return guardada();
      try { localStorage.setItem('lios-kingdom', JSON.stringify(data)) } catch (e) {}
      return data;
    } catch (e) { return guardada() }
  }
  const KAI = 'lios-kai-hoy', kaiGuardado = () => { try { return JSON.parse(localStorage.getItem(KAI)) } catch (e) { return null } };
  async function kaiHoy() {
    if (!sb || !(await sesion())) return kaiGuardado();
    const d = new Date(), dia = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    try {
      const { data, error } = await sb.from('kai_hoy').select('dia,consejo,rutina_id').eq('dia', dia).limit(1); if (error) throw error;
      if (data && data[0]) { try { localStorage.setItem(KAI, JSON.stringify(data[0])) } catch (e) {} return data[0] }
    } catch (e) {}
    return kaiGuardado();
  }
  const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)) };
  const aB64u = buf => { const u = new Uint8Array(buf); let s = ''; u.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
  async function recordatorios() {
    if (!sb || !(await sesion())) return null;
    const pide = c => sb.from('recordatorios').select(c).eq('activo', true).order('proxima_at');
    let { data, error } = await pide('id,texto,proxima_at,repeticion,activo,dias');
    if (error) ({ data, error } = await pide('id,texto,proxima_at,repeticion,activo'));
    if (error) throw error; return data;
  }
  async function recordar(texto, cuando, repeticion, aMano) {
    const fila = { id: uuid(), texto, proxima_at: new Date(cuando).toISOString(), repeticion, zona: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', hora_a_mano: aMano !== false };
    let { error } = await sb.from('recordatorios').insert(fila);
    if (error && /hora_a_mano/.test(String(error.message))) { delete fila.hora_a_mano; ({ error } = await sb.from('recordatorios').insert(fila)) }
    if (error) throw error;
  }
  const HOR = 'lios-horario';
  async function horario() {
    let guardado = null; try { guardado = JSON.parse(localStorage.getItem(HOR)) } catch (e) {}
    if (!sb || !navigator.onLine || !(await sesion())) return guardado;
    try {
      let { data, error } = await sb.from('horario').select('tipo,bloques,' + LiosDia.CAMPOS.join(','));
      if (error) ({ data, error } = await sb.from('horario').select('tipo,' + LiosDia.CAMPOS.join(',')));
      if (error || !data || !data.length) return guardado; try { localStorage.setItem(HOR, JSON.stringify(data)) } catch (e) {} return data
    } catch (e) { return guardado }
  }
  async function guardaHorario(tipo, horas, bloques) {
    if (!sb) throw new Error('sin conexión');
    const fila = { tipo, cambiado: new Date().toISOString() }; LiosDia.CAMPOS.forEach(c => { fila[c] = horas[c] == null ? null : LiosDia.aTexto(horas[c]) });
    let subidos = !!bloques; if (bloques) fila.bloques = bloques;
    let { error } = await sb.from('horario').upsert(fila, { onConflict: 'tipo' });
    if (error && bloques && /bloques/.test(String(error.message))) { delete fila.bloques; subidos = false; ({ error } = await sb.from('horario').upsert(fila, { onConflict: 'tipo' })) }
    if (error) throw error;
    let l = []; try { l = JSON.parse(localStorage.getItem(HOR)) || [] } catch (e) {}
    const viejo = l.filter(x => x.tipo === tipo)[0]; if (!fila.bloques && viejo && viejo.bloques) fila.bloques = viejo.bloques;
    try { localStorage.setItem(HOR, JSON.stringify(l.filter(x => x.tipo !== tipo).concat([fila]))) } catch (e) {}
    return subidos;
  }
  async function quitarRecordatorio(id) { const { error } = await sb.from('recordatorios').update({ activo: false }).eq('id', id); if (error) throw error }
  const HECHOS = 'lios-hechos';
  function hechos(d) { try { const x = JSON.parse(localStorage.getItem(HECHOS)); return x && x.dia === LiosDia.iso(d) ? x.l : [] } catch (e) { return [] } }
  const ponHechos = (d, l) => { try { localStorage.setItem(HECHOS, JSON.stringify({ dia: LiosDia.iso(d), l })) } catch (e) {} };
  async function marcar(r, ahora) {
    if (!sb) throw new Error('sin conexión');
    const sig = LiosDia.siguienteVez(r.proxima_at, r.rep, ahora, r.dias), cambio = sig ? { proxima_at: sig.toISOString() } : { activo: false };
    const { error } = await sb.from('recordatorios').update(cambio).eq('id', r.id); if (error) throw error;
    ponHechos(ahora, hechos(ahora).filter(x => x.id !== r.id).concat([{ id: r.id, t: r.t, h: r.h, antes: r.proxima_at, rep: !!sig }]));
  }
  async function desmarcar(id, ahora) {
    const x = hechos(ahora).filter(y => y.id === id)[0]; if (!x || !sb) throw new Error('sin conexión');
    const { error } = await sb.from('recordatorios').update(x.rep ? { proxima_at: x.antes } : { activo: true, proxima_at: x.antes }).eq('id', id); if (error) throw error;
    ponHechos(ahora, hechos(ahora).filter(y => y.id !== id));
  }
  const leeJ = k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } };
  async function entrenoDatos() {
    const copia = leeJ('lios-ent-cache') || {};
    const loc = { rutinas: copia.rutinas || [], items: copia.items || [], sesiones: (copia.sesiones || []).filter(x => x.notas !== 'descartado') };
    if (!sb || !navigator.onLine || !(await sesion())) return loc;
    try {
      const r = await Promise.all([sb.from('rutinas').select('id,nombre,creado,dias,tipo').eq('activa', true).then(x => x.error ? sb.from('rutinas').select('id,nombre,creado,dias').eq('activa', true) : x).then(x => x.error ? sb.from('rutinas').select('id,nombre,creado').eq('activa', true) : x), sb.from('rutina_ejercicios').select('rutina_id,series_obj'), sb.from('sesiones').select('rutina_id,fecha,notas').order('fecha', { ascending: false }).limit(10)]);
      if (r.some(x => x.error)) return loc;
      return { rutinas: r[0].data || [], items: r[1].data || [], sesiones: (r[2].data || []).filter(x => x.notas !== 'descartado') };
    } catch (e) { return loc }
  }
  async function marcaReloj() {
    let m = LiosPrivado.marca(); if (m || !sb || !navigator.onLine || !(await sesion())) return m;
    const { data } = await sb.from('sueno').select('origen').neq('origen', 'mano').limit(1);
    m = data && data[0] && data[0].origen; LiosPrivado.ponMarca(m); return LiosPrivado.marca();
  }
  async function reloj() {
    const guardado = LiosPrivado.reloj();
    if (!sb || !navigator.onLine || !(await sesion())) return guardado;
    const dia = n => { const d = new Date(Date.now() - n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
    try {
      const marca = await marcaReloj(); if (!marca) return guardado;
      const r = await Promise.all([sb.from(marca + '_dia').select('*').gte('fecha', dia(42)).order('fecha'),
        sb.from('sueno').select('noche,dormir,despertar,horas,puntuacion,fases').eq('origen', marca).gte('noche', dia(42)).order('noche'),
        sb.from('actividades').select('id,fecha,inicio,tipo,distancia_m,duracion_s,fc_media,ritmo,datos').gte('fecha', dia(183)).order('fecha', { ascending: false }).limit(300)]);
      if (r.some(x => x.error)) return guardado;
      const g = { t: new Date().toISOString(), dias: r[0].data || [], noches: r[1].data || [], acts: r[2].data || [] };
      LiosPrivado.ponReloj(g);
      return g;
    } catch (e) { return guardado }
  }
  async function privado() { if (!sb || !navigator.onLine || !(await sesion())) return false; return LiosPrivado.trae(sb) }
  async function salir() {
    try { if (sb) { const { error } = await sb.auth.signOut(); if (error) await sb.auth.signOut({ scope: 'local' }) } }
    finally { LiosPrivado.olvida() }
  }
  const pushPosible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!cfg.vapid;
  async function activarAvisos() {
    if (!pushPosible()) throw new Error('push');
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('permiso');
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(cfg.vapid) });
    const { error } = await sb.from('suscripciones').upsert({ endpoint: sub.endpoint, p256dh: aB64u(sub.getKey('p256dh')), auth: aB64u(sub.getKey('auth')) }, { onConflict: 'endpoint' });
    if (error) throw error;
  }
  async function avisosActivos() {
    if (!pushPosible() || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker.ready; return !!(await reg.pushManager.getSubscription());
  }
  return { listo, reloj, marcaReloj, privado, apuntesHoy, apuntesGuardados, kaiGuardado,recordatorios, horario, guardaHorario, marcar, desmarcar, hechos, entrenoDatos, recordar, quitarRecordatorio, activarAvisos, avisosActivos, pushPosible, sesion, correo: async () => { const s = await sesion(); return s && s.user ? s.user.email || '' : '' }, enlace, codigo, llave, subir, apuntar, vista, kaiHoy, alCambiar: f => sb && sb.auth.onAuthStateChange(f), salir };
})();

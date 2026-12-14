/* LiOS · datos (IDEA_19, sin PC): cifrado «Solo yo», cola en IndexedDB y acceso a Supabase.
   Sin CDN. Formato del texto cifrado (lo descifra sync/sincronizar.py igual):
     v1.<sal 16 B>.<iv 12 B>.<texto+etiqueta>   (base64url, sin relleno)
   Clave: PBKDF2-SHA256, 600000 vueltas, sal propia de cada apunte → AES-256-GCM. La frase se normaliza (NFC) y se recorta.
   La frase vive solo en memoria de la pestaña. En la base de datos «Solo yo» nunca está en claro. */
const LiosCripto = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder(), VUELTAS = 600000;
  const aB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
  const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const claves = new Map();
  let fraseVista = null;
  async function clave(frase, sal) {
    if (frase !== fraseVista) { claves.clear(); fraseVista = frase }  // la caché vale solo para la frase en uso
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

/* Cola local: lo apuntado sin cobertura espera aquí (ya cifrado si es «Solo yo») hasta poder subirlo. */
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

/* Supabase: sesión guardada en la PWA (enlace mágico o código). Solo la clave pública; nunca la secreta de administración. */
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
  async function codigo(correo, token) { const { error } = await sb.auth.verifyOtp({ email: correo, token, type: 'email' }); if (error) throw error }
  /* Sube la cola. Un id repetido (23505) cuenta como subido: reintentar nunca duplica. Devuelve cuántos quedan. */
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
    const fila = { id: uuid(), creado: new Date().toISOString(), solo_yo: !!soloYo, texto: soloYo ? await LiosCripto.cifrar(frase, texto) : texto };
    await LiosCola.pon(fila);
    subir().catch(() => {});
    return fila;
  }
  async function vista() {
    if (!sb) return null;
    const { data, error } = await sb.from('kingdom_vista').select('vista,actualizado').eq('id', 1).maybeSingle();
    return error ? null : data;
  }
  return { listo, sesion, enlace, codigo, subir, apuntar, vista, alCambiar: f => sb && sb.auth.onAuthStateChange(f), salir: () => sb && sb.auth.signOut() };
})();

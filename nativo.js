/* LiOS · puente con la app de Android (17/12, PUENTE_NATIVO.md). En Chrome/PWA window.LiosNativo no existe y aquí no pasa nada.
   Con el puente: 1) los hábitos de límite (lios-habitos, tipo 'limite') van a N.reglas(json) al cargar y cada vez que cambian
   (LiosHabitos.sube llama a LiosNativoWeb.reglas); 2) los desbloqueos de emergencia (N.desbloqueos) y los minutos de pantalla de hoy
   (N.estado().uso_min_hoy) se suben a lios.habitos_dias con origen 'movil' y luego N.borrarDesbloqueos(hastaMs); 3) Ajustes enseña
   la versión, los permisos y si la app está desfasada (app.js, #aj-android). El descanso y la sesión del entreno los lleva
   secciones/entrenador.js; la campana del final la pone el móvil (sonido.js no la programa con el puente).
   Lógica pura: reglasDe, filasDe, desfasada (prueba_nativo.js). */
var LiosNativoWeb = (function () {
  var MIN_CODIGO = 1, MIN_API = 1;   // por debajo: «la app está desfasada» (el APK nuevo lo instala Loi con el OK del dueño)
  var W = typeof window !== 'undefined' ? window : {};
  var N = function () { return W.LiosNativo || null };
  var json = function (f) { try { return JSON.parse(f()) } catch (e) { return null } };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var ID = /^[a-z0-9-]{1,40}$/, HM = /^([01]\d|2[0-3]):[0-5]\d$/;
  var lista = function () { try { var e = JSON.parse(localStorage.getItem('lios-habitos')); return e && Array.isArray(e.lista) ? e.lista.filter(function (x) { return x && x.id }) : [] } catch (e) { return [] } };

  /* hábitos de límite → reglas del móvil (clases desconocidas fuera) */
  function reglasDe(l) {
    var r = [];
    (l || []).forEach(function (x) {
      if (!x || x.tipo !== 'limite' || !x.regla || !ID.test(x.id || '')) return;
      var g = x.regla, o = { id: x.id, nombre: String(x.n || '').slice(0, 60) };
      if (g.clase === 'pantalla_max') { var m = Math.round(+g.minutos); if (!(m >= 1 && m <= 1440)) return; o.tipo = 'limite_diario'; o.minutos = m }
      else if (g.clase === 'pantalla_desde') { if (!HM.test(g.desde || '') || !HM.test(g.hasta || '') || g.desde === g.hasta) return; o.tipo = 'franja'; o.desde = g.desde; o.hasta = g.hasta }
      else return;
      if (Array.isArray(x.dias) && x.dias.length && x.dias.length < 7) o.dias = x.dias.slice();
      r.push(o);
    });
    return { version: 1, reglas: r, exentas: [], pase_minutos: 10 };
  }
  /* desbloqueos [{ms, regla}] + minutos de hoy → filas {habito_id, dia, …} con lo que ya hay en la nube sumado.
     ya = filas existentes {habito_id, dia, hecho, valor, desbloqueos}. Solo hábitos de la lista (la FK lo exige). */
  function filasDe(l, des, uso, ya, ahora) {
    var porId = {}, m = {}, hoy = iso(ahora || new Date());
    (l || []).forEach(function (x) { porId[x.id] = x });
    var fila = function (id, dia) { var k = id + '|' + dia; return m[k] || (m[k] = { habito_id: id, dia: dia, n: 0 }) };
    (des || []).forEach(function (d) { if (d && porId[d.regla] && +d.ms > 0) fila(d.regla, iso(new Date(+d.ms))).n++ });
    if (uso != null && +uso >= 0) (l || []).forEach(function (x) {
      if (x.tipo === 'limite' && x.regla && x.regla.clase === 'pantalla_max' && (!x.dias || !x.dias.length || x.dias.indexOf((ahora || new Date()).getDay()) >= 0)) { var f = fila(x.id, hoy); f.valor = Math.round(+uso); f.max = +x.regla.minutos }
    });
    var antes = {}; (ya || []).forEach(function (y) { antes[y.habito_id + '|' + y.dia] = y });
    return Object.keys(m).map(function (k) {
      var f = m[k], a = antes[k] || {}, o = { habito_id: f.habito_id, dia: f.dia, origen: 'movil', desbloqueos: Math.min(1000, (+a.desbloqueos || 0) + f.n) };
      if (f.valor != null) { o.valor = Math.min(100000, f.valor); o.hecho = f.valor <= f.max } else o.hecho = !!a.hecho;
      return o;
    });
  }
  function desfasada(v) { return !v || (+v.codigo || 0) < MIN_CODIGO || (+v.api || 0) < MIN_API }

  /* ---- con el puente ---- */
  function reglas() { var n = N(); if (!n || !n.reglas) return null; try { return JSON.parse(n.reglas(JSON.stringify(reglasDe(lista())))) } catch (e) { return null } }
  function cliente() {
    var c = W.LIOS_CONFIG || {}; if (!c.url || !c.anonKey || !W.supabase) return null;
    return cliente.sb || (cliente.sb = W.supabase.createClient(c.url, c.anonKey, { db: { schema: 'lios' }, auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lios-sesion' } }));
  }
  var subiendo = null;
  function sincroniza(sb) {
    var n = N(); if (!n) return Promise.resolve(false);
    if (subiendo) return subiendo;
    sb = sb || cliente(); if (!sb || (typeof navigator !== 'undefined' && navigator.onLine === false)) return Promise.resolve(false);
    var des = n.desbloqueos ? json(n.desbloqueos) : null, est = n.estado ? json(n.estado) : null, l = lista();
    des = Array.isArray(des) ? des : [];
    var uso = est && est.uso_min_hoy != null ? +est.uso_min_hoy : null;
    var claves = filasDe(l, des, uso, [], new Date()); if (!claves.length) return Promise.resolve(true);
    var hasta = des.reduce(function (a, d) { return Math.max(a, +d.ms || 0) }, 0);
    var ids = claves.map(function (f) { return f.habito_id }).filter(function (x, i, a) { return a.indexOf(x) === i }), dias = claves.map(function (f) { return f.dia }).filter(function (x, i, a) { return a.indexOf(x) === i });
    subiendo = Promise.resolve(sb.from('habitos_dias').select('habito_id,dia,hecho,valor,desbloqueos').in('habito_id', ids).in('dia', dias)).then(function (r) {
      if (!r || r.error) throw (r && r.error) || new Error('sin datos');
      return sb.from('habitos_dias').upsert(filasDe(l, des, uso, r.data || [], new Date()), { onConflict: 'habito_id,dia' });
    }).then(function (r) {
      if (r && r.error) throw r.error;
      if (hasta && n.borrarDesbloqueos) n.borrarDesbloqueos(hasta);   // solo después de subirlos
      return true;
    }).catch(function () { return false }).then(function (ok) { subiendo = null; return ok });
    return subiendo;
  }
  function info() {
    var n = N(); if (!n) return null;
    var v = n.version ? json(n.version) : null;
    return { version: v, permisos: n.permisos ? json(n.permisos) : null, desfasada: desfasada(v), abrePermisos: function () { if (n.abrirPermisos) n.abrirPermisos() } };
  }
  if (N()) {
    reglas(); sincroniza();
    if (W.addEventListener) {
      W.addEventListener('lios-nativo-vuelve', function () { reglas(); sincroniza() });
      W.addEventListener('lios-nativo', function (e) { if (e && e.detail && e.detail.tipo === 'desbloqueo') sincroniza() });
    }
  }
  return { MIN_CODIGO: MIN_CODIGO, MIN_API: MIN_API, reglasDe: reglasDe, filasDe: filasDe, desfasada: desfasada, reglas: reglas, sincroniza: sincroniza, info: info, hay: function () { return !!N() } };
})();
if (typeof module !== 'undefined') module.exports = LiosNativoWeb;
if (typeof window !== 'undefined') window.LiosNativoWeb = LiosNativoWeb;

var LiosNativoWeb = (function () {
  var MIN_CODIGO = 1, MIN_API = 1;
  var W = typeof window !== 'undefined' ? window : {};
  var N = function () { return W.LiosNativo || null };
  var json = function (f) { try { return JSON.parse(f()) } catch (e) { return null } };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  var ID = /^[a-z0-9-]{1,40}$/, HM = /^([01]\d|2[0-3]):[0-5]\d$/;
  var lista = function () { try { var e = JSON.parse(localStorage.getItem('lios-habitos')); return e && Array.isArray(e.lista) ? e.lista.filter(function (x) { return x && x.id }) : [] } catch (e) { return [] } };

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
  var POR_DEFECTO = { arriba: 32, abajo: 16 };
  function insetsDe(envA, envB, nat) {
    var lado = function (env, k) {
      if (+env > 0) return null;
      var v = nat && +nat[k]; return v > 0 && v < 400 ? Math.round(v) : POR_DEFECTO[k];
    };
    return { arriba: lado(envA, 'arriba'), abajo: lado(envB, 'abajo') };
  }
  function ponInsets() {
    var n = N(), d = W.document; if (!n || !d || !d.documentElement || !d.body || !W.getComputedStyle) return null;
    var p = d.createElement('div'); p.style.position = 'fixed'; p.style.visibility = 'hidden'; p.style.pointerEvents = 'none';
    p.style.paddingTop = 'env(safe-area-inset-top, 0px)'; p.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
    d.body.appendChild(p); var cs = W.getComputedStyle(p), a = parseFloat(cs.paddingTop) || 0, b = parseFloat(cs.paddingBottom) || 0; p.remove();
    var r = insetsDe(a, b, n.insets ? json(n.insets) : null), st = d.documentElement.style;
    if (r.arriba != null) st.setProperty('--lios-arriba', r.arriba + 'px');
    if (r.abajo != null) st.setProperty('--lios-abajo', r.abajo + 'px');
    return r;
  }
  function desfasada(v) { return !v || (+v.codigo || 0) < MIN_CODIGO || (+v.api || 0) < MIN_API }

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
      if (hasta && n.borrarDesbloqueos) n.borrarDesbloqueos(hasta);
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
    if (W.document && W.document.body) ponInsets(); else if (W.addEventListener) W.addEventListener('DOMContentLoaded', ponInsets);
    reglas(); sincroniza();
    if (W.addEventListener) {
      W.addEventListener('lios-nativo-vuelve', function () { reglas(); sincroniza() });
      W.addEventListener('lios-nativo', function (e) { if (e && e.detail && e.detail.tipo === 'desbloqueo') sincroniza() });
    }
  }
  return { MIN_CODIGO: MIN_CODIGO, MIN_API: MIN_API, reglasDe: reglasDe, filasDe: filasDe, desfasada: desfasada, insetsDe: insetsDe, ponInsets: ponInsets, reglas: reglas, sincroniza: sincroniza, info: info, hay: function () { return !!N() } };
})();
if (typeof module !== 'undefined') module.exports = LiosNativoWeb;
if (typeof window !== 'undefined') window.LiosNativoWeb = LiosNativoWeb;

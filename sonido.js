/* LiOS · sonidos (17/12). Sintetizados con Web Audio (sin ficheros ni licencias): toque de botón, serie hecha, 3-2-1 y campana del
   descanso, entreno terminado y hábito hecho.
   Por qué Web Audio y no <audio>: en Chrome para Android los elementos multimedia piden el «foco de audio» y pausan o bajan Spotify;
   Web Audio no lo pide (Chrome pide foco para media, no para Web Audio: bugzilla.mozilla.org/show_bug.cgi?id=1545817, comentario 2),
   así que suena encima de la música. Donde existe navigator.audioSession (Safari) se marca 'ambient' para mezclar igual.
   El descanso se PROGRAMA en el reloj de audio al empezar (tic a −3, −2, −1 y campana al final): suena a su hora aunque el JS vaya
   frenado o estés en otra pestaña de la app. Se desbloquea con el primer toque (los navegadores no dejan sonar antes).
   Con la app de Android (window.LiosNativo) la campana del final la pone el móvil (suena aunque LiOS esté cerrada): aquí solo el 3-2-1.
   Ajustes en localStorage `lios-sonido` = { on, vol (0..1) }. Lógica pura en LiosSonido.limpia / SONIDOS / ganancia (prueba_sonido.js). */
var LiosSonido = (function () {
  var LK = 'lios-sonido2';   // 17/12 v33: más fuerte (con música a tope no se oía); clave nueva = todos a volumen 1
  /* cada sonido: notas { t (s desde el inicio), f (Hz), d (s), g (0..1), o (oscilador), p (parciales [múltiplo, peso]), fin (Hz al final) } */
  var CAMPANA = [[1, 1], [2.01, 0.45], [3.98, 0.25], [5.4, 0.12]];   // parciales altos: se cuelan por encima de la música
  var BRILLO = [[1, 1], [2, 0.5], [3, 0.35], [4, 0.2]];
  var SONIDOS = {
    tap: [{ t: 0, f: 1650, d: 0.035, g: 0.16, o: 'sine', fin: 1100 }],
    serie: [{ t: 0, f: 880, d: 0.16, g: 0.8, o: 'triangle', p: BRILLO }, { t: 0.085, f: 1318.5, d: 0.5, g: 0.9, o: 'triangle', p: CAMPANA }],
    tic: [{ t: 0, f: 1760, d: 0.12, g: 0.8, o: 'triangle', p: BRILLO }],
    tic1: [{ t: 0, f: 2093, d: 0.16, g: 0.9, o: 'triangle', p: BRILLO }],
    descanso: [{ t: 0, f: 1046.5, d: 0.9, g: 0.9, o: 'triangle', p: CAMPANA }, { t: 0.13, f: 1318.5, d: 0.9, g: 0.9, o: 'triangle', p: CAMPANA }, { t: 0.26, f: 1568, d: 1.0, g: 0.95, o: 'triangle', p: CAMPANA },
      { t: 0.75, f: 1046.5, d: 0.9, g: 0.9, o: 'triangle', p: CAMPANA }, { t: 0.88, f: 1318.5, d: 0.9, g: 0.9, o: 'triangle', p: CAMPANA }, { t: 1.01, f: 2093, d: 1.6, g: 1, o: 'triangle', p: CAMPANA }],
    fin: [{ t: 0, f: 523.25, d: 0.5, g: 0.42, o: 'sine', p: CAMPANA }, { t: 0.11, f: 659.25, d: 0.5, g: 0.42, o: 'sine', p: CAMPANA }, { t: 0.22, f: 783.99, d: 0.55, g: 0.45, o: 'sine', p: CAMPANA }, { t: 0.36, f: 1046.5, d: 1.5, g: 0.55, o: 'sine', p: CAMPANA }],
    habito: [{ t: 0, f: 740, d: 0.12, g: 0.36, o: 'sine', fin: 988 }, { t: 0.07, f: 1480, d: 0.32, g: 0.3, o: 'sine', p: CAMPANA }]
  };
  function limpia(c) {
    c = c && typeof c === 'object' ? c : {};
    var v = Number(c.vol); if (!(v >= 0 && v <= 1)) v = 1;
    return { on: c.on !== false, vol: Math.round(v * 100) / 100 };
  }
  /* volumen percibido: curva cuadrática (el deslizador al 50 % no suena «casi igual» que al 100 %) */
  var ganancia = function (c) { c = limpia(c); return c.on ? c.vol * c.vol * REFUERZO : 0 };
  var REFUERZO = 4;   // ganancia extra antes del limitador: suena al máximo sin distorsionar
  /* qué toca en la cuenta atrás: segundos que faltan → nombre del sonido (o null) */
  var cuenta = function (s) { return s === 3 || s === 2 ? 'tic' : s === 1 ? 'tic1' : s === 0 ? 'descanso' : null };

  var W = typeof window !== 'undefined' ? window : null, ctx = null, master = null, prog = [], pendiente = 0;
  var lee = function () { try { return limpia(JSON.parse(localStorage.getItem(LK))) } catch (e) { return limpia(null) } };
  var cfg = W ? lee() : limpia(null);
  function contexto() {
    if (ctx || !W) return ctx;
    var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient' } catch (e) {}
    try { ctx = new AC({ latencyHint: 'interactive' }) } catch (e) { return null }
    master = ctx.createGain(); master.gain.value = ganancia(cfg);
    var comp = ctx.createDynamicsCompressor(); [['threshold', -3], ['knee', 0], ['ratio', 20], ['attack', 0.001], ['release', 0.1]].forEach(function (q) { if (comp[q[0]]) comp[q[0]].value = q[1] });   // limitador: todo lo fuerte posible sin saturar
    master.connect(comp); comp.connect(ctx.destination);
    return ctx;
  }
  var listo = function () { return !!(ctx && ctx.state === 'running') };
  function desbloquea() {
    var c = contexto(); if (!c) return;
    if (c.state !== 'running') c.resume().then(function () { if (pendiente) programa(pendiente) }).catch(function () {});
    else if (pendiente && !prog.length) programa(pendiente);
  }
  /* una nota con envolvente suave (ataque 4 ms, caída exponencial); devuelve los osciladores para poder pararlos */
  function nota(n, t0) {
    var g = ctx.createGain(), t = t0 + n.t, os = [];
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(n.g, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + n.d);
    g.connect(master);
    (n.p || [[1, 1]]).forEach(function (q) {
      var o = ctx.createOscillator(), gg = ctx.createGain(); o.type = n.o || 'sine'; o.frequency.setValueAtTime(n.f * q[0], t);
      if (n.fin) o.frequency.exponentialRampToValueAtTime(n.fin * q[0], t + n.d);
      gg.gain.value = q[1]; o.connect(gg); gg.connect(g); o.start(t); o.stop(t + n.d + 0.05); os.push(o);
    });
    return os;
  }
  function suena(nombre, en) {
    if (!cfg.on || !SONIDOS[nombre] || !listo()) return [];
    var t0 = Math.max(ctx.currentTime + 0.005, en || 0), os = [];
    SONIDOS[nombre].forEach(function (n) { os = os.concat(nota(n, t0)) });
    return os;
  }
  var toca = function (nombre) { desbloquea(); suena(nombre) };
  /* descanso: programa los tic y la campana para la hora `fin` (ms de Date.now()); reprogramar cancela lo anterior */
  function programa(fin) {
    cancela(); pendiente = fin; if (!listo() || !cfg.on) return;
    var falta = (fin - Date.now()) / 1000, ahora = ctx.currentTime;
    (W && W.LiosNativo ? [3, 2, 1] : [3, 2, 1, 0]).forEach(function (s) { if (falta - s > 0.05) prog = prog.concat(suena(cuenta(s), ahora + falta - s)) });
  }
  function cancela() { prog.forEach(function (o) { try { o.stop() } catch (e) {} }); prog = []; pendiente = 0 }
  function ajusta(c) {
    cfg = limpia(Object.assign({}, cfg, c)); try { localStorage.setItem(LK, JSON.stringify(cfg)) } catch (e) {}
    if (master) master.gain.setTargetAtTime(ganancia(cfg), ctx.currentTime, 0.02);
    if (pendiente) programa(pendiente);
    return cfg;
  }
  /* toque sutil en cualquier botón; el primer toque además desbloquea el audio */
  if (W && W.document && W.document.addEventListener) {
    W.document.addEventListener('pointerdown', function (e) {
      desbloquea();
      var b = e.target && e.target.closest ? e.target.closest('button, [role="button"], [role="switch"], a[href]') : null;
      if (b && !b.disabled && !b.hasAttribute('data-sin-toque')) suena('tap');
    }, { capture: true, passive: true });
    W.document.addEventListener('visibilitychange', function () { if (!W.document.hidden && pendiente) { var p = pendiente; if (p > Date.now()) programa(p); else pendiente = 0 } });
  }
  return { SONIDOS: SONIDOS, limpia: limpia, ganancia: ganancia, cuenta: cuenta, toca: toca, programa: programa, cancela: cancela, ajusta: ajusta, config: function () { return cfg }, desbloquea: desbloquea };
})();
if (typeof module !== 'undefined') module.exports = LiosSonido;
if (typeof window !== 'undefined') window.LiosSonido = LiosSonido;

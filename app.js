/* LiOS · app (IDEA_19, sin PC). Desde #1912, HOY, SALUD y KINGDOM como la maqueta lios2 aprobada (#1897, diseno/lios2.html), en plano y sin 3D:
   HOY = arco del día (dia.js) de despertar a dormir del horario del dueño (lios.horario, #1914; se edita en ajustes) con sus hitos, lo siguiente y cuánto falta, tarjeta del entreno que abre Kai, cuatro acciones de un toque (apuntar, comida según la hora,
   agua y sueño; comida y agua por el servicio de la sección Salud, con su cola sin red), recordatorios de hoy marcables y el consejo de Kai.
   KINGDOM = la vista que sube el PC dicha en frases (LiosDia.kingdom). Kai, hábitos y agenda son las secciones de antes (Kai no se toca: lo rediseña #1908).
   Datos, cola sin red y cifrado en datos.js. El texto del usuario va siempre con textContent; nada de atributos style (CSP): CSSOM y clases. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], raiz = document.documentElement, app = $('#app'), t = $('#t'), Q = new URLSearchParams(location.search);
  const QUIETO = Q.has('quieto') || matchMedia('(prefers-reduced-motion:reduce)').matches; if (QUIETO) raiz.classList.add('quieto');
  const TABS = ['hoy', 'kai', 'habitos', 'agenda', 'kingdom'], P = TABS.map(x => $('#p-' + x)).concat($('#p-extra')), EXTRA = 5;
  const SEC = { kai: 'entrenador', habitos: 'habitos', agenda: 'calendario' }, ALIAS = { entrenador: 'kai', calendario: 'agenda' };
  const NOMBRE = { hoy: 'hoy', kai: 'kai', habitos: 'hábitos', agenda: 'agenda', kingdom: 'kingdom' };
  const hhmm = LiosDia.hhmm, hm = LiosDia.hm, destino = LiosTexto.destino;
  const icono = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + n); s.append(u); return s };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
  /* fila común de las listas de antes: chapa de color (clase .c-*), título, subtítulo y dato a la derecha */
  function fila(tag, ch, ic, ti, su, d) { const f = el(tag, 'fila'), c = el('span', 'ch ' + ch), x = el('div'); c.append(icono(ic)); x.append(el('p', 't', ti), el('p', 's', su)); f.append(c, x); if (d != null) f.append(typeof d === 'string' ? el('span', 'd', d) : d); return f }
  const niega = e => { e.classList.remove('niega'); void e.offsetWidth; e.classList.add('niega') };
  const bota = e => { if (QUIETO) return; e.classList.remove('sube'); void e.offsetWidth; e.classList.add('sube') };
  let tAviso; function aviso(txt) { const a = $('#aviso'); a.textContent = txt; a.classList.add('si'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('si'), 2600) }
  const leeLS = k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } }, ponLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };

  /* ── estado de HOY: lo de Supabase, lo que espera en la cola y lo guardado en el móvil para cuando no hay red ── */
  const H = { hor: LiosDia.horario(leeLS('lios-horario')), recs: leeLS('lios-recs') || [], apuntes: [], cola: [], ent: leeLS('lios-ent-cache') || {}, kaiRutina: null, kaiF: null, dia: new Date().toDateString() };
  let srv = null;   // servicio de la sección Salud (comida, agua y sueño de hoy, con su cola sin red)

  function inicia() {
    arrancaRuta(); pintaHoy(); carga(); arranca(); estado();
    LiosSecciones.cargar('salud').then(() => { srv = LiosSalud.servicio(window); srv.oye(pintaHoy); pintaHoy(); return srv.sube().then(srv.refresca) }).catch(() => {});
    setInterval(() => { if (new Date().toDateString() !== H.dia) { H.dia = new Date().toDateString(); carga() } else pintaHoy() }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pintaHoy() });
    addEventListener('lios-semana', () => { const c = leeLS('lios-ent-cache'); if (c && Array.isArray(c.rutinas)) { H.ent = Object.assign({}, H.ent, { rutinas: c.rutinas }); pintaHoy() } });   // «mi semana» en Kai (#2047): HOY al momento, también sin red
  }

  /* ── pestañas: las páginas se empujan de lado; salud cuelga de hoy ── */
  let act = -1;
  function ir(i) {
    act = i; P.forEach((p, j) => { p.classList.toggle('activa', j === i); p.classList.toggle('antes', j < i); p.inert = j !== i });
    const pest = i < EXTRA ? i : 0;
    $$('.barra [role=tab]').forEach((b, j) => b.setAttribute('aria-selected', j === pest)); $('.barra').style.setProperty('--i', pest);
    app.classList.toggle('fuera-hoy', i !== 0); app.classList.toggle('en-sesion', i === 1 && kaiSes);
    P[i].scrollTop = 0
  }
  const ruta = id => { if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id) };
  function monta(sec, panel) {
    const f = panel.querySelector(':scope>.fallo'); if (f) f.remove();
    return LiosSecciones.abre(sec, panel).catch(() => { panel.append(el('p', 'vacia fallo', 'No se pudo cargar esta sección. Prueba otra vez.')); return null })
  }
  function ve(id) {
    id = ALIAS[id] || id;
    if (TABS.includes(id)) { ir(TABS.indexOf(id)); if (SEC[id]) monta(SEC[id], $('#panel-' + id)); if (id === 'kingdom') kingdom(); if (id === 'hoy') pintaHoy(); document.title = 'lios · ' + NOMBRE[id]; return ruta(id) }
    if (LiosSecciones.hay(id)) { ir(EXTRA); $('#t-extra').textContent = id; $('#x-chip').hidden = id !== 'salud'; document.title = 'lios · ' + id; monta(id, $('#panel-extra')).then(s => { if (s && act === EXTRA) { $('#t-extra').textContent = String(s.titulo).toLowerCase(); document.title = 'lios · ' + $('#t-extra').textContent } }); return ruta(id) }
    ir(0); document.title = 'lios · hoy'; ruta('hoy')
  }
  $$('.barra [role=tab]').forEach(b => b.onclick = () => ve(b.dataset.r));
  function arrancaRuta() { const h = location.hash.slice(1) || 'hoy'; if (h === 'apunta') { ve('hoy'); abre('#h-apunta') } else ve(h) }
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h === 'apunta') { if (act !== 0) ve('hoy'); abre('#h-apunta') } else if (h && (ALIAS[h] || h) !== (act === EXTRA ? $('#t-extra').textContent : TABS[act])) ve(h) });

  /* ── Kai (#1935): la sección entrenador pinta la pantalla de la maqueta lios2 en #panel-kai. `sesion` = entreno o resumen a pantalla entera:
        sin pestañas y la página quieta (la sección pone su propio scroll). `arriba` sube la página al cambiar de vista. ── */
  let kaiSes = false;
  window.LiosKai = {
    sesion(si) { si = !!si; if (si === kaiSes) return; kaiSes = si; const p = $('#p-kai'); p.scrollTop = 0; p.classList.toggle('sesion', si); app.classList.toggle('en-sesion', si && act === 1) },
    arriba() { const p = $('#p-kai'); if (p.scrollTop) p.scrollTo({ top: 0, behavior: QUIETO ? 'auto' : 'smooth' }) }
  };

  /* ── HOY con datos reales ── */
  async function carga() {
    const [recs, ap, cola, ent] = await Promise.all([LiosNube.recordatorios().catch(() => null), LiosNube.apuntesHoy().catch(() => null), LiosCola.todos().catch(() => null), LiosNube.entrenoDatos().catch(() => null)]);
    if (recs) { H.recs = recs; ponLS('lios-recs', recs) } if (ap) H.apuntes = ap; if (cola) H.cola = cola; if (ent) H.ent = ent;
    pintaHoy(); pintaRecLista(); pintaHorario();
    LiosNube.horario().catch(() => null).then(f => { if (f) { H.hor = LiosDia.horario(f); pintaHoy(); pintaHorario() } });
    LiosNube.kaiHoy().catch(() => null).then(f => { H.kaiRutina = f && f.dia === LiosDia.iso(new Date()) ? f.rutina_id || null : null; H.kaiF = f; pintaKai(f); pintaHoy() })
  }
  /* consejo de Kai: en HOY (lleva a la pestaña kai) y arriba de Kai; sin consejo de hoy no sale nada */
  function pintaKai(f) { const c = LiosDia.kai(f, new Date()); for (const id of ['#kai-hoy', '#kai-ent']) { const b = $(id); b.hidden = !c; b.querySelector('.c').textContent = c || '' } }
  /* cara de Kai (#1925): LiosDia.caraDeKai con el `estado` del consejo de hoy (si el PC lo manda) y las horas de sueño de hoy.
     Al cambiar, fundido corto con rebote (.kai-cambia); con menos movimiento, cambio directo. */
  function ponCara(f, sh) {
    const hoy = LiosDia.iso(new Date()), e = Object.assign({}, f && f.dia === hoy && f.estado && typeof f.estado === 'object' ? f.estado : null);
    if (e.suenoH == null && sh && sh.sueno && sh.sueno.noche === hoy && sh.sueno.horas != null) e.suenoH = +sh.sueno.horas;
    const c = LiosDia.caraDeKai(e);
    for (const im of document.querySelectorAll('.kai-av img')) {
      if (im.dataset.cara === c) continue;
      im.dataset.cara = c; im.src = 'kai/cara-' + c + '-96.webp'; im.srcset = 'kai/cara-' + c + '-96.webp 1x, kai/cara-' + c + '-256.webp 3x';
      if (!QUIETO) { const av = im.parentNode; av.classList.remove('kai-cambia'); void av.offsetWidth; av.classList.add('kai-cambia') }
    }
  }
  /* la acción de comida según la hora y el horario (#1914): desayuno, comida o cena */
  const franja = d => LiosDia.franja(d, H.hor);
  const saludHoy = () => srv ? srv.alDia() : (leeLS('lios-salud-hoy') || { comidas: [], agua: 0, sueno: null });
  function pintaHoy() {
    const ah = new Date(), h = LiosDia.horas(ah), sh = saludHoy(), r = LiosDia.rango(ah, sh.sueno, H.hor), hechos = LiosNube.hechos(ah);
    const e = LiosDia.entreno({ rutinas: H.ent.rutinas, items: H.ent.items, sesiones: H.ent.sesiones, kaiRutina: H.kaiRutina, ahora: ah, horario: H.hor });
    const cs = LiosDia.cuentas({ ahora: ah, recordatorios: H.recs.filter(x => !hechos.some(y => y.id === x.id)), apuntes: H.apuntes, cola: H.cola, destino });
    const ms = LiosDia.marcas({ ahora: ah, rango: r, cuentas: cs, hechos: hechos, comidas: sh.dia === LiosDia.iso(ah) ? sh.comidas : [], entreno: e, horas: LiosDia.horasComida(ah, H.hor), hitos: LiosDia.hitos(ah, H.hor) });
    $('#fecha').textContent = LiosDia.fecha(ah);
    pintaArco(r, ms, h);
    $('#ahora').textContent = hhmm(h);
    const q = $('#queda'), sig = LiosDia.siguiente(ms, h); q.textContent = '';
    if (sig) q.append(el('b', null, sig.t), el('span', null, sig.falta)); else q.textContent = h >= r.a ? 'hora de descansar' : 'nada más con hora hoy';
    $('#arco-de').textContent = hm(r.de); $('#arco-a').textContent = hm(r.a);
    const et = LiosDia.entrenoTxt(e, h); $('#e-ante').textContent = et.ante; $('#e-dato').textContent = et.dato; $('#e-s').textContent = et.s;
    $('#e-ico').setAttribute('href', e && e.correr ? '#i-correr' : '#i-pesa'); $('#e-ficha').classList.toggle('c-fin', !!(e && e.correr)); $('#e-ficha').classList.toggle('c-ent', !(e && e.correr));   // #2047
    $('#b-empezar').setAttribute('aria-label', e && !e.descanso && !e.correr ? 'Abrir el entreno de ' + e.nombre + ' en kai' : 'Abrir kai');
    /* acciones de un toque */
    const fr = franja(ah), hecha = (sh.comidas || []).some(c => c.franja === fr && sh.dia === LiosDia.iso(ah));
    $('#t-comida').textContent = fr; $('#r-comida-i').setAttribute('href', '#i-' + LiosDia.ICONO[fr]); $('#r-plato').classList.toggle('si', hecha);
    $('#r-comida').setAttribute('aria-label', hecha ? fr + ' apuntada; abre salud' : 'Apuntar ' + fr + ', ración normal');
    const ag = sh.dia === LiosDia.iso(ah) ? sh.agua || 0 : 0; $('#t-agua').textContent = ag + ' de 6'; $('#r-vaso i').style.setProperty('--n', Math.min(100, ag / 6 * 100) + '%');
    $('#r-agua').setAttribute('aria-label', ag + ' de 6 vasos de agua; un toque suma uno');
    const su = sh.sueno && sh.sueno.noche === LiosDia.iso(ah) && sh.sueno.horas != null ? (m => Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'))(Math.round(sh.sueno.horas * 60)) : 'sueño';
    $('#t-sueno').textContent = su; $('#r-sueno').setAttribute('aria-label', su === 'sueño' ? 'Apuntar el sueño en salud' : 'Dormiste ' + su + '; abre salud');
    pintaRecs(ah, hechos); ponCara(H.kaiF, sh)
  }
  /* marcas sobre el arco (posición por CSSOM: la CSP no deja atributos style) y el sol en la hora de ahora */
  function pintaArco(r, ms, h) {
    const base = $('#arco-base'), L = base.getTotalLength ? base.getTotalLength() : 0, caja = $('#arco-marcas'), f = x => Math.max(0, Math.min(1, (x - r.de) / (r.a - r.de)));
    const COL = { rec: 'c-pap', cal: 'c-pap', comida: 'c-not', entreno: 'c-ent', gym: 'c-ent', hito: 'c-fin' };
    const pon = (x, cls, ic, txt) => { const s = el('span', 'mk ' + cls); s.append(icono(ic)); if (txt) s.title = txt; if (L) { const p = base.getPointAtLength(f(x) * L); s.style.left = (p.x / 326 * 100).toFixed(2) + '%'; s.style.top = (p.y / 108 * 100).toFixed(2) + '%' } caja.append(s) };
    caja.textContent = '';
    ms.forEach(m => pon(m.h, (m.pend ? 'pend ' : '') + COL[m.k], m.ic, m.t));
    if (h >= r.de && h <= r.a) pon(h, 'sol', 'sol');
    const hc = $('#arco-hecho'), v = (LiosDia.hecho(r, h) * 100).toFixed(1) + ' 100';
    if (hc.style.strokeDasharray !== v) hc.style.strokeDasharray = v
  }
  /* recordatorios de hoy: tocar = hecho (el de una vez se desactiva; el que se repite pasa al siguiente); otro toque lo deshace */
  function pintaRecs(ah, hechos) {
    const todos = LiosDia.recsHoy(H.recs, hechos, ah), vis = LiosDia.recsVisibles(todos, 4), ul = $('#recs'), h = LiosDia.horas(ah);
    $('#c-rec').textContent = todos.length ? todos.filter(x => x.hecho).length + ' de ' + todos.length : '0'; $('#v-recs').hidden = todos.length > 0;
    ul.textContent = '';
    vis.forEach(x => {
      const b = el('button', 'rfila'), tic = el('span', 'tic'); b.type = 'button'; b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', String(x.hecho)); tic.append(icono('ok'));
      b.append(tic, el('span', 't', x.t), el('span', 'd' + (!x.hecho && x.h < h ? ' tarde' : ''), hhmm(x.h)));
      if (x.rep && x.rep !== 'ninguna') b.setAttribute('aria-label', x.t + ', ' + LiosDia.REP[x.rep]);
      b.onclick = async () => {
        if (b.getAttribute('aria-busy') === 'true') return; b.setAttribute('aria-busy', 'true');
        try { if (x.hecho) await LiosNube.desmarcar(x.id, new Date()); else { await LiosNube.marcar(x, new Date()); if (navigator.vibrate) navigator.vibrate(20) } await carga() }
        catch (e) { b.removeAttribute('aria-busy'); aviso('sin red: no se ha podido marcar') }
      };
      const li = el('li'); li.append(b); ul.append(li)
    })
  }
  /* acciones de un toque */
  $('#r-apuntar').onclick = () => abre('#h-apunta');
  $('#b-empezar').onclick = () => { if (window.LiosKaiVista) window.LiosKaiVista('entreno'); else window.LiosKaiPide = 'entreno'; ve('kai') };   // el play abre el entreno de hoy (#1935)
  $('#r-comida').onclick = async () => {
    const ah = new Date(), fr = franja(ah), sh = saludHoy();
    if (!srv || sh.comidas.some(c => c.franja === fr)) return ve('salud');
    try { await srv.apuntaComida(fr, 2, null); bota($('#r-comida')); aviso(fr + ' apuntada · ración normal'); if (navigator.vibrate) navigator.vibrate(20) } catch (e) { aviso('no se ha guardado la comida') }
  };
  $('#r-agua').onclick = async () => {
    if (!srv) return ve('salud');
    const a = srv.alDia().agua || 0; if (a >= 6) return ve('salud');
    try { await srv.ponAgua(a + 1); bota($('#r-agua')) } catch (e) { aviso('no se ha guardado el agua') }
  };

  /* ── hojas que suben ── */
  let hoja = null;
  function abre(id) { if (hoja) cierra(); hoja = $(id); hoja.inert = false; hoja.classList.add('si'); $('#velo').classList.add('si'); app.classList.add('fuera'); if (id === '#h-apunta') { modo = 'auto'; pintaVa(); setTimeout(() => t.focus({ preventScroll: true }), QUIETO ? 0 : 80) } }
  function cierra() { if (!hoja) return; hoja.classList.remove('si'); hoja.inert = true; hoja = null; $('#velo').classList.remove('si'); app.classList.remove('fuera'); if (location.hash === '#apunta') ruta('hoy') }
  $('#velo').onclick = cierra; addEventListener('keydown', e => { if (e.key === 'Escape') cierra() });
  $$('.hojaf').forEach(h => { let y0 = null; h.addEventListener('pointerdown', e => { if (e.target.closest('button,input,textarea,select,a')) return; y0 = e.clientY }); h.addEventListener('pointermove', e => { if (y0 != null) h.style.translate = '0 ' + Math.max(0, e.clientY - y0) + 'px' }); const f = e => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; h.style.translate = ''; if (d > 80) cierra() }; h.addEventListener('pointerup', f); h.addEventListener('pointercancel', f) });
  /* hoja de información (kingdom): título, texto y botón */
  function abreInfo(titulo, texto, extra) { const c = $('#h-info-c'); c.textContent = ''; const h3 = el('h3', null, titulo); h3.id = 'h-info-t'; c.append(h3); if (texto) c.append(el('p', null, texto)); if (extra) c.append(extra); abre('#h-info') }

  /* ── apuntar: lios decide si va a la agenda o a notas; «recordatorio» lo convierte en aviso con hora ── */
  let modo = 'auto';
  const esYo = () => $('#solo').getAttribute('aria-pressed') === 'true' || t.value.includes('#solo-yo');
  const local = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  /* cuándo avisar a partir del texto («dentista mañana 17:00»): su hora y su día; si no hay hora, dentro de una hora */
  function cuandoDe(v, ah) {
    const d = v ? destino(v) : null, m = d && d.k === 'cal' ? /(\S+) (\d{2}):(\d{2})$/.exec(d.cuando) : null;
    if (!m) { const x = new Date(ah.getTime() + 3600000); x.setMinutes(Math.ceil(x.getMinutes() / 5) * 5, 0, 0); return x }
    const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], x = new Date(ah.getFullYear(), ah.getMonth(), ah.getDate(), +m[2], +m[3]);
    if (m[1] === 'mañana') x.setDate(x.getDate() + 1); else if (DIAS.includes(m[1])) x.setDate(x.getDate() + ((DIAS.indexOf(m[1]) - ah.getDay() + 7) % 7 || 7));
    if (x <= ah) x.setDate(x.getDate() + 1);
    return x
  }
  function pintaVa() {
    t.style.height = 'auto'; t.style.height = Math.max(48, t.scrollHeight) + 'px';
    const ls = LiosTexto.lineas(t.value), v = ls[0], yo = esYo(), d = v ? destino(v) : null, va = $('#va-a');
    if (yo && modo === 'rec') modo = 'auto';
    $('#d-rec').setAttribute('aria-pressed', String(modo === 'rec')); $('#d-cal').setAttribute('aria-pressed', String(modo === 'auto' && !!d && !yo && d.k === 'cal')); $('#d-not').setAttribute('aria-pressed', String(modo === 'auto' && !!d && !yo && d.k === 'not'));
    $('#rec-campos').hidden = modo !== 'rec'; va.textContent = '';
    if (!v) return va.append('Lo guardo donde toca: lo ves aquí antes de enviar.');
    const varios = ls.length > 1 ? ls.length + ' apuntes; el primero ' : '';
    if (yo) return va.append(varios + 'Solo para ti: ', el('b', null, 'cifrado'), ' en este móvil.');
    if (modo === 'rec') { const c = new Date($('#recCuando').value); return va.append('Va a tus ', el('b', null, 'recordatorios'), isNaN(c) ? '' : ' · ' + c.toLocaleString('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/[.,]/g, '').toLowerCase() + ' · te aviso aquí') }
    va.append(varios + 'Va a tu ', el('b', null, d.k === 'cal' ? 'agenda' : 'notas'), d.k === 'cal' ? ' · ' + d.cuando : '')
  }
  let recTocado = false;   // #1914: la hora del recordatorio la tocó él (si no, la puso lios: no avisa de noche)
  t.oninput = pintaVa; $('#recCuando').oninput = () => { recTocado = true; pintaVa() };
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !/\n/.test(t.value)) { e.preventDefault(); $('#h-apunta').requestSubmit() } };
  $('#solo').onclick = e => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); pintaVa() };
  $('#d-rec').onclick = () => { if (esYo()) { aviso('lo «solo yo» no va a recordatorios'); return } modo = modo === 'rec' ? 'auto' : 'rec'; if (modo === 'rec') { recTocado = false; $('#recCuando').value = local(cuandoDe(LiosTexto.lineas(t.value)[0], new Date())) } pintaVa() };
  $('#d-cal').onclick = $('#d-not').onclick = () => { modo = 'auto'; pintaVa() };

  /* frase de «solo yo»: se pide una vez por sesión y no sale del móvil */
  let enviando = false, frase = null, esperaFrase = null;
  const pideFrase = () => frase ? Promise.resolve(frase) : new Promise(ok => { esperaFrase = ok; $('#fraseCaja').hidden = false; $('#frase').focus() });
  $('#formFrase').onsubmit = e => { e.preventDefault(); frase = $('#frase').value; $('#frase').value = ''; $('#fraseCaja').hidden = true; esperaFrase && esperaFrase(frase); esperaFrase = null };
  $('#fraseNo').onclick = () => { $('#fraseCaja').hidden = true; esperaFrase && esperaFrase(null); esperaFrase = null };

  /* envío real: primero a la cola local y a Supabase (datos.js); un recordatorio va directo a lios.recordatorios (necesita red, como antes) */
  $('#h-apunta').onsubmit = async ev => {
    ev.preventDefault(); const v = t.value.trim(), err = $('#err'); err.textContent = '';
    if (!v) { niega(t); t.focus(); return } if (enviando) return;
    const privado = esYo(), ls = LiosTexto.lineas(v); if (!ls.length) { niega(t); return }
    if (ls.some(l => l.length > 2000)) { err.textContent = 'Demasiado largo. Máximo 2000 letras por apunte.'; return }
    enviando = true;
    try {
      if (modo === 'rec' && !privado) {
        const c = $('#recCuando').value; if (!c || new Date(c) <= new Date()) { err.textContent = 'Elige una hora futura.'; return }
        const d = destino(ls[0]), aMano = recTocado || (d.k === 'cal' && /\d{2}:\d{2}$/.test(d.cuando));
        await LiosNube.recordar(String(d.k === 'cal' ? d.titulo : ls[0]).slice(0, 500), c, $('#recRep').value, aMano); aviso('te lo recuerdo')
      } else {
        let f = null; if (privado) { f = await pideFrase(); if (!f) return }
        const filas = await LiosNube.apuntar(v, privado, f), d = destino(ls[0]); H.cola = H.cola.concat(filas);
        aviso(privado ? 'apuntado solo para ti' : ls.length > 1 ? ls.length + ' apuntes guardados' : d.k === 'cal' ? 'apuntado en agenda · ' + d.cuando : 'apuntado en notas')
      }
      t.value = ''; $('#solo').setAttribute('aria-pressed', 'false'); modo = 'auto'; cierra(); estado(); LiosNube.subir().catch(() => {}).then(() => { estado(); carga() })
    } catch (e) { err.textContent = modo === 'rec' ? 'No se pudo guardar el recordatorio (¿sin red?).' : 'No se ha podido guardar aquí. Prueba otra vez.' }
    finally { enviando = false }
  };

  /* estado de la cola, arriba */
  async function estado() {
    const n = (await LiosCola.todos().catch(() => [])).length;
    $('#estado').textContent = n ? (navigator.onLine ? 'subiendo ' : 'sin cobertura · ') + n + ' apunte' + (n > 1 ? 's' : '') + (navigator.onLine ? '…' : ' en espera') : ''
  }
  addEventListener('online', () => LiosNube.subir().then(() => { estado(); carga() }).catch(() => {})); addEventListener('offline', estado);

  /* ── próximos recordatorios (en la hoja, modo recordatorio): quitar y avisos Web Push (Edge Function `avisar`, aunque el PC esté apagado) ── */
  async function pintaRecLista() {
    const ul = $('#recLista'); ul.textContent = '';
    for (const r of H.recs.slice(0, 5)) {
      const q = el('button', 'quita', 'quitar'); q.type = 'button'; q.setAttribute('aria-label', 'Quitar ' + r.texto);
      q.onclick = async () => { try { await LiosNube.quitarRecordatorio(r.id); carga() } catch (e) { $('#err').textContent = 'No se pudo quitar.' } };
      ul.append(fila('li', 'osc', r.repeticion === 'ninguna' ? 'campana' : 'vuelta', String(r.texto).toLowerCase(), new Date(r.proxima_at).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/[.,]/g, '').replace(/\s+/g, ' ').toLowerCase() + ' · ' + (LiosDia.diasTxt(r.dias) || LiosDia.REP[r.repeticion] || 'una vez'), q))
    }
    const b = $('#recAvisos'); b.hidden = !LiosNube.pushPosible() || await LiosNube.avisosActivos().catch(() => false)
  }
  $('#recAvisos').onclick = async () => {
    const er = $('#err'); er.textContent = '';
    try { await LiosNube.activarAvisos(); pintaRecLista() }
    catch (x) { er.textContent = x && x.message === 'permiso' ? 'Sin permiso de notificaciones: no podré avisarte.' : 'No se pudieron activar los avisos en este móvil (' + String((x && (x.name || x.code)) || 'error') + ': ' + String((x && x.message) || '').slice(0, 80) + ').' }
  };

  /* ── ajustes (#1914): el horario del dueño (lios.horario), una hoja con iconos; cada hora se guarda al cambiarla.
        También deja quitar el aviso de serie «sal al gimnasio» (17:15 los días con rutina). ── */
  const HOR_FILAS = [['despertar', 'sol', 'me levanto'], ['salir', 'ir', 'salgo de casa'], ['trabajo_ini', 'trabajo', 'empiezo a trabajar'], ['trabajo_fin', 'trabajo', 'salgo del trabajo'],
    ['comida', 'cubiertos', 'como'], ['gimnasio', 'pesa', 'entreno'], ['dormir', 'luna', 'me acuesto']];
  let horTipo = 'laborable';
  function pintaHorario() {
    const ul = $('#hor-filas'), x = H.hor[horTipo]; ul.textContent = '';
    $('#hor-lab').setAttribute('aria-pressed', String(horTipo === 'laborable')); $('#hor-fin').setAttribute('aria-pressed', String(horTipo === 'finde'));
    HOR_FILAS.forEach(([c, ic, txt]) => {
      const li = el('li', 'hor-fila'), ch = el('span', 'ch c-fin'), lb = el('label', 't', txt), inp = el('input', 'campo hora'), id = 'hor-' + c;
      ch.append(icono(ic)); lb.htmlFor = id; inp.id = id; inp.type = 'time'; inp.step = 300; inp.value = LiosDia.aTexto(x[c]);
      inp.required = c === 'despertar' || c === 'dormir';
      inp.onchange = async () => {
        const v = inp.value ? LiosDia.aHoras(inp.value) : null; if (v == null && inp.required) { inp.value = LiosDia.aTexto(x[c]); niega(inp); return }
        const nuevo = Object.assign({}, H.hor[horTipo], { [c]: v }), tipo = horTipo;
        try { await LiosNube.guardaHorario(tipo, nuevo); H.hor[tipo] = nuevo; pintaHoy(); aviso('horario guardado') } catch (e) { inp.value = LiosDia.aTexto(x[c]); aviso('sin red: no se ha guardado') }
      };
      li.append(ch, lb, inp); ul.append(li)
    });
    const gym = H.recs.filter(r => /^sal al gimnasio$/i.test(String(r.texto).trim()))[0], g = $('#hor-gym'); g.textContent = '';
    if (gym) {
      const q = el('button', 'quita', 'quitar'); q.type = 'button'; q.setAttribute('aria-label', 'Quitar el aviso sal al gimnasio');
      q.onclick = async () => { try { await LiosNube.quitarRecordatorio(gym.id); aviso('aviso quitado'); carga() } catch (e) { aviso('sin red: no se ha quitado') } };
      g.append(fila('div', 'c-ent', 'campana', 'aviso «sal al gimnasio»', hhmm(LiosDia.horas(new Date(gym.proxima_at))) + ' · ' + (LiosDia.diasTxt(gym.dias) || LiosDia.REP[gym.repeticion]), q))
    }
  }
  $('#b-ajustes').onclick = () => { pintaHorario(); abre('#h-horario') };
  $('#hor-lab').onclick = () => { horTipo = 'laborable'; pintaHorario() }; $('#hor-fin').onclick = () => { horTipo = 'finde'; pintaHorario() };

  /* ── kingdom: la vista que sube el PC (lios.kingdom_vista), dicha en frases; solo lectura ── */
  async function kingdom() {
    const c = $('#k-cuerpo'), k = LiosDia.kingdom(await LiosNube.vista().catch(() => null), new Date());
    c.textContent = '';
    if (!k) { $('#kinMeta').textContent = 'tu equipo'; const d = el('div', 'calma-d'), l = el('span', 'lunaza'); l.append(icono('luna')); d.append(l, el('p', 'dato', 'sin noticias'), el('p', null, 'El PC aún no ha subido nada o no hay cobertura.')); c.append(d); return }
    $('#kinMeta').textContent = k.ante;
    const es = el('p', 'k-estado'); es.append(el('span', 'pulso' + (k.calma ? ' calma' : '')), k.estado); c.append(es);
    if (k.esperan.length) {
      const b = el('div', 'esperan'), h2 = el('h2'), ul = el('ul'); h2.append(icono('campana'), 'te ' + (k.esperan.length === 1 ? 'espera 1' : 'esperan ' + k.esperan.length));
      k.esperan.forEach(a => { const f = el('button', 'kfila'), tt = el('span', 'tt'); f.type = 'button'; tt.append(el('b', null, a.t), el('span', 's', a.s)); f.append(tt, icono('chev')); f.onclick = () => abreInfo(a.t, a.d || a.s, null); const li = el('li'); li.append(f); ul.append(li) });
      b.append(h2, ul); c.append(b)
    }
    if (k.calma) { const d = el('div', 'calma-d'), l = el('span', 'lunaza'); l.append(icono('luna')); d.append(l, el('p', 'dato', 'nadie trabajando'), el('p', null, k.calmaTxt)); c.append(d) }
    else {
      const ti = el('div', 'tit'); ti.append(el('h2', null, 'ahora mismo'));
      if (k.hechas) { const b = el('button', null, k.hechas + (k.hechas === 1 ? ' terminada hoy' : ' terminadas hoy')); b.type = 'button'; b.append(icono('chev')); b.onclick = hechoHoy; ti.append(b) }
      const ul = el('ul'); k.ahora.forEach(a => { const li = el('li', 'kfila'), av = el('span', 'av ' + ({ lapiz: 'c-des', pesa: 'c-ent', escudo: 'c-fin' }[a.ic] || 'c-hab')), tt = el('span', 'tt'); av.append(icono(['lapiz', 'pesa', 'escudo', 'reino', 'notas'].includes(a.ic) ? a.ic : 'lapiz')); tt.append(el('b', null, a.t), el('span', 's', a.s)); li.append(av, tt); ul.append(li) });
      c.append(ti, ul)
    }
    if (k.calma && k.hechas) { const b = el('button', 'plana-k', 'ver lo terminado hoy'); b.type = 'button'; b.onclick = hechoHoy; c.append(b) }
    if (k.gasto) {
      const g = k.gasto, l = el('div', 'losa gasto'), ti = el('div', 'tit dentro'), ci = el('p', 'cifra'), pi = el('div', 'pista'), s = el('p', 's');
      ti.append(el('h2', null, 'gasto'), el('span', null, g.pct)); ci.append(el('b', null, g.cifra), el('span', null, g.tope)); pi.append(el('i')); if (g.h != null) { pi.append(el('em')); pi.style.setProperty('--h', g.h.toFixed(1) + '%') }
      s.append(el('b', null, g.fuerte), ' ' + g.frase); l.append(ti, ci, pi, s); c.append(l);
      requestAnimationFrame(() => pi.style.setProperty('--g', g.g.toFixed(1) + '%'))
    }
    if (k.visto) c.append(el('p', 'k-visto', k.visto));
    function hechoHoy() { const ul = el('ul', 'hecho-l'); k.hecho.forEach(x => { const li = el('li', 'rfila'), tic = el('span', 'tic'); tic.append(icono('ok')); li.append(tic, el('span', 't', x.t), el('span', 'd', x.h)); ul.append(li) }); abreInfo('hecho hoy', k.hecho.length ? '' : 'Sin detalle: el PC aún no sube la lista.', ul) }
  }

  /* ── acceso: enlace mágico o código por correo; la sesión queda guardada en la PWA ── */
  let correo = '';
  async function arranca() {
    if (!LiosNube.listo) { $('#acceso').hidden = false; $('#formAcceso').hidden = true; $('#accesoTexto').textContent = 'Falta configurar la app (config.js).'; return }
    const entra = async () => { const s = await LiosNube.sesion(); $('#acceso').hidden = !!s; if (s) { await LiosNube.subir().catch(() => {}); estado(); carga(); if (act === 4) kingdom() } };
    LiosNube.alCambiar(() => { entra() }); await entra();
    $('#formAcceso').onsubmit = async e => {
      e.preventDefault(); correo = $('#correo').value.trim(); $('#accesoErr').textContent = '';
      try { await LiosNube.enlace(correo); $('#accesoTexto').textContent = 'Enlace enviado. Ábrelo en este móvil o pega el código.'; $('#formCodigo').hidden = false }
      catch (x) { $('#accesoErr').textContent = 'No se pudo mandar el enlace.' }
    };
    $('#formCodigo').onsubmit = async e => { e.preventDefault(); $('#accesoErr').textContent = ''; try { await LiosNube.codigo(correo, $('#codigo').value.trim()) } catch (x) { $('#accesoErr').textContent = 'Código no válido o caducado.' } }
  }

  inicia();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

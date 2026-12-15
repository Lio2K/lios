/* LiOS · app (IDEA_19, sin PC). Armazón del rediseño aprobado (#1871, diseno/lios-app.js) pasado a la app en #1882:
   escena 3D compartida (escena.js) o su plano 2D (plano.js) si no hay WebGL o se pide menos movimiento, cinco pestañas que se empujan,
   HOY con el aro del día alimentado por datos reales (dia.js) y «suéltalo aquí». Kai lleva la barra 3D con el peso (#1889, window.LiosKai). Kai, hábitos y agenda son las secciones de antes
   (secciones/), montadas en su pestaña; Kingdom, la vista de solo lectura. Datos, cola sin red y cifrado en datos.js. El texto del usuario va siempre con textContent. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], raiz = document.documentElement, app = $('#app'), t = $('#t'), Q = new URLSearchParams(location.search);
  const QUIETO = Q.has('quieto') || matchMedia('(prefers-reduced-motion:reduce)').matches; if (QUIETO) raiz.classList.add('quieto');
  const TABS = ['hoy', 'kai', 'habitos', 'agenda', 'kingdom'], P = TABS.map(x => $('#p-' + x)).concat($('#p-extra')), EXTRA = 5;
  const SEC = { kai: 'entrenador', habitos: 'habitos', agenda: 'calendario' }, ALIAS = { entrenador: 'kai', calendario: 'agenda' };
  const NOMBRE = { hoy: 'hoy', kai: 'kai', habitos: 'hábitos', agenda: 'agenda', kingdom: 'kingdom' };
  const ahoraH = () => LiosDia.horas(new Date()), hhmm = LiosDia.hhmm, destino = LiosTexto.destino;
  const icono = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'i'); u.setAttribute('href', '#i-' + n); s.append(u); return s };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
  /* fila común: chapa de color (clase .c-*), título, subtítulo y dato a la derecha */
  function fila(tag, ch, ic, ti, su, d) { const f = el(tag, 'fila'), c = el('span', 'ch ' + ch), x = el('div'); c.append(icono(ic)); x.append(el('p', 't', ti), el('p', 's', su)); f.append(c, x); if (d != null) f.append(typeof d === 'string' ? el('span', 'd', d) : d); return f }
  function rueda(e, txt) { if (typeof e === 'string') e = $(e); txt = String(txt); if (e.textContent === txt) return; e.textContent = txt; if (QUIETO) return; e.classList.remove('sube'); void e.offsetWidth; e.classList.add('sube') }
  const niega = e => { e.classList.remove('niega'); void e.offsetWidth; e.classList.add('niega') };
  let tAviso; function aviso(txt) { const a = $('#aviso'); a.textContent = txt; a.classList.add('si'); app.classList.add('avisa'); clearTimeout(tAviso); tAviso = setTimeout(() => { a.classList.remove('si'); app.classList.remove('avisa') }, 2600) }

  /* ── estado de HOY: lo que viene de Supabase y lo que espera en la cola ── */
  const H = { recs: [], apuntes: [], cola: [], L: [], sel: -1, selladas: {}, vuelo: false, pend: false, dia: new Date().toDateString() };
  let esc = null, plano = null, aro = null;

  function inicia() {
    if (!QUIETO && !Q.has('sinwebgl')) try { esc = LiosEscena($('#escena'), { quieto: false, datos: { ahora: ahoraH(), cuentas: [] } }) } catch (e) { esc = null }
    if (!esc) { raiz.classList.add('sin3d'); plano = LiosPlano($('#plano'), { ahora: ahoraH(), cuentas: [] }) }
    aro = esc ? esc.aro : plano;
    mide('mudo'); arrancaRuta(); addEventListener('resize', () => mide('ya'));
    pintaHoy(); carga(); arranca(); estado();
    setInterval(() => { if (new Date().toDateString() !== H.dia) { H.dia = new Date().toDateString(); carga() } else if (!H.vuelo) pintaHoy() }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !H.vuelo) pintaHoy() });
  }

  /* ── pestañas ── */
  let act = -1;
  function ir(i, ya) {
    act = i; P.forEach((p, j) => { p.classList.toggle('activa', j === i); p.classList.toggle('antes', j < i); p.inert = j !== i });
    $$('.barra [role=tab]').forEach((b, j) => b.setAttribute('aria-selected', j === i)); if (i < EXTRA) $('.barra').style.setProperty('--i', i);
    app.classList.toggle('fuera-hoy', i !== 0); app.classList.toggle('en-sesion', i === 1 && kaiSes); app.style.setProperty('--s', 0);
    if (esc) { esc.retro(0); if (i < EXTRA) ya ? esc.ir(i, 1) : esc.ir(i) }
    P[i].scrollTop = 0; P[i].classList.remove('baja')
  }
  const ruta = id => { if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id) };
  function monta(sec, panel) {
    const f = panel.querySelector(':scope>.fallo'); if (f) f.remove();
    return LiosSecciones.abre(sec, panel).catch(() => { panel.append(el('p', 'vacia fallo', 'No se pudo cargar esta sección. Prueba otra vez.')); return null })
  }
  function ve(id, ya) {
    id = ALIAS[id] || id;
    if (TABS.includes(id)) { ir(TABS.indexOf(id), ya); if (SEC[id]) monta(SEC[id], $('#panel-' + id)); if (id === 'kingdom') kingdom(); document.title = 'lios · ' + NOMBRE[id]; return ruta(id) }
    if (LiosSecciones.hay(id)) { ir(EXTRA, ya); $('#t-extra').textContent = id; document.title = 'lios · ' + id; monta(id, $('#panel-extra')).then(s => { if (s && act === EXTRA) { $('#t-extra').textContent = String(s.titulo).toLowerCase(); document.title = 'lios · ' + $('#t-extra').textContent } }); return ruta(id) }
    ir(0, ya); document.title = 'lios · hoy'; ruta('hoy')
  }
  $$('.barra [role=tab]').forEach(b => b.onclick = () => ve(b.dataset.r));
  function arrancaRuta() {
    const h = location.hash.slice(1) || 'hoy';
    if (h === 'pronto' || h === 'apunta') { ve('hoy', true); abre(h === 'pronto' ? '#hoja' : '#h-apunta') } else ve(h, true)
  }
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h === 'pronto' || h === 'apunta') { if (act !== 0) ve('hoy'); abre(h === 'pronto' ? '#hoja' : '#h-apunta') } else if (h && (ALIAS[h] || h) !== (act === EXTRA ? $('#t-extra').textContent : TABS[act])) ve(h) });

  /* hueco libre de HOY (entre la cabecera y los botones): su centro y su alto van a la cámara o al plano, que encuadran por alto */
  function mide(modo) {
    P.slice(0, EXTRA).forEach((p, i) => {
      const h = p.querySelector('.heroe'), A = app.offsetHeight || 664; let y, banda;
      if (h) { const alto = h.offsetHeight || (A - 144), top = 100; banda = alto - top - p.querySelector('.pie').offsetHeight - 24; y = Math.round(top + banda / 2) + 4; if (i === 0) { p.style.setProperty('--y', y + 'px'); plano && plano.mide(y, banda) } }
      else { y = Math.round(A * .3); banda = Math.round(A * .45) }
      esc && esc.alto(i, y, banda, typeof modo === 'string' ? modo : undefined)
    })
  }
  P.forEach((p, i) => p.addEventListener('scroll', () => { if (i !== act) return; const s = Math.min(1, p.scrollTop / (p.clientHeight * .5)); p.classList.toggle('baja', p.scrollTop > 24); app.style.setProperty('--s', s.toFixed(3)); esc && esc.retro(s) }, { passive: true }));

  /* ── Kai (#1889): la sección entrenador pinta su héroe en #k-pie y mueve la barra 3D por aquí; sin WebGL estas llamadas no hacen nada
        y la sección enseña su barra plana (.k-plano). `sesion` = entreno a pantalla entera: sin pestañas, título pequeño y ✕ para salir ── */
  let kaiSes = false;
  window.LiosKai = {
    pie: $('#k-pie'), fecha: $('#k-fecha'), cierra: $('#k-cierra'),
    pesa(kg, discos) { if (esc) esc.kai(kg, discos) },
    sesion(si) { si = !!si; if (si === kaiSes) return; kaiSes = si; const p = $('#p-kai'); p.classList.toggle('sesion', si); app.classList.toggle('en-sesion', si && act === 1); p.scrollTop = 0; if (esc && esc.barra) esc.barra.sesion(si, QUIETO ? 1 : 520); mide('mudo') },
    descanso(f) { if (esc && esc.barra) esc.barra.descanso(f) },
    golpe() { if (esc && esc.barra) esc.barra.golpe() },
    arriba() { const p = $('#p-kai'); if (p.scrollTop) p.scrollTo({ top: 0, behavior: QUIETO ? 'auto' : 'smooth' }) },
    hoja() { const p = $('#p-kai'); p.scrollTo({ top: Math.max(0, $('#k-hoja').offsetTop - 96), behavior: QUIETO ? 'auto' : 'smooth' }) },
    mide() { mide(act === 1 ? undefined : 'mudo') }
  };
  /* arrastrar el héroe de Kai gira la barra (3D) */
  (() => {
    const he = $('#k-heroe'); let x0 = null, y0, mov;
    he.addEventListener('pointerdown', e => { if (e.target.closest('button,a,input')) return; x0 = e.clientX; y0 = e.clientY; mov = false });
    he.addEventListener('pointermove', e => { if (x0 == null || !esc) return; const dx = e.clientX - x0; if (!mov && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { mov = true; he.setPointerCapture(e.pointerId) } if (mov) esc.arrastra(dx) });
    const fin = () => { if (x0 == null) return; x0 = null; if (mov && esc) esc.suelta() }; he.addEventListener('pointerup', fin); he.addEventListener('pointercancel', fin);
  })();

  /* gestos sobre el aro: arrastrar lo gira (3D); tocar una cuenta la elige; tocar fuera vuelve a «ahora» */
  (() => {
    const he = $('#heroe'); let x0 = null, y0, mov;
    he.addEventListener('pointerdown', e => { if (e.target.closest('button,a,input,textarea')) return; x0 = e.clientX; y0 = e.clientY; mov = false });
    he.addEventListener('pointermove', e => { if (x0 == null) return; const dx = e.clientX - x0; if (!mov && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { mov = true; he.setPointerCapture(e.pointerId) } if (mov && esc) esc.arrastra(dx) });
    he.addEventListener('pointerup', e => { if (x0 == null) return; x0 = null; if (mov) { esc && esc.suelta(); return } const r = app.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, u = esc ? esc.toca(x, y) : plano.toca(x, y); hoySel(u && u.toca === 'cuenta' ? u.i : -1) });
    he.addEventListener('pointercancel', () => { x0 = null; esc && esc.suelta() });
  })();

  /* ── HOY con datos reales ── */
  async function carga() {
    const [recs, ap, cola] = await Promise.all([LiosNube.recordatorios().catch(() => null), LiosNube.apuntesHoy().catch(() => null), LiosCola.todos().catch(() => null)]);
    if (recs) H.recs = recs; if (ap) H.apuntes = ap; if (cola) H.cola = cola;
    pintaRec(); if (H.vuelo) H.pend = true; else pintaHoy();
    LiosNube.kaiHoy().catch(() => null).then(pintaKai)
  }
  /* consejo de Kai: el mismo en HOY (lleva a la pestaña kai) y arriba de Kai; antes solo salía en Salud */
  function pintaKai(f) { const c = LiosDia.kai(f, new Date()); for (const id of ['#kai-hoy', '#kai-ent']) { const b = $(id); b.hidden = !c; b.querySelector('.c').textContent = c || '' } }
  function pintaHoy() {
    const ah = new Date(); H.L = LiosDia.cuentas({ ahora: ah, recordatorios: H.recs, apuntes: H.apuntes, cola: H.cola, destino });
    H.L.forEach(c => { if (H.selladas[c.id]) c.sellada = 1 });
    aro.hora(LiosDia.horas(ah)); aro.pinta(H.L);
    if (H.sel >= H.L.length) H.sel = -1;
    pintaTextos()
  }
  function pintaTextos() {
    const ah = new Date(), h = LiosDia.horas(ah), q = LiosDia.quedan(H.L, h), cab = LiosDia.cabecera(ah, q.length);
    $('#fecha').textContent = cab.fecha; rueda('#quedan', cab.quedan);
    const lq = $('#l-queda'); lq.textContent = '';
    q.forEach(c => { const f = fila('button', 'c-pap', c.k === 'rec' ? 'campana' : 'cal', c.t, c.m, hhmm(c.h)); f.type = 'button'; f.classList.add('toca'); f.onclick = () => { hoySel(H.L.indexOf(c)); P[0].scrollTo({ top: 0, behavior: QUIETO ? 'auto' : 'smooth' }) }; lq.append(f) });
    $('#n-queda').textContent = H.L.length ? q.length + ' de ' + H.L.length : '0'; $('#v-queda').hidden = q.length > 0;
    const ap = LiosDia.apuntado({ ahora: ah, cola: H.cola, apuntes: H.apuntes, destino }), ul = $('#apuntes'); ul.textContent = '';
    const ICO = { cal: ['c-pap', 'calendario'], not: ['c-not', 'notas'], yo: ['osc', 'candado'] };
    ap.forEach(a => { const k = ICO[a.k] || ICO.not, f = fila('li', k[0], k[1], a.t, a.s, a.hora); if (a.espera) f.classList.add('espera'); ul.append(f) });
    $('#cuenta').textContent = ap.length; $('#v-apuntes').hidden = ap.length > 0;
    hoySel(H.sel, true)
  }
  /* centro del aro: la cuenta elegida o, sin elegir, la hora y lo que toca ahora */
  function hoySel(i, mudo) {
    const c = H.L[i]; H.sel = c ? i : -1; if (!mudo) aro.sel(H.sel); $('#c-sello').hidden = !(c && c.sellada);
    const z = c ? { hora: hhmm(c.h), que: c.t, mas: c.m } : LiosDia.centro(H.L, ahoraH());
    rueda('#c-hora', z.hora); rueda('#c-que', z.que); rueda('#c-mas', z.mas)
  }

  /* ── hojas que suben ── */
  let hoja = null;
  function abre(id) { if (hoja) cierra(); hoja = $(id); hoja.inert = false; hoja.classList.add('si'); $('#velo').classList.add('si'); app.classList.add('fuera'); if (id === '#hoja') $('#bPronto').setAttribute('aria-expanded', 'true'); if (id === '#h-apunta') setTimeout(() => t.focus({ preventScroll: true }), QUIETO ? 0 : 80) }
  function cierra() { if (!hoja) return; hoja.classList.remove('si'); hoja.inert = true; if (hoja.id === 'hoja') $('#bPronto').setAttribute('aria-expanded', 'false'); hoja = null; $('#velo').classList.remove('si'); app.classList.remove('fuera'); if (location.hash === '#pronto' || location.hash === '#apunta') ruta('hoy') }
  $('#velo').onclick = cierra; addEventListener('keydown', e => { if (e.key === 'Escape') cierra() });
  $$('.hojaf').forEach(h => { let y0 = null; h.addEventListener('pointerdown', e => { if (e.target.closest('button,input,textarea,select,a')) return; y0 = e.clientY }); h.addEventListener('pointermove', e => { if (y0 != null) h.style.translate = '0 ' + Math.max(0, e.clientY - y0) + 'px' }); const f = e => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; h.style.translate = ''; if (d > 80) cierra() }; h.addEventListener('pointerup', f); h.addEventListener('pointercancel', f) });
  $('#b-apunta').onclick = () => abre('#h-apunta');
  $('#bPronto').onclick = () => abre('#hoja');
  /* la campana lleva al formulario de recordatorios de la hoja de HOY (la agenda nueva llega en otra tarea) */
  $('#b-rec0').onclick = () => { $('#h-rec').scrollIntoView({ behavior: QUIETO ? 'auto' : 'smooth', block: 'start' }); setTimeout(() => $('#recTexto').focus({ preventScroll: true }), QUIETO ? 0 : 400) };

  /* ── suéltalo aquí: a dónde va lo escrito, mientras se escribe ── */
  const esYo = () => $('#solo').getAttribute('aria-pressed') === 'true' || t.value.includes('#solo-yo');
  function pintaVa() {
    t.style.height = 'auto'; t.style.height = Math.max(56, t.scrollHeight) + 'px';
    const ls = LiosTexto.lineas(t.value), v = ls[0], ch = $('#chapa');
    if (!v) { $('#va-txt').textContent = 'Escribe lo que sea: lios decide dónde va.'; ch.hidden = true; return }
    const d = destino(v), yo = esYo(); $('#va-txt').textContent = ls.length > 1 ? ls.length + ' apuntes, el primero va a' : 'va a';
    ch.className = 'chapa ' + (yo ? 'yo' : d.k === 'cal' ? 'c-pap' : 'c-not'); ch.textContent = yo ? 'solo yo · cifrado' : d.k === 'cal' ? 'calendario · ' + d.cuando : 'notas'; ch.hidden = false
  }
  t.oninput = pintaVa;
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !/\n/.test(t.value)) { e.preventDefault(); $('#h-apunta').requestSubmit() } };
  $('#solo').onclick = e => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); pintaVa() };

  /* frase de «solo yo»: se pide una vez por sesión y no sale del móvil */
  let enviando = false, frase = null, esperaFrase = null;
  const pideFrase = () => frase ? Promise.resolve(frase) : new Promise(ok => { esperaFrase = ok; $('#fraseCaja').hidden = false; $('#frase').focus() });
  $('#formFrase').onsubmit = e => { e.preventDefault(); frase = $('#frase').value; $('#frase').value = ''; $('#fraseCaja').hidden = true; esperaFrase && esperaFrase(frase); esperaFrase = null };
  $('#fraseNo').onclick = () => { $('#fraseCaja').hidden = true; esperaFrase && esperaFrase(null); esperaFrase = null };

  /* envío real: primero a la cola local y a Supabase (datos.js); el vuelo solo enseña lo que ya está guardado */
  $('#h-apunta').onsubmit = async ev => {
    ev.preventDefault(); const v = t.value.trim(), err = $('#err'); err.textContent = '';
    if (!v) { niega(t); t.focus(); return } if (enviando || H.vuelo) return;
    const privado = esYo(), ls = LiosTexto.lineas(v); if (!ls.length) { niega(t); return }
    if (ls.some(l => l.length > 2000)) { err.textContent = 'Demasiado largo. Máximo 2000 letras por apunte.'; return }
    enviando = true;
    try { let f = null; if (privado) { f = await pideFrase(); if (!f) return } const filas = await LiosNube.apuntar(v, privado, f); suelta(ls, privado, filas); estado() }
    catch (e) { err.textContent = 'No se ha podido guardar aquí. Prueba otra vez.' }
    finally { enviando = false }
  };
  function suelta(ls, privado, filas) {
    const d = privado ? { k: 'yo' } : destino(ls[0]), conHora = !privado && ls.length === 1 && d.k === 'cal' && d.h != null, ch = $('#chapa');
    H.cola = H.cola.concat(filas); H.vuelo = true;
    const limpia = () => { t.value = ''; $('#solo').setAttribute('aria-pressed', 'false'); pintaVa(); ch.style.visibility = '' };
    const fin = () => { H.vuelo = false; limpia(); LiosNube.subir().catch(() => {}).then(() => { estado(); carga() }) };
    const visible = ch.getBoundingClientRect().width > 0 && !ch.hidden;
    if (conHora) {
      const c = { h: d.h, d: 1, col: '--papel', t: String(d.titulo).toLowerCase(), m: 'calendario · hoy', k: 'cal', id: filas[0].id };
      if (esc && visible && ch.animate) { ch.classList.add('cuenta'); ch.textContent = ''; ch.append(el('span', 'q', c.t + ' '), el('span', 'h', hhmm(c.h))); transforma(ch, esc.aro.caja(c.h, 1), () => aterriza(c, fin)); ch.style.visibility = 'hidden' }
      else aterriza(c, fin);
    } else {
      const txt = privado ? 'apuntado solo para ti' : ls.length > 1 ? ls.length + ' apuntes guardados' : d.k === 'cal' ? 'apuntado en calendario · ' + d.cuando : 'apuntado en notas';
      if (!QUIETO && visible && ch.animate) { vuela(ch, app.offsetWidth / 2, app.offsetHeight - 150, () => { aviso(txt); fin() }, true); ch.style.visibility = 'hidden' } else { aviso(txt); fin() }
    }
    cierra()
  }
  /* la cuenta cae en el aro con su hora, el aro da la vuelta y el sello «apuntado» se lee y se aparta al centro (lección #1839) */
  function aterriza(c, fin) {
    H.L.push(c); const i = H.L.length - 1, cs = $('#c-sello'), sella = () => { c.sellada = 1; H.selladas[c.id] = 1; if (H.sel === i) cs.hidden = false; const p = H.pend; H.pend = false; fin(); if (p) pintaHoy() };
    pintaTextos(); hoySel(i, true);
    if (esc) { cs.hidden = false; cs.style.visibility = 'hidden'; const a = cs.getBoundingClientRect(), r = app.getBoundingClientRect(), w = cs.offsetWidth; cs.hidden = true; cs.style.visibility = ''; esc.aro.pon(c, 0, { x: a.left - r.left + a.width / 2, y: a.top - r.top + a.height / 2, w }, sella) }
    else { plano.pon(c); sella() }
    if (navigator.vibrate) navigator.vibrate(30)
  }
  /* momento estrella (diseno/lios-app.js): la chapa blanca viaja entera, encoge el nombre como letra y llega a la cuenta con «16:30» a lo ancho del tubo.
     Ronda 5, pendiente 4: del 30 al 70 % rodea el aro por fuera (por debajo y por el lado de su hora), así nunca tapa las cifras del centro */
  const T_ESTRELLA = 620;
  function transforma(e, b, al) {
    const a = e.getBoundingClientRect(), r = app.getBoundingClientRect(), c = e.cloneNode(true); c.removeAttribute('id'); c.classList.add('vuela'); Object.assign(c.style, { width: a.width + 'px', height: a.height + 'px', left: 0, top: 0, margin: 0, padding: 0, transformOrigin: '0 0' }); app.append(c);
    const sq = c.querySelector('.q'), sh = c.querySelector('.h'), f0 = parseFloat(getComputedStyle(sh).fontSize), hw = sh.getBoundingClientRect().width || 40, f1 = Math.max(12, Math.min(f0, f0 * (b.ancho - 8) / hw)), W7 = Math.ceil(hw + 24);
    let g = b.ang; while (g > Math.PI / 2) g -= Math.PI; while (g < -Math.PI / 2) g += Math.PI;
    const x0 = a.left - r.left + a.width / 2, y0 = a.top - r.top + a.height / 2, W = a.width + 'px', Hh = a.height + 'px', p = LiosDia.vuelo(esc.aro.centro(), b, { w: a.width, h: a.height, w7: W7 * .86 }, r.width);
    const M = (x, y, q, u) => `translate(${x}px,${y}px) rotate(${q}rad) scale(${u}) translate(-50%,-50%)`, fin0 = { transform: M(b.x, b.y, g, 1), width: b.ancho + 'px', height: b.largo + 'px', borderRadius: '5px' };
    const k = [{ transform: M(x0, y0, 0, 1), width: W, height: Hh, borderRadius: '12px', easing: 'cubic-bezier(.3,0,.4,1)' }, { transform: M(p[0].x, p[0].y, g * .2, 1.12), width: W, height: Hh, borderRadius: '12px', offset: .38, easing: 'cubic-bezier(.4,0,.6,1)' }, { transform: M(p[1].x, p[1].y, g * .7, .86), width: W7 + 'px', height: Hh, borderRadius: '12px', offset: .7, easing: 'cubic-bezier(.3,0,.2,1)' }, { ...fin0, offset: .9 }, fin0];
    const op = { duration: T_ESTRELLA, easing: 'linear', fill: 'forwards' }, an = c.animate(k, op);
    sq.animate([{ fontSize: f0 + 'px' }, { fontSize: f0 + 'px', offset: .38, easing: 'cubic-bezier(.4,0,.6,1)' }, { fontSize: '0px', offset: .7 }, { fontSize: '0px' }], op); sh.animate([{ fontSize: f0 + 'px' }, { fontSize: f0 + 'px', offset: .7, easing: 'cubic-bezier(.3,0,.2,1)' }, { fontSize: f1 + 'px', offset: .9 }, { fontSize: f1 + 'px' }], op);
    let ya = false; const fin = () => { if (ya) return; ya = true; c.remove(); al() }; an.onfinish = fin; setTimeout(fin, T_ESTRELLA + 80) /* si el navegador cancela la animación, el resultado sale igual */
  }
  /* vuelo sin cuenta de destino (notas, solo yo, varias líneas): la copia viaja en arco hacia abajo y se funde */
  function vuela(e, x, y, al, funde) {
    const a = e.getBoundingClientRect(), r = app.getBoundingClientRect(), c = e.cloneNode(true); c.removeAttribute('id'); c.classList.add('vuela'); Object.assign(c.style, { width: a.width + 'px', left: 0, top: 0, margin: 0 }); app.append(c);
    const x0 = a.left - r.left, y0 = a.top - r.top, x1 = x - a.width / 2, y1 = y - a.height / 2, k = [{ transform: `translate(${x0}px,${y0}px) scale(1)` }, { transform: `translate(${x0 + (x1 - x0) * .6}px,${Math.min(y0, y1) - 56}px) scale(1.08)`, offset: .45 }, { transform: `translate(${x1}px,${y1}px) scale(1)`, opacity: 1, offset: .9 }, funde ? { transform: `translate(${x1}px,${y1}px) scale(.86)`, opacity: 0 } : { transform: `translate(${x1}px,${y1}px) scale(1)`, opacity: 1 }];
    const an = c.animate(k, { duration: 520, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' }); let ya = false; const fin = () => { if (ya) return; ya = true; c.remove(); al && al() }; an.onfinish = fin; setTimeout(fin, 600)
  }

  /* estado de la cola, arriba */
  async function estado() {
    const n = (await LiosCola.todos().catch(() => [])).length;
    $('#estado').textContent = n ? (navigator.onLine ? 'subiendo ' : 'sin cobertura · ') + n + ' apunte' + (n > 1 ? 's' : '') + (navigator.onLine ? '…' : ' en espera') : ''
  }
  addEventListener('online', () => LiosNube.subir().then(() => { estado(); carga() }).catch(() => {})); addEventListener('offline', estado);

  /* ── recordatorios: texto, cuándo y repetir; el aviso llega por Web Push aunque el PC esté apagado (Edge Function `avisar`) ── */
  async function pintaRec() {
    const ul = $('#recLista'); ul.textContent = ''; $('#recN').textContent = H.recs.length;
    for (const r of H.recs) {
      const q = el('button', 'quita', 'quitar'); q.type = 'button'; q.setAttribute('aria-label', 'Quitar ' + r.texto);
      q.onclick = async () => { try { await LiosNube.quitarRecordatorio(r.id); carga() } catch (e) { $('#recErr').textContent = 'No se pudo quitar.' } };
      ul.append(fila('li', 'osc', r.repeticion === 'ninguna' ? 'campana' : 'vuelta', String(r.texto).toLowerCase(), new Date(r.proxima_at).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/[.,]/g, '').replace(/\s+/g, ' ').toLowerCase() + ' · ' + (LiosDia.REP[r.repeticion] || 'una vez'), q))
    }
    const b = $('#recAvisos'); b.hidden = !LiosNube.pushPosible() || await LiosNube.avisosActivos().catch(() => false)
  }
  $('#formRec').onsubmit = async e => {
    e.preventDefault(); const er = $('#recErr'); er.textContent = '';
    const c = $('#recCuando').value; if (!c || new Date(c) <= new Date()) { er.textContent = 'Elige una hora futura.'; return }
    try { await LiosNube.recordar($('#recTexto').value.trim(), c, $('#recRep').value); $('#recTexto').value = ''; aviso('te lo recuerdo'); carga() }
    catch (x) { er.textContent = 'No se pudo guardar el recordatorio.' }
  };
  $('#recAvisos').onclick = async () => {
    const er = $('#recErr'); er.textContent = '';
    try { await LiosNube.activarAvisos(); pintaRec() }
    catch (x) { er.textContent = x && x.message === 'permiso' ? 'Sin permiso de notificaciones: no podré avisarte.' : 'No se pudieron activar los avisos en este móvil (' + String((x && (x.name || x.code)) || 'error') + ': ' + String((x && x.message) || '').slice(0, 80) + ').' }
  };

  /* ── kingdom: solo lectura (tabla kingdom_vista que sube el PC) ── */
  async function kingdom() {
    const est = $('#kinEstado'), lista = $('#kinLista');
    try {
      const d = await LiosNube.vista(); if (!d) throw 0; const v = d.vista; lista.textContent = '';
      const desde = new Date(d.actualizado).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/[.,]/g, '');
      est.textContent = 'visto el ' + desde + ' · en cola: ' + v.cola + (v.gasto && v.gasto.semana_usd != null ? ' · gasto semana: ' + v.gasto.semana_usd + ' / ' + v.gasto.limite_semana_usd + ' USD' : '') + ' · avisos sin leer: ' + v.pendientes_dueno;
      for (const x of v.tareas) lista.append(fila('li', 'osc', 'reino', '#' + x.n + ' · ' + x.rol, String(x.edificio + ' · ' + x.estado).toLowerCase()))
    } catch (e) { lista.textContent = ''; est.textContent = 'Sin noticias del Kingdom (el PC no ha subido nada o no hay cobertura).' }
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

  /* el rótulo (Anybody) se pinta también en las texturas 3D: se espera a la fuente (máx. 600 ms) antes de montar la escena */
  let ya = 0; const va = () => { if (ya++) return; inicia() };
  try { document.fonts.load('italic 900 40px Anybody').then(va, va) } catch (e) { va() } setTimeout(va, 600);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

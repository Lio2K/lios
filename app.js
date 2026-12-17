/* LiOS · app (IDEA_19, sin PC). Desde #1912, HOY, SALUD y KINGDOM como la maqueta lios2 aprobada (#1897, diseno/lios2.html), en plano y sin 3D:
   HOY = arco del día (dia.js) de despertar a dormir del horario del dueño (lios.horario, #1914; desde el 17/12 se edita en la página «día») con sus hitos, lo siguiente y cuánto falta, tarjeta del entreno que abre Kai, cuatro acciones de un toque (apuntar, comida según la hora,
   días y sueño; la comida por el servicio de la sección Salud, con su cola sin red), recordatorios de hoy marcables y el consejo de Kai.
   17/12: fuera el agua (bebe su litro en la oficina y litro y medio en el gimnasio; si un día lo quiere, lo crea como hábito): la tecla lleva al calendario de «día».
   KINGDOM = la vista que sube el PC dicha en frases (LiosDia.kingdom). Kai es la sección entrenador. DÍA (17/12, secciones/midia.js) junta rutina, hábitos y agenda.
   AJUSTES (17/12): la tecla redonda de HOY abre los ajustes de verdad: cuenta, Garmin, avisos y horas de sueño, rutina y acerca de.
   Datos, cola sin red y cifrado en datos.js. El texto del usuario va siempre con textContent; nada de atributos style (CSP): CSSOM y clases. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], raiz = document.documentElement, app = $('#app'), t = $('#t'), Q = new URLSearchParams(location.search);
  const QUIETO = Q.has('quieto') || matchMedia('(prefers-reduced-motion:reduce)').matches; if (QUIETO) raiz.classList.add('quieto');
  const TABS = ['hoy', 'kai', 'dia', 'kingdom'], P = TABS.map(x => $('#p-' + x)).concat($('#p-extra')), EXTRA = TABS.length;
  const SEC = { kai: 'entrenador', dia: 'midia' }, ALIAS = { entrenador: 'kai', habitos: 'dia', agenda: 'dia', calendario: 'dia', rutina: 'dia', midia: 'dia' };   // 17/12: hábitos y agenda viven en «día»
  const NOMBRE = { hoy: 'hoy', kai: 'kai', dia: 'día', kingdom: 'kingdom' };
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
  const H = { hor: LiosDia.horario(leeLS('lios-horario')), bloques: leeLS('lios-bloques'), recs: leeLS('lios-recs') || [], apuntes: [], cola: [], ent: leeLS('lios-ent-cache') || {}, kaiRutina: null, kaiF: null, dia: new Date().toDateString(), kin: leeLS('lios-kingdom'), ms: [], r: null, g: window.LiosCuerpo ? LiosCuerpo.datos() : null };
  let srv = null;   // servicio de la sección Salud (comida, agua y sueño de hoy, con su cola sin red)

  function inicia() {
    arrancaRuta(); pintaHoy(); carga(); arranca(); estado();
    /* 17/12: con un entreno abierto, Kai se monta ya (aunque abras otra pestaña): cierra solo a las 2 h y pone la píldora con el tiempo */
    if (leeLS('lios-ent-sesion') || leeLS('lios-ent-plan')) monta('entrenador', $('#panel-kai'));
    LiosSecciones.cargar('salud').then(() => { srv = LiosSalud.servicio(window); srv.oye(pintaHoy); pintaHoy(); return srv.sube().then(srv.refresca) }).catch(() => {});
    setInterval(() => { if (new Date().toDateString() !== H.dia) { H.dia = new Date().toDateString(); carga() } else pintaHoy() }, 60000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; pintaHoy(); if (!H.g || !H.g.t || Date.now() - Date.parse(H.g.t) > 20 * 6e4) traeGarmin() });
    addEventListener('lios-semana', () => { const c = leeLS('lios-ent-cache'); if (c && Array.isArray(c.rutinas)) { H.ent = Object.assign({}, H.ent, { rutinas: c.rutinas }); pintaHoy() } });   // «mi semana» en Kai (#2047): HOY al momento, también sin red
  }

  /* ── pestañas: las páginas se empujan de lado; salud cuelga de hoy ── */
  let act = -1;
  function ir(i) {
    act = i; P.forEach((p, j) => { p.classList.toggle('activa', j === i); p.classList.toggle('antes', j < i); p.inert = j !== i });
    const pest = i < EXTRA ? i : 0;
    $$('.barra [role=tab]').forEach((b, j) => b.setAttribute('aria-selected', j === pest)); $('.barra').style.setProperty('--i', pest);
    app.classList.toggle('fuera-hoy', i !== 0); app.classList.toggle('en-sesion', i === 1 && kaiSes);
    P[i].scrollTop = 0; revisa()
  }
  const ruta = id => { if (location.hash !== '#' + id) history.replaceState(history.state, '', '#' + id) };   // conserva la marca de la hoja (hojas.js)
  function monta(sec, panel) {
    const f = panel.querySelector(':scope>.fallo'); if (f) f.remove();
    return LiosSecciones.abre(sec, panel).catch(() => { panel.append(el('p', 'vacia fallo', 'No se pudo cargar esta sección. Prueba otra vez.')); return null })
  }
  function ve(id) {
    id = ALIAS[id] || id;
    if (TABS.includes(id)) { ir(TABS.indexOf(id)); if (SEC[id]) monta(SEC[id], $('#panel-' + id)); if (id === 'kingdom') kingdom(); if (id === 'hoy') pintaHoy(); document.title = 'lios · ' + NOMBRE[id]; return ruta(id) }
    if (LiosSecciones.hay(id)) { ir(EXTRA); titulo(id); $('#x-chip').hidden = id !== 'salud'; document.title = 'lios · ' + id; monta(id, $('#panel-extra')).then(s => { if (s && act === EXTRA) document.title = 'lios · ' + extraId }); return ruta(id) }
    ir(0); document.title = 'lios · hoy'; ruta('hoy')
  }
  /* títulos y logo en matriz de puntos (led.js, v3): el texto queda en aria-label. La página extra (salud) dice su canal */
  let extraId = 'salud';
  const MATRIZ = { salud: 'SALUD', recordatorios: 'AVISOS' };
  function titulo(id) { extraId = id; const h = $('#t-extra'); LiosLed.matrizEn(h, MATRIZ[id] || id.toUpperCase(), id); $('#p-extra .canal3 .mono').textContent = 'ch5 · ' + id }
  $$('[data-matriz]').forEach(e => LiosLed.matrizEn(e, e.dataset.matriz, e.getAttribute('aria-label') || e.textContent.trim()));
  $$('.barra [role=tab]').forEach(b => b.onclick = () => ve(b.dataset.r));
  function arrancaRuta() { const h = location.hash.slice(1) || 'hoy'; if (h === 'apunta') { ve('hoy'); abre('#h-apunta') } else ve(h) }
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h === 'apunta') { if (act !== 0) ve('hoy'); abre('#h-apunta') } else if (h && (ALIAS[h] || h) !== (act === EXTRA ? extraId : TABS[act])) ve(h) });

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
    pintaHoy(); pintaRecLista(); pintaAjustes();
    LiosNube.vista().catch(() => null).then(v => { if (v) { H.kin = v; pintaHoy() } });
    LiosNube.horario().catch(() => null).then(f => {
      if (f) { H.hor = LiosDia.horario(f); if (H.hor.bloques && !leeLS('lios-bloques-pend')) { H.bloques = H.hor.bloques; ponLS('lios-bloques', H.bloques) } pintaHoy(); pintaAjustes() }
      if (leeLS('lios-bloques-pend') && H.bloques) subeRutina(H.bloques, null).catch(() => {})   // lo que se cambió sin red sube ahora
    });
    traeGarmin();
    LiosNube.kaiHoy().catch(() => null).then(f => { H.kaiRutina = f && f.dia === LiosDia.iso(new Date()) ? f.rutina_id || null : null; H.kaiF = f; pintaKai(f); pintaHoy() })
  }
  /* Garmin (17/12, cuerpo.js): lo último del reloj; HOY pinta «¿cómo estás hoy?» y las secciones (salud, Kai, día) se repintan con 'lios-garmin' */
  function traeGarmin() { return LiosNube.garmin().catch(() => null).then(g => { if (!g || !window.LiosCuerpo) return; H.g = LiosCuerpo.limpia(g); pintaHoy(); dispatchEvent(new Event('lios-garmin')) }) }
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
  /* 17/12 · Kai en HOY: con el entreno hecho, «Torso · 6 ejercicios · 4.320 kg · 2 suben · Bici estática 39 min» (LiosEntrenador.lineaResumen) */
  function resumenKai(n) {
    const va = () => {
      const E = window.LiosEntrenador, C = window.LiosCuerpo, c = leeLS('lios-ent-cache'), hoy = LiosDia.iso(new Date()); if (!E || !E.resumenDia || !c) return;
      const g = C && C.datos(), ses = (c.sesiones || []).filter(x => x && x.fecha === hoy);
      const t = E.lineaResumen(E.resumenDia(c, hoy, g && g.acts ? { cardio: C.cardio(g.acts), fuerza: C.empareja(ses, g.acts) } : null)); if (t) n.textContent = t;
    };
    if (window.LiosEntrenador) va(); else LiosSecciones.cargar('entrenador').then(va).catch(() => {});
  }
  /* la acción de comida según la hora y el horario (#1914): desayuno, comida o cena */
  const franja = d => LiosDia.franja(d, H.hor);
  const saludHoy = () => srv ? srv.alDia() : (leeLS('lios-salud-hoy') || { comidas: [], agua: 0, sueno: null });
  function pintaHoy() {
    const ah = new Date(), h = LiosDia.horas(ah), sh = saludHoy(), r = LiosDia.rango(ah, sh.sueno, H.hor), hechos = LiosNube.hechos(ah);
    const e = LiosDia.entreno({ rutinas: H.ent.rutinas, items: H.ent.items, sesiones: H.ent.sesiones, kaiRutina: H.kaiRutina, ahora: ah, horario: H.hor });
    const cs = LiosDia.cuentas({ ahora: ah, recordatorios: H.recs.filter(x => !hechos.some(y => y.id === x.id)), apuntes: H.apuntes, cola: H.cola, destino });
    const ms = LiosDia.marcas({ ahora: ah, rango: r, cuentas: cs, hechos: hechos, comidas: sh.dia === LiosDia.iso(ah) ? sh.comidas : [], entreno: e, horas: LiosDia.horasComida(ah, H.hor), hitos: LiosDia.hitos(ah, H.hor) });
    /* lo que cae fuera del día despierto (un recordatorio a las 21:49 con el horario hasta las 20:30) también cuenta para agenda */
    const fuera = cs.filter(c => c.h < r.de || c.h > r.a).map(c => ({ h: c.h, ic: c.k === 'rec' ? 'campana' : 'cal', k: c.k, t: c.t, pend: true }));
    H.ms = ms.concat(fuera).sort((x, y) => x.h - y.h); H.r = r;
    /* reloj LED y fecha en mono (v3, #2070): el día como panel de instrumentos */
    const fe = $('#fecha'), sem = LiosDia.semanaISO ? LiosDia.semanaISO(ah) : semanaDe(ah); fe.textContent = '';
    fe.append(el('b', null, ah.toLocaleDateString('es-ES', { weekday: 'long' })), el('span', null, ah.getDate() + ' ' + ah.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')), el('span', null, 'sem ' + sem));
    fe.setAttribute('aria-label', LiosDia.fecha(ah));
    LiosLed.pon($('#ahora'), hhmm(h), null, hhmm(h));
    pintaPista(r, H.ms, h, sh, ah);
    /* agenda: lo siguiente con hora y cuánto falta, en cuenta atrás */
    const q = $('#queda'), sig = LiosDia.siguiente(H.ms, h);
    $('#queda-l').textContent = sig ? 'agenda · en' : 'agenda'; q.textContent = sig ? sig.t : h >= r.a ? 'hora de descansar' : 'nada más con hora hoy';
    LiosLed.pon($('#queda-n'), sig ? cuenta((sig.h - h) * 60) : '-:--', null, sig ? sig.falta : 'nada');
    /* kai: cuenta atrás al entreno, su rutina y la tecla naranja */
    const et = LiosDia.entrenoTxt(e, h), futuro = e && e.hora != null && !e.hecho && !e.descanso && h < e.hora;
    $('#e-ante').textContent = futuro ? 'kai · ' + (e.correr ? 'correr en' : 'entreno en') : 'kai · ' + et.ante;
    LiosLed.pon($('#e-dato'), futuro ? cuenta((e.hora - h) * 60) : e && e.hora != null ? hhmm(e.hora) : '-:--', null, futuro ? et.ante : et.dato);
    $('#e-s').textContent = futuro ? et.dato + ' · ' + hhmm(e.hora) : e && !e.descanso && !e.correr && e.nombre ? et.dato + (e.ejercicios ? ' · ' + e.ejercicios + ' ejercicios' : '') : et.s;
    $('#e-ico').setAttribute('href', e && e.correr ? '#i-correr' : '#i-play');   // #2047
    if (e && e.hecho) resumenKai($('#e-s'));   // 17/12: hecho → lo entrenado hoy en corto (secciones/entrenador.js), no la rutina
    pintaAro($('#e-aro'), e && e.hecho ? 1 : 0);
    $('#b-empezar').setAttribute('aria-label', e && !e.descanso && !e.correr ? 'Abrir el entreno de ' + e.nombre + ' en kai' : 'Abrir kai');
    /* hábitos (sección hábitos, guardados en el móvil): cuántos hoy y un LED por hábito */
    const hb = habitosHoy(ah), hl = $('#h-leds'); LiosLed.pon($('#h-n'), String(hb.n), hb.total ? String(hb.total) : null, hb.total ? hb.n + ' de ' + hb.total + ' hábitos' : 'sin hábitos');
    hl.textContent = ''; for (let i = 0; i < Math.min(8, hb.total); i++) hl.append(el('b', i < hb.n ? 'on' : null));
    $('#i-hab-c').setAttribute('aria-label', hb.total ? 'Hábitos: ' + hb.n + ' de ' + hb.total + ' hoy' : 'Hábitos: elige los tuyos');
    /* acciones de un toque */
    const fr = franja(ah), hecha = (sh.comidas || []).some(c => c.franja === fr && sh.dia === LiosDia.iso(ah));
    $('#t-comida').textContent = fr; $('#r-comida-i').setAttribute('href', '#i-' + LiosDia.ICONO[fr]); $('#r-plato').classList.toggle('on', hecha); $('#r-comida').classList.toggle('on', hecha);
    $('#r-comida').setAttribute('aria-label', hecha ? fr + ' apuntada; abre salud' : 'Apuntar ' + fr + ', ración normal');
    /* salud: sueño de esta noche en LED */
    const sm = sh.sueno && sh.sueno.noche === LiosDia.iso(ah) && sh.sueno.horas != null ? Math.round(sh.sueno.horas * 60) : null, su = sm == null ? 'sueño' : Math.floor(sm / 60) + ' h ' + String(sm % 60).padStart(2, '0');
    LiosLed.pon($('#t-sueno'), sm == null ? '-:--' : cuenta(sm), sm == null ? null : 'h',  sm == null ? 'sin apuntar' : su); $('#t-sueno-s').textContent = sm == null ? 'sin apuntar' : 'esta noche';
    $('#r-sueno').setAttribute('aria-label', sm == null ? 'Apuntar el sueño en salud' : 'Dormiste ' + su + '; abre salud');
    /* kingdom: cuántas cosas en marcha (la última vista que subió el PC) */
    const k = LiosDia.kingdom(H.kin, ah), n = k ? k.ahora.length : 0;
    LiosLed.pon($('#k-n'), k ? String(n).padStart(2, '0') : '--', null, k ? n + ' en marcha' : 'sin datos'); $('#k-giro').classList.toggle('para', !n);
    $('#k-txt').textContent = !k ? 'sin datos del PC' : k.esperan.length ? k.esperan.length + (k.esperan.length === 1 ? ' te espera' : ' te esperan') : n ? 'trabajando' : 'todo terminado';
    if (window.LiosCuerpo) LiosCuerpo.ui(document).tarjeta($('#cu-hoy'), H.g ? LiosCuerpo.listo(H.g, ah) : null);   // «¿cómo estás hoy?» del reloj
    pintaRecs(ah, hechos); ponCara(H.kaiF, sh); guardaSueno(sh);
    dispatchEvent(new Event('lios-hoy'))   // agenda y «mi semana» se repintan con los mismos datos
  }
  const cuenta = m => { m = Math.max(0, Math.round(m)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') };
  function semanaDe(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7) }
  /* hábitos de hoy, de lo que guarda la sección hábitos en el móvil (lios-habitos) */
  function habitosHoy(d) { const hb = leeLS('lios-habitos') || {}, l = Array.isArray(hb.lista) ? hb.lista : [], hoy = (hb.hechos || {})[LiosDia.iso(d)] || []; return { total: l.length, n: l.filter(x => hoy.includes(x.id)).length } }
  /* sueño de cada noche, solo en este móvil (lios-sueno-7, 8 días como mucho), para la fila de sueño de «mi semana» */
  function guardaSueno(sh) {
    if (!sh.sueno || sh.sueno.horas == null || !sh.sueno.noche) return; const s = leeLS('lios-sueno-7') || {};
    if (s[sh.sueno.noche] === +sh.sueno.horas) return; s[sh.sueno.noche] = +sh.sueno.horas; ponLS('lios-sueno-7', Object.fromEntries(Object.entries(s).sort().slice(-8)))
  }
  /* aro de 24 trazos alrededor de la cara de Kai: encendidos = lo hecho */
  function pintaAro(svg, p) {
    if (svg.childNodes.length !== 24) { svg.textContent = ''; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2 - Math.PI / 2, l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', (37 + Math.cos(a) * 31).toFixed(2)); l.setAttribute('y1', (37 + Math.sin(a) * 31).toFixed(2)); l.setAttribute('x2', (37 + Math.cos(a) * 36).toFixed(2)); l.setAttribute('y2', (37 + Math.sin(a) * 36).toFixed(2)); svg.append(l) } }
    [...svg.childNodes].forEach((l, i) => l.classList.toggle('on', i < Math.round(p * 24)))
  }
  /* pista de 24 h en 48 medias horas (v3): cada canal en su color; relleno = hecho, contorno = programado; el cabezal blanco = ahora.
     Sueño (cian) antes de despertar y después de acostarse; las marcas del día (dia.js) en su media hora. Posición por CSSOM (CSP). */
  const COL = { rec: 'c-age', cal: 'c-age', comida: 'c-sal', entreno: 'c-kai', gym: 'c-kai', hito: 'c-hoy' };
  function pintaPista(r, ms, h, sh, ah) {
    const caja = $('#arco-base'), cel = [], durmio = sh.sueno && sh.sueno.noche === LiosDia.iso(ah) && sh.sueno.horas != null;
    for (let i = 0; i < 48; i++) { const t = i / 2 + .25; cel.push(t < r.de ? 'c-sal ' + (durmio || h > r.de ? 'c' : 'f') : t > r.a ? 'c-sal f' : '') }
    ms.forEach(m => { const i = Math.min(47, Math.max(0, Math.floor(m.h * 2))); cel[i] = COL[m.k] + (m.pend ? ' f' : ' c') });
    if (caja.children.length !== 48) { caja.textContent = ''; for (let i = 0; i < 48; i++) caja.append(el('span')) }
    [...caja.children].forEach((s, i) => { if (s.className !== cel[i]) s.className = cel[i] });
    $('#arco-hecho').style.setProperty('left', (h / 24 * 100).toFixed(2) + '%')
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
      b.onclick = () => alternaRec(x, b);
      const li = el('li'); li.append(b); ul.append(li)
    })
  }
  /* marcar o desmarcar un recordatorio de hoy (HOY y la línea de «día») */
  async function alternaRec(x, b) {
    if (b.getAttribute('aria-busy') === 'true') return; b.setAttribute('aria-busy', 'true');
    try { if (x.hecho) await LiosNube.desmarcar(x.id, new Date()); else { await LiosNube.marcar(x, new Date()); if (navigator.vibrate) navigator.vibrate(20) } await carga() }
    catch (e) { b.removeAttribute('aria-busy'); aviso('sin red: no se ha podido marcar') }
  }
  /* acciones de un toque */
  $('#r-apuntar').onclick = () => abre('#h-apunta');
  $('#b-empezar').onclick = () => { if (window.LiosKaiVista) window.LiosKaiVista('entreno'); else window.LiosKaiPide = 'entreno'; ve('kai') };   // el play abre el entreno de hoy (#1935)
  $('#r-semana').onclick = () => { ve('kai'); setTimeout(() => { const s = $('#p-kai .secu'); if (s) $('#p-kai').scrollTo({ top: s.offsetTop - 64, behavior: QUIETO ? 'auto' : 'smooth' }) }, QUIETO ? 60 : 420) };   // «mi semana»: el secuenciador de Kai
  /* giratorio del Kingdom: 12 trazos que se apagan en ola (CSS); quieto si no hay nada en marcha */
  (g => { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', (14 + Math.cos(a) * 6).toFixed(2)); l.setAttribute('y1', (14 + Math.sin(a) * 6).toFixed(2)); l.setAttribute('x2', (14 + Math.cos(a) * 12).toFixed(2)); l.setAttribute('y2', (14 + Math.sin(a) * 12).toFixed(2)); l.style.setProperty('--i', i); g.append(l) } })($('#k-giro'));
  /* lo que leen las secciones hábitos y agenda (cargadas bajo demanda) y la fila de «mi semana»: los mismos datos de HOY, sin pedir otra vez */
  window.LiosApp = {
    apunta: () => abre('#h-apunta'),
    ve: id => ve(id),
    alCambiar: f => addEventListener('lios-hoy', f),
    aviso: txt => aviso(txt),
    hoy: () => ({ ms: H.ms, r: H.r, ahora: new Date(), sig: H.ms.length ? LiosDia.siguiente(H.ms, LiosDia.horas(new Date())) : null }),
    /* lo de un día: hoy, las marcas de HOY; otro día, los recordatorios que caen ese día (con su repetición) y el entreno de su rutina */
    dia(d) {
      const hoy = new Date(); if (LiosDia.iso(d) === LiosDia.iso(hoy)) return H.ms.map(m => ({ h: m.h, t: m.t, k: m.k, ic: m.ic, pend: m.pend }));
      const l = [], ini = new Date(d.getFullYear(), d.getMonth(), d.getDate()), fin = new Date(ini.getTime() + 864e5);
      H.recs.forEach(r => { let p = new Date(r.proxima_at); if (isNaN(p)) return; for (let n = 0; n < 400 && p < ini && r.repeticion !== 'ninguna'; n++) { const s = LiosDia.siguienteVez(p, r.repeticion, p, r.dias); if (!s) break; p = new Date(s) } if (p >= ini && p < fin) l.push({ h: LiosDia.horas(p), t: String(r.texto), k: 'rec', ic: 'campana', pend: true }) });
      const e = LiosDia.entreno({ rutinas: H.ent.rutinas, items: H.ent.items, sesiones: [], kaiRutina: null, ahora: new Date(ini.getTime() + 6 * 36e5), horario: H.hor });
      if (e && !e.descanso && e.nombre) l.push({ h: e.hora == null ? 12 : e.hora, t: e.correr ? 'correr' : 'entreno · ' + String(e.nombre).toLowerCase(), k: 'entreno', ic: e.correr ? 'correr' : 'pesa', pend: true, sinHora: e.hora == null });
      return l.sort((a, b) => a.h - b.h)
    },
    sueno: () => leeLS('lios-sueno-7') || {},
    garmin: () => H.g,
    ent: () => H.ent,   // calendario de «día» (17/12): rutinas, ejercicios y sesiones
    /* página «día» (17/12): rango de hoy, recordatorios de hoy marcables, el entreno, la rutina y las horas de levantarse y dormir */
    rango: d => LiosDia.rango(d || new Date(), saludHoy().sueno, H.hor),
    recsHoy: () => LiosDia.recsHoy(H.recs, LiosNube.hechos(new Date()), new Date()),
    alternaRec: (x, b) => alternaRec(x, b),
    entreno: () => LiosDia.entreno({ rutinas: H.ent.rutinas, items: H.ent.items, sesiones: H.ent.sesiones, kaiRutina: H.kaiRutina, ahora: new Date(), horario: H.hor }),
    horario: () => H.hor,
    rutina: () => H.bloques,
    guardaRutina: (l, leg) => subeRutina(l, leg),
    guardaHora: (tipo, campo, v) => guardaHora(tipo, campo, v),
    abreHoja: id => abre(id),
    cierraHoja: () => cierra()
  };
  /* la rutina en bloques: siempre al móvil (lios-bloques) y, con red, a lios.horario (fila laborable, con los campos de siempre que salen de los bloques).
     Sin red o sin sesión queda pendiente (lios-bloques-pend) y sube en la siguiente carga. Devuelve 'nube' | 'movil'. */
  async function subeRutina(l, leg) {
    H.bloques = l; ponLS('lios-bloques', l); ponLS('lios-bloques-pend', true);
    if (leg) { H.hor.laborable = Object.assign({}, H.hor.laborable, leg); pintaHoy() }
    try { const ok = await LiosNube.guardaHorario('laborable', H.hor.laborable, l); ponLS('lios-bloques-pend', !ok); return ok ? 'nube' : 'movil' }   // sin la columna, se reintenta en cada carga
    catch (e) { return 'movil' }
  }
  /* una hora suelta de lios.horario (despertar o dormir), desde ajustes y desde el editor de la rutina; necesita red */
  async function guardaHora(tipo, campo, v) {
    const nuevo = Object.assign({}, H.hor[tipo], { [campo]: v });
    await LiosNube.guardaHorario(tipo, nuevo); H.hor[tipo] = nuevo; pintaHoy()
  }
  $('#r-comida').onclick = async () => {
    const ah = new Date(), fr = franja(ah), sh = saludHoy();
    if (!srv || sh.comidas.some(c => c.franja === fr)) return ve('salud');
    try { await srv.apuntaComida(fr, 2, null); bota($('#r-comida')); aviso(fr + ' apuntada · ración normal'); if (navigator.vibrate) navigator.vibrate(20) } catch (e) { aviso('no se ha guardado la comida') }
  };
  /* 17/12: la tecla del agua pasa a «días»: el calendario de la página «día» */
  $('#r-dias').onclick = () => { ve('dia'); setTimeout(() => { const c = $('#p-dia .dj-cal'); if (c) $('#p-dia').scrollTo({ top: c.offsetTop - 120, behavior: QUIETO ? 'auto' : 'smooth' }) }, QUIETO ? 60 : 420) };

  /* ── hojas que suben (17/12: se vuelve atrás de todas las maneras) ──
        · arrastrando hacia abajo, desde el tirador o desde cualquier sitio si lo de dentro está arriba del todo (hojas.js);
        · con su ✕ arriba a la derecha (a los diálogos de las secciones que no traen uno se lo pone app.js);
        · con el atrás del móvil o de Chrome: cada hoja, diálogo de sección, subpantalla (cabecera con «Volver») y pestaña que no sea
          HOY tiene su entrada en el historial y popstate cierra la de arriba (hojas.js); y con Escape en el ordenador.
        Lo abierto se lee del DOM: así entran también las capas de Kai, hábitos y el chat sin tocar sus ficheros. Un diálogo se cierra
        con su velo, su botón «Cerrar…/Volver…» o [data-cierra], o con un Escape suyo. Una subpantalla marca su botón con [data-atras]. */
  let hoja = null;
  const DLG = '[role=dialog]', CIERRA = '[data-cierra],button[aria-label^="Cerrar"]:not(.hoja-x),button[aria-label^="Volver"]:not(.hoja-x)';
  function abre(id) { if (hoja) cierra(true); hoja = $(id); hoja.inert = false; hoja.classList.add('si'); $('#velo').classList.add('si'); app.classList.add('fuera'); revisa(); if (id === '#h-apunta') { modo = 'auto'; pintaVa(); setTimeout(() => t.focus({ preventScroll: true }), QUIETO ? 0 : 80) } }
  function cierra(sigue) { if (!hoja) return; hoja.classList.remove('si'); hoja.inert = true; hoja = null; $('#velo').classList.remove('si'); app.classList.remove('fuera'); if (location.hash === '#apunta') ruta('hoy'); if (sigue !== true) revisa() }
  $('#velo').onclick = () => cierra();
  const subpantalla = p => p && p.querySelector('[data-atras],.ent-cab>button[aria-label="Volver"]');
  const visible = d => d.isConnected && !d.inert && !d.closest('[hidden],[inert]');
  const claveDlg = d => 'd:' + (d.getAttribute('aria-label') || d.getAttribute('aria-labelledby') || d.className);
  /* el velo de su capa, su botón de cerrar o, si no, un Escape suyo */
  let sintetico = false;
  function cierraDlg(d) {
    if (d.classList.contains('hojaf')) return cierra();
    const p = d.parentElement, v = p && p !== app && p !== document.body ? [...p.children].find(x => x.tagName === 'BUTTON' && /velo/.test(x.className)) : null, b = v || d.querySelector(CIERRA);
    if (b) return b.click();
    sintetico = true; try { d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) } finally { sintetico = false }
  }
  const buscaDlg = k => $$(DLG).find(d => !d.classList.contains('hojaf') && visible(d) && claveDlg(d) === k);
  /* lo abierto ahora, de abajo arriba: pestaña fuera de HOY, subpantalla de la página, hoja de app.js y diálogos de las secciones */
  function abiertas() {
    const l = [];
    if (act > 0) l.push({ k: 'pag', cerrar: () => ve('hoy') });
    if (subpantalla(P[act])) l.push({ k: 'sub:' + act, cerrar: () => { const b = subpantalla(P[act]); if (b) b.click() } });
    if (hoja) l.push({ k: '#' + hoja.id, cerrar: () => cierra() });
    $$(DLG).forEach(d => { if (d.classList.contains('hojaf') || !visible(d)) return; const k = claveDlg(d); l.push({ k, cerrar: () => { const x = buscaDlg(k); if (x) cierraDlg(x) } }) });
    return l;
  }
  const PILA = LiosHojas.pila(window, { lee: abiertas });
  function revisa() { PILA.revisa() }
  /* ✕ visible: las hojas de app.js lo llevan siempre; a un diálogo de sección sin botón de cerrar se le pone uno */
  const cruz = f => { const b = el('button', 'hoja-x'); b.type = 'button'; b.setAttribute('aria-label', 'Cerrar'); b.append(icono('x')); b.onclick = f; return b };
  $$('.hojaf').forEach(h => h.prepend(cruz(() => cierra())));
  function ponCruces() {
    $$(DLG).forEach(d => {
      if (d.classList.contains('hojaf') || !visible(d) || d.querySelector(CIERRA + ',.hoja-x') || (d.classList.contains('kc') && !d.classList.contains('hoja'))) return;
      if (getComputedStyle(d).position === 'static') d.style.position = 'relative';
      d.prepend(cruz(() => cierraDlg(d)));
    });
  }
  new MutationObserver(() => { ponCruces(); revisa() }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert', 'hidden'] });
  /* Escape (ordenador): cierra lo de arriba si es una hoja o un diálogo; va antes que los Escape de cada sección para no cerrar dos */
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || sintetico) return;
    const c = PILA.cima(); if (!c || (c.k[0] !== '#' && c.k.slice(0, 2) !== 'd:')) return;
    e.preventDefault(); e.stopPropagation(); c.cerrar()
  }, true);
  /* arrastrar hacia abajo para cerrar: hojas de app.js y diálogos de secciones (menos el chat a pantalla entera) */
  LiosHojas.arrastre(document, {
    hoja: n => { const d = n.closest(DLG); return d && visible(d) && !(d.classList.contains('kc') && !d.classList.contains('hoja')) ? d : null },
    cerrar: d => cierraDlg(d),
    quieto: () => QUIETO
  });
  /* enlaces internos (#dia, #salud…): sin entrada nueva en el historial; la pestaña ya pone la suya y el atrás vuelve a HOY */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const h = a.getAttribute('href').slice(1); if (!h) return;
    e.preventDefault(); if (h === 'apunta') { if (act !== 0) ve('hoy'); abre('#h-apunta') } else ve(h)
  });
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
      ul.append(fila('li', 'c-age', r.repeticion === 'ninguna' ? 'campana' : 'vuelta', String(r.texto).toLowerCase(), new Date(r.proxima_at).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/[.,]/g, '').replace(/\s+/g, ' ').toLowerCase() + ' · ' + (LiosDia.diasTxt(r.dias) || LiosDia.REP[r.repeticion] || 'una vez'), q))
    }
    const b = $('#recAvisos'); b.hidden = !LiosNube.pushPosible() || await LiosNube.avisosActivos().catch(() => false)
  }
  $('#recAvisos').onclick = async () => {
    const er = $('#err'); er.textContent = '';
    try { await LiosNube.activarAvisos(); pintaRecLista() }
    catch (x) { er.textContent = x && x.message === 'permiso' ? 'Sin permiso de notificaciones: no podré avisarte.' : 'No se pudieron activar los avisos en este móvil (' + String((x && (x.name || x.code)) || 'error') + ': ' + String((x && x.message) || '').slice(0, 80) + ').' }
  };

  /* ── ajustes (17/12): la tecla redonda de HOY. Una hoja ordenada en grupos: cuenta (correo, datos por subir y salir), reloj (Garmin, garmin.js),
        avisos y sueño (notificaciones en este móvil, horas de acostarse y levantarse = silencio de noche, aviso de serie «sal al gimnasio»),
        tu día (abre el editor de la rutina en la página «día») y acerca de. El horario de antes (#1914) se edita ahora en «día». ── */
  const grupo = (id, canal, titulo) => { const g = $(id), p = el('div', 'aj-placa'), t = el('p', 'aj-tit'); g.textContent = ''; t.append(el('i', 'pip ' + canal), el('span', 'mono', titulo)); g.append(t, p); return p };
  function ajFila(ic, ti, su, ctl, cls) {
    const f = el('div', 'aj-fila' + (cls ? ' ' + cls : '')), c = el('span', 'aj-ic'), x = el('div', 'aj-tx');
    if (typeof ic === 'string') c.append(icono(ic)); else c.append(ic);
    x.append(el('b', null, ti)); if (su) x.append(typeof su === 'string' ? el('span', 's', su) : su); f.append(c, x); if (ctl) f.append(ctl); return f
  }
  const ajBoton = (txt, cls, fn) => { const b = el('button', 'aj-b' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; b.onclick = fn; return b };
  function ajHora(tipo, campo, etiqueta) {
    const l = el('label', 'aj-hora'), i = el('input', 'campo hora'); i.type = 'time'; i.step = 300; i.required = true; i.value = LiosDia.aTexto(H.hor[tipo][campo]);
    i.setAttribute('aria-label', etiqueta + (tipo === 'finde' ? ' el fin de semana' : ' entre semana'));
    i.onchange = async () => {
      const v = LiosDia.aHoras(i.value); if (v == null) { i.value = LiosDia.aTexto(H.hor[tipo][campo]); niega(i); return }
      try { await guardaHora(tipo, campo, v); aviso('guardado'); pintaAvisos() } catch (e) { i.value = LiosDia.aTexto(H.hor[tipo][campo]); aviso('sin red: no se ha guardado') }
    };
    l.append(el('span', 'mono', etiqueta), i); return l
  }
  let salirSeguro = false;
  async function pintaCuenta() {
    const p = grupo('#aj-cuenta', 'c-hoy', 'cuenta'), co = await LiosNube.correo().catch(() => ''), n = (await LiosCola.todos().catch(() => [])).length;
    const ini = el('span', 'aj-ini', (co || 'l').slice(0, 1).toUpperCase());
    const sal = ajBoton(salirSeguro ? '¿seguro? toca otra vez' : 'salir', 'peligro', async () => {
      if (!salirSeguro) { salirSeguro = true; pintaCuenta(); setTimeout(() => { salirSeguro = false; if (hoja === $('#h-ajustes')) pintaCuenta() }, 4000); return }
      try { await LiosNube.salir(); cierra(); aviso('sesión cerrada') } catch (e) { aviso('no se pudo cerrar la sesión') }
    });
    p.append(ajFila(ini, co || 'sin sesión', co ? 'sesión guardada en este móvil' : 'entra con tu correo', co ? sal : null, 'cuenta'),
      ajFila('vuelta', 'tus datos', n ? n + (n === 1 ? ' apunte espera' : ' apuntes esperan') + (navigator.onLine ? ' para subir' : ' a tener red') : 'todo subido · lo «solo yo», cifrado'))
  }
  async function pintaAvisos() {
    const p = grupo('#aj-avisos', 'c-age', 'avisos y sueño'), ok = await Promise.race([LiosNube.avisosActivos().catch(() => false), new Promise(r => setTimeout(() => r(false), 1500))]), puede = LiosNube.pushPosible();
    const est = ok ? el('span', 'aj-on', 'activados') : puede ? ajBoton('activar', 'sec', async e => {
      const b = e.currentTarget; b.disabled = true;
      try { await LiosNube.activarAvisos(); aviso('avisos activados'); pintaAvisos() } catch (x) { b.disabled = false; aviso(x && x.message === 'permiso' ? 'sin permiso de notificaciones' : 'no se pudieron activar') }
    }) : null;
    p.append(ajFila('campana', 'avisos en este móvil', ok ? 'te llegan los recordatorios aunque la app esté cerrada' : puede ? 'sin activar: los recordatorios no te sonarán' : 'este navegador no deja avisar', est));
    const L = H.hor.laborable, F = H.hor.finde, s = el('span', 's');
    s.append('No te aviso de ', el('b', null, hhmm(L.dormir) + ' a ' + hhmm(L.despertar)), ' entre semana ni de ', el('b', null, hhmm(F.dormir) + ' a ' + hhmm(F.despertar)), ' el finde, salvo lo que pongas tú a esa hora.');
    p.append(ajFila('luna', 'silencio de noche', s, null, 'larga'));
    for (const [tipo, txt] of [['laborable', 'entre semana'], ['finde', 'fin de semana']]) {
      const f = el('div', 'aj-horas'); f.append(el('span', 'aj-dia mono', txt), ajHora(tipo, 'dormir', 'me acuesto'), ajHora(tipo, 'despertar', 'me levanto')); p.append(f)
    }
    const gym = H.recs.filter(r => /^sal al gimnasio$/i.test(String(r.texto).trim()))[0];
    if (gym) {
      const q = ajBoton('quitar', 'txt', async () => { try { await LiosNube.quitarRecordatorio(gym.id); aviso('aviso quitado'); carga() } catch (e) { aviso('sin red: no se ha quitado') } });
      q.setAttribute('aria-label', 'Quitar el aviso sal al gimnasio');
      p.append(ajFila('pesa', 'aviso «sal al gimnasio»', hhmm(LiosDia.horas(new Date(gym.proxima_at))) + ' · ' + (LiosDia.diasTxt(gym.dias) || LiosDia.REP[gym.repeticion]), q, 'c-kai'))
    }
  }
  function pintaRutinaAj() {
    const p = grupo('#aj-rutina', 'c-age', 'tu día'), b = el('button', 'aj-fila toca'), c = el('span', 'aj-ic'), x = el('div', 'aj-tx'), n = Array.isArray(H.bloques) ? H.bloques.length : null;
    b.type = 'button'; c.append(icono('dia')); x.append(el('b', null, 'tu rutina'), el('span', 's', n == null ? 'la de serie: trabajo, comida, gimnasio y cena' : n + (n === 1 ? ' bloque' : ' bloques') + ' · cambia nombres, horas y días'));
    b.append(c, x, icono('chev')); b.onclick = () => { cierra(); ve('dia'); setTimeout(() => window.LiosDiaEditor && window.LiosDiaEditor(), QUIETO ? 0 : 380) }; p.append(b)
  }
  async function pintaAcerca() {
    const p = grupo('#aj-acerca', 'c-kin', 'acerca de'), v = await caches.keys().then(k => (k.filter(x => /^lios-v\d+$/.test(x)).sort().pop() || '').replace('lios-', '')).catch(() => '');
    const cab = el('div', 'aj-marca'), lo = el('span', 'logo3'); LiosLed.matrizEn(lo, 'LiOS', 'lios'); cab.append(lo, el('span', 'dymo', 'LIO2K™'), el('span', 'mono', (v || 'v—') + ' · pwa'));
    p.append(cab, el('p', 'aj-txt', 'Tu día, Kai y el Kingdom en el móvil, sin depender del PC. Lo «solo yo» va cifrado y la frase nunca sale de aquí.'),
      el('p', 'aj-lic mono', 'Archivo y Anybody (OFL) · iconos Lucide (ISC) · supabase-js (MIT) · ejercicios de catálogos libres'))
  }
  /* sonidos (17/12, sonido.js): encendidos o no y volumen; suenan encima de tu música (Web Audio no pausa Spotify) */
  function pintaSonido() {
    const p = grupo('#aj-sonido', 'c-kai', 'sonidos'), S = window.LiosSonido; if (!S) return;
    const c = S.config(), sw = el('button', 'aj-sw'), vol = el('input', 'aj-vol'), prueba = ajBoton('probar', 'txt', () => S.toca('descanso'));
    sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(c.on)); sw.setAttribute('aria-label', 'Sonidos'); sw.append(el('i'));
    sw.onclick = () => { const n = S.ajusta({ on: !S.config().on }); sw.setAttribute('aria-checked', String(n.on)); vol.disabled = prueba.disabled = !n.on; if (n.on) S.toca('serie') };
    vol.type = 'range'; vol.min = 0; vol.max = 100; vol.step = 5; vol.value = Math.round(c.vol * 100); vol.disabled = prueba.disabled = !c.on; vol.setAttribute('aria-label', 'Volumen de los sonidos');
    vol.oninput = () => S.ajusta({ vol: vol.value / 100 }); vol.onchange = () => S.toca('serie');
    p.append(ajFila('campana', 'sonidos', 'toques, serie hecha, fin del descanso y hábitos · suenan encima de tu música', sw),
      ajFila('altavoz', 'volumen', vol, prueba))
  }
  /* app de Android (17/12, nativo.js): solo dentro de la app (window.LiosNativo); versión, permisos y si hay que actualizarla */
  function pintaAndroid() {
    const g = $('#aj-android'), I = window.LiosNativoWeb && LiosNativoWeb.info(); if (!g) return;
    if (!I) {   // en Chrome del móvil: pasar la sesión a la app (el enlace del correo no se puede abrir dentro de la app)
      g.textContent = ''; if (!/Android/i.test(navigator.userAgent)) return;
      const p = grupo('#aj-android', 'c-kin', 'app de android'), b = ajBoton('copiar llave', 'sec', async () => {
        const k = await LiosNube.llave(); if (!k) return; await navigator.clipboard.writeText(k).catch(() => {}); b.textContent = 'copiada';
      });
      p.append(ajFila('candado', 'entrar en la app', 'copia la llave, abre la app de LiOS y pégala en la casilla de abajo. Aquí, en Chrome, se cerrará la sesión.', b));
      return
    }
    const p = grupo('#aj-android', 'c-kin', 'app de android'), v = I.version || {}, q = I.permisos || {};
    const NOM = { avisos: 'avisos', uso: 'tiempo de uso', bloqueo: 'bloqueo', bateria: 'batería', alarmas: 'alarmas' };
    const faltan = Object.keys(NOM).filter(k => q[k] === false).map(k => NOM[k]);
    p.append(ajFila('escudo', 'versión ' + (v.nombre || '?'), I.desfasada ? 'la app está desfasada: pide a Loi la nueva' : 'al día · lo de dentro se actualiza solo', I.desfasada ? el('span', 'aj-off', 'desfasada') : el('span', 'aj-on', 'al día')),
      ajFila('candado', 'permisos', faltan.length ? 'faltan: ' + faltan.join(', ') : 'todos dados', ajBoton(faltan.length ? 'darlos' : 'ver', faltan.length ? 'sec' : 'txt', () => I.abrePermisos())))
  }
  function pintaAjustes() { if (hoja !== $('#h-ajustes')) return; pintaCuenta(); pintaAvisos(); pintaSonido(); pintaAndroid(); pintaRutinaAj(); pintaAcerca() }
  window.addEventListener('lios-nativo-vuelve', () => { if (hoja === $('#h-ajustes')) pintaAndroid() });   // vuelve de dar permisos
  $('#b-ajustes').onclick = () => { abre('#h-ajustes'); pintaAjustes(); if (window.LiosGarmin) LiosGarmin.pinta($('#garmin-caja')) };

  /* ── kingdom v23 (#2208): SALA DE CONTROL, como la simulación que le gustó al dueño (IDEA_17/v3/arte/kingdom/ui/sala.html), en tres vistas
     con sub-pestañas: sala (Loi director, contadores LED, te espera y tablero de salidas), equipo (rack: un módulo por rol con piloto, Dymo y LED)
     y calidad (nota del Crítico frente al listón con sello QC, entregas y frenos). Lee lios.kingdom_vista vía LiosDia.kingdom; solo lectura:
     nada manda órdenes. Con la vista vieja (>15 min) o vacía lo dice («el PC no ha subido nada desde las 14:02»). Decisiones: diseno/KINGDOM_SALA.md ── */
  const tit3 = (txt, dato) => { const t = el('div', 'tit3'); t.append(el('i', 'pip'), el('span', 'mono', txt)); if (dato != null) t.append(typeof dato === 'string' ? el('span', 'mono d', dato) : dato); return t };
  const ledEl = (cls, v, et) => LiosLed.pon(el('span', 'led ' + cls), v, null, et);
  const dos = n => String(Math.max(0, Math.min(99, n | 0))).padStart(2, '0');
  const mtx = (t, et) => { const s = el('span', 'kmtx'); LiosLed.matrizEn(s, t, et); s.setAttribute('role', 'img'); return s };
  const kph = (izq, txt, der) => { const p = el('div', 'kph'); if (izq) p.append(izq); if (txt) p.append(el('span', 'mono', txt)); if (der) p.append(el('span', 'mono d', der)); return p };
  const dymo = t => el('span', 'dymo', t.toUpperCase());
  let kv = 'sala', kD = null;
  $$('.kseg [role=tab]').forEach(b => { b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true' || kv === b.dataset.kv) return; kv = b.dataset.kv; pintaKingdom(true) } });
  async function kingdom() {
    const v = await LiosNube.vista().catch(() => null);
    if (v) { H.kin = v; pintaHoy() }
    kD = LiosDia.kingdom(v, new Date()); pintaKingdom(false)
  }
  function pintaKingdom(anima) {
    const c = $('#k-cuerpo'), k = kD, km = $('#kinMeta');
    if (!k) kv = 'sala';
    $$('.kseg [role=tab]').forEach(b => { b.setAttribute('aria-selected', b.dataset.kv === kv); b.setAttribute('aria-disabled', !k && b.dataset.kv !== 'sala') });
    c.textContent = ''; c.className = 'k-cuerpo v-' + kv + (k && k.viejo ? ' viejo' : '');
    if (anima) { c.classList.add('entra'); setTimeout(() => c.classList.remove('entra'), 300) }
    km.textContent = ''; const b = el('b', k && !k.viejo ? 'vivo' : 'off'); b.append(el('i', 'pip' + (k && !k.viejo ? ' late' : ' off')), k && !k.viejo ? 'en directo' : 'sin señal');
    km.append(b, k && k.desde ? 'datos de ' + k.desde : 'sin datos del PC');
    if (!k) return vacio(c);
    if (k.viejo) { const a = el('div', 'k-aviso'); a.setAttribute('role', 'status'); a.append(el('i', 'pip off'), el('p', null, 'El PC no ha subido nada desde ' + (k.desde || 'hace rato') + '.'), el('span', 's', 'Lo de abajo es lo último que llegó: puede haber cambiado.')); c.append(a) }
    (kv === 'equipo' ? vEquipo : kv === 'calidad' ? vCalidad : kv === 'tareas' ? vTareas : vSala)(c, k);
  }
  function director(k) {
    const d = el('section', 'kpanel k-dir'), loi = el('img', 'loi'); loi.src = 'loi.svg'; loi.alt = 'Loi'; loi.width = 96; loi.height = 112;
    d.append(kph(el('i', 'pip' + (k && !k.viejo ? '' : ' off')), 'director'), loi, dymo('Loi')); return d
  }
  function vacio(c) {
    const a = el('div', 'k-arriba k-sin'), p = el('div', 'kpanel k-nada');
    p.append(el('p', 'dice', 'Sin señal del PC.'), el('p', 's', 'Todavía no ha llegado nada de tu equipo. Cuando el PC esté encendido y con red, verás aquí quién trabaja, la cola y lo hecho hoy.'));
    a.append(director(null), p); c.append(a);
    const fila = el('div', 'k-apagados'), tb = el('section', 'kpanel k-tablero fantasma'), ol = el('ol', 'tb');   // los contadores de la sala, apagados: se reconoce la sala sin inventar cifras
    ['trabajando', 'en cola', 'hechas hoy'].forEach(t => { const d = el('div', 'kpanel kstat'); d.append(el('span', 'mono', t), ledEl('apagado', '--', t + ': sin datos')); fila.append(d) });
    tb.append(kph(mtx('SALIDAS', 'salidas'), 'cola de tareas', 'sin datos'));   // esqueleto apagado del tablero (Crítico #2208 r1)
    for (let i = 0; i < 3; i++) { const li = el('li', 'sal'), t = el('span', 't'); li.setAttribute('aria-hidden', 'true'); t.append(el('i', 'barra-f'), el('i', 'barra-f corta')); li.append(el('b', 'hm', '--:--'), t, el('i', 'pip off')); ol.append(li) }
    tb.append(ol); c.append(fila, tb)
  }
  function vSala(c, k) {
    const a = el('div', 'k-arriba'), st = el('div', 'k-stats'), n = k.ahora.length;
    const stat = (txt, v, sub, rojo) => { const s = el('div', 'kpanel kstat'); s.append(el('span', 'mono', txt), el('span', 'sub', sub), ledEl(rojo && v ? 'rojo brilla' : '', dos(v), v + ' ' + txt)); return s };
    st.append(stat('trabajando', n, n ? (n === 1 ? 'un agente ahora' : 'agentes ahora') : 'nadie ahora', true),
      stat('en cola', k.cola, k.cola ? 'esperan turno' : 'cola vacía'),
      stat('hechas hoy', k.hechas, k.hecho.length && k.hecho[0].h ? 'la última, ' + k.hecho[0].h : k.hechas ? 'hoy' : 'aún ninguna'));
    a.append(director(k), st); c.append(a);
    if (k.esperan.length) {
      const b = el('div', 'kpanel espera'), ul = el('ul');
      b.append(kph(el('i', 'pip late'), 'te ' + (k.esperan.length === 1 ? 'espera' : 'esperan'), String(k.esperan.length)));
      k.esperan.forEach(x => { const f = el('button', 'kfila'), tt = el('span', 'tt'); f.type = 'button'; tt.append(el('b', null, x.t), el('span', 's', x.s)); f.append(tt, icono('chev')); f.onclick = () => abreInfo(x.t, x.d || x.s, null); const li = el('li'); li.append(f); ul.append(li) });
      b.append(ul); c.append(b)
    }
    const tb = el('section', 'kpanel k-tablero'), ol = el('ol', 'tb');
    tb.append(kph(mtx('SALIDAS', 'salidas'), 'cola de tareas'));
    const EST = { curso: 'en curso', cola: 'en cola', hecha: 'hecha' };
    k.salidas.forEach((x, i) => {
      const li = el('li', 'sal ' + x.e), t = el('span', 't'); li.style.setProperty('--i', i);
      t.append(el('b', 'tm', x.t), el('span', 'rol', [x.rol, EST[x.e]].filter(Boolean).join(' · ')));
      const p = el('i', 'pip' + (x.e === 'curso' ? ' late' : x.e === 'cola' ? ' off' : ' blanco'));
      li.append(el('b', 'hm', x.h || '--:--'), t, p); ol.append(li)
    });
    if (!k.salidas.length) ol.append(el('li', 'sal nada', 'Tablero vacío: no hay tareas en marcha ni en cola.'));
    tb.append(ol); c.append(tb);
    if (k.plan) c.append(planPanel(k.plan, k.gasto));
    else if (k.gasto) {
      const g = k.gasto, l = el('div', 'kpanel gasto'), ci = el('div', 'cifra'), pi = el('div', 'regla'), s = el('p', 's');
      ci.append(ledEl('brilla', String(Math.round(parseFloat(g.cifra))), g.cifra), el('span', 'mono', '$ ' + g.tope.replace(/\s*\$$/, '')));
      const on = Math.round(g.g / 5), hh = g.h == null ? -1 : Math.min(19, Math.floor(g.h / 5));
      for (let i = 0; i < 20; i++) pi.append(el('i', (i < on ? 'on' : '') + (i === hh ? ' hoy' : '')));
      s.append(el('b', null, g.fuerte), ' ' + g.frase); l.append(kph(el('i', 'pip'), 'gasto del Kingdom', g.pct), ci, pi, s); c.append(l)
    }
  }
  /* 17/12 («al kingdom le falta mucha info»): uso REAL del plan frente al tope del 90 % (lo apunta Loi con get_usage) y la vista TAREAS:
     qué hace cada rol ahora, desde cuándo y en qué proyecto; lo siguiente en la cola; las 5 últimas con su resultado; los proyectos activos */
  function planPanel(p, g) {
    const l = el('section', 'kpanel gasto k-plan'), ci = el('div', 'cifra'), rg = el('div', 'regla2'), fi = el('i'), mk = el('b');
    l.append(kph(el('i', 'pip' + (p.pasa ? ' late' : '')), 'uso del plan', p.de ? 'dato ' + p.de : 'semana'));
    ci.append(ledEl(p.pct == null ? 'apagado' : 'brilla' + (p.pasa ? ' rojo' : ''), p.pct == null ? '--' : String(Math.round(p.pct)), p.pct == null ? 'uso del plan: sin dato' : Math.round(p.pct) + ' por ciento'),
      el('span', 'mono', '% de ' + p.tope + ' %'));
    fi.style.setProperty('--p', (p.pct == null ? 0 : Math.min(100, p.pct)) + '%'); mk.style.setProperty('--p', p.tope + '%'); rg.append(fi, mk);
    const s = el('p', 's');
    if (p.pct == null) s.append(el('b', null, 'Sin dato.'), ' Loi aún no ha apuntado el uso real de esta semana.' + (g ? ' El Kingdom calcula ' + g.cifra + ' ' + g.tope + '.' : ''));
    else if (p.pasa) s.append(el('b', null, 'En el tope.'), ' El Kingdom se para hasta que se renueve; el 10 % que queda es tuyo.');
    else s.append(el('b', null, 'Quedan ' + String(p.queda).replace('.', ',') + ' puntos'), ' hasta el tope; el 10 % de arriba es tuyo.');
    l.append(ci, rg, s);
    if (p.reinicio) l.append(kph(null, 'se renueva', p.reinicio));
    if (p.hoy) { const h = el('p', 's hoy'); h.append(el('b', null, 'Hoy: '), p.hoy); l.append(h) }
    return l
  }
  function vTareas(c, k) {
    const d = k.detalle;
    if (!d) { const p = el('section', 'kpanel k-nada'); p.append(el('p', 'dice', 'Aún no llega el detalle.'), el('p', 's', 'Tu PC todavía no sube qué hace cada uno. Cuando lo haga, verás aquí cada tarea con su título, desde cuándo va y lo que salió de las últimas.')); c.append(p); return }
    const panel = (cls, pip, txt, der) => { const p = el('section', 'kpanel kdet ' + cls); p.append(kph(el('i', 'pip' + pip), txt, der)); return p };
    const fila = (rol, t, s, hm) => { const li = el('li'), tt = el('span', 't'); tt.append(el('b', null, t), el('span', 's', s)); if (hm != null) li.append(el('span', 'hm', hm || '--:--')); li.append(tt, dymo(rol)); return li };
    const a = panel('k-ya', d.curso.length ? ' late' : ' off', 'ahora mismo', d.curso.length ? d.curso.length + ' trabajando' : 'nadie'), ua = el('ul');
    d.curso.forEach(x => ua.append(fila(x.rol, x.t, [x.p, x.lleva ? 'lleva ' + x.lleva : ''].filter(Boolean).join(' · '), x.desde)));
    if (!d.curso.length) ua.append(el('li', 'nada', 'Nadie trabaja ahora.' + (d.cola.length ? ' Lo siguiente espera turno.' : '')));
    a.append(ua); c.append(a);
    const b = panel('k-sig', ' blanco', 'lo siguiente', d.cola.length ? 'en cola · ' + d.cola.length : 'cola vacía'), ub = el('ul');
    d.cola.forEach(x => ub.append(fila(x.rol, x.t, x.p, null)));
    if (!d.cola.length) ub.append(el('li', 'nada', 'No hay nada esperando turno.'));
    b.append(ub); c.append(b);
    const e = panel('k-ult', '', 'últimas terminadas', d.ultimas.length ? String(d.ultimas.length) : ''), ue = el('ul');
    d.ultimas.forEach(x => { const li = fila(x.rol, x.t, x.p, x.h); if (x.r) li.querySelector('.t').append(el('span', 'r', x.r)); ue.append(li) });
    if (!d.ultimas.length) ue.append(el('li', 'nada', 'Aún no hay tareas terminadas.'));
    e.append(ue); c.append(e);
    if (d.proyectos.length) {
      const pr = panel('k-proy', ' blanco', 'proyectos activos', String(d.proyectos.length)), up = el('ul');
      d.proyectos.forEach(x => {
        const li = el('li'), cab = el('div', 'pc');
        cab.append(el('b', null, x.p), el('span', 'mono est' + (x.alta ? ' alta' : ''), [x.alta ? 'prioridad alta' : '', x.estado].filter(Boolean).join(' · ')));
        li.append(cab);
        if (x.curso || x.cola) li.append(el('span', 'mono cu', [x.curso ? x.curso + ' en curso' : '', x.cola ? x.cola + ' en cola' : ''].filter(Boolean).join(' · ')));
        if (x.sig) li.append(el('p', 'sig', x.sig));
        up.append(li)
      });
      pr.append(up); c.append(pr)
    }
  }
  function vEquipo(c, k) {
    const r = el('section', 'kpanel rack'), ul = el('ul', 'mods');
    r.append(kph(mtx('EQUIPO', 'equipo'), null, k.equipoDe ? (k.equipoDe === 'hoy' ? 'hechas hoy' : k.equipoDe) : ''));
    /* Crítico #2208 r1: los activos dicen su tarea (o cuántas llevan); los de cola, cuántas esperan; el reposo va abajo, atenuado, bajo un solo rótulo */
    const activos = k.equipo.filter(m => m.curso || m.cola), reposo = k.equipo.filter(m => !m.curso && !m.cola);
    activos.concat(reposo).forEach((m, i) => {
      const li = el('li', 'mod' + (m.curso ? ' on' : m.cola ? '' : ' reposo')), nom = el('div', 'nom'), cnt = el('div', 'cnt');
      li.style.setProperty('--i', i);
      if (i === activos.length && reposo.length) ul.append(el('li', 'mods-sep mono', 'en reposo · ' + reposo.length));
      nom.append(dymo(m.rol)); if (m.curso || m.cola) nom.append(el('span', 's', m.curso ? (m.tarea && m.curso === 1 ? m.tarea : m.curso + ' en curso') + (m.cola ? ' · +' + m.cola : '') : m.cola + ' en cola'));
      cnt.append(ledEl(m.hechas ? '' : 'apagado', dos(m.hechas), m.hechas + (k.equipoDe === 'hoy' ? ' hechas hoy' : ' hechas')));   // el rótulo va una vez, en la cabecera del rack
      li.append(el('i', 'pip' + (m.curso ? ' late' : m.cola ? ' blanco' : ' off')), nom, cnt); ul.append(li)
    });
    if (!k.equipo.length) ul.append(el('li', 'mod nada', 'El PC aún no ha subido tareas con su rol.'));
    r.append(ul); c.append(r)
  }
  function vCalidad(c, k) {
    const q = k.calidad;
    if (!q) {
      /* un solo bloque: el aviso arriba y debajo el esqueleto apagado de lo que saldrá (Crítico #2208 r1) */
      const p = el('section', 'kpanel k-critico fantasma'), nota = el('div', 'nota'), rg = el('div', 'regla2'), ul = el('ul', 'fant');
      nota.append(ledEl('apagado', '-.-', 'nota: sin datos'));
      p.append(kph(mtx('CALIDAD', 'calidad'), 'control de calidad'), el('p', 'dice', 'Aún no llegan las notas del Crítico.'),
        el('p', 's', 'Tu PC todavía no las envía. Cuando lo haga, verás aquí cada entrega con su nota frente al listón, su sello y los frenos del día.'), nota, rg);
      for (let i = 0; i < 2; i++) { const li = el('li', 'ent'), t = el('span', 't'); li.setAttribute('aria-hidden', 'true'); t.append(el('i', 'barra-f'), el('i', 'barra-f corta')); li.append(el('span', 'hm', '--:--'), t); ul.append(li) }
      p.append(ul); c.append(p); return
    }
    const e0 = q.entregas.find(x => x.nota != null), cr = el('section', 'kpanel k-critico');
    cr.append(kph(el('i', 'pip'), 'crítico', e0 ? e0.h : ''));
    if (e0) {
      const nota = el('div', 'nota'), li = el('div', 'liston'), rg = el('div', 'regla2'), fi = el('i'), mk = el('b'), tt = el('div', 'tt');
      nota.append(ledEl('brilla' + (e0.ok === false ? ' rojo' : ''), e0.nota.toFixed(1), 'nota ' + String(e0.nota.toFixed(1)).replace('.', ',')));
      if (e0.liston) { li.append(el('span', 'mono', 'listón'), ledEl('', e0.liston.toFixed(1), 'listón ' + String(e0.liston.toFixed(1)).replace('.', ','))); mk.style.setProperty('--p', e0.liston * 10 + '%') } else mk.hidden = true;
      fi.style.setProperty('--p', Math.min(100, e0.nota * 10) + '%'); rg.append(fi, mk);
      tt.append(el('b', null, e0.t), el('span', 's', e0.rol));
      const sello = el('span', 'qc' + (e0.ok === false ? ' no' : '')); sello.append(el('small', null, 'QC'), el('b', null, e0.ok === false ? 'no pasa' : e0.ok ? 'passed' : 'sin listón'));
      nota.append(li); cr.append(nota, sello, rg, tt)
    } else cr.append(el('p', 's', 'Hoy aún no hay entregas con nota.'));
    c.append(cr);
    const resto = q.entregas.filter(x => x !== e0);
    if (resto.length) {
      const b = el('section', 'kpanel k-entregas'), ul = el('ul');
      b.append(kph(el('i', 'pip blanco'), 'otras entregas de hoy', resto.length + ' de ' + q.entregas.length));
      resto.forEach(x => { const li = el('li', 'ent'), t = el('span', 't'), s = el('span', 'qcm' + (x.ok === false ? ' no' : x.ok ? '' : ' sin')); t.append(el('b', null, x.t), el('span', 's', x.rol));
        s.append(x.ok === false ? 'no pasa' : x.ok ? 'QC' : 'sin nota'); li.append(el('span', 'hm', x.h), t, el('span', 'n', x.nota != null ? String(x.nota.toFixed(1)).replace('.', ',') : '–'), s); ul.append(li) });
      b.append(ul); c.append(b)
    }
    const f = el('section', 'kpanel k-frenos'), cab = el('div', 'fcab'), ol = el('ol');
    cab.append(ledEl(q.frenosHoy ? 'rojo brilla' : 'apagado', dos(q.frenosHoy), q.frenosHoy + ' frenos hoy'), el('span', 'mono', q.frenos.length && q.frenos[0].h ? 'hoy · el último, ' + q.frenos[0].h : 'hoy'));
    f.append(kph(mtx('FRENOS', 'frenos'), 'lo que se paró'), cab);
    q.frenos.forEach(x => { const li = el('li'); li.append(el('span', 'hm', x.h), el('b', null, x.tipo[0].toUpperCase() + x.tipo.slice(1)), el('span', 's', x.rol)); ol.append(li) });
    if (!q.frenos.length) ol.append(el('li', 'nada', q.frenosHoy ? 'Sin detalle de los frenos.' : 'Ningún freno hoy: nadie se ha saltado una regla.'));
    f.append(ol); c.append(f)
  }

  /* ── acceso: enlace mágico o código por correo; la sesión queda guardada en la PWA ── */
  let correo = '';
  async function arranca() {
    if (!LiosNube.listo) { $('#acceso').hidden = false; $('#formAcceso').hidden = true; $('#accesoTexto').textContent = 'Falta configurar la app (config.js).'; return }
    const entra = async () => { const s = await LiosNube.sesion(); $('#acceso').hidden = !!s; if (s) { await LiosNube.subir().catch(() => {}); estado(); carga(); if (act === TABS.indexOf('kingdom')) kingdom() } };
    LiosNube.alCambiar(() => { entra() }); await entra();
    $('#formAcceso').onsubmit = async e => {
      e.preventDefault(); correo = $('#correo').value.trim(); $('#accesoErr').textContent = '';
      try { await LiosNube.enlace(correo); $('#accesoTexto').textContent = 'Enlace enviado. Copia el enlace del correo (mantén pulsado el botón) y pégalo aquí, o pega la llave de Ajustes de LiOS en Chrome.'; $('#formCodigo').hidden = false }
      catch (x) { $('#accesoErr').textContent = /rate|second|segundo/i.test(x && x.message || '') ? 'Espera un minuto antes de pedir otro enlace.' : 'No se pudo mandar el enlace.'; $('#formCodigo').hidden = false }
    };
    $('#formCodigo').onsubmit = async e => { e.preventDefault(); $('#accesoErr').textContent = ''; try { await LiosNube.codigo(correo, $('#codigo').value.trim()) } catch (x) { $('#accesoErr').textContent = 'Código no válido o caducado.' } }
  }

  inicia();
  if ('serviceWorker' in navigator) {
    // versión nueva sin cerrar la app dos veces (17/12, app Android): mira al volver a la app y recarga cuando no estás mirando
    const habia = !!navigator.serviceWorker.controller; let nueva = false;
    navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}) })).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!habia || nueva) return; nueva = true; if (document.hidden || !$('#acceso').hidden) location.reload(); else document.addEventListener('visibilitychange', () => { if (document.hidden) location.reload() }, { once: true }) });
  }
})();

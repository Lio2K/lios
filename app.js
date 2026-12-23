(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], raiz = document.documentElement, app = $('#app'), t = $('#t'), Q = new URLSearchParams(location.search);
  const QUIETO = Q.has('quieto') || matchMedia('(prefers-reduced-motion:reduce)').matches; if (QUIETO) raiz.classList.add('quieto');
  const TABS = ['hoy', 'kai', 'dia', 'kingdom', 'dinero'], P = TABS.map(x => $('#p-' + x)).concat($('#p-extra')), EXTRA = TABS.length;
  const BARRA = ['hoy', 'kai', 'salud', 'dinero', 'kingdom'];
  const SEC = { kai: 'entrenador', dia: 'midia' }, ALIAS = { entrenador: 'kai', habitos: 'dia', agenda: 'dia', calendario: 'dia', rutina: 'dia', midia: 'dia' };
  const NOMBRE = { hoy: 'hoy', kai: 'kai', dia: 'día', kingdom: 'kingdom', dinero: 'dinero' };
  const hhmm = LiosDia.hhmm, hm = LiosDia.hm, destino = LiosTexto.destino;
  const icono = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + n); s.append(u); return s };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e };
  function fila(tag, ch, ic, ti, su, d) { const f = el(tag, 'fila'), c = el('span', 'ch ' + ch), x = el('div'); c.append(icono(ic)); x.append(el('p', 't', ti), el('p', 's', su)); f.append(c, x); if (d != null) f.append(typeof d === 'string' ? el('span', 'd', d) : d); return f }
  const niega = e => { e.classList.remove('niega'); void e.offsetWidth; e.classList.add('niega') };
  const bota = e => { if (QUIETO) return; e.classList.remove('sube'); void e.offsetWidth; e.classList.add('sube') };
  let tAviso; function aviso(txt) { const a = $('#aviso'); a.textContent = txt; a.classList.add('si'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('si'), 2600) }
  function alInstante(pinta, guarda, deshaz, fallo) {
    try { pinta() } catch (e) {}
    return Promise.resolve().then(guarda).then(r => { if (r === false) throw new Error('no guardado'); return r }).catch(e => {
      try { if (deshaz) deshaz(e) } catch (x) {} aviso(fallo || 'no se ha guardado · lo he deshecho'); if (navigator.vibrate && !QUIETO) navigator.vibrate([20, 60, 20]); return false });
  }
  window.LiosAlInstante = alInstante;
  const leeLS = k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } }, ponLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };

  const H = { hor: LiosDia.horario(leeLS('lios-horario')), bloques: leeLS('lios-bloques'), recs: leeLS('lios-recs') || [], apuntes: LiosNube.apuntesGuardados(), cola: [], ent: leeLS('lios-ent-cache') || {}, kaiRutina: null, kaiF: LiosNube.kaiGuardado(), dia: new Date().toDateString(), kin: leeLS('lios-kingdom'), ms: [], r: null, g: window.LiosCuerpo ? LiosCuerpo.datos() : null };
  let srv = null;

  function inicia() {
    const k0 = H.kaiF; if (k0 && k0.dia === LiosDia.iso(new Date())) H.kaiRutina = k0.rutina_id || null;
    pintaPrivado(); pintaKai(H.kaiF); arrancaRuta(); pintaHoy(); carga(); arranca(); estado();
    requestAnimationFrame(() => setTimeout(() => LiosSecciones.tarde('sonido.js').catch(() => {}), 0));
    LiosSecciones.cargar('habitos').then(pintaHabs).catch(() => {});
    const pista = $('#arco-base'); pista.classList.add('crece'); setTimeout(() => pista.classList.remove('crece'), 1000);
    if (leeLS('lios-ent-sesion') || leeLS('lios-ent-plan')) monta('entrenador', $('#panel-kai'));
    LiosSecciones.cargar('salud').then(() => { srv = LiosSalud.servicio(window); srv.oye(pintaHoy); pintaHoy(); return LiosCarga.con('salud', srv.sube().then(srv.refresca)) }).catch(() => {});
    setInterval(() => { if (new Date().toDateString() !== H.dia) { H.dia = new Date().toDateString(); carga() } else pintaHoy() }, 60000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; pintaHoy(); if (!H.g || !H.g.t || Date.now() - Date.parse(H.g.t) > 20 * 6e4) traeReloj() });
    addEventListener('lios-privado', () => { pintaPrivado(); if (window.LiosCuerpo) H.g = LiosCuerpo.datos(); pintaHoy(); pintaAjustes(); dispatchEvent(new Event('lios-reloj')) });
    addEventListener('lios-semana', () => { const c = leeLS('lios-ent-cache'); if (c && Array.isArray(c.rutinas)) { H.ent = Object.assign({}, H.ent, { rutinas: c.rutinas }); pintaHoy() } });
  }

  let act = -1;
  function ir(i) {
    act = i; P.forEach((p, j) => { p.classList.toggle('activa', j === i); p.classList.toggle('antes', j < i); p.inert = j !== i });
    const pag = i < EXTRA ? TABS[i] : extraId, tab = BARRA.includes(pag) ? pag : i === EXTRA && DE_KINGDOM.includes(extraId) ? 'kingdom' : 'hoy', pest = BARRA.indexOf(tab);
    $$('.barra [role=tab]').forEach((b, j) => b.setAttribute('aria-selected', j === pest)); $('.barra').style.setProperty('--i', pest);
    cabecera(pag, tab, pest);
    app.classList.toggle('fuera-hoy', i !== 0); app.classList.toggle('en-sesion', i === 1 && kaiSes);
    P[i].scrollTop = 0; revisa()
  }
  const ruta = id => { if (location.hash !== '#' + id) history.replaceState(history.state, '', '#' + id) };
  function monta(sec, panel) {
    const f = panel.querySelector(':scope>.fallo'); if (f) f.remove();
    return LiosSecciones.abre(sec, panel).catch(() => { panel.append(el('p', 'vacia fallo', 'No se pudo cargar esta sección. Prueba otra vez.')); return null })
  }
  function ve(id) {
    id = ALIAS[id] || id;
    if (TABS.includes(id)) { ir(TABS.indexOf(id)); if (SEC[id]) monta(SEC[id], $('#panel-' + id)); if (id === 'kingdom') kingdom(); if (id === 'hoy') pintaHoy(); document.title = 'lios · ' + NOMBRE[id]; return ruta(id) }
    if (LiosSecciones.hay(id)) { titulo(id); ir(EXTRA); $('#x-chip').hidden = id !== 'salud'; desdeKingdom(id); document.title = 'lios · ' + id; monta(id, $('#panel-extra')).then(s => { if (s && act === EXTRA) document.title = 'lios · ' + extraId }); return ruta(id) }
    ir(0); document.title = 'lios · hoy'; ruta('hoy')
  }
  let extraId = 'salud';
  const MATRIZ = { salud: 'SALUD', recordatorios: 'AVISOS', taller: 'TALLER', panel: 'PANEL' };
  const DE_KINGDOM = ['taller', 'panel'];
  function desdeKingdom(id) { $('#p-extra').classList.toggle('de-kingdom', DE_KINGDOM.includes(id)) }
  function titulo(id) { extraId = id; const h = $('#t-extra'); LiosLed.matrizEn(h, MATRIZ[id] || id.toUpperCase(), id) }
  function cabecera(pag, tab, pest) {
    const nom = { dia: 'Día', recordatorios: 'Avisos' }[pag] || pag.charAt(0).toUpperCase() + pag.slice(1), sub = pag !== tab, a = $('#cab-atras');
    $('#cab-canal').textContent = nom; a.hidden = !sub;
    a.setAttribute('href', '#' + tab); a.setAttribute('aria-label', 'Volver a ' + tab); app.dataset.p = pag; app.dataset.tab = tab
  }
  $$('[data-matriz]').forEach(e => LiosLed.matrizEn(e, e.dataset.matriz, e.getAttribute('aria-label') || e.textContent.trim()));
  $$('.barra [role=tab]').forEach(b => b.onclick = () => {
    if (b.dataset.r === 'kingdom' && b.classList.contains('te-espera') && act !== TABS.indexOf('kingdom')) { const i = decs().findIndex(x => !decVistas.has(x.t)); if (i >= 0) return abreDecision(i) }
    ve(b.dataset.r)
  });
  LiosLed.pon($('#din-led'), '----', null, 'saldo: pronto');
  function arrancaRuta() { const h = location.hash.slice(1) || 'hoy'; if (h === 'apunta') { ve('hoy'); abre('#h-apunta') } else ve(h) }
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h === 'apunta') { if (act !== 0) ve('hoy'); abre('#h-apunta') } else if (h && (ALIAS[h] || h) !== (act === EXTRA ? extraId : TABS[act])) ve(h) });

  let kaiSes = false;
  window.LiosKai = {
    sesion(si) { si = !!si; if (si === kaiSes) return; kaiSes = si; const p = $('#p-kai'); p.scrollTop = 0; p.classList.toggle('sesion', si); app.classList.toggle('en-sesion', si && act === 1) },
    arriba() { const p = $('#p-kai'); if (p.scrollTop) p.scrollTo({ top: 0, behavior: QUIETO ? 'auto' : 'smooth' }) }
  };

  async function carga() {
    const [recs, ap, cola, ent] = await LiosCarga.con('hoy', Promise.all([LiosNube.recordatorios().catch(() => null), LiosNube.apuntesHoy().catch(() => null), LiosCola.todos().catch(() => null), LiosNube.entrenoDatos().catch(() => null)]));
    if (recs) { H.recs = recs; ponLS('lios-recs', recs) } if (ap) H.apuntes = ap; if (cola) H.cola = cola; if (ent) H.ent = ent;
    pintaHoy(); pintaRecLista(); pintaAjustes();
    LiosNube.vista().catch(() => null).then(v => { if (v) { H.kin = v; pintaHoy() } });
    LiosNube.horario().catch(() => null).then(f => {
      if (f) { H.hor = LiosDia.horario(f); if (H.hor.bloques && !leeLS('lios-bloques-pend')) { H.bloques = H.hor.bloques; ponLS('lios-bloques', H.bloques) } pintaHoy(); pintaAjustes() }
      if (leeLS('lios-bloques-pend') && H.bloques) subeRutina(H.bloques, null).catch(() => {})
    });
    traeReloj();
    LiosNube.privado().catch(() => false);
    LiosNube.kaiHoy().catch(() => null).then(f => { H.kaiRutina = f && f.dia === LiosDia.iso(new Date()) ? f.rutina_id || null : null; H.kaiF = f; pintaKai(f); pintaHoy() })
  }
  function traeReloj() { return LiosNube.reloj().catch(() => null).then(g => { if (!g || !window.LiosCuerpo) return; H.g = LiosCuerpo.limpia(g); pintaHoy(); dispatchEvent(new Event('lios-reloj')) }) }
  const GENERICO = {};
  function pintaPrivado() {
    const pon = (sel, txt) => { const n = $(sel); if (!(sel in GENERICO)) GENERICO[sel] = n.textContent; n.textContent = txt || GENERICO[sel] };
    const t = x => typeof x === 'string' && x.trim() ? x.trim().slice(0, 24) : '', p = LiosPrivado.dame('bancos'), b = (Array.isArray(p) ? p : []).filter(x => x && t(x.nombre)), n = b.map(x => t(x.nombre));
    const cs = $('#bancos'), ts = $('#tarjs'), l = b.length ? b : [{}]; cs.textContent = ts.textContent = '';
    l.forEach((x, i) => {
      const c = el('div', 'tarj'), k = i - (l.length - 1) / 2; c.append(el('b', null, t(x.tarjeta) || t(x.nombre) || 'TU BANCO'), el('i', 'ch'), el('span', null, t(x.dato) || '••••'));
      c.style.setProperty('--x', Math.round(k * 208 / l.length) + 'px'); c.style.setProperty('--g', (k * 32 / l.length).toFixed(1) + 'deg'); c.style.setProperty('--d', (.1 + i * .08).toFixed(2) + 's'); ts.append(c);
      if (b.length) cs.append(el('i', null, t(x.corto) || t(x.nombre)))
    });
    pon('#din-pronto', n.length ? 'Pronto: ' + n.join(', ').replace(/, ([^,]*)$/, ' y $1') + '. LiOS solo mirará; nunca moverá dinero.' : ''); $('#i-din-c').setAttribute('aria-label', 'Dinero: pronto' + (n.length ? ', ' + n.join(', ') : ''));
    const r = LiosPrivado.dame('reloj') || {}, m = t(r.nombre) || LiosPrivado.marca() || ''; pon('#reloj-t', m ? 'reloj · ' + m.toLowerCase() : '');
  }
  function pintaKai(f) { const c = LiosDia.kai(f, new Date()); for (const id of ['#kai-hoy', '#kai-ent']) { const b = $(id); b.hidden = !c; b.querySelector('.c').textContent = c || '' } }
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
  function resumenKai(n) {
    const va = () => {
      const E = window.LiosEntrenador, C = window.LiosCuerpo, c = leeLS('lios-ent-cache'), hoy = LiosDia.iso(new Date()); if (!E || !E.resumenDia || !c) return;
      const g = C && C.datos(), ses = (c.sesiones || []).filter(x => x && x.fecha === hoy);
      const t = E.lineaResumen(E.resumenDia(c, hoy, g && g.acts ? { cardio: C.cardio(g.acts), fuerza: C.empareja(ses, g.acts) } : null)); if (t) n.textContent = t;
    };
    if (window.LiosEntrenador) va(); else LiosSecciones.cargar('entrenador').then(va).catch(() => {});
  }
  const franja = d => LiosDia.franja(d, H.hor, LiosPrivado.dame('comidas'));
  const saludHoy = () => srv ? srv.alDia() : (leeLS('lios-salud-hoy') || { comidas: [], agua: 0, sueno: null });
  function pintaHoy() {
    const ah = new Date(), h = LiosDia.horas(ah), sh = saludHoy(), r = LiosDia.rango(ah, sh.sueno, H.hor), hechos = LiosNube.hechos(ah);
    const e = LiosDia.entreno({ rutinas: H.ent.rutinas, items: H.ent.items, sesiones: H.ent.sesiones, kaiRutina: H.kaiRutina, ahora: ah, horario: H.hor });
    const cs = LiosDia.cuentas({ ahora: ah, recordatorios: H.recs.filter(x => !hechos.some(y => y.id === x.id)), apuntes: H.apuntes, cola: H.cola, destino });
    const ms = LiosDia.marcas({ ahora: ah, rango: r, cuentas: cs, hechos: hechos, comidas: sh.dia === LiosDia.iso(ah) ? sh.comidas : [], entreno: e, horas: LiosDia.horasComida(ah, H.hor, LiosPrivado.dame('comidas')), hitos: LiosDia.hitos(ah, H.hor) });
    const fuera = cs.filter(c => c.h < r.de || c.h > r.a).map(c => ({ h: c.h, ic: c.k === 'rec' ? 'campana' : 'cal', k: c.k, t: c.t, pend: true }));
    H.ms = ms.concat(fuera).sort((x, y) => x.h - y.h); H.r = r;
    const fe = $('#fecha'), sem = LiosDia.semanaISO ? LiosDia.semanaISO(ah) : semanaDe(ah); fe.textContent = '';
    fe.append(el('b', null, ah.toLocaleDateString('es-ES', { weekday: 'long' })), ' · ' + ah.getDate() + ' ' + ah.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '') + ' · sem ' + sem);
    fe.setAttribute('aria-label', LiosDia.fecha(ah));
    LiosLed.pon($('#ahora'), hhmm(h), null, hhmm(h));
    pintaPista(r, H.ms, h, sh, ah);
    pintaLuego(); pintaHabs(); pintaManana(ah);
    const et = LiosDia.entrenoTxt(e, h), futuro = e && e.hora != null && !e.hecho && !e.descanso && h < e.hora;
    $('#e-ante').textContent = futuro ? (e.correr ? 'correr en' : 'entreno en') : et.ante;
    LiosLed.pon($('#e-dato'), futuro ? cuenta((e.hora - h) * 60) : e && e.hora != null ? hhmm(e.hora) : '-:--', null, futuro ? et.ante : et.dato);
    $('#e-s').textContent = futuro ? et.dato + ' · ' + hhmm(e.hora) : e && !e.descanso && !e.correr && e.nombre ? et.dato + (e.ejercicios ? ' · ' + e.ejercicios + ' ejercicios' : '') : et.s;
    $('#e-ico').setAttribute('href', e && e.correr ? '#i-correr' : '#i-play');
    if (e && e.hecho) resumenKai($('#e-s'));
    pintaAro($('#e-aro'), e && e.hecho ? 1 : 0);
    $('#b-empezar').setAttribute('aria-label', e && !e.descanso && !e.correr ? 'Abrir el entreno de ' + e.nombre + ' en kai' : 'Abrir kai');
    $('#b-emp-t').textContent = !e || e.descanso ? 'abrir' : e.hecho ? 'ver' : e.correr ? 'correr' : 'empezar';
    const hb = habitosHoy(ah), hl = $('#h-leds'); LiosLed.pon($('#h-n'), String(hb.n), hb.total ? String(hb.total) : null, hb.total ? hb.n + ' de ' + hb.total + ' hábitos' : 'sin hábitos');
    hl.textContent = ''; for (let i = 0; i < Math.min(8, hb.total); i++) hl.append(el('b', i < hb.n ? 'on' : null));
    $('#i-hab-c').setAttribute('aria-label', hb.total ? 'Hábitos: ' + hb.n + ' de ' + hb.total + ' hoy' : 'Hábitos: elige los tuyos');
    const fr = franja(ah), hecha = (sh.comidas || []).some(c => c.franja === fr && sh.dia === LiosDia.iso(ah));
    $('#t-comida').textContent = fr; $('#r-comida-i').setAttribute('href', '#i-' + LiosDia.ICONO[fr]); $('#r-plato').classList.toggle('on', hecha); $('#r-comida').classList.toggle('on', hecha);
    $('#r-comida').setAttribute('aria-label', hecha ? fr + ' apuntada; abre salud' : 'Apuntar ' + fr);
    const sm = sh.sueno && sh.sueno.noche === LiosDia.iso(ah) && sh.sueno.horas != null ? Math.round(sh.sueno.horas * 60) : null, su = sm == null ? 'sueño' : Math.floor(sm / 60) + ' h ' + String(sm % 60).padStart(2, '0');
    LiosLed.pon($('#t-sueno'), sm == null ? '-:--' : cuenta(sm), null,  sm == null ? 'sin apuntar' : su); $('#t-sueno-s').textContent = sm == null ? 'sin apuntar' : 'esta noche';
    $('#r-sueno').setAttribute('aria-label', sm == null ? 'Apuntar el sueño en salud' : 'Dormiste ' + su + '; abre salud');
    const k = LiosDia.kingdom(H.kin, ah), n = k ? k.ahora.length : 0;
    const kt = $('.barra [data-r=kingdom]'), ke = decs(k).length; kt.classList.toggle('te-espera', ke > 0);
    kt.setAttribute('aria-label', 'kingdom' + (ke ? ', ' + (ke === 1 ? 'te espera una decisión' : 'te esperan ' + ke + ' decisiones') : n ? ', ' + n + ' en marcha' : ''));
    const fz = $('#frase'); fz.textContent = '';
    for (const x of LiosDia.frase({ entreno: e, h, suenoMin: sm, habitos: hb })) fz.append(typeof x === 'string' ? x : el('b', x.c, x.t));
    if (window.LiosCuerpo) LiosCuerpo.ui(document).tarjeta($('#cu-hoy'), H.g ? LiosCuerpo.listo(H.g, ah) : null);
    pintaRecs(ah, hechos); ponCara(H.kaiF, sh); guardaSueno(sh);
    dispatchEvent(new Event('lios-hoy'))
  }
  const cuenta = m => { m = Math.max(0, Math.round(m)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') };
  function semanaDe(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7) }
  function habitosHoy(d) { const hb = leeLS('lios-habitos') || {}, l = Array.isArray(hb.lista) ? hb.lista : [], hoy = (hb.hechos || {})[LiosDia.iso(d)] || []; return { total: l.length, n: l.filter(x => hoy.includes(x.id)).length } }
  function guardaSueno(sh) {
    if (!sh.sueno || sh.sueno.horas == null || !sh.sueno.noche) return; const s = leeLS('lios-sueno-7') || {};
    if (s[sh.sueno.noche] === +sh.sueno.horas) return; s[sh.sueno.noche] = +sh.sueno.horas; ponLS('lios-sueno-7', Object.fromEntries(Object.entries(s).sort().slice(-8)))
  }
  function pintaAro(svg, p) {
    if (svg.childNodes.length !== 24) { svg.textContent = ''; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2 - Math.PI / 2, l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', (37 + Math.cos(a) * 31).toFixed(2)); l.setAttribute('y1', (37 + Math.sin(a) * 31).toFixed(2)); l.setAttribute('x2', (37 + Math.cos(a) * 36).toFixed(2)); l.setAttribute('y2', (37 + Math.sin(a) * 36).toFixed(2)); svg.append(l) } }
    [...svg.childNodes].forEach((l, i) => l.classList.toggle('on', i < Math.round(p * 24)))
  }
  let dedo = null; const campo = window.LiosCampo ? LiosCampo.monta($('#campo-dia'), QUIETO, x => { dedo = x; pintaLuego() }) : null;
  if (campo) $('.pista24').addEventListener('click', e => { if (campo.movio()) e.preventDefault() });
  const trabajoDe = l => l && l.trabajo_ini != null && l.trabajo_fin != null ? [{ t: 'trabajo', de: l.trabajo_ini, a: l.trabajo_fin, dias: [1, 2, 3, 4, 5] }] : [];
  const bloquesHoy = d => (Array.isArray(H.bloques) ? H.bloques : trabajoDe(H.hor.laborable)).filter(b => b && b.a > b.de && (b.dias || []).includes(d.getDay())).map(b => ({ de: b.de, a: b.a, t: String(b.t) }));
  function pintaLuego() {
    const q = $('#queda'), ah = new Date(), h = LiosDia.horas(ah), sig = LiosDia.siguiente(H.ms, h); q.textContent = '';
    if (dedo) return q.append(el('b', null, dedo.h), ' · ' + dedo.t);
    if (sig) return q.append('Luego, ', el('b', null, sig.t), ' a las ' + hhmm(sig.h));
    const m = new Date(ah.getFullYear(), ah.getMonth(), ah.getDate() + 1), c = window.LiosApp ? LiosApp.dia(m).filter(x => !x.sinHora)[0] : null;
    if (c) q.append('Mañana, ', el('b', null, c.t), ' a las ' + hhmm(c.h)); else q.textContent = h >= H.r.a ? 'Hora de descansar.' : 'Nada más con hora hoy.'
  }
  function pintaManana(ah) {
    if (!window.LiosApp) return; const l = LiosApp.dia(new Date(ah.getFullYear(), ah.getMonth(), ah.getDate() + 1)), e = l.find(x => x.k === 'entreno'), x = e || l.find(y => !y.sinHora), may = t => t.charAt(0).toUpperCase() + t.slice(1);
    $('#mn-t').textContent = x ? may(String(x.t).replace(/^entreno · /, '')) : 'Libre';
    $('#mn-s').textContent = !x ? 'nada apuntado' : (x.sinHora ? '' : 'a las ' + hhmm(x.h)) + (l.length > 1 ? (x.sinHora ? '' : ' · ') + (l.length - 1) + ' más' : '');
  }
  function pintaHabs() {
    const HB = window.LiosHabitos, c = $('#hoy-habs'); if (!HB) return;
    const lee = () => { const e = leeLS('lios-habitos') || {}; return { lista: Array.isArray(e.lista) ? e.lista : [], hechos: e.hechos || {} } }, e = lee(), hoy = new Date(), l = e.lista.filter(x => !x.dias || !x.dias.length || x.dias.includes(hoy.getDay()));
    const firma = l.map(x => x.id + (HB.hecho(e, x.id, hoy) ? 1 : 0)).join(); c.hidden = !l.length; if (c.dataset.f === firma) return; c.dataset.f = firma; c.textContent = '';
    l.forEach(x => {
      const on = HB.hecho(e, x.id, hoy), b = el('button', 'hab'), ci = el('span', 'hab-c'); b.type = 'button'; const ic = icono('ok'); ic.firstChild.setAttribute('href', '#l-' + x.ic); ci.append(ic); b.append(ci, el('span', 'hab-n', x.n)); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', x.n);
      if (HB.COLORES && HB.COLORES[x.color]) b.style.setProperty('--c', HB.COLORES[x.color]);
      b.onclick = () => {
        const antes = lee(), e2 = HB.alterna(antes, x.id, new Date()), si = HB.hecho(e2, x.id, new Date()); b.setAttribute('aria-pressed', String(si)); if (si) bota(ci); if (navigator.vibrate && !QUIETO) navigator.vibrate(si ? 14 : 6);
        alInstante(() => {}, () => { localStorage.setItem('lios-habitos', JSON.stringify(e2)); if (HB.sube) HB.sube(); pintaHoy(); const n = l.filter(y => HB.hecho(e2, y.id, new Date())).length; if (si && n === l.length) aviso('hábitos de hoy, completos'); return true }, () => { c.dataset.f = ''; pintaHabs() }, 'no se ha guardado el hábito · deshecho')
      };
      c.append(b)
    })
  }
  const COL = { rec: 'c-age', cal: 'c-age', comida: 'c-sal', entreno: 'c-kai', gym: 'c-kai', hito: 'c-hoy' };
  function pintaPista(r, ms, h, sh, ah) {
    const caja = $('#arco-base'), cel = [], durmio = sh.sueno && sh.sueno.noche === LiosDia.iso(ah) && sh.sueno.horas != null;
    for (let i = 0; i < 48; i++) { const t = i / 2 + .25; cel.push(t < r.de ? 'c-sal ' + (durmio || h > r.de ? 'c' : 'f') : t > r.a ? 'c-sal f' : '') }
    ms.forEach(m => { const i = Math.min(47, Math.max(0, Math.floor(m.h * 2))); cel[i] = COL[m.k] + (m.pend ? ' f' : ' c') });
    if (caja.children.length !== 48) { caja.textContent = ''; for (let i = 0; i < 48; i++) caja.append(el('span')) }
    [...caja.children].forEach((s, i) => { if (s.className !== cel[i]) s.className = cel[i] });
    $('#arco-hecho').style.setProperty('left', (h / 24 * 100).toFixed(2) + '%');
    if (campo) campo.pon({ de: r.de, a: r.a, h, ms, col: COL, bloques: bloquesHoy(ah) })
  }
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
  async function alternaRec(x, b) {
    if (b.getAttribute('aria-busy') === 'true') return; b.setAttribute('aria-busy', 'true');
    try { if (x.hecho) await LiosNube.desmarcar(x.id, new Date()); else { await LiosNube.marcar(x, new Date()); if (navigator.vibrate) navigator.vibrate(20) } await carga() }
    catch (e) { b.removeAttribute('aria-busy'); aviso('sin red: no se ha podido marcar') }
  }
  $('#r-apuntar').onclick = () => abre('#h-apunta');
  $('#b-empezar').onclick = () => { if (window.LiosKaiVista) window.LiosKaiVista('entreno'); else window.LiosKaiPide = 'entreno'; ve('kai') };
  $('#r-semana').onclick = () => { ve('kai'); setTimeout(() => { const s = $('#p-kai .secu'); if (s) $('#p-kai').scrollTo({ top: s.offsetTop - 64, behavior: QUIETO ? 'auto' : 'smooth' }) }, QUIETO ? 60 : 420) };
  window.LiosApp = {
    apunta: () => abre('#h-apunta'),
    ve: id => ve(id),
    alCambiar: f => addEventListener('lios-hoy', f),
    aviso: txt => aviso(txt),
    hoy: () => ({ ms: H.ms, r: H.r, ahora: new Date(), sig: H.ms.length ? LiosDia.siguiente(H.ms, LiosDia.horas(new Date())) : null }),
    dia(d) {
      const hoy = new Date(); if (LiosDia.iso(d) === LiosDia.iso(hoy)) return H.ms.map(m => ({ h: m.h, t: m.t, k: m.k, ic: m.ic, pend: m.pend }));
      const l = [], ini = new Date(d.getFullYear(), d.getMonth(), d.getDate()), fin = new Date(ini.getTime() + 864e5);
      H.recs.forEach(r => { let p = new Date(r.proxima_at); if (isNaN(p)) return; for (let n = 0; n < 400 && p < ini && r.repeticion !== 'ninguna'; n++) { const s = LiosDia.siguienteVez(p, r.repeticion, p, r.dias); if (!s) break; p = new Date(s) } if (p >= ini && p < fin) l.push({ h: LiosDia.horas(p), t: String(r.texto), k: 'rec', ic: 'campana', pend: true }) });
      const e = LiosDia.entreno({ rutinas: H.ent.rutinas, items: H.ent.items, sesiones: [], kaiRutina: null, ahora: new Date(ini.getTime() + 6 * 36e5), horario: H.hor });
      if (e && !e.descanso && e.nombre) l.push({ h: e.hora == null ? 12 : e.hora, t: e.correr ? 'correr' : 'entreno · ' + String(e.nombre).toLowerCase(), k: 'entreno', ic: e.correr ? 'correr' : 'pesa', pend: true, sinHora: e.hora == null });
      return l.sort((a, b) => a.h - b.h)
    },
    sueno: () => leeLS('lios-sueno-7') || {},
    reloj: () => H.g,
    ent: () => H.ent,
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
  async function subeRutina(l, leg) {
    H.bloques = l; ponLS('lios-bloques', l); ponLS('lios-bloques-pend', true);
    if (leg) { H.hor.laborable = Object.assign({}, H.hor.laborable, leg); pintaHoy() }
    try { const ok = await LiosNube.guardaHorario('laborable', H.hor.laborable, l); ponLS('lios-bloques-pend', !ok); return ok ? 'nube' : 'movil' }
    catch (e) { return 'movil' }
  }
  async function guardaHora(tipo, campo, v) {
    const nuevo = Object.assign({}, H.hor[tipo], { [campo]: v });
    await LiosNube.guardaHorario(tipo, nuevo); H.hor[tipo] = nuevo; pintaHoy()
  }
  const RACION = { 1: 'poco', 2: 'normal', 4: 'mucho' };
  $('#r-comida').onclick = () => {
    const ah = new Date(), fr = franja(ah), sh = saludHoy();
    if (!srv || sh.comidas.some(c => c.franja === fr)) return ve('salud');
    $('#h-com-t').textContent = fr; $('#h-comida').dataset.franja = fr; abre('#h-comida')
  };
  $$('#h-comida .racion').forEach(b => b.onclick = () => {
    const fr = $('#h-comida').dataset.franja, r = +b.dataset.racion; if (!srv || !fr) return;
    alInstante(() => { cierra(); $('#r-plato').classList.add('on'); $('#r-comida').classList.add('on'); bota($('#r-comida')); aviso(fr + ' apuntada · ' + RACION[r]); if (navigator.vibrate) navigator.vibrate(20) },
      () => srv.apuntaComida(fr, r, null), () => pintaHoy(), 'no se ha guardado la comida · deshecho');
  });
  $$('.dec-ir').forEach(a => a.addEventListener('click', () => cierra()));
  $('#r-dias').onclick = () => { ve('dia'); setTimeout(() => { const c = $('#p-dia .dj-cal'); if (c) $('#p-dia').scrollTo({ top: c.offsetTop - 120, behavior: QUIETO ? 'auto' : 'smooth' }) }, QUIETO ? 60 : 420) };

  let hoja = null;
  const DLG = '[role=dialog]', CIERRA = '[data-cierra],button[aria-label^="Cerrar"]:not(.hoja-x),button[aria-label^="Volver"]:not(.hoja-x)';
  function abre(id) { if (hoja) cierra(true); hoja = $(id); hoja.inert = false; hoja.classList.add('si'); $('#velo').classList.add('si'); app.classList.add('fuera'); revisa(); if (id === '#h-apunta') { modo = 'auto'; pintaVa(); setTimeout(() => t.focus({ preventScroll: true }), QUIETO ? 0 : 80) } }
  function cierra(sigue) { if (!hoja) return; hoja.classList.remove('si'); hoja.inert = true; hoja = null; $('#velo').classList.remove('si'); app.classList.remove('fuera'); if (location.hash === '#apunta') ruta('hoy'); if (sigue !== true) revisa() }
  $('#velo').onclick = () => cierra();
  const subpantalla = p => p && p.querySelector('[data-atras],.ent-cab>button[aria-label="Volver"]');
  const visible = d => d.isConnected && !d.inert && !d.closest('[hidden],[inert]');
  const claveDlg = d => 'd:' + (d.getAttribute('aria-label') || d.getAttribute('aria-labelledby') || d.className);
  let sintetico = false;
  function cierraDlg(d) {
    if (d.classList.contains('hojaf')) return cierra();
    const p = d.parentElement, v = p && p !== app && p !== document.body ? [...p.children].find(x => x.tagName === 'BUTTON' && /velo/.test(x.className)) : null, b = v || d.querySelector(CIERRA);
    if (b) return b.click();
    sintetico = true; try { d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) } finally { sintetico = false }
  }
  const buscaDlg = k => $$(DLG).find(d => !d.classList.contains('hojaf') && visible(d) && claveDlg(d) === k);
  function abiertas() {
    const l = [];
    if (act > 0) l.push({ k: 'pag', cerrar: () => ve(act === EXTRA && DE_KINGDOM.includes(extraId) ? 'kingdom' : 'hoy') });
    if (subpantalla(P[act])) l.push({ k: 'sub:' + act, cerrar: () => { const b = subpantalla(P[act]); if (b) b.click() } });
    if (hoja) l.push({ k: '#' + hoja.id, cerrar: () => cierra() });
    $$(DLG).forEach(d => { if (d.classList.contains('hojaf') || !visible(d)) return; const k = claveDlg(d); l.push({ k, cerrar: () => { const x = buscaDlg(k); if (x) cierraDlg(x) } }) });
    return l;
  }
  const PILA = LiosHojas.pila(window, { lee: abiertas });
  function revisa() { PILA.revisa() }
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
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || sintetico) return;
    const c = PILA.cima(); if (!c || (c.k[0] !== '#' && c.k.slice(0, 2) !== 'd:')) return;
    e.preventDefault(); e.stopPropagation(); c.cerrar()
  }, true);
  LiosHojas.arrastre(document, {
    hoja: n => { const d = n.closest(DLG); return d && visible(d) && !(d.classList.contains('kc') && !d.classList.contains('hoja')) ? d : null },
    cerrar: d => cierraDlg(d),
    quieto: () => QUIETO
  });
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const h = a.getAttribute('href').slice(1); if (!h) return;
    e.preventDefault(); if (h === 'apunta') { if (act !== 0) ve('hoy'); abre('#h-apunta') } else ve(h)
  });
  const decVistas = new Set();
  function decs(k) { return LiosDia.decisiones(H.kin, (leeLS('lios-kmandar-cola') || []).concat(leeLS('lios-kmandar-ultimas') || []), k === undefined ? LiosDia.kingdom(H.kin, new Date()) : k) }
  function abreDecision(i) {
    const l = decs(), d = l[i]; if (!d) return cierra();
    decVistas.add(d.t);
    $('#h-dec-ante').textContent = l.length > 1 ? 'decisión ' + (i + 1) + ' de ' + l.length : 'te espera';
    $('#h-dec-t').textContent = d.t; $('#h-dec-s').textContent = d.s;
    $('#h-dec-d').textContent = d.d || (d.aprobable ? 'Tu respuesta le llega al PC en unos minutos; si está apagado, en cuanto se encienda.' : 'Esto se decide en el PC, con Loi.');
    const acc = $('#h-dec-acc'); acc.textContent = ''; acc.className = 'dec-acc' + (d.aprobable ? '' : ' solo');
    const tecla = (txt, cls, fn, ic) => { const x = el('button', 'tecla ' + cls); x.type = 'button'; if (ic) x.append(icono(ic)); x.append(el('span', null, txt)); x.onclick = fn; return x };
    if (d.aprobable) acc.append(tecla('aprobar', 'prin ancha dec-si', e => responde(d, 'si', e.currentTarget), 'ok'), tecla('no', 'dec-no', e => responde(d, 'no', e.currentTarget)), tecla('luego', 'dec-luego', () => cierra()));
    else acc.append(tecla('entendido', 'ancha', () => cierra()));
    abre('#h-decide')
  }
  let respondiendo = false;
  async function responde(d, r, boton) {
    if (respondiendo) return; respondiendo = true;
    try { await LiosSecciones.cargar('kingdom_mandar'); if (!LiosKingdomMandar.responde(d.id, r)) throw new Error('orden no válida') }
    catch (e) { respondiendo = false; return aviso('no se ha podido responder') }
    if (navigator.vibrate) navigator.vibrate(r === 'si' ? [12, 40, 12] : 20);
    boton.classList.add('sellada'); boton.querySelector('span').textContent = r === 'si' ? 'aprobado' : 'dicho que no';
    pintaHoy(); if (act === TABS.indexOf('kingdom')) pintaKingdom(false);
    setTimeout(() => { respondiendo = false; const sig = decs().findIndex(x => x.aprobable); if (sig >= 0) abreDecision(sig); else { cierra(); aviso(r === 'si' ? 'aprobado · le llega al PC en unos minutos' : 'respondido · le llega al PC en unos minutos') } }, QUIETO ? 0 : 650)
  }
  function abreInfo(titulo, texto, extra) { const c = $('#h-info-c'); c.textContent = ''; const h3 = el('h3', null, titulo); h3.id = 'h-info-t'; c.append(h3); if (texto) c.append(el('p', null, texto)); if (extra) c.append(extra); abre('#h-info') }

  let modo = 'auto';
  const esYo = () => $('#solo').getAttribute('aria-pressed') === 'true' || t.value.includes('#solo-yo');
  const local = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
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
  let recTocado = false;
  t.oninput = pintaVa; $('#recCuando').oninput = () => { recTocado = true; pintaVa() };
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !/\n/.test(t.value)) { e.preventDefault(); $('#h-apunta').requestSubmit() } };
  $('#solo').onclick = e => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); pintaVa() };
  $('#d-rec').onclick = () => { if (esYo()) { aviso('lo «solo yo» no va a recordatorios'); return } modo = modo === 'rec' ? 'auto' : 'rec'; if (modo === 'rec') { recTocado = false; $('#recCuando').value = local(cuandoDe(LiosTexto.lineas(t.value)[0], new Date())) } pintaVa() };
  $('#d-cal').onclick = $('#d-not').onclick = () => { modo = 'auto'; pintaVa() };

  let enviando = false, frase = null, esperaFrase = null;
  const pideFrase = () => frase ? Promise.resolve(frase) : new Promise(ok => { esperaFrase = ok; $('#fraseCaja').hidden = false; $('#fraseClave').focus() });
  $('#formFrase').onsubmit = e => { e.preventDefault(); frase = $('#fraseClave').value; $('#fraseClave').value = ''; $('#fraseCaja').hidden = true; esperaFrase && esperaFrase(frase); esperaFrase = null };
  $('#fraseNo').onclick = () => { $('#fraseCaja').hidden = true; esperaFrase && esperaFrase(null); esperaFrase = null };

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
      } else if (!privado) {
        const d = destino(ls[0]), txt = v;
        t.value = ''; $('#solo').setAttribute('aria-pressed', 'false'); modo = 'auto'; cierra();
        alInstante(() => aviso(ls.length > 1 ? ls.length + ' apuntes guardados' : d.k === 'cal' ? 'apuntado en agenda · ' + d.cuando : 'apuntado en notas'),
          () => LiosNube.apuntar(txt, false, null).then(filas => { H.cola = H.cola.concat(filas); estado(); LiosNube.subir().catch(() => {}).then(() => { estado(); carga() }) }),
          () => { t.value = txt; abre('#h-apunta') }, 'no se ha guardado el apunte · te lo devuelvo');
        return;
      } else {
        let f = null; if (privado) { f = await pideFrase(); if (!f) return }
        const filas = await LiosNube.apuntar(v, privado, f), d = destino(ls[0]); H.cola = H.cola.concat(filas);
        aviso(privado ? 'apuntado solo para ti' : ls.length > 1 ? ls.length + ' apuntes guardados' : d.k === 'cal' ? 'apuntado en agenda · ' + d.cuando : 'apuntado en notas')
      }
      t.value = ''; $('#solo').setAttribute('aria-pressed', 'false'); modo = 'auto'; cierra(); estado(); LiosNube.subir().catch(() => {}).then(() => { estado(); carga() })
    } catch (e) { err.textContent = modo === 'rec' ? 'No se pudo guardar el recordatorio (¿sin red?).' : 'No se ha podido guardar aquí. Prueba otra vez.' }
    finally { enviando = false }
  };

  async function estado() {
    const n = (await LiosCola.todos().catch(() => [])).length;
    $('#estado').textContent = n ? (navigator.onLine ? 'subiendo ' : 'sin cobertura · ') + n + ' apunte' + (n > 1 ? 's' : '') + (navigator.onLine ? '…' : ' en espera') : ''
  }
  addEventListener('online', () => LiosNube.subir().then(() => { estado(); carga() }).catch(() => {})); addEventListener('offline', estado);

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
      try { await LiosNube.salir(); location.reload() } catch (e) { aviso('no se pudo cerrar la sesión') }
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
    for (const s of H.recs.filter(r => Array.isArray(r.dias) && r.dias.length).slice(0, 3)) {
      const txt = String(s.texto).trim(), q = ajBoton('quitar', 'txt', async () => { try { await LiosNube.quitarRecordatorio(s.id); aviso('aviso quitado'); carga() } catch (e) { aviso('sin red: no se ha quitado') } });
      q.setAttribute('aria-label', 'Quitar el aviso ' + txt);
      p.append(ajFila('pesa', 'aviso «' + txt + '»', hhmm(LiosDia.horas(new Date(s.proxima_at))) + ' · ' + (LiosDia.diasTxt(s.dias) || LiosDia.REP[s.repeticion]), q, 'c-kai'))
    }
  }
  function pintaRutinaAj() {
    const p = grupo('#aj-rutina', 'c-age', 'tu día'), b = el('button', 'aj-fila toca'), c = el('span', 'aj-ic'), x = el('div', 'aj-tx'), n = Array.isArray(H.bloques) ? H.bloques.length : null;
    b.type = 'button'; c.append(icono('dia')); x.append(el('b', null, 'tu rutina'), el('span', 's', n == null ? 'la de serie · cambia nombres, horas y días' : n + (n === 1 ? ' bloque' : ' bloques') + ' · cambia nombres, horas y días'));
    b.append(c, x, icono('chev')); b.onclick = () => { cierra(); ve('dia'); setTimeout(() => window.LiosDiaEditor && window.LiosDiaEditor(), QUIETO ? 0 : 380) }; p.append(b)
  }
  async function pintaAcerca() {
    const p = grupo('#aj-acerca', 'c-kin', 'acerca de'), v = await caches.keys().then(k => (k.filter(x => /^lios-v\d+$/.test(x)).sort().pop() || '').replace('lios-', '')).catch(() => '');
    const cab = el('div', 'aj-marca'), lo = el('span', 'logo3'); LiosLed.matrizEn(lo, 'LiOS', 'lios'); cab.append(lo, el('span', 'dymo', 'LIO2K™'), el('span', 'mono', (v || 'v—') + ' · pwa'));
    p.append(cab, el('p', 'aj-txt', 'Tu día, Kai y el Kingdom en el móvil, sin depender del PC. Lo «solo yo» va cifrado y la frase nunca sale de aquí.'),
      el('p', 'aj-lic mono', 'Archivo (OFL) · iconos Lucide (ISC) · supabase-js (MIT) · ejercicios de catálogos libres'))
  }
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
  function pintaMovil() {
    const g = $('#aj-movil'), I = window.LiosNativoWeb && LiosNativoWeb.info(); if (!g) return;
    if (!I) {
      g.textContent = ''; if (!matchMedia('(pointer: coarse)').matches) return;
      const p = grupo('#aj-movil', 'c-kin', 'app del móvil'), b = ajBoton('copiar llave', 'sec', async () => {
        const k = await LiosNube.llave(); if (!k) return; await navigator.clipboard.writeText(k).catch(() => {}); b.textContent = 'copiada';
      });
      p.append(ajFila('candado', 'entrar en la app', 'copia la llave, abre la app de LiOS y pégala en la casilla de abajo. Aquí, en el navegador, se cerrará la sesión.', b));
      return
    }
    const p = grupo('#aj-movil', 'c-kin', 'app del móvil'), v = I.version || {}, q = I.permisos || {};
    const NOM = (LiosPrivado.dame('movil') || {}).permisos || {}, faltan = Object.keys(q).filter(k => q[k] === false).map(k => typeof NOM[k] === 'string' ? NOM[k] : k);
    p.append(ajFila('escudo', 'versión ' + (v.nombre || '?'), I.desfasada ? 'la app está desfasada: pide a Loi la nueva' : 'al día · lo de dentro se actualiza solo', I.desfasada ? el('span', 'aj-off', 'desfasada') : el('span', 'aj-on', 'al día')),
      ajFila('candado', 'permisos', faltan.length ? 'faltan: ' + faltan.join(', ') : 'todos dados', ajBoton(faltan.length ? 'darlos' : 'ver', faltan.length ? 'sec' : 'txt', () => I.abrePermisos())))
  }
  function pintaAjustes() { if (hoja !== $('#h-ajustes')) return; pintaCuenta(); pintaAvisos(); pintaSonido(); pintaMovil(); pintaRutinaAj(); pintaAcerca() }
  window.addEventListener('lios-nativo-vuelve', () => { if (hoja === $('#h-ajustes')) pintaMovil() });
  $('#b-ajustes').onclick = () => { abre('#h-ajustes'); pintaAjustes(); Promise.all(['secciones/reloj.js', 'sonido.js'].map(u => LiosSecciones.tarde(u))).then(() => { pintaAjustes(); LiosReloj.pinta($('#reloj-caja')) }, () => {}) };

  const tit3 = (txt, dato) => { const t = el('div', 'tit3'); t.append(el('i', 'pip'), el('span', 'mono', txt)); if (dato != null) t.append(typeof dato === 'string' ? el('span', 'mono d', dato) : dato); return t };
  const ledEl = (cls, v, et) => LiosLed.pon(el('span', 'led ' + cls), v, null, et);
  const dos = n => String(Math.max(0, Math.min(99, n | 0))).padStart(2, '0');
  const mtx = (t, et) => { const s = el('span', 'kmtx'); LiosLed.matrizEn(s, t, et); s.setAttribute('role', 'img'); return s };
  const kph = (izq, txt, der) => { const p = el('div', 'kph'); if (izq) p.append(izq); if (txt) p.append(el('span', 'mono', txt)); if (der) p.append(el('span', 'mono d', der)); return p };
  const dymo = t => el('span', 'dymo', t.toUpperCase());
  let kv = 'resumen', kD = null;
  const vaA = v => { kv = v; pintaKingdom(true); $('#p-kingdom').scrollTo({ top: 0 }) };
  $$('.kseg [role=tab]').forEach(b => { b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true' || kv === b.dataset.kv) return; vaA(b.dataset.kv) } });
  $('#kvolver').onclick = () => vaA('resumen');
  async function kingdom() {
    if (H.kin && !kD) { kD = LiosDia.kingdom(H.kin, new Date()); pintaKingdom(false) }
    const v = (await LiosCarga.con('kingdom', LiosNube.vista().catch(() => null))) || H.kin;
    if (v) { H.kin = v; pintaHoy() }
    kD = LiosDia.kingdom(v, new Date()); pintaKingdom(false)
  }
  function pintaKingdom(anima) {
    const c = $('#k-cuerpo'), k = kD, km = $('#kinMeta');
    if (!k && kv !== 'mandar') kv = 'resumen';
    $('#knav').hidden = kv === 'resumen';
    $$('.kseg [role=tab]').forEach(b => { b.setAttribute('aria-selected', b.dataset.kv === kv); b.setAttribute('aria-disabled', !k && b.dataset.kv !== 'mandar') });
    c.textContent = ''; c.className = 'k-cuerpo v-' + kv + (k && k.viejo ? ' viejo' : '');
    if (anima) { c.classList.add('entra'); setTimeout(() => c.classList.remove('entra'), 300) }
    km.textContent = ''; const b = el('b', k && !k.viejo ? 'vivo' : 'off'); b.append(el('i', 'pip' + (k && !k.viejo ? ' late' : ' off')), k && !k.viejo ? 'en directo' : 'sin señal');
    km.append(b, k && k.desde ? 'datos de ' + k.desde : 'sin datos del PC');
    if (kv === 'mandar') return LiosSecciones.cargar('kingdom_mandar').then(() => { if (kv === 'mandar') LiosKingdomMandar.pinta(c, H.kin) }, () => c.append(el('p', 'vacia fallo', 'No se pudo cargar. Prueba otra vez.')));
    if (!k) { vacio(c); return masKingdom(c, null) }
    if (kv === 'resumen') return vResumen(c, k);
    if (k.viejo) { const a = el('div', 'k-aviso'); a.setAttribute('role', 'status'); a.append(el('i', 'pip off'), el('p', null, 'El PC no ha subido nada desde ' + (k.desde || 'hace rato') + '.'), el('span', 's', 'Lo de abajo es lo último que llegó: puede haber cambiado.')); c.append(a) }
    (kv === 'equipo' ? vEquipo : kv === 'calidad' ? vCalidad : kv === 'tareas' ? vTareas : vSala)(c, k);
  }
  function vResumen(c, k) {
    const ds = decs(k), ah = new Date();
    const f = el('section', 'kpanel k-frase' + (k.viejo ? ' viejo' : '')), loi = el('img', 'loi'), q = el('div', 'q'), p = el('p', 'fr');
    loi.src = 'loi.svg'; loi.alt = ''; loi.width = 64; loi.height = 75;
    LiosDia.fraseKingdom(k, ds.length).forEach(([t, tono], i) => p.append(i === 0 ? el('b', 'lead', t) : tono ? el('b', tono === 'rojo' ? 'rojo' : null, t) : t));
    q.append(kph(el('i', 'pip' + (k.viejo ? ' off' : ' late')), 'Loi'), p); f.append(loi, q); c.append(f);
    if (ds.length) {
      const b = el('section', 'kpanel espera decision'), d0 = ds[0], fila = el('button', 'dec-fila'), tt = el('span', 'tt'), ul = el('ul', 'dec-mas');
      fila.type = 'button'; tt.append(el('b', null, d0.t), el('span', 's', d0.s)); fila.append(tt, el('span', 'dec-pill', d0.aprobable ? 'decidir' : 'ver')); fila.onclick = () => abreDecision(0);
      b.append(kph(el('i', 'pip late'), 'decide tú'), fila);
      ds.slice(1, 3).forEach((x, i) => { const li = el('li'), r = el('button', 'kfila'); r.type = 'button'; r.append(el('span', 'tt', x.t), icono('chev')); r.onclick = () => abreDecision(i + 1); li.append(r); ul.append(li) });
      if (ul.children.length) b.append(ul); c.append(b)
    }
    const eq = el('section', 'kpanel k-eq'), ue = el('ul', 'k-lista'), n = k.ahora.length;
    eq.append(kph(el('i', 'pip' + (n ? ' late' : ' off')), 'tu equipo ahora', n ? n + ' trabajando' : 'nadie'));
    k.ahora.forEach(x => {
      const [rol, ...resto] = String(x.s || '').split(' · '), li = el('li'), ic = el('span', 'ic'), tt = el('span', 'tt');
      ic.append(icono(LiosDia.iconoRol(rol, x.ic))); tt.append(el('b', null, x.t), el('span', 's', [rol, ...resto].filter(Boolean).join(' · ')));
      li.append(ic, tt); ue.append(li)
    });
    if (!n) ue.append(el('li', 'nada', 'Nadie trabaja ahora.'));
    if (k.cola) ue.append(el('li', 'mas', (k.cola === 1 ? 'Una tarea más espera' : k.cola + ' tareas más esperan') + ' turno.'));
    eq.append(ue); c.append(eq);
    const he = el('section', 'kpanel k-hecho'), uh = el('ul', 'k-lista'), vis = k.hecho.slice(0, 3);
    he.append(kph(el('i', 'pip blanco'), 'hecho hoy', String(Math.max(k.hechas, k.hecho.length))));
    vis.forEach(x => { const li = el('li'), ic = el('span', 'ic ok'), tt = el('span', 'tt'); ic.append(icono('ok')); tt.append(el('b', null, x.t), el('span', 's', LiosDia.haceTxt(x.h, ah) || 'hoy')); li.append(ic, tt); uh.append(li) });
    const mas = k.hechas - vis.length;
    if (!vis.length) uh.append(el('li', 'nada', k.hechas ? 'Hoy van ' + k.hechas + ' terminadas.' : 'Aún no se ha terminado nada hoy.'));
    else if (mas > 0) uh.append(el('li', 'mas', mas === 1 ? 'Y una más.' : 'Y ' + mas + ' más.'));
    he.append(uh); c.append(he);
    masKingdom(c, k)
  }
  function masKingdom(c, k) {
    const m = el('section', 'k-mas'), ul = el('ul');
    m.append(el('p', 'mono k-mas-t', 'más del Kingdom'));
    [['sala', 'tablero', k ? [k.ahora.length + ' en curso', k.cola + ' en cola'].join(' · ') : 'salidas y gasto', 'lista'], ['equipo', 'equipo', 'lo que lleva cada rol hoy', 'trabajo'],
      ['calidad', 'calidad', 'notas del Crítico y frenos', 'escudo'], ['tareas', 'tareas', 'proyectos y últimas terminadas', 'notas'], ['mandar', 'mandar', 'encargar, pausar o responder', 'envia']].forEach(([v, t, s, ic]) => {
      const li = el('li'), b = el('button', 'kfila'), tt = el('span', 'tt'), i = el('span', 'ic'); b.type = 'button'; i.append(icono(ic));
      tt.append(el('b', null, t), el('span', 's', s)); b.append(i, tt, icono('chev')); if (!k && v !== 'mandar') b.disabled = true; b.onclick = () => vaA(v); li.append(b); ul.append(li)
    });
    m.append(ul); c.append(m)
  }
  function director(k) {
    const d = el('section', 'kpanel k-dir'), loi = el('img', 'loi'); loi.src = 'loi.svg'; loi.alt = 'Loi'; loi.width = 96; loi.height = 112;
    d.append(kph(el('i', 'pip' + (k && !k.viejo ? '' : ' off')), 'director'), loi, dymo('Loi')); return d
  }
  function vacio(c) {
    const a = el('div', 'k-arriba k-sin'), p = el('div', 'kpanel k-nada');
    p.append(el('p', 'dice', 'Sin señal del PC.'), el('p', 's', 'Todavía no ha llegado nada de tu equipo. Cuando el PC esté encendido y con red, verás aquí quién trabaja, la cola y lo hecho hoy.'));
    a.append(director(null), p); c.append(a);
    const fila = el('div', 'k-apagados'), tb = el('section', 'kpanel k-tablero fantasma'), ol = el('ol', 'tb');
    ['trabajando', 'en cola', 'hechas hoy'].forEach(t => { const d = el('div', 'kpanel kstat'); d.append(el('span', 'mono', t), ledEl('apagado', '--', t + ': sin datos')); fila.append(d) });
    tb.append(kph(mtx('SALIDAS', 'salidas'), 'cola de tareas', 'sin datos'));
    for (let i = 0; i < 3; i++) { const li = el('li', 'sal'), t = el('span', 't'); li.setAttribute('aria-hidden', 'true'); t.append(el('i', 'barra-f'), el('i', 'barra-f corta')); li.append(el('b', 'hm', '--:--'), t, el('i', 'pip off')); ol.append(li) }
    tb.append(ol); c.append(fila, tb)
  }
  function vSala(c, k) {
    const n = k.ahora.length, st = el('section', 'kpanel k-cifras');
    const cifra = (v, txt, sub) => { const d = el('div', 'kc'); d.append(ledEl(v ? '' : 'apagado', dos(v), v + ' ' + txt), el('b', null, txt), el('span', 's', sub)); return d };
    st.append(cifra(n, 'trabajando', n ? 'ahora' : 'nadie ahora'), cifra(k.cola, 'en cola', k.cola ? 'esperan turno' : 'cola vacía'),
      cifra(k.hechas, 'hechas hoy', k.hecho.length && k.hecho[0].h ? 'la última, ' + k.hecho[0].h : k.hechas ? 'hoy' : 'aún ninguna'));
    c.append(st);
    const tb = el('section', 'kpanel k-tb'), ol = el('ol', 'k-lista');
    tb.append(kph(el('i', 'pip blanco' + (n ? ' late' : '')), 'cola de tareas', k.salidas.length ? String(k.salidas.length) : ''));
    const EST = { curso: 'en curso', cola: 'en cola', hecha: 'hecha' };
    k.salidas.forEach(x => {
      const li = el('li', x.e), t = el('span', 'tt');
      t.append(el('b', null, x.t), el('span', 's', [x.rol, EST[x.e]].filter(Boolean).join(' · ')));
      li.append(el('span', 'hm', x.h || '--:--'), t);
      if (x.e !== 'hecha') li.append(el('i', 'pip' + (x.e === 'curso' ? ' blanco late' : ' off')));
      ol.append(li)
    });
    if (!k.salidas.length) ol.append(el('li', 'nada', 'Tablero vacío: no hay tareas en marcha ni en cola.'));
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
  function planPanel(p, g) {
    const l = el('section', 'kpanel gasto k-plan'), ci = el('div', 'cifra'), rg = el('div', 'regla2'), fi = el('i'), mk = el('b');
    l.append(kph(el('i', 'pip' + (p.pasa ? ' late' : '')), 'uso del plan', p.de ? 'dato ' + p.de : 'semana'));
    ci.append(ledEl(p.pct == null ? 'apagado' : 'brilla' + (p.pasa ? ' rojo' : ''), p.pct == null ? '--' : String(Math.round(p.pct)), p.pct == null ? 'uso del plan: sin dato' : Math.round(p.pct) + ' por ciento'),
      el('span', 'mono', p.tope == null ? '%' : '% de ' + p.tope + ' %'));
    fi.style.setProperty('--p', (p.pct == null ? 0 : Math.min(100, p.pct)) + '%'); mk.style.setProperty('--p', (p.tope == null ? 100 : p.tope) + '%'); rg.append(fi, mk);
    const s = el('p', 's'), tuyo = p.tope == null ? null : Math.round((100 - p.tope) * 10) / 10;
    if (p.pct == null) s.append(el('b', null, 'Sin dato.'), ' Loi aún no ha apuntado el uso real de esta semana.' + (g ? ' El Kingdom calcula ' + g.cifra + ' ' + g.tope + '.' : ''));
    else if (p.pasa) s.append(el('b', null, 'En el tope.'), ' El Kingdom se para hasta que se renueve' + (tuyo ? '; el ' + String(tuyo).replace('.', ',') + ' % que queda es tuyo.' : '.'));
    else if (p.queda == null) s.append(el('b', null, 'Uso de la semana.'));
    else s.append(el('b', null, 'Quedan ' + String(p.queda).replace('.', ',') + ' puntos'), ' hasta el tope' + (tuyo ? '; el ' + String(tuyo).replace('.', ',') + ' % de arriba es tuyo.' : '.'));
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
    const activos = k.equipo.filter(m => m.curso || m.cola), reposo = k.equipo.filter(m => !m.curso && !m.cola);
    activos.concat(reposo).forEach((m, i) => {
      const li = el('li', 'mod' + (m.curso ? ' on' : m.cola ? '' : ' reposo')), nom = el('div', 'nom'), cnt = el('div', 'cnt');
      li.style.setProperty('--i', i);
      if (i === activos.length && reposo.length) ul.append(el('li', 'mods-sep mono', 'en reposo · ' + reposo.length));
      nom.append(dymo(m.rol)); if (m.curso || m.cola) nom.append(el('span', 's', m.curso ? (m.tarea && m.curso === 1 ? m.tarea : m.curso + ' en curso') + (m.cola ? ' · +' + m.cola : '') : m.cola + ' en cola'));
      cnt.append(ledEl(m.hechas ? '' : 'apagado', dos(m.hechas), m.hechas + (k.equipoDe === 'hoy' ? ' hechas hoy' : ' hechas')));
      li.append(el('i', 'pip' + (m.curso ? ' late' : m.cola ? ' blanco' : ' off')), nom, cnt); ul.append(li)
    });
    if (!k.equipo.length) ul.append(el('li', 'mod nada', 'El PC aún no ha subido tareas con su rol.'));
    r.append(ul); c.append(r)
  }
  function vCalidad(c, k) {
    const q = k.calidad;
    if (!q) {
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

  let correo = '';
  async function arranca() {
    if (!LiosNube.listo) { $('#acceso').hidden = false; $('#formAcceso').hidden = true; $('#accesoTexto').textContent = 'Falta configurar la app (config.js).'; return }
    const entra = async () => { const s = await LiosNube.sesion(); $('#acceso').hidden = !!s; if (s) { await LiosNube.subir().catch(() => {}); estado(); carga(); if (act === TABS.indexOf('kingdom')) kingdom() } };
    LiosNube.alCambiar(() => { entra() }); await entra();
    $('#formAcceso').onsubmit = async e => {
      e.preventDefault(); correo = $('#correo').value.trim(); $('#accesoErr').textContent = '';
      try { await LiosNube.enlace(correo); $('#accesoTexto').textContent = 'Enlace enviado. Copia el enlace del correo (mantén pulsado el botón) y pégalo aquí, o pega la llave de Ajustes de LiOS en el navegador.'; $('#formCodigo').hidden = false }
      catch (x) { $('#accesoErr').textContent = /rate|second|segundo/i.test(x && x.message || '') ? 'Espera un minuto antes de pedir otro enlace.' : 'No se pudo mandar el enlace.'; $('#formCodigo').hidden = false }
    };
    $('#formCodigo').onsubmit = async e => { e.preventDefault(); $('#accesoErr').textContent = ''; try { await LiosNube.codigo(correo, $('#codigo').value.trim()) } catch (x) { $('#accesoErr').textContent = 'Código no válido o caducado.' } }
  }

  inicia();
  if ('serviceWorker' in navigator) {
    const habia = !!navigator.serviceWorker.controller; let nueva = false;
    navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}) })).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!habia || nueva) return; nueva = true; if (document.hidden || !$('#acceso').hidden) location.reload(); else document.addEventListener('visibilitychange', () => { if (document.hidden) location.reload() }, { once: true }) });
  }
})();

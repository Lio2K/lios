/* LiOS · escenario 3D de la app (#1882, sale de diseno/lios-escena.js, aprobado en #1871). Un solo lienzo three.js (vendor/three.min.js, local) detrás de toda la app:
   Diferencias con la maqueta: sin datos inventados; la barra de Kai se monta con `kai(kg)` cuando la sección entrenador sabe el peso (#1889). Cada estación solo construye su objeto si `datos` trae lo suyo (kg, habitos, dias, edificios);
   si no, queda el suelo con su luz y la cámara vuela igual. El aro se repinta con datos reales (`aro.pinta(cuentas)`) y sigue la hora (`aro.hora(h)`).
   un objeto por pestaña, colocados en fila; cambiar de pestaña es un vuelo de cámara por el mismo suelo.
     0 aro del día · 1 barra con sus discos · 2 fichas de hábitos · 3 taco de calendario · 4 cajas del Kingdom
   Uso: const e = LiosEscena(canvas, {quieto, datos, alFicha(i)}); devuelve null si no hay WebGL (plan B en lios.html).
   Coste: densidad máxima 2, una luz con sombra (1024), solo se dibuja la estación a la vista; en reposo va a ~30 fps y se para con la página oculta. */
/* Etiquetas troqueladas de los proyectos (G4): cada una con su silueta y su material, para que no haya dos iguales.
     zacu = tique holográfico con borde blanco · órbita = óvalo de vinilo negro · kingdom = kraft cortado con tijera de picos
     overgod = vinilo negro con chaflán, sin cromo ni brillo (N6) · lios = romboide de cromo
   Se pinta centrada en el origen del contexto 2D, en una caja de W×H. La usan la textura de cada caja y la miniatura de la lista. */
function LiosEtiqueta(x, n, W, H, txt, letra) {
  const w = W / 2, h = H / 2, PI = Math.PI, B = Math.max(3, H * .08);
  const F = {
    zacu() { const c = H * .2, r = H * .2; x.beginPath(); x.moveTo(-w + c, -h); x.lineTo(w - c, -h); x.quadraticCurveTo(w, -h, w, -h + c); x.lineTo(w, -r); x.arc(w, 0, r, -PI / 2, PI / 2, true); x.lineTo(w, h - c); x.quadraticCurveTo(w, h, w - c, h); x.lineTo(-w + c, h); x.quadraticCurveTo(-w, h, -w, h - c); x.lineTo(-w, r); x.arc(-w, 0, r, PI / 2, -PI / 2, true); x.lineTo(-w, -h + c); x.quadraticCurveTo(-w, -h, -w + c, -h); x.closePath() },
    'órbita'() { x.beginPath(); x.ellipse(0, 0, w, h, 0, 0, 2 * PI) },
    kingdom() { const t = H * .085, nx = Math.max(3, Math.round(W / (t * 2.4))), ny = Math.max(2, Math.round(H / (t * 2.4))); x.beginPath(); for (let i = 0; i <= nx * 2; i++) x.lineTo(-w + W * i / (nx * 2), -h + (i % 2 ? t : 0)); for (let i = 1; i <= ny * 2; i++) x.lineTo(w - (i % 2 ? t : 0), -h + H * i / (ny * 2)); for (let i = 1; i <= nx * 2; i++) x.lineTo(w - W * i / (nx * 2), h - (i % 2 ? t : 0)); for (let i = 1; i < ny * 2; i++) x.lineTo(-w + (i % 2 ? t : 0), h - H * i / (ny * 2)); x.closePath() },
    overgod() { const c = H * .3; x.beginPath(); x.moveTo(-w + c, -h); x.lineTo(w - c, -h); x.lineTo(w, -h + c); x.lineTo(w, h - c); x.lineTo(w - c, h); x.lineTo(-w + c, h); x.lineTo(-w, h - c); x.lineTo(-w, -h + c); x.closePath() },
    lios() { const s = H * .34; x.beginPath(); x.moveTo(-w + s, -h); x.lineTo(w, -h); x.lineTo(w - s, h); x.lineTo(-w, h); x.closePath() }
  }, forma = F[n] || F.overgod, borde = { zacu: '#ffffff', 'órbita': '#f4f4f5', lios: '#ffffff' }[n], dentro = f => { x.save(); x.scale((W - 2 * B) / W, (H - 2 * B) / H); forma(); x.restore(); f() };
  x.save(); x.lineJoin = 'round';
  /* la pegatina entera hace sombra sobre el cartón */
  x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = H * .1; x.shadowOffsetY = H * .045; forma();
  let tinta = '#09090b', ancho = .74;
  if (n === 'zacu') { x.fillStyle = borde; x.fill(); x.shadowColor = 'transparent'; dentro(() => { const q = x.createConicGradient(3.6, 0, 0);['#f9a8d4', '#fde68a', '#bef264', '#7dd3fc', '#c4b5fd', '#f9a8d4'].forEach((c, i) => q.addColorStop(i / 5, c)); x.fillStyle = q; x.fill(); const b = x.createLinearGradient(-w, -h, w, h); b.addColorStop(.3, 'rgba(255,255,255,0)'); b.addColorStop(.46, 'rgba(255,255,255,.8)'); b.addColorStop(.53, 'rgba(255,255,255,0)'); x.fillStyle = b; x.fill() }); ancho = .7 }
  else if (n === 'órbita') { x.fillStyle = borde; x.fill(); x.shadowColor = 'transparent'; dentro(() => { x.fillStyle = '#0b0b0d'; x.fill(); const b = x.createLinearGradient(0, -h, 0, h); b.addColorStop(0, 'rgba(255,255,255,.16)'); b.addColorStop(.45, 'rgba(255,255,255,0)'); x.fillStyle = b; x.fill() }); tinta = '#fafafa'; ancho = .64 }
  else if (n === 'kingdom') { x.fillStyle = '#e2c79c'; x.fill(); x.shadowColor = 'transparent'; x.save(); x.clip(); for (let i = 0; i < 260; i++) { x.fillStyle = Math.random() < .5 ? `rgba(255,255,255,${Math.random() * .16})` : `rgba(90,52,20,${Math.random() * .16})`; x.fillRect(-w + Math.random() * W, -h + Math.random() * H, W * (.02 + Math.random() * .14), Math.max(1, H * .012)) } x.restore(); x.strokeStyle = 'rgba(74,42,18,.6)'; x.lineWidth = Math.max(1, H * .022); x.setLineDash([H * .08, H * .06]); x.strokeRect(-w + H * .17, -h + H * .17, W - H * .34, H - H * .34); x.setLineDash([]); tinta = '#3a2413'; ancho = .68 }
  else if (n === 'lios') { x.fillStyle = borde; x.fill(); x.shadowColor = 'transparent'; dentro(() => { const q = x.createLinearGradient(0, -h, 0, h); q.addColorStop(0, '#ffffff'); q.addColorStop(.62, '#c3c7d3'); q.addColorStop(.74, '#a9aebd'); q.addColorStop(.77, '#2e3039'); q.addColorStop(.83, '#8b90a2'); q.addColorStop(1, '#f1f2f6'); x.fillStyle = q; x.fill() }); ancho = .6 }
  else { x.fillStyle = '#060607'; x.fill(); x.shadowColor = 'transparent'; dentro(() => { x.strokeStyle = 'rgba(244,244,245,.5)'; x.lineWidth = Math.max(1.5, H * .028); x.stroke() }); tinta = '#f4f4f5'; ancho = .7 }
  let px = Math.round(H * .68); x.textAlign = 'center'; x.textBaseline = 'middle'; do { px -= 2; x.font = letra(px) } while (px > 8 && x.measureText(txt).width > W * ancho);
  const dy = n === 'lios' ? -H * .05 : H * .03;
  x.fillStyle = tinta; x.fillText(txt, -W * .012, dy); x.restore()
}
function LiosEscena(cv, o) {
  const T = window.THREE; if (!T) return null; let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }) } catch (e) { return null }
  const TAU = Math.PI * 2, D = o.datos, PASO = 5.5, HF = 27 * Math.PI / 180;
  const css = getComputedStyle(document.documentElement), hex = n => n[0] === '#' ? n : css.getPropertyValue(n).trim(), col = n => new T.Color(hex(n));
  const ROT = 'italic 900 %px Anybody,"Arial Black","Segoe UI Black","Roboto Black",system-ui,sans-serif', letra = px => ROT.replace('%', px);
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const S = new T.Scene(), FONDO = col('--fondo'); S.background = FONDO; S.fog = new T.Fog(FONDO, 6.5, 13);
  const C = new T.PerspectiveCamera(30, 1, .1, 60);

  /* entorno: estudio negro con una caja de luz arriba, dos laterales y un horizonte fino (el cromo se lee por lo que refleja) */
  (() => {
    const e = new T.Scene(), luz = (w, h, x, y, z, i, c = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m) };
    e.add(new T.Mesh(new T.SphereGeometry(30, 16, 8), new T.MeshBasicMaterial({ color: 0x020203, side: T.BackSide })));
    luz(14, 7, 0, 10, 3, 9); luz(4, 10, -10, 3, 4, 6); luz(3, 10, 10, 2, -1, 4, 0xdfe8ff); luz(18, .5, 0, .6, -10, 5); luz(16, 5, 0, 8, 12, 5); luz(5, 1.2, -3, 1.6, 12, 3); luz(9, .4, 0, -1.5, 12, 2);
    const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(e, .03).texture; pm.dispose()
  })();
  S.add(new T.HemisphereLight(0xffffff, 0x0a0a0c, .3));
  const L = new T.DirectionalLight(0xffffff, 2.4); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.radius = 5; L.shadow.bias = -.0006; L.shadow.normalBias = .025;
  Object.assign(L.shadow.camera, { left: -3.4, right: 3.4, top: 3.6, bottom: -2.2, near: 1, far: 20 }); S.add(L, L.target);
  const suelo = new T.Mesh(new T.PlaneGeometry(90, 40), new T.MeshStandardMaterial({ color: 0x121215, roughness: .38, metalness: .25 })); suelo.rotation.x = -Math.PI / 2; suelo.position.x = PASO * 2; suelo.receiveShadow = true; S.add(suelo);

  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t };
  const charco = lienzo(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w) });
  const cromo = (r = .16) => new T.MeshPhysicalMaterial({ color: 0xe4e4e7, metalness: 1, roughness: r, clearcoat: .5, clearcoatRoughness: .2 });
  const sombra = m => { m.castShadow = true; m.receiveShadow = true; return m };
  const EST = [];
  const oscuro = lienzo(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.55, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w) });
  /* sombra de contacto: lo que se apoya en el suelo lo oscurece justo debajo (lección #1124) */
  const contacto = (g, x, z, w, d, op = .7) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: oscuro, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .008, z); m.renderOrder = 1; g.add(m); return m };
  /* encuadre por alto (lección #1764): la distancia de la cámara sale del hueco libre de la pantalla, no de un valor fijo */
  const porAlto = (e, hu, wu, fh, fw, mira, dir) => () => { const H = Math.min((e.banda || 300) * fh, ANCHO * fw * hu / wu), d = ANCHO * hu / (2 * Math.tan(HF / 2) * H); return { cam: new T.Vector3(...dir).normalize().multiplyScalar(d).add(new T.Vector3(...mira)), mira: new T.Vector3(...mira), ox: 0 } };
  function estacion(i, luzCol, cam, mira, ox = 0) {
    const g = new T.Group(); g.position.x = i * PASO; S.add(g);
    const c = new T.Mesh(new T.CircleGeometry(3, 48), new T.MeshBasicMaterial({ map: charco, color: col(luzCol), transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false })); c.rotation.x = -Math.PI / 2; c.position.y = .004; g.add(c);
    EST[i] = { g, cam: new T.Vector3(...cam), mira: new T.Vector3(...mira), ox, y: 240, gira: null, base: 0, lim: .8 }; return g
  }

  /* movimiento: todo es función del tiempo, para poder congelar un fotograma (?auto=…&ms=N) */
  const muelle = k => { const c = 1.1, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q }, entra = k => 1 - Math.pow(1 - k, 3), rebote = k => { const c = 2.2, q = k - 1; return 1 + (c + 1) * q * q * q + c * q * q }, vuelta = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const tw = []; let reloj = null, parado = false, pid = 0, ult = 0, vivo = !o.quieto, arrastre = false;
  const ahora = () => reloj ?? performance.now();
  function anima(dur, fn, ease = muelle, ret = 0, cam = false) { if (cam) for (let i = tw.length; i--;) if (tw[i].cam) { tw[i].fin && tw[i].fin(); tw.splice(i, 1) } if (o.quieto) { fn(1, 1); pide(); return } const a = { t0: ahora() + ret, ret, dur, fn, ease, cam }; tw.push(a); pide(); return a }
  function paso() { const t = ahora(); for (let i = 0; i < tw.length; i++) { const a = tw[i], k = (t - a.t0) / a.dur; if (k < 0) continue; a.fn(a.ease(Math.min(1, k)), Math.min(1, k)); if (k >= 1) tw.splice(i--, 1) } }
  function pide() { if (!pid && !parado) pid = requestAnimationFrame(cuadro) }
  function cuadro(t) { pid = 0; paso(); const activo = tw.length || arrastre; if (!activo && vivo && t - ult < 32) return pide(); ult = t; if (vivo) vida(t); encuadra(); R.render(S, C); if (activo || (vivo && !document.hidden)) pide() }

  /* cámara */
  const cam = { p: new T.Vector3(), m: new T.Vector3(), y: 240, ox: 0, i: 0 }; let ANCHO = 1, ALTO = 1;
  function pose(i) { const e = EST[i], s = typeof e.alt === 'function' ? e.alt() : e.alt || e; return { p: s.cam.clone().setX(s.cam.x + i * PASO), m: s.mira.clone().setX(s.mira.x + i * PASO), y: e.y + (s.dy || 0), ox: s.ox || 0 } }
  let retro = 0;
  function encuadra() { for (const q of EST) q.pre && q.g.visible && q.pre(); C.position.copy(cam.p); C.position.z += retro * 3.2; C.position.y += retro * .5; C.lookAt(cam.m); C.setViewOffset(ANCHO, ALTO, -cam.ox * ANCHO, ALTO / 2 - cam.y + retro * 70, ANCHO, ALTO); L.position.set(cam.m.x - 3, 6.5, 5); L.target.position.set(cam.m.x, 0, 0) }
  function pon(q) { cam.p.copy(q.p); cam.m.copy(q.m); cam.y = q.y; cam.ox = q.ox }
  function mide() { const w = cv.clientWidth || 390, h = cv.clientHeight || 664; ANCHO = w; ALTO = h; R.setSize(w, h, false); C.aspect = w / h; C.fov = 2 * Math.atan(Math.tan(HF / 2) / C.aspect) * 180 / Math.PI; C.updateProjectionMatrix(); pide() }
  function visibles(a, b) { EST.forEach((e, i) => e.g.visible = i >= Math.min(a, b) && i <= Math.max(a, b)) }
  function ir(i, ms = 520) {
    const de = { p: cam.p.clone(), m: cam.m.clone(), y: cam.y, ox: cam.ox }, a = pose(i), desde = cam.i, lejos = Math.abs(i - desde); visibles(desde, i); cam.i = i;
    anima(ms, (k, lin) => { const z = Math.sin(Math.PI * lin) * .5 * Math.min(lejos, 2); cam.p.lerpVectors(de.p, a.p, k); cam.p.z += z; cam.m.lerpVectors(de.m, a.m, k); cam.y = de.y + (a.y - de.y) * k; cam.ox = de.ox + (a.ox - de.ox) * k; if (lin >= 1) visibles(i, i) }, muelle, 0, true)
  }
  function va(a, ms) { const de = { p: cam.p.clone(), m: cam.m.clone(), y: cam.y, ox: cam.ox }; anima(ms, k => { cam.p.lerpVectors(de.p, a.p, k); cam.m.lerpVectors(de.m, a.m, k); cam.y = de.y + (a.y - de.y) * k; cam.ox = de.ox + (a.ox - de.ox) * k }, muelle, 0, true) }
  function pantalla(v) { const q = v.clone().project(C); return { x: (q.x + 1) / 2 * ANCHO, y: (1 - q.y) / 2 * ALTO } }

  /* ── 0 · aro del día: 24 h, lo gastado a oscuras, una cuenta por cosa ── */
  const aro = (() => {
    const g = estacion(0, '#ffe2c4', [0, 1.42, 5.95], [0, 1.17, 0]), giro = new T.Group(); giro.position.y = 1.17; g.add(giro);
    const R1 = 1, r = .17, ang = h => -Math.PI / 2 - TAU * h / 24; let AH = D.ahora;
    const fut = sombra(new T.Mesh(new T.BufferGeometry(), cromo(.13))); fut.rotation.z = ang(24);
    const pas = sombra(new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ color: 0x2c2c31, metalness: .35, roughness: .78 })));
    const filo = new T.Mesh(new T.TorusGeometry(R1, r * 1.05, 24, 6, .03), new T.MeshBasicMaterial({ color: 0xffffff })); giro.add(fut, pas, filo);
    const mT = new T.MeshBasicMaterial({ color: 0x09090b }), mP = new T.MeshBasicMaterial({ color: 0x5b5b63 }), marcas = [];
    for (let h = 0; h < 24; h++) { const a = ang(h), gr = h % 6 === 0, m = new T.Mesh(new T.BoxGeometry(gr ? .15 : .07, gr ? .026 : .014, .02), mT); m.position.set(Math.cos(a) * R1, Math.sin(a) * R1, r * .985); m.rotation.z = a; giro.add(m); marcas.push(m) }
    /* lo gastado (apagado) y lo que queda (cromo) salen de la hora: la app la pone al día cada minuto */
    function hora(h) { AH = Math.max(.01, Math.min(23.99, h)); const fr = AH / 24; fut.geometry.dispose(); fut.geometry = new T.TorusGeometry(R1, r, 40, 160, TAU * (1 - fr)); pas.geometry.dispose(); pas.geometry = new T.TorusGeometry(R1, r, 40, 160, TAU * fr); pas.rotation.z = ang(AH); filo.rotation.z = ang(AH) - .015; marcas.forEach((m, i) => m.material = i > AH ? mT : mP); pide() }
    hora(AH);
    const dentro = new T.PointLight(0xffe2c4, 2.2, 3.2, 1.6); dentro.position.set(0, 0, .1); giro.add(dentro);
    const cuentas = [];
    const selloT = lienzo(384, 128, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, hex('--sello2')); q.addColorStop(1, hex('--sello')); x.fillStyle = q; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 22); x.fill(); x.strokeStyle = 'rgba(243,220,196,.5)'; x.lineWidth = 4; x.beginPath(); x.roundRect(17, 17, w - 34, h - 34, 13); x.stroke(); x.fillStyle = '#f3dcc4'; let px = 58; do { px -= 2; x.font = letra(px) } while (x.measureText('apuntado').width > w - 76); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('apuntado', w / 2 - 3, h / 2 + 3) });
    const recta = q => { q = Math.atan2(Math.sin(q), Math.cos(q)); return q > Math.PI / 2 ? q - Math.PI : q < -Math.PI / 2 ? q + Math.PI : q };
    const mundo = (a, q, z) => new T.Vector3(Math.cos(a) * q, Math.sin(a) * q, z).applyMatrix4(giro.matrixWorld), alDia = () => { encuadra(); C.updateMatrixWorld(); giro.updateWorldMatrix(true, false) };
    function cuenta(c) { const k = col(c.col), ido = c.h + c.d <= AH, em = ido ? .03 : c.col === '--papel' ? .1 : .5, m = sombra(new T.Mesh(new T.TorusGeometry(R1, r * 1.09, 28, Math.max(12, Math.round(c.d * 16)), TAU * c.d / 24), new T.MeshPhysicalMaterial({ color: ido ? k.clone().multiplyScalar(.16) : k, emissive: k, emissiveIntensity: em, roughness: c.col === '--papel' ? .4 : .22, clearcoat: 1, clearcoatRoughness: .1 }))); m.rotation.z = ang(c.h + c.d); m.userData = { toca: 'cuenta', i: cuentas.length, em }; giro.add(m); cuentas.push(m); return m }
    (D.cuentas || []).forEach(cuenta);
    /* quita las cuentas y pone otras (datos reales recargados); sin animación */
    function pinta(l) { for (const m of giro.children.slice()) if (m.userData.toca === 'cuenta' || m.userData.pasajero) { giro.remove(m); m.geometry.dispose(); m.material.dispose() } cuentas.length = 0; l.forEach(cuenta); pide() }
    const e = EST[0]; e.gira = giro; e.base = -.14; e.lim = 1.1; giro.rotation.y = e.base; e.alt = porAlto(e, 2.4, 2.4, .965, .94, [0, 1.17, 0], [0, .042, 1]);
    return {
      hora, pinta,
      /* centro del aro en pantalla y radio del tubo: el vuelo de soltar rodea el aro por fuera, sin tapar la hora del centro (pendiente 4 de la ronda 5) */
      centro() { alDia(); const c = pantalla(mundo(0, 0, r)), b = pantalla(mundo(0, R1 + r, r)), d = pantalla(mundo(Math.PI / 2, R1 + r, r)); return { x: c.x, y: c.y, radio: Math.max(Math.hypot(b.x - c.x, b.y - c.y), Math.hypot(d.x - c.x, d.y - c.y)) } },
      sel(i) { cuentas.forEach((m, j) => { const a = m.material.emissiveIntensity, b = m.userData.em * (j === i ? 2.2 : 1) + (j === i ? .12 : 0); if (a !== b) anima(350, k => m.material.emissiveIntensity = a + (b - a) * k, entra) }) },
      pon(c, ret = 0, dest, alSello) {
        const m = cuenta(c), em = m.userData.em, e0 = EST[0], a = ang(c.h + c.d / 2); m.visible = false;
        anima(520, k => { m.visible = true; m.scale.setScalar(1.14 - .14 * k); m.material.emissiveIntensity = em + 1.6 * (1 - Math.min(1, k)) }, rebote, ret);
        anima(800, (k, l) => { e0.volviendo = l < 1; giro.rotation.y = e0.base + (l < 1 ? TAU * k : 0) }, vuelta, ret + 100);
        /* la cuenta nueva lleva su hora escrita a lo ancho del tubo: es el mismo «16:30» con el que aterriza la chapa */
        const hh = Math.floor(c.h) + ':' + String(Math.round(c.h % 1 * 60)).padStart(2, '0'), ht = lienzo(256, 96, (x, w, h) => { x.fillStyle = '#09090b'; x.textAlign = 'center'; x.textBaseline = 'middle'; let px = 86; do { px -= 2; x.font = letra(px) } while (x.measureText(hh).width > w - 14); x.fillText(hh, w / 2 - 2, h / 2 + 4) });
        const hm = new T.Mesh(new T.PlaneGeometry(.31, .116), new T.MeshBasicMaterial({ map: ht, transparent: true, depthWrite: false })); hm.position.set(Math.cos(a) * R1, Math.sin(a) * R1, r * 1.09 + .004); hm.rotation.z = recta(a); hm.visible = false; hm.renderOrder = 2; hm.userData.pasajero = 1; giro.add(hm);
        /* la hora crece y encoge con la cuenta al aterrizar: si no, el tubo hinchado la tapa a medias */
        anima(520, k => { const q = 1.14 - .14 * k; hm.visible = true; hm.scale.setScalar(q); hm.position.set(Math.cos(a) * R1 * q, Math.sin(a) * R1 * q, (r * 1.09 + .004) * q + .004) }, rebote, ret);
        /* el sello va a lo largo del tubo, centrado en la cuenta y más estrecho que ella: no asoma al hueco del aro */
        const s = new T.Mesh(new T.PlaneGeometry(.6, .2), new T.MeshBasicMaterial({ map: selloT, transparent: true, depthWrite: false })); s.position.set(Math.cos(a) * R1, Math.sin(a) * R1, r * 1.09 + .02); s.rotation.z = recta(a + Math.PI / 2) + .05; s.visible = false; s.renderOrder = 3; s.userData.pasajero = 1; giro.add(s);
        anima(340, (k, l) => { s.visible = true; s.scale.setScalar(2.3 - 1.3 * k); if (l > .4) hm.visible = false }, rebote, ret + 860);
        /* el sello es pasajero (lección #1839): se lee 600 ms y se aparta hasta debajo del nombre, en el centro del aro, donde lo releva el sello de
           la interfaz; la cuenta se queda con su hora a la vista. `dest` es el centro y el ancho de ese sello en pantalla */
        const zs = s.position.z, p0 = (alDia(), pantalla(mundo(0, 0, zs))), ux = pantalla(mundo(0, 1, zs)), uy = pantalla(mundo(Math.PI / 2, 1, zs)), ax = ux.x - p0.x, ay = ux.y - p0.y, bx = uy.x - p0.x, by = uy.y - p0.y, det = ax * by - bx * ay;
        const dx = dest ? dest.x - p0.x : 0, dy = dest ? dest.y - p0.y : 0, u1 = dest ? (dx * by - bx * dy) / det : s.position.x * .5, v1 = dest ? (ax * dy - dx * ay) / det : s.position.y * .5, e1 = dest ? dest.w / (Math.hypot(ax, ay) * .6) : .8, u0 = s.position.x, v0 = s.position.y, r0 = s.rotation.z, cu = u0 * .86, cv = v1 - .04 /* curva por el hueco del aro: no cruza el nombre ni las otras cuentas */;
        anima(380, (k, l) => { hm.visible = true; const j = 1 - k; s.position.x = j * j * u0 + 2 * j * k * cu + k * k * u1; s.position.y = j * j * v0 + 2 * j * k * cv + k * k * v1; s.scale.setScalar((1 + (e1 - 1) * k) * (1 + .16 * Math.sin(Math.PI * Math.min(1, l)))); s.rotation.z = r0 + (.052 - r0) * k; if (l >= 1) { s.visible = false; alSello && alSello() } }, vuelta, ret + 1800);
        /* el golpe de luz: la lámpara de dentro salta y vuelve mientras el aro da la vuelta */
        anima(900, (k, l) => { dentro.intensity = 2.2 + 9 * Math.sin(Math.PI * l) }, entra, ret); return cuentas.length - 1
      },
      /* dónde cae en pantalla la cuenta de esa hora: centro, grosor del tubo, largo del tramo y ángulo del radio */
      caja(h, d) { alDia(); const a = ang(h + d / 2), c = pantalla(mundo(a, R1, r)), o0 = pantalla(mundo(a, R1 - r, r)), o1 = pantalla(mundo(a, R1 + r, r)), t = pantalla(mundo(a + TAU * d / 48, R1, r)); return { x: c.x, y: c.y, ancho: Math.hypot(o1.x - o0.x, o1.y - o0.y), largo: 2 * Math.hypot(t.x - c.x, t.y - c.y), ang: Math.atan2(o1.y - o0.y, o1.x - o0.x) } },
      punto(h) { const a = ang(h); encuadra(); C.updateMatrixWorld(); giro.updateWorldMatrix(true, false); return pantalla(new T.Vector3(Math.cos(a) * R1, Math.sin(a) * R1, r + .055).applyMatrix4(giro.matrixWorld)) }
    }
  })();

  /* ── 1 · barra: los discos son el dato (qué cargar por lado); el halo es el descanso ── */
  /* la barra se monta la primera vez que llega un peso (`kai(kg)`, #1889): sin peso queda el suelo con su luz */
  estacion(1, '#dfe8ff', [-.3, 1.25, 6.7], [-.43, .62, 0]);
  let barra = null;
  const haceBarra = () => {
    const g = EST[1].g, eje = new T.Group(); eje.position.y = .62; g.add(eje);
    const e = EST[1]; e.gira = eje; e.base = 1.0; e.lim = .4; eje.rotation.y = e.base; e.ses = porAlto(e, 1.24, 1.42, .8, 1.04, [-.52, .62, 1.5], [.05, .1, 1]); contacto(g, -.45, 0, 3.4, 1.5, .55);
    const cil = (r, l, m, x = 0) => { const c = sombra(new T.Mesh(new T.CylinderGeometry(r, r, l, 40), m)); c.rotation.z = Math.PI / 2; c.position.x = x; eje.add(c); return c };
    cil(.04, 2.64, cromo(.42)); for (const s of [-1, 1]) { cil(.075, .92, cromo(.2), s * 1.78); cil(.13, .06, cromo(.18), s * 1.32) }
    const TIPO = { 20: [.62, .11, '--m-fin'], 10: [.5, .09, '--d10'], 5: [.4, .07, '--papel'], 2.5: [.3, .055, '--m-des'], 1.25: [.23, .045, '#a1a1aa'] }, caras = {}, canto = new T.MeshStandardMaterial({ color: 0x0d0d0f, roughness: .55, metalness: .15 });
    const cara = kg => caras[kg] || (caras[kg] = (() => {
      const t = lienzo(512, 512, (x, w) => {
        const c = w / 2; x.fillStyle = '#0b0b0d'; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 2; for (const q of [.97, .52, .34]) { x.beginPath(); x.arc(c, c, c * q, 0, TAU); x.stroke() }
        x.strokeStyle = hex(TIPO[kg][2]); x.lineWidth = c * .26; x.beginPath(); x.arc(c, c, c * .74, 0, TAU); x.stroke();
        x.fillStyle = '#09090b'; x.font = letra(c * .24); x.textAlign = 'center'; x.textBaseline = 'middle'; const n = String(kg).replace('.', ',');
        for (const a of [0, Math.PI]) { x.save(); x.translate(c, c); x.rotate(a); x.fillText(n, 0, -c * .735); x.restore() }
        const h = x.createRadialGradient(c, c, c * .08, c, c, c * .2); h.addColorStop(0, '#2a2a2e'); h.addColorStop(.6, '#9a9aa2'); h.addColorStop(1, '#3a3a40'); x.fillStyle = h; x.beginPath(); x.arc(c, c, c * .2, 0, TAU); x.fill()
      }); return new T.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .4, roughness: .5, metalness: .1 })
    })());
    /* el peso, en letra gigante detrás de la barra: se lee desde el suelo del gimnasio y da fondo a la escena */
    const rc = document.createElement('canvas'); rc.width = 1024; rc.height = 320; const rt = new T.CanvasTexture(rc); rt.colorSpace = T.SRGBColorSpace; rt.anisotropy = 4;
    const rm = new T.Mesh(new T.PlaneGeometry(3.3, 1.03), new T.MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false })); rm.position.set(-.38, 1.52, -1.7); g.add(rm);
    function rotulo(kg) { const x = rc.getContext('2d'), n = String(kg).replace('.', ','); let px = 256, w, wk; do { px -= 8; x.font = letra(px * .3); wk = x.measureText('kg').width; x.font = letra(px); w = x.measureText(n).width } while (w + wk + 24 > 990); const x0 = (1024 - w - wk - 24) / 2; x.clearRect(0, 0, 1024, 320); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#fafafa'; x.fillText(n, x0, 270); x.font = letra(px * .3); x.fillStyle = '#8a8a93'; x.fillText('kg', x0 + w + 24, 270); rt.needsUpdate = true; pide() }
    const lados = [-1, 1].map(s => ({ s, g: eje.add(new T.Group()).children.at(-1), tope: cil(.105, .13, cromo(.22), s * 1.5) })); let puesto = [];
    const reparto = kg => { let q = (kg - 20) / 2; const l = []; for (const p of [20, 10, 5, 2.5, 1.25]) while (q >= p - 1e-6) { l.push(p); q -= p } return l };
    function pesa(kg, ya) {
      const l = reparto(kg), igual = l.findIndex((p, i) => p !== puesto[i]), n0 = igual < 0 ? Math.min(l.length, puesto.length) : igual; puesto = l;
      for (const d of lados) {
        while (d.g.children.length > n0) d.g.remove(d.g.children.at(-1));
        let x = 1.36; l.forEach((p, i) => { const [r, th] = TIPO[p], fin = d.s * (x + th / 2); x += th + .014; if (i < n0) return; const piv = new T.Group(), m = sombra(new T.Mesh(new T.CylinderGeometry(r, r, th, 72), [canto, cara(p), cara(p)])); m.rotation.z = Math.PI / 2; piv.add(m); piv.rotation.x = (i * 2.1 + (d.s > 0 ? 1 : 0)) % TAU; piv.position.x = fin; d.g.add(piv); if (!ya) anima(380, k => { piv.position.x = fin + d.s * (1 - k) * .7; piv.rotation.x += (1 - k) * .05 }, muelle, (i - n0) * 60) });
        const t0 = d.tope.position.x, t1 = d.s * (x + .075); ya ? d.tope.position.x = t1 : anima(380, k => d.tope.position.x = t0 + (t1 - t0) * k)
      } pide(); return l
    }
    const mh = new T.MeshBasicMaterial({ color: col('--papel') }), halo = new T.Mesh(new T.BufferGeometry(), mh), rastro = new T.Mesh(new T.TorusGeometry(.72, .012, 8, 96), new T.MeshBasicMaterial({ color: 0x3f3f46 })), tope = new T.Mesh(new T.SphereGeometry(.07, 20, 14), new T.MeshBasicMaterial({ color: 0xffffff })), hg = new T.Group(); tope.position.set(0, .72, 0); hg.add(rastro, halo, tope); hg.rotation.y = Math.PI / 2; hg.position.x = -1.72; hg.visible = false; eje.add(hg);
    return {
      pesa, reparto, rotulo,
      sesion(si, ms = 520) { e.alt = si ? e.ses : null; const b0 = e.base, b1 = si ? 1.2 : 1, y0 = rm.position.y, y1 = si ? 3.4 : 1.52; if (cam.i === 1) va(pose(1), ms); anima(ms, k => { e.base = b0 + (b1 - b0) * k; eje.rotation.y = e.base; rm.position.y = y0 + (y1 - y0) * k }) },
      descanso(f) { hg.visible = f != null; if (f != null) { halo.geometry.dispose(); halo.geometry = new T.TorusGeometry(.72, .045, 14, 96, Math.max(.001, TAU * f)); halo.rotation.z = Math.PI / 2 } pide() },
      golpe() { anima(420, (k, l) => hg.scale.setScalar(1 + Math.sin(l * Math.PI) * .14), entra) }
    }
  };
  if (D.kg != null) barra = haceBarra();

  /* ── 2 · fichas: un hábito por ficha, en un plato que gira; hecha = cara de color hacia fuera ── */
  const ICO = { gota: 'M12 3.5c4 4.6 6 7.6 6 10.5a6 6 0 0 1-12 0c0-2.900 2-5.900 6-10.500z', libro: 'M12 6.500c-2-1.300-4.500-1.800-8-1.800v13c3.500 0 6 .5 8 1.800 2-1.300 4.500-1.800 8-1.800v-13c-3.500 0-6 .5-8 1.800zM12 6.500v13', pesa: 'M2.500 9.500v5M6 6.500v11M18 6.500v11M21.500 9.500v5M6 12h12', luna: 'M20 14.200A8 8 0 1 1 9.800 4a6.400 6.400 0 0 0 10.200 10.200z', sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700' };
  const fichas = !D.habitos ? (estacion(2, '--m-hab', [0, 2.1, 6.9], [0, .38, 0]), null) : (() => {
    const g = estacion(2, '--m-hab', [0, 2.1, 6.9], [0, .38, 0]), rueda = new T.Group(); g.add(rueda);
    const plato = sombra(new T.Mesh(new T.CylinderGeometry(1.62, 1.66, .07, 96), [cromo(.2), new T.MeshStandardMaterial({ color: 0x0c0c0e, roughness: .32, metalness: .6 }), canto0()])); plato.position.y = .035; rueda.add(plato);
    function canto0() { return new T.MeshStandardMaterial({ color: 0x0c0c0e }) }
    const N = D.habitos.length, e = EST[2]; e.gira = rueda; e.libre = true;
    const dibuja = (x, w, ico, tinta, lw, vol) => { x.save(); x.translate(w / 2, w / 2); if (vol) x.scale(-1, 1); x.rotate(Math.PI / 2); x.scale(w / 24 * .46, w / 24 * .46); x.translate(-12, -12); x.strokeStyle = tinta; x.lineWidth = lw; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(ICO[ico])); x.restore() };
    const caraA = ico => { const t = lienzo(256, 256, (x, w) => { const q = x.createRadialGradient(w * .38, w * .3, 0, w / 2, w / 2, w * .62); q.addColorStop(0, '#8b8b96'); q.addColorStop(1, '#2e2e34'); x.fillStyle = q; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 3; x.beginPath(); x.arc(w / 2, w / 2, w * .42, 0, TAU); x.stroke(); dibuja(x, w, ico, '#fafafa', 2.1) }); return new T.MeshStandardMaterial({ map: t, metalness: .3, roughness: .5 }) };
    const caraB = ico => { const t = lienzo(256, 256, (x, w) => { const q = x.createConicGradient(3.6, w / 2, w / 2);['--m-des', '--m-not', '--acento', '--m-fin', '--m-hab', '--m-des'].forEach((c, i) => q.addColorStop(i / 5, '#' + col(c).lerp(new T.Color(0xffffff), .3).getHexString())); x.fillStyle = q; x.fillRect(0, 0, w, w); const b = x.createLinearGradient(0, 0, w, w); b.addColorStop(.3, 'rgba(255,255,255,0)'); b.addColorStop(.46, 'rgba(255,255,255,.75)'); b.addColorStop(.52, 'rgba(255,255,255,0)'); x.fillStyle = b; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(9,9,11,.5)'; x.lineWidth = 3; x.beginPath(); x.arc(w / 2, w / 2, w * .42, 0, TAU); x.stroke(); dibuja(x, w, ico, '#09090b', 2.3, true) }); return new T.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .42, metalness: .3, roughness: .3 }) };
    const geo = new T.CylinderGeometry(.5, .5, .1, 64), lista = D.habitos.map((h, i) => {
      const a = i * TAU / N, piv = new T.Group(), v = new T.Group(), m = sombra(new T.Mesh(geo, [cromo(.25), caraA(h.ico), caraB(h.ico)])); m.rotation.x = Math.PI / 2; m.userData = { toca: 'ficha', i };
      piv.position.set(Math.sin(a) * 1.08, .58, Math.cos(a) * 1.08); piv.rotation.y = a; v.rotation.y = h.hecho ? Math.PI : 0; v.add(m); piv.add(v); rueda.add(piv); return { a, v, piv }
    });
    e.pre = () => lista.forEach(f => { const w = corta(f.a + rueda.rotation.y); f.piv.rotation.y = f.a - w * .5 });
    const corta = a => Math.atan2(Math.sin(a), Math.cos(a));
    return {
      frente(i, ms = 420) { const a = rueda.rotation.y, b = a + corta(-lista[i].a - a); anima(ms, k => rueda.rotation.y = a + (b - a) * k) },
      cerca() { let m = 0, d = 9; lista.forEach((f, i) => { const q = Math.abs(corta(-f.a - rueda.rotation.y)); if (q < d) { d = q; m = i } }); return m },
      voltea(i, hecho) { const v = lista[i].v, a = v.rotation.y, b = hecho ? Math.PI : 0, y = v.position.y; anima(520, (k, l) => { v.rotation.y = a + (b - a) * k; v.position.y = y + Math.sin(l * Math.PI) * .22 }) }
    }
  })();

  /* ── 3 · taco de calendario: la hoja de arriba es el día y lleva sus cosas pegadas; pasar de día la voltea por las anillas ── */
  const taco = !D.dias ? (estacion(3, '--papel', [0, 1.3, 5.4], [0, 1, 0]), null) : (() => {
    const g = estacion(3, '--papel', [0, 1.3, 5.4], [0, 1, 0]), c = new T.Group(); c.position.set(0, .95, 0); c.rotation.x = -.16; g.add(c); contacto(g, 0, -.1, 2.6, 1.5, .5);
    const e = EST[3]; e.gira = c; e.base = .2; e.lim = .5; c.rotation.y = e.base; e.alt = porAlto(e, 2.15, 1.75, .9, .8, [0, 1, 0], [.02, .08, 1]);
    /* sitio de cada pegatina en la hoja (px de textura). Van paralelas, con el mismo giro, para que no se pisen: 20 px de textura entre una y otra
       (8 en pantalla a 664). Con cuatro cosas encogen las cuatro por igual; el nombre no baja de 26 px de textura (10 en pantalla): si no cabe, se corta con «…».
       El nombre va en la letra de texto, como en las listas (el rótulo ancho no dejaba caber «llamar al dentista» a tamaño legible); la hora, en el rótulo */
    const sitio = (i, n) => n > 3 ? { u: 256 + [-3, 4, -2, 3][i], v: 362 + i * 66, r: -.026, k: .8 } : { u: 256 + [-4, 5, -2][i], v: 374 + i * 78, r: -.026, k: 1 };
    const pagina = d => lienzo(512, 614, (x, w, h) => {
      const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fafafa'); q.addColorStop(1, '#e7e7ea'); x.fillStyle = q; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(9,9,11,${Math.random() * .05})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1) } x.fillStyle = 'rgba(9,9,11,.12)'; for (let i = 14; i < w; i += 22) x.fillRect(i, 26, 8, 3);
      const cs = (d.l || []).slice(0, 4), sube = cs.length ? -42 : 70, cifra = cs.length ? 160 : 204;
      x.fillStyle = '#71717a'; x.textAlign = 'center'; x.font = letra(28); x.fillText('diciembre', w / 2, cs.length ? 104 : 96 + sube * .4);
      x.fillStyle = '#09090b'; x.font = letra(cifra); x.fillText(d.n, w / 2 - 8, 290 + sube); x.font = letra(cs.length ? 36 : 40); x.fillText(d.dia, w / 2, 352 + sube - (cs.length ? 4 : 0));
      if (!cs.length) { x.fillStyle = '#a1a1aa'; x.font = letra(30); x.fillText('día libre', w / 2, 520) }
      /* las cosas del día, como pegatinas de vinilo negro con la hora en su color (G4) */
      cs.forEach((k, i) => {
        const q = sitio(i, cs.length); x.save(); x.translate(q.u, q.v); x.rotate(q.r); x.scale(q.k, q.k); x.shadowColor = 'rgba(9,9,11,.45)'; x.shadowBlur = 10; x.shadowOffsetY = 5;
        x.fillStyle = '#111114'; x.beginPath(); x.roundRect(-232, -29, 464, 58, 13); x.fill(); x.shadowColor = 'transparent';
        x.fillStyle = k[2] === '--papel' ? '#fafafa' : hex(k[2]); x.beginPath(); x.roundRect(-226, -23, 134, 46, 8); x.fill();
        x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(-218, -27, 436, 2);
        /* la hora respira dentro de su caja: 12 px de textura por lado (6 en pantalla) */
        x.textBaseline = 'middle'; x.fillStyle = '#09090b'; x.textAlign = 'center'; let ph = 34; do { ph -= 1; x.font = letra(ph) } while (x.measureText(k[0]).width > 112); x.fillText(k[0], -160, 3);
        const min = Math.ceil(26 / q.k), cabe = t => x.measureText(t).width <= 296, texto = px => `800 ${px}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`; let px = 34, t = k[1]; do { px -= 1; x.font = texto(px) } while (px > min && !cabe(t)); if (!cabe(t)) { do t = t.slice(0, -1).trimEnd(); while (t.length > 3 && !cabe(t + '…')); t += '…' } x.fillStyle = '#fafafa'; x.textAlign = 'left'; x.fillText(t, -78, 3); x.restore()
      })
    });
    const canto = lienzo(64, 256, (x, w, h) => { x.fillStyle = '#d4d4d8'; x.fillRect(0, 0, w, h); x.fillStyle = '#a1a1aa'; for (let i = 0; i < w; i += 4) x.fillRect(i, 0, 1, h) }), mc = new T.MeshStandardMaterial({ map: canto, roughness: .8 }), mt = new T.MeshStandardMaterial({ color: 0x1a1a1e, roughness: .6 });
    const frente = new T.MeshStandardMaterial({ map: pagina(D.dias[D.hoy]), roughness: .7 }), cuerpo = sombra(new T.Mesh(new T.BoxGeometry(1.5, 1.8, .42), [mc, mc, mt, mt, frente, mt])); c.add(cuerpo);
    const lomo = sombra(new T.Mesh(new T.BoxGeometry(1.54, .22, .48), new T.MeshPhysicalMaterial({ color: 0x0e0e11, roughness: .3, clearcoat: 1 }))); lomo.position.y = .82; c.add(lomo);
    for (const s of [-.42, .42]) { const a = sombra(new T.Mesh(new T.TorusGeometry(.13, .022, 12, 40), cromo(.15))); a.rotation.y = Math.PI / 2; a.position.set(s, .93, 0); a.scale.set(1.9, 1, 1); c.add(a) }
    /* la hoja suelta gira entera alrededor de las anillas y acaba detrás del taco: no hay fundido */
    const piv = new T.Group(); c.add(piv);
    const mh = new T.MeshStandardMaterial({ map: frente.map, roughness: .7 }), hoja = new T.Mesh(new T.PlaneGeometry(1.5, 1.8), mh), dorso = new T.Mesh(new T.PlaneGeometry(1.5, 1.8), new T.MeshStandardMaterial({ color: 0xd4d4d8, emissive: 0xd4d4d8, emissiveIntensity: .55, roughness: .8 })); hoja.position.set(0, -.9, .003); dorso.position.y = -.9; dorso.rotation.y = Math.PI; hoja.castShadow = dorso.castShadow = true; piv.add(hoja, dorso); piv.visible = false;
    const vaiven = k => k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
    let qv = 0, pend = null;
    const posa = q => { qv = q; const s = q * q * (3 - 2 * q); piv.rotation.x = -TAU * q; piv.position.set(0, .9 + Math.sin(Math.PI * q) * .12, .216 - .47 * s) };
    const quita = () => { piv.visible = false; pend = null; posa(0) };
    return {
      /* el dedo levanta la hoja antes de soltarla */
      tira(i, f) { if (!D.dias[i]) return; if (!pend) { pend = { i, vieja: frente.map }; mh.map = frente.map; frente.map = pagina(D.dias[i]); piv.visible = true } posa(Math.min(.3, f * .3)); pide() },
      /* dónde cae en pantalla la pegatina número i de la hoja de arriba (centro, ancho y giro), para que una pegatina de la interfaz vuele hasta ella */
      caja(i, n) { encuadra(); C.updateMatrixWorld(); c.updateWorldMatrix(true, false); const q = sitio(i, n), P = (u, v) => pantalla(c.localToWorld(new T.Vector3((u / 512 - .5) * 1.5, (.5 - v / 614) * 1.8, .212))), a = P(q.u, q.v), b = P(q.u + 232 * q.k, q.v); return { x: a.x, y: a.y, w: 2 * Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x) + q.r } },
      repinta(i) { if (pend) return; frente.map.dispose(); frente.map = pagina(D.dias[i]); pide() },
      cancela() { if (!pend) return; const a = qv, v = pend.vieja; anima(260, (k, l) => { posa(a * (1 - k)); if (l >= 1) { frente.map = v; quita() } }, entra) },
      dia(i, dir) {
        let a = 0; if (pend && (dir < 0 || pend.i !== i)) { frente.map = pend.vieja; quita() }
        if (dir >= 0) { if (pend) a = qv; else { mh.map = frente.map; frente.map = pagina(D.dias[i]) } piv.visible = true; anima(560, (k, l) => { posa(a + (1 - a) * k); if (l >= 1) quita() }, vaiven) }
        else { const n = pagina(D.dias[i]); mh.map = n; piv.visible = true; anima(560, (k, l) => { posa(1 - k); if (l >= 1) { frente.map = n; quita() } }, vaiven) }
      }
    }
  })();

  /* ── 4 · cajas del taller (G7), vistas en tres cuartos para que se lean como cajas: la elegida delante y las demás en dos filas detrás; cartón con grano, asa, cinta que baja por el lado,
        etiqueta troquelada propia de cada proyecto (LiosEtiqueta) y piloto por forma. Luz arriba a la izquierda: tapa clara, frente a media luz,
        costado derecho en sombra. La elegida se levanta, recibe la luz (las demás se apagan un tercio) y deja ver la luz cálida de dentro (G3). ── */
  const cajas = !D.edificios ? (estacion(4, '#ffd9a8', [0, 6, 4], [0, .3, 0]), null) : (() => {
    const g = estacion(4, '#ffd9a8', [0, 6, 4], [0, .3, 0]), pila = new T.Group(); g.add(pila);
    const e = EST[4]; e.gira = pila; e.base = 0; e.lim = .45; e.alt = porAlto(e, 3.25, 3.7, .96, .96, [0, .36, .2], [0, 1, .8]);
    /* tamaño de cada caja y los cinco huecos del suelo [x, z, giro]: el primero es el de delante, para la elegida, que además crece hasta 1,2
       (al menos tan grande como su vecina mayor, lección #1209); las otras cuatro, en cuña detrás: dos a los lados y dos al fondo, sin que la de delante las tape. `en` dice qué caja ocupa cada hueco */
    const LUG = [1.12, 1, 1, .95, .9], HUECO = [[0, 1.3, .04], [-1, .2, -.1], [1, .26, .12], [-.56, -1.02, .08], [.58, -.98, -.1]], en = [4, 2, 0, 1, 3], DELANTE = 1.2;
    /* charco de luz del taller, sin niebla: sin él el suelo es negro y la sombra de contacto no se ve */
    const luzS = new T.Mesh(new T.CircleGeometry(3.7, 48), new T.MeshBasicMaterial({ map: charco, color: 0x5c5044, transparent: true, opacity: .9, depthWrite: false, fog: false })); luzS.rotation.x = -Math.PI / 2; luzS.position.set(0, .005, .2); pila.add(luzS);
    const carton = (x, w, h, base, claro) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < 1100; i++) { const b = Math.random() < .5; x.fillStyle = b ? `rgba(255,255,255,${Math.random() * (claro ? .09 : .05)})` : `rgba(0,0,0,${Math.random() * .1})`; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 40, 1) } for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .06})`; x.fillRect(Math.random() * w, Math.random() * h, 1, 1 + Math.random() * 2) } };
    const ondas = (x, w, h) => { x.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < w; i += 7) x.fillRect(i, h * .2, 3, h * .6) };
    /* la tapa hace sombra en lo alto del costado y el suelo oscurece el pie */
    const umbria = (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(0,0,0,.55)'); q.addColorStop(.2, 'rgba(0,0,0,0)'); q.addColorStop(.78, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.38)'); x.fillStyle = q; x.fillRect(0, 0, w, h) };
    const mat = (t, r = .82) => new T.MeshStandardMaterial({ map: t, roughness: r, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0, fog: false });
    const estrella = (x, cx, cy, r, n) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - .3, q = i % 2 ? r * .74 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q) } x.closePath() };
    const luzD = new T.PointLight(0xffc48a, 0, 3, 1.4); pila.add(luzD);
    const pil = [], lista = D.edificios.map((ed, i) => {
      const s = LUG[i], [px, pz, ry] = HUECO[en.indexOf(i)], h = s * .7, kraft = ed.n === 'kingdom', base = kraft ? '#8f6039' : '#26262c', baseT = kraft ? '#9d6c42' : '#2e2e35', cintaC = kraft ? '#0c0c0e' : hex(ed.col);
      /* frente y trasera: asa troquelada y número de inventario; costados: la cinta de la tapa baja y acaba en corte de dientes */
      const ladoZ = mat(lienzo(256, 180, (x, w, hh) => { carton(x, w, hh, base, kraft); x.fillStyle = 'rgba(0,0,0,.82)'; x.beginPath(); x.roundRect(w * .34, hh * .36, w * .32, hh * .16, hh * .08); x.fill(); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(w * .37, hh * .52 + 1, w * .26, 2); x.fillStyle = kraft ? 'rgba(40,20,8,.55)' : 'rgba(255,255,255,.24)'; x.font = letra(36); x.textAlign = 'right'; x.fillText('0' + (i + 1), w - 18, hh - 20); umbria(x, w, hh) }));
      const ladoX = mat(lienzo(256, 180, (x, w, hh) => { carton(x, w, hh, base, kraft); x.fillStyle = cintaC; x.beginPath(); x.moveTo(w * .41, 0); x.lineTo(w * .59, 0); x.lineTo(w * .59, hh * .5); for (let q = 1; q < 6; q++) x.lineTo(w * (.59 - .03 * q), hh * (q % 2 ? .45 : .5)); x.lineTo(w * .41, hh * .5); x.fill(); umbria(x, w, hh) }));
      const ladoT = mat(lienzo(256, 48, (x, w, hh) => { carton(x, w, hh, baseT, kraft); ondas(x, w, hh) })), ladoC = mat(lienzo(256, 48, (x, w, hh) => { carton(x, w, hh, baseT, kraft); x.fillStyle = cintaC; x.fillRect(w * .41, 0, w * .18, hh) }));
      const arriba = mat(lienzo(512, 512, (x, w) => {
        carton(x, w, w, baseT, kraft);
        /* solapas: rendija en el centro y cinta encima */
        x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(0, w * .5 - 3, w, 6); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, w * .5 + 3, w, 2);
        x.save(); x.globalAlpha = .96; x.fillStyle = cintaC; x.fillRect(0, w * .5 - 46, w, 92); x.globalAlpha = 1; x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(0, w * .5 - 46, w, 3); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(0, w * .5 - 30, w, 14); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, w * .5 + 40, w, 6); x.restore();
        /* etiqueta troquelada del proyecto */
        x.save(); x.translate(w * .5, w * .775); x.rotate([-.05, .04, -.07, .06, -.03][i]); LiosEtiqueta(x, ed.n, 416, 156, ed.n, letra);
        x.restore()
      }), .7);
      /* lo que se ve al levantar la tapa: el canto del cartón y la luz de dentro */
      const hueco = new T.MeshBasicMaterial({ map: lienzo(256, 256, (x, w) => { x.fillStyle = kraft ? '#c08c5c' : '#4a4a54'; x.fillRect(0, 0, w, w); const m = w * .055, q = x.createRadialGradient(w / 2, w * .56, w * .04, w / 2, w / 2, w * .66); q.addColorStop(0, '#fff3dc'); q.addColorStop(.4, '#ffc98f'); q.addColorStop(1, '#8a4514'); x.fillStyle = q; x.fillRect(m, m, w - 2 * m, w - 2 * m); const o = x.createLinearGradient(0, w * .6, 0, w - m); o.addColorStop(0, 'rgba(60,24,4,0)'); o.addColorStop(1, 'rgba(60,24,4,.55)'); x.fillStyle = o; x.fillRect(m, w * .6, w - 2 * m, w * .4 - m) }) });
      const c = new T.Group(), b = sombra(new T.Mesh(new T.BoxGeometry(s, h, s), [ladoX, ladoX, hueco, ladoZ, ladoZ, ladoZ]));
      const lid = new T.Group(), tapa = sombra(new T.Mesh(new T.BoxGeometry(s * 1.06, s * .16, s * 1.06), [ladoC, ladoC, arriba, ladoT, ladoT, ladoT])); lid.add(tapa); const ly = h / 2 - s * .08 + .006; lid.position.y = ly;
      b.userData = tapa.userData = { toca: 'caja', i }; c.add(b, lid); pila.add(c); const sm = contacto(pila, px + .08, pz - .06, s * 1.8, s * 1.8, .95); sm.material.fog = false;
      /* piloto por forma: lleno = trabajando, lleno con aro = te espera, aro hueco = parado */
      const k = col(ed.est === 'espera' ? '--m-not' : '--papel'), yT = s * .08 + .004, pos = [-s * .36, yT, -s * .34];
      if (ed.est !== 'quieto') { const led = new T.Mesh(new T.SphereGeometry(.07, 20, 14), new T.MeshBasicMaterial({ color: k, fog: false })); led.scale.y = .5; led.position.set(...pos); lid.add(led); pil.push({ led, ed, k }) }
      if (ed.est !== 'trabaja') { const aro = new T.Mesh(new T.TorusGeometry(ed.est === 'espera' ? .12 : .08, .018, 10, 36), new T.MeshBasicMaterial({ color: ed.est === 'espera' ? k : new T.Color(0x8a8a93), fog: false })); aro.rotation.x = Math.PI / 2; aro.position.set(pos[0], yT + .02, pos[2]); lid.add(aro) }
      let peg = null, aroP = lid.children.at(-1); if (ed.est === 'espera') { peg = new T.Mesh(new T.PlaneGeometry(s * .5, s * .5), new T.MeshBasicMaterial({ map: lienzo(256, 256, x => { x.translate(128, 128); x.rotate(.16); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 12; x.shadowOffsetY = 5; x.fillStyle = '#09090b'; estrella(x, 0, 0, 112, 11); x.fill(); x.shadowColor = 'transparent'; x.fillStyle = hex('--m-not'); estrella(x, 0, 0, 101, 11); x.fill(); x.fillStyle = '#09090b'; x.font = letra(38); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('tu sí', -2, 3) }), transparent: true, depthWrite: false, toneMapped: false, fog: false })); peg.rotation.x = -Math.PI / 2; peg.scale.setScalar(1.25); peg.position.set(s * .26, yT + .03, -s * .3); peg.renderOrder = 2; peg.userData = { toca: 'caja', i }; lid.add(peg) }
      return { c, lid, ly, s, h, k: 0, x: px, z: pz, r: ry, f: 1, arc: 0, sm, peg, aroP, ed, mats: [ladoZ, ladoX, ladoT, ladoC, arriba] }
    });
    e.vida = t => pil.forEach((p, i) => p.led.material.color.copy(p.k).multiplyScalar(p.ed.est === 'espera' ? .75 + .25 * Math.sin(t * .008) : .8 + .2 * Math.sin(t * .004 + i * 2)));
    /* todo el estado de una caja (k = abierta, x/z/r = sitio, f = tamaño, arc = salto al cambiar de hueco) se aplica aquí; la sombra de contacto va con ella */
    const pone = q => { const k = q.k; q.c.position.set(q.x, q.h / 2 * q.f + .16 * k + q.arc, q.z); q.c.rotation.y = q.r; q.c.scale.setScalar(q.f); q.lid.position.y = q.ly + .3 * q.s * k; q.lid.rotation.x = -.24 * k; q.lid.rotation.z = .05 * k; const v = .8 + .2 * k; for (const m of q.mats) { m.color.setScalar(v); m.emissiveIntensity = .05 + .13 * k } q.sm.position.set(q.x + .08 * q.f, .008, q.z - .06 * q.f); q.sm.scale.setScalar(q.f * (1 + q.arc * .3)); q.sm.material.opacity = .95 - q.arc * .5 };
    lista.forEach(pone);
    return { /* la elegida viene delante (cambia el hueco con la que estaba), crece, se abre y recibe la luz */
      sel(i, ya) { const de = en.indexOf(i); if (de > 0) { en[de] = en[0]; en[0] = i }
        lista.forEach((q, j) => { const hu = en.indexOf(j), t = HUECO[hu], a = { k: q.k, x: q.x, z: q.z, r: q.r, f: q.f }, b = { k: j === i ? 1 : 0, x: t[0], z: t[1], r: t[2], f: hu ? 1 : DELANTE / q.s }; if (!Object.keys(b).some(n => a[n] !== b[n])) return;
          const fn = (k, l) => { for (const n in b) q[n] = l >= 1 ? b[n] : a[n] + (b[n] - a[n]) * k; q.arc = j === i && a.x !== b.x ? Math.sin(Math.PI * Math.min(1, l)) * .5 : 0; pone(q); if (j === i) luzD.position.set(q.x, q.h * q.f + .22, q.z) }; ya ? fn(1, 1) : anima(480, fn) });
        ya ? luzD.intensity = 6 : anima(420, k => luzD.intensity = 6 * Math.min(1, k), entra); pide() },
      /* decidido: la pegatina «tu sí» se despega y el piloto pasa a trabajando */
      resuelve(i) { const q = lista[i]; if (!q.peg) return; const p = q.peg; q.peg = null; q.ed.est = 'trabaja'; q.aroP.visible = false; pil.forEach(x => { if (x.ed === q.ed) x.k = col('--papel') }); anima(380, (k, l) => { p.scale.setScalar(Math.max(.001, 1.25 * (1 - k))); p.rotation.z = k * 1.2; p.position.y += .004; if (l >= 1) p.visible = false }, entra) } }
  })();

  function vida(t) { const e = EST[cam.i]; if (e.vida) e.vida(t); if (e.gira && !arrastre && !e.volviendo) { const b = e.libre ? null : e.base; if (b != null && !e.suelto) e.gira.rotation.y = b + Math.sin(t * .0007) * .05 } }

  /* dedo: girar el objeto de la estación; un toque sin arrastre elige pieza */
  const rayo = new T.Raycaster();
  const api = {
    aro, fichas, taco, cajas, ir, pantalla, mide,
    get barra() { return barra },
    /* Kai (#1889): pone el peso en la barra (la monta si aún no estaba); `discos` = peso que se carga en discos (20 = barra sola) */
    kai(kg, discos = kg, ya) { if (!barra) { barra = haceBarra(); ya = true } barra.rotulo(kg); barra.pesa(discos, ya); return barra },
    alto(i, y, banda, modo) { const e = EST[i]; e.y = y; e.banda = banda; if (cam.i !== i || modo === 'mudo') return; if (modo === 'ya') { if (!tw.length) { pon(pose(i)); pide() } } else va(pose(i), 320) },
    toca(x, y) { rayo.setFromCamera(new T.Vector2(x / ANCHO * 2 - 1, 1 - y / ALTO * 2), C); const h = rayo.intersectObjects(EST[cam.i].g.children, true).find(q => q.object.userData.toca); return h ? h.object.userData : null },
    arrastra(dx) { const e = EST[cam.i]; if (!e.gira) return; if (!arrastre) { arrastre = true; e.r0 = e.gira.rotation.y } e.gira.rotation.y = e.libre ? e.r0 + dx * .009 : e.base + Math.max(-e.lim, Math.min(e.lim, (e.r0 - e.base) + dx * .008)); pide() },
    suelta() { const e = EST[cam.i]; if (!arrastre) return; arrastre = false; if (e.libre && fichas) { const i = fichas.cerca(); fichas.frente(i, 350); o.alFicha && o.alFicha(i) } else { const a = e.gira.rotation.y; e.volviendo = true; anima(420, (k, l) => { e.gira.rotation.y = a + (e.base - a) * k; if (l >= 1) e.volviendo = false }) } },
    para() { reloj = performance.now() },
    /* el fotograma se cuenta desde para(), no desde el movimiento más antiguo: uno de arranque aún vivo dejaba el vuelo de cámara sin empezar (#1871) */
    congela(ms) { if (reloj == null) reloj = performance.now(); reloj += ms; paso(); vivo = false; encuadra(); R.render(S, C); parado = true },
    acaba() { for (let n = 0; tw.length && n < 40; n++) { reloj = Math.max(...tw.map(a => a.t0 + a.dur)) + 1; paso() } reloj = null; encuadra(); R.render(S, C); pide() },
    retro(v) { if (v !== retro) { retro = v; pide() } },
    info() { return R.info.render.triangles }
  };
  if (barra) { barra.rotulo(D.kg); barra.pesa(D.kg, true) } cam.i = o.inicio || 0; visibles(cam.i, cam.i); mide(); pon(pose(cam.i)); addEventListener('resize', mide);
  document.addEventListener('visibilitychange', pide);
  return api
}

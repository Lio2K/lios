/* LiOS · anillo 3D (WebGL propio, sin librerías). Lo usan lios-hoy.html (el día, 24 h) y lios-kingdom.html (la semana, 7 días).
   Sale del anillo de index.html (#1346). Uso:
     const aro = LiosAro(elemento, {div:24, gordas:4, ahora:0.52, cuentas:[{p:0.56, col:'--papel', t:1, ...}], alSel(p, cuenta){…}});
     aro.ve(p)  gira hasta p (0..1) · aro.pon(cuenta)  añade una cuenta con salto · aro.sel()  posición elegida
   Coste: solo dibuja cuando algo cambia; densidad máxima 2; se para fuera de pantalla; sin WebGL pinta un aro plano en 2D. */
function LiosAro(el, o) {
  const cv = el.querySelector('canvas'), TAU = Math.PI * 2, R = 1, r = .2, APL = .55, INCL = o.incl ?? -.8;
  const quieto = o.quieto || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const est = getComputedStyle(document.documentElement);
  const rgbf = v => { const m = est.getPropertyValue(v).trim().match(/[0-9a-f]{2}/gi) || ['80', '80', '80']; return m.slice(0, 3).map(x => parseInt(x, 16) / 255) };
  const cuentas = o.cuentas.map(c => ({ ...c, rgb: rgbf(c.col), s: 1 }));
  const spinDe = p => -Math.PI / 2 - p * TAU, pSel = () => ((((-Math.PI / 2 - spin) / TAU) % 1) + 1) % 1;
  let spin = spinDe(o.ahora), vel = 0, meta = null, pid = 0, gl = null, prog, loc = {}, toro, bola, sucio = true, visto = true, c2 = null, ancho = 1;
  const M = {
    id() { const a = new Float32Array(16); a[0] = a[5] = a[10] = a[15] = 1; return a },
    mul(a, b) { const m = new Float32Array(16); for (let c = 0; c < 4; c++)for (let f = 0; f < 4; f++) { let s = 0; for (let k = 0; k < 4; k++)s += a[k * 4 + f] * b[c * 4 + k]; m[c * 4 + f] = s } return m },
    persp(f, a, n, l) { const t = 1 / Math.tan(f / 2), m = new Float32Array(16); m[0] = t / a; m[5] = t; m[10] = (l + n) / (n - l); m[11] = -1; m[14] = 2 * l * n / (n - l); return m },
    tr(x, y, z) { const m = M.id(); m[12] = x; m[13] = y; m[14] = z; return m },
    rx(a) { const m = M.id(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m },
    rz(a) { const m = M.id(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m },
    sc(s) { const m = M.id(); m[0] = m[5] = m[10] = s; return m }
  };
  function malla(P, N, U, I) {
    const m = { n: I.length };
    for (const [k, d] of [['p', P], ['nn', N], ['u', U]]) { m[k] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m[k]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW) }
    m.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); return m
  }
  function rejilla(nu, nv, f) {
    const P = [], N = [], U = [], I = [];
    for (let i = 0; i <= nu; i++)for (let j = 0; j <= nv; j++) { const q = f(i / nu, j / nv); P.push(...q.p); N.push(...q.n); U.push(i / nu, j / nv) }
    for (let i = 0; i < nu; i++)for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1) }
    return malla(P, N, U, I)
  }
  function iniciaGL() {
    try { gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }) } catch (e) { gl = null }
    if (!gl) return false;
    const vs = `attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;uniform mat4 uMV;uniform mat4 uPr;varying vec3 vN;varying vec3 vP;varying vec2 vU;
      void main(){vec4 p=uMV*vec4(aP,1.);vP=p.xyz;vN=(uMV*vec4(aN,0.)).xyz;vU=aU;gl_Position=uPr*p;}`;
    const fs = `precision mediump float;varying vec3 vN;varying vec3 vP;varying vec2 vU;uniform vec3 uCol;uniform float uEmi;uniform float uAro;uniform float uNow;uniform float uDiv;uniform float uGor;uniform vec3 uC;uniform vec3 uTic;
      void main(){vec3 N=normalize(vN);vec3 L=normalize(vec3(-.55,.75,.6));float d=max(dot(N,L),0.);vec3 V=normalize(-vP);
        float s=pow(max(dot(N,normalize(L+V)),0.),56.);vec3 b=uCol;float pas=0.;
        if(uAro>.5){float cara=smoothstep(.08,.16,vU.y)*(1.-smoothstep(.34,.42,vU.y));float t=fract(vU.x*uDiv);float g=fract(vU.x*uGor);
          float raya=(1.-smoothstep(.05,.09,min(t,1.-t)))*cara;float ancha=smoothstep(.02,.1,vU.y)*(1.-smoothstep(.4,.48,vU.y));float gorda=(1.-smoothstep(.016,.026,min(g,1.-g)))*ancha;
          pas=1.-smoothstep(uNow-.004,uNow+.004,vU.x);b=mix(b,b*.14,pas);b=mix(b,uTic,max(raya*.5,gorda)*(1.-pas*.72));
          float filo=1.-smoothstep(.0,.006,abs(vU.x-uNow));b=mix(b,uTic,filo);}
        float hor=smoothstep(-.25,.05,N.y)*(1.-smoothstep(.05,.6,N.y));
        vec3 c=normalize(uC-vP);float den=max(dot(N,c),0.);
        float sombra=smoothstep(-.5,-.12,N.y)*(1.-smoothstep(-.12,-.02,N.y));float filoHor=smoothstep(-.02,.03,N.y)*(1.-smoothstep(.03,.22,N.y));
        float luzp=1.-pas*.8;vec3 col=b*(.16+.95*d)+uTic*den*.3*uAro*luzp+uTic*s*(.35+.45*uAro)*luzp+uTic*hor*.06*uAro*luzp+uCol*uEmi;col=mix(col,col*.4,sombra*uAro)+uTic*filoHor*.16*uAro*luzp;
        gl_FragColor=vec4(col,1.);}`;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s };
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('enlace')
    } catch (e) { gl = null; return false }
    gl.useProgram(prog);
    for (const n of ['aP', 'aN', 'aU']) loc[n] = gl.getAttribLocation(prog, n);
    for (const n of ['uMV', 'uPr', 'uCol', 'uEmi', 'uAro', 'uNow', 'uDiv', 'uGor', 'uC', 'uTic']) loc[n] = gl.getUniformLocation(prog, n);
    gl.uniform3fv(loc.uTic, rgbf('--texto')); gl.uniform1f(loc.uDiv, o.div); gl.uniform1f(loc.uGor, o.gordas || o.div);
    toro = rejilla(120, 24, (u, v) => {
      const a = u * TAU, b = v * TAU, cb = Math.cos(b), sb = Math.sin(b), ca = Math.cos(a), sa = Math.sin(a), nz = sb / APL, l = Math.hypot(cb, nz);
      return { p: [(R + r * cb) * ca, (R + r * cb) * sa, r * APL * sb], n: [cb * ca / l, cb * sa / l, nz / l] }
    });
    bola = rejilla(20, 12, (u, v) => { const a = u * TAU, b = v * Math.PI, x = Math.sin(b) * Math.cos(a), y = Math.sin(b) * Math.sin(a), z = Math.cos(b); return { p: [x, y, z], n: [x, y, z] } });
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; sucio = true; pide() });
    return true
  }
  function pinta(m, mv, col, emi, aro) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.enableVertexAttribArray(loc.aP); gl.vertexAttribPointer(loc.aP, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.nn); gl.enableVertexAttribArray(loc.aN); gl.vertexAttribPointer(loc.aN, 3, gl.FLOAT, false, 0, 0);
    if (loc.aU >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, m.u); gl.enableVertexAttribArray(loc.aU); gl.vertexAttribPointer(loc.aU, 2, gl.FLOAT, false, 0, 0) }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.uniformMatrix4fv(loc.uMV, false, mv); gl.uniform3fv(loc.uCol, col); gl.uniform1f(loc.uEmi, emi); gl.uniform1f(loc.uAro, aro);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0)
  }
  const ARO = rgbf('--aro'), dist1 = p => Math.abs(((p - pSel() + 1.5) % 1) - .5);
  function cerca() { let m = null, d = o.iman ?? .02; for (const c of cuentas) { const k = dist1(c.p); if (k < d) { d = k; m = c } } return m }
  function dibuja() {
    const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2); ancho = w;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
    const elegida = o.reposoLibre && !tocado ? null : cerca();
    if (gl) {
      gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const asp = w / h, dist = 4.75 / asp;
      gl.uniformMatrix4fv(loc.uPr, false, M.persp(.56, asp, .1, 20)); gl.uniform1f(loc.uNow, o.ahora); gl.uniform3f(loc.uC, 0, .06, -dist + .55);
      const base = M.mul(M.mul(M.tr(0, .06, -dist), M.rx(INCL)), M.rz(spin));
      pinta(toro, base, ARO, 0, 1);
      for (const c of cuentas) {
        const a = c.p * TAU, es = c === elegida, t = .1 * (c.t || 1) * c.s * (es ? 1.3 : 1) * (c.p < o.ahora && !es ? .8 : 1);
        pinta(bola, M.mul(M.mul(base, M.tr(R * Math.cos(a), R * Math.sin(a), r * APL + .04)), M.sc(t)), c.rgb, es ? .6 : .42, 0)
      }
    } else {
      c2 = c2 || cv.getContext('2d'); if (!c2) return; c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h * .47, rx = Math.min(w, h) * .39, ry = rx * .7, col = c => `rgb(${c.map(x => Math.round(x * 255))})`;
      c2.lineWidth = 18; c2.strokeStyle = col(ARO); c2.beginPath(); c2.ellipse(cx, cy, rx, ry, 0, 0, TAU); c2.stroke();
      for (const c of cuentas) { const a = c.p * TAU + spin; c2.fillStyle = col(c.rgb); c2.beginPath(); c2.arc(cx + rx * Math.cos(a), cy - ry * Math.sin(a), 7 * (c.t || 1) * c.s, 0, TAU); c2.fill() }
    }
    o.alSel && o.alSel(pSel(), elegida)
  }
  function paso() {
    pid = 0; let vivo = false;
    if (meta !== null) { const d = meta - spin; vel = vel * .74 + d * .16; spin += vel; if (Math.abs(d) < .001 && Math.abs(vel) < .001) { spin = meta; meta = null; vel = 0 } else vivo = true; sucio = true }
    for (const c of cuentas) if (c.v !== undefined) { c.v = c.v * .7 + (1 - c.s) * .22; c.s += c.v; if (Math.abs(1 - c.s) < .004 && Math.abs(c.v) < .004) { c.s = 1; delete c.v } else vivo = true; sucio = true }
    if (sucio && visto) { sucio = false; dibuja() }
    if (vivo) pide()
  }
  function pide() { if (!pid) pid = requestAnimationFrame(paso) }
  function ve(p, ya) { let m = spinDe(p); while (m - spin > Math.PI) m -= TAU; while (m - spin < -Math.PI) m += TAU; if (ya || quieto) { spin = m; meta = null; vel = 0 } else meta = m; sucio = true; pide() }
  function encaja() { const s = pSel(); let mejor = null, dm = .045; for (const c of cuentas) { const d = dist1(c.p); if (d < dm) { dm = d; mejor = c.p } } if (Math.abs(o.ahora - s) < dm) mejor = o.ahora; if (mejor !== null) ve(mejor) }
  let x0 = null, s0 = 0, movido = 0, tocado = false;
  el.addEventListener('pointerdown', e => { x0 = e.clientX; s0 = spin; meta = null; vel = 0; movido = 0; el.setPointerCapture(e.pointerId) });
  el.addEventListener('pointermove', e => { if (x0 === null) return; const dx = e.clientX - x0; movido = Math.max(movido, Math.abs(dx)); spin = s0 + dx / (ancho * .34); sucio = true; pide() });
  const suelta = () => { if (x0 === null) return; x0 = null; if (movido > 4) { tocado = true; encaja() } else { tocado = false; ve(o.ahora) } };
  el.addEventListener('pointerup', suelta); el.addEventListener('pointercancel', suelta);
  el.addEventListener('keydown', e => {
    const s = pSel(), p = [...cuentas.map(c => c.p), o.ahora].sort((a, b) => a - b); let d = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') d = p.find(x => x > s + .004) ?? p[0];
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') d = [...p].reverse().find(x => x < s - .004) ?? p[p.length - 1];
    if (d !== null) { e.preventDefault(); tocado = Math.abs(d - o.ahora) > 1e-6; ve(d) }
  });
  new ResizeObserver(() => { sucio = true; pide() }).observe(el);
  if ('IntersectionObserver' in window) new IntersectionObserver(x => { visto = x[0].isIntersecting; if (visto) { sucio = true; pide() } }).observe(el);
  iniciaGL();
  if (!quieto && o.entrada !== false) { spin += .9; meta = spinDe(o.ahora) }
  pide();
  return {
    ve, sel: pSel,
    pon(c) { const n = { ...c, rgb: rgbf(c.col), s: 1 }; if (!quieto) { n.s = .1; n.v = 0 } cuentas.push(n); sucio = true; pide(); return n }
  }
}


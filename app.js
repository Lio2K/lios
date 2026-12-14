/* LiOS · interfaz de HOY con Supabase (IDEA_19, sin PC). Datos y cifrado en datos.js. */
const $=s=>document.querySelector(s),raiz=document.documentElement,app=$('#app'),t=$('#t'),Q=new URLSearchParams(location.search);
const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches,AHORA=(()=>{const n=new Date();return n.getHours()+n.getMinutes()/60})(),hhmm=h=>{const m=Math.round(h*60);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const ico=n=>'<svg><use href="#i-'+n+'"/></svg>';

/* el día: cada cuenta del anillo es una cosa de hoy, con el color de su módulo (cita = blanco, hábito = violeta) */
const dia=[];$('#fecha').textContent=new Date().toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'}).replace(/[.,]/g,'');
const libre=h=>{const s=dia.filter(e=>e.h>h+.05).sort((a,b)=>a.h-b.h)[0];if(!dia.length)return 'día libre';if(!s)return 'libre ya';const m=Math.round((s.h-h)*60);return 'libre '+(m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0'))};
const aro=LiosAro($('#aro'),{quieto,entrada:!Q.has('pausa'),div:24,gordas:4,ahora:AHORA/24,cuentas:dia.map(e=>({...e,p:e.h/24})),
  alSel(p,c){if(mudo)return;const h=c?c.p*24:p*24;$('#aHora').textContent=hhmm(h);$('#aQue').textContent=c?c.n:libre(h);
    $('#aro').setAttribute('aria-valuenow',h.toFixed(2));$('#aro').setAttribute('aria-valuetext',hhmm(h)+', '+(c?c.n:libre(h)))}});

/* a dónde va lo escrito: reglas locales de juguete (hora = Calendario; el resto, Notas) */
const destino=LiosTexto.destino;
function pinta(){const v=LiosTexto.lineas(t.value)[0]||'';$('#escribe').classList.toggle('vacia',!v);t.style.height='auto';t.style.height=Math.max(36,t.scrollHeight)+'px';
  if(v){const d=destino(v),c=$('#chapa');c.className='chapa'+(d.k==='not'?' k-not':'');c.innerHTML=ico(d.ic)+(d.k==='cal'?d.donde:d.mod);raiz.dataset.estado='escrito'}
  else if(raiz.dataset.estado==='escrito')raiz.dataset.estado=''}
t.oninput=pinta;t.onfocus=()=>{if(raiz.dataset.estado==='apuntado'){raiz.dataset.estado='';t.placeholder='Suéltalo aquí'}};
function hoja(on){app.classList.toggle('abierta',on);$('#hoja').inert=!on;$('#bPronto').setAttribute('aria-expanded',on)}
$('#bPronto').onclick=()=>hoja(!app.classList.contains('abierta'));
$('#velo').onclick=()=>hoja(false);
if(location.hash==='#pronto')hoja(true);
$('#solo').onclick=e=>{const b=e.currentTarget;b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')};
document.querySelectorAll('a[href="#pronto"]').forEach(a=>a.onclick=e=>{e.preventDefault();hoja(true)});
document.querySelectorAll('[data-foco]').forEach(b=>b.onclick=()=>t.focus());

/* momento estrella: el anillo gira hasta la hora, la chapa vuela a ese punto del borde y se queda como cuenta; solo entonces llegan sello, fila y contadores */
let mudo=false;
function anima(v,privado,seco){
  const d=privado?{k:'yo',ic:'candado',titulo:'Apunte solo tuyo',donde:'Loi no lo lee'}:destino(v);
  const c=$('#chapa'),r0=c.getBoundingClientRect(),pausa=parseFloat(Q.get('pausa')),hoy=d.h!=null;
  const ahora=hhmm(new Date().getHours()+new Date().getMinutes()/60);
  const fase1=()=>{
    if(hoy){const e={h:d.h,n:d.titulo,col:'--papel'};dia.push(e);aro.pon({...e,p:d.h/24});mudo=false;aro.ve(d.h/24,true);
      if(d.h>AHORA)$('#quedan').textContent=dia.filter(x=>x.h>AHORA).length}};
  const fase2=()=>{t.value='';t.placeholder=' ';t.style.height='';$('#escribe').classList.add('vacia');raiz.classList.remove('volando');
    $('#apuntadoHora').textContent='Apuntado · '+ahora;raiz.dataset.estado='apuntado'};
  const fase3=()=>{
    const li=document.createElement('li');li.className='fila nuevo'+(privado?' privado':'');
    li.innerHTML='<span class="ico'+(d.k==='cal'?'':' k-'+d.k)+'">'+ico(d.ic)+'</span><span class="t"><b></b><small></small></span><span class="d num"></span>';
    li.querySelector('b').textContent=d.titulo;li.querySelector('small').textContent=d.donde;li.querySelector('.d').textContent=ahora;
    $('#apuntes').prepend(li);$('#cuenta').textContent=+$('#cuenta').textContent+1;$('#bloque').classList.add('hay')};
  const guarda=()=>{fase1();fase2();fase3()};
  if(!hoy||quieto||seco||!r0.width||!c.animate){if(hoy)aro.ve(d.h/24,true);guarda();return}
  mudo=true;raiz.classList.add('volando');
  const parado=pausa>0&&pausa<1;if(!parado||pausa>=.3)aro.ve(d.h/24,parado);
  const v2=c.cloneNode(true),r1=$('#aro').getBoundingClientRect();v2.removeAttribute('id');v2.classList.add('vuela');
  Object.assign(v2.style,{left:r0.left+'px',top:r0.top+'px',width:r0.width+'px',height:r0.height+'px'});document.body.append(v2);
  /* destino: el punto delantero del borde del anillo (donde queda la hora elegida), nunca el hueco del centro */
  const dx=r1.left+r1.width/2-6-r0.left,dy=r1.top+r1.height*.775-6-r0.top,mx=r1.right+14-r0.left,my=r1.top+r1.height*.5-r0.top,W0=r0.width,H0=r0.height,ini={transform:'none',color:'var(--tinta)'};
  v2.style.transformOrigin='0 0';v2.style.padding='0 12px 0 8px';
  const an=v2.animate([ini,{transform:'translate(0,-6px) rotate(-3deg)',color:'var(--tinta)',offset:.3},
    {transform:`translate(${mx}px,${my}px) rotate(5deg) scale(${16/W0},${16/H0})`,color:'transparent',offset:.66},
    {transform:`translate(${dx}px,${dy}px) scale(${12/W0},${12/H0})`,color:'transparent',offset:.85},
    {transform:`translate(${dx}px,${dy}px) scale(${12/W0},${12/H0})`,color:'transparent'}],{duration:900,easing:'cubic-bezier(.4,0,.3,1)',fill:'forwards'});
  if(!parado){setTimeout(fase1,900*.88);setTimeout(fase2,900*.92);setTimeout(fase3,900*.96)}
  if(parado){an.pause();an.currentTime=900*pausa;return}
  an.onfinish=()=>{v2.remove()}}


/* envío real: a la cola local y de ahí a Supabase (datos.js). «Solo yo» se cifra aquí con la frase; el texto claro no sale del móvil. */
let enviando=false,frase=null,esperaFrase=null;
const pideFrase=()=>frase?Promise.resolve(frase):new Promise(ok=>{esperaFrase=ok;$('#fraseCaja').hidden=false;$('#frase').focus()});
$('#formFrase').onsubmit=e=>{e.preventDefault();frase=$('#frase').value;$('#frase').value='';$('#fraseCaja').hidden=true;esperaFrase&&esperaFrase(frase);esperaFrase=null};
$('#fraseNo').onclick=()=>{$('#fraseCaja').hidden=true;esperaFrase&&esperaFrase(null);esperaFrase=null};
$('#apunta').onsubmit=async ev=>{ev.preventDefault();const v=t.value.trim(),err=$('#err');err.textContent='';
  if(!v){t.focus();return}if(mudo||enviando)return;
  const privado=$('#solo').getAttribute('aria-pressed')==='true'||v.includes('#solo-yo');
  const ls=LiosTexto.lineas(v);if(!ls.length){t.focus();return}
  if(ls.some(l=>l.length>2000)){err.textContent='Demasiado largo. Máximo 2000 letras por apunte.';return}
  enviando=true;
  try{let f=null;if(privado){f=await pideFrase();if(!f){return}}
    await LiosNube.apuntar(v,privado,f);ls.forEach((l,i)=>anima(l,privado,ls.length>1));estado()}
  catch(e){err.textContent='No se ha podido guardar aquí. Prueba otra vez.'}
  finally{enviando=false}};
async function estado(){const n=(await LiosCola.todos().catch(()=>[])).length;
  $('#estado').textContent=n?(navigator.onLine?'Subiendo ':'Sin cobertura · ')+n+' apunte'+(n>1?'s':'')+(navigator.onLine?'…':' en espera'):''}
addEventListener('online',()=>LiosNube.subir().then(estado));addEventListener('offline',estado);

/* pestañas: cada una es una sección (secciones/lista.js). Hoy y Kingdom (solo lectura: tabla kingdom_vista) tienen su pantalla aquí; las demás se cargan bajo demanda en #seccion */
const bHoy=$('#bHoy'),bKing=$('#bKing'),NAV={hoy:bHoy,kingdom:bKing,habitos:$('#bHab'),entrenador:$('#bEnt')};
function cara(k){app.classList.toggle('en-kingdom',k);bKing.toggleAttribute('aria-current',k);if(k)bKing.setAttribute('aria-current','page');
  if(k){bHoy.removeAttribute('aria-current')}else{bHoy.setAttribute('aria-current','page')}
  $('#titulo').textContent=k?'Kingdom':'Hoy';document.title=k?'LiOS · Kingdom':'LiOS · Hoy';if(k)kingdom()}
let actual='hoy';
function ve(id,anima){if(!LiosSecciones.hay(id))id='hoy';const ext=id!=='hoy'&&id!=='kingdom',p=document.querySelector('.pantalla');
  cara(id==='kingdom');app.classList.toggle('en-seccion',ext);
  Object.values(NAV).forEach(b=>b.removeAttribute('aria-current'));if(NAV[id])NAV[id].setAttribute('aria-current','page');
  if(anima&&id!==actual&&!quieto){p.classList.remove('cambia');void p.offsetWidth;p.classList.add('cambia');p.onanimationend=()=>p.classList.remove('cambia')}
  actual=id;if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);
  LiosSecciones.abre(id,$('#seccion')).then(s=>{if(ext&&actual===id){$('#titulo').textContent=s.titulo;document.title='LiOS · '+s.titulo;p.scrollTop=0}})
    .catch(()=>{if(ext&&actual===id){$('#seccion').textContent='No se pudo cargar esta sección. Prueba otra vez.'}})}
Object.entries(NAV).forEach(([id,b])=>b.onclick=e=>{e.preventDefault();ve(id,true)});
$('#proxCal').onclick=e=>{e.preventDefault();hoja(false);ve('calendario',true)}; // Calendario salió de la barra (5 pestañas máx. a 390 px): se abre desde Pronto o por #calendario
addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(id!=='pronto'&&LiosSecciones.hay(id)&&id!==actual)ve(id,true)});
async function kingdom(){const est=$('#kinEstado'),lista=$('#kinLista');
  try{const d=await LiosNube.vista();if(!d)throw 0;const v=d.vista;lista.textContent='';
    const desde=new Date(d.actualizado).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    est.textContent='Visto el '+desde+' · En cola: '+v.cola+(v.gasto&&v.gasto.semana_usd!=null?' · gasto semana: '+v.gasto.semana_usd+' / '+v.gasto.limite_semana_usd+' USD':'')+' · avisos sin leer: '+v.pendientes_dueno;
    for(const x of v.tareas){const li=document.createElement('li');li.className='fila';
      li.innerHTML='<span class="ico">'+ico('reino')+'</span><span class="t"><b></b><small></small></span>';
      li.querySelector('b').textContent='#'+x.n+' · '+x.rol;li.querySelector('small').textContent=x.edificio+' · '+x.estado;lista.append(li)}}
  catch(e){lista.textContent='';est.textContent='Sin noticias del Kingdom (el PC no ha subido nada o no hay cobertura).'}}
if(LiosSecciones.hay(location.hash.slice(1)))ve(location.hash.slice(1));

/* recordatorios: texto, cuándo y repetir; el aviso llega por Web Push aunque el PC esté apagado (Edge Function `avisar`) */
const REP={ninguna:'una vez',diaria:'cada día',semanal:'cada semana',mensual:'cada mes'};
async function recordatorios(){const ul=$('#recLista');
  try{const rs=await LiosNube.recordatorios();ul.textContent='';$('#recN').textContent=rs.length;
    for(const r of rs){const li=document.createElement('li');li.className='fila';
      li.innerHTML='<span class="ico">'+ico('calendario')+'</span><span class="t"><b></b><small></small></span><button type="button">Quitar</button>';
      li.querySelector('b').textContent=r.texto;
      li.querySelector('small').textContent=new Date(r.proxima_at).toLocaleString('es-ES',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' · '+REP[r.repeticion];
      li.querySelector('button').onclick=async()=>{try{await LiosNube.quitarRecordatorio(r.id);recordatorios()}catch(e){$('#recErr').textContent='No se pudo quitar.'}};
      ul.append(li)}}
  catch(e){ul.textContent=''}
  const b=$('#recAvisos');b.hidden=!LiosNube.pushPosible()||await LiosNube.avisosActivos().catch(()=>false)}
$('#formRec').onsubmit=async e=>{e.preventDefault();const er=$('#recErr');er.textContent='';
  const c=$('#recCuando').value;if(!c||new Date(c)<=new Date()){er.textContent='Elige una hora futura.';return}
  try{await LiosNube.recordar($('#recTexto').value.trim(),c,$('#recRep').value);$('#recTexto').value='';recordatorios()}
  catch(x){er.textContent='No se pudo guardar el recordatorio.'}};
$('#recAvisos').onclick=async()=>{const er=$('#recErr');er.textContent='';
  try{await LiosNube.activarAvisos();recordatorios()}
  catch(x){er.textContent=x&&x.message==='permiso'?'Sin permiso de notificaciones: no podré avisarte.':'No se pudieron activar los avisos en este móvil ('+String((x&&(x.name||x.code))||'error')+': '+String((x&&x.message)||'').slice(0,80)+').'}};

/* acceso: enlace mágico o código por correo; la sesión queda guardada en la PWA */
let correo='';
async function arranca(){
  if(!LiosNube.listo){$('#acceso').hidden=false;$('#formAcceso').hidden=true;$('#accesoTexto').textContent='Falta configurar la app (config.js).';return}
  const entra=async()=>{const s=await LiosNube.sesion();$('#acceso').hidden=!!s;if(s){await LiosNube.subir();estado();recordatorios();if(app.classList.contains('en-kingdom'))kingdom()}};
  LiosNube.alCambiar(()=>{entra()});await entra();
  $('#formAcceso').onsubmit=async e=>{e.preventDefault();correo=$('#correo').value.trim();$('#accesoErr').textContent='';
    try{await LiosNube.enlace(correo);$('#accesoTexto').textContent='Enlace enviado. Ábrelo en este móvil o pega el código.';$('#formCodigo').hidden=false}
    catch(x){$('#accesoErr').textContent='No se pudo mandar el enlace.'}};
  $('#formCodigo').onsubmit=async e=>{e.preventDefault();$('#accesoErr').textContent='';
    try{await LiosNube.codigo(correo,$('#codigo').value.trim())}catch(x){$('#accesoErr').textContent='Código no válido o caducado.'}}}
arranca();estado();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

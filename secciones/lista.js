/* LiOS · lista de secciones. ÚNICO sitio donde se da de alta una sección nueva (la leen app.js y sw.js; el sw no se edita por apartado).
   propia:true = su pantalla ya está en index.html (Hoy, Kingdom): el .js solo la registra.
   17/12: «midia» (página día) junta rutina, hábitos y agenda; usa la lógica de «habitos» (LiosHabitos) y sustituye a «calendario», que se borró. */
var LIOS_SECCIONES = [
  { id: 'hoy', propia: true }, { id: 'habitos' }, { id: 'midia' }, { id: 'recordatorios' }, { id: 'entrenador' }, { id: 'salud' }, { id: 'kingdom', propia: true }
];
var LIOS_SECCIONES_ARCHIVOS = ['secciones/base.css', 'secciones/lista.js', 'secciones/registro.js'].concat(
  LIOS_SECCIONES.reduce(function (a, s) { return a.concat(['secciones/' + s.id + '.js', 'secciones/' + s.id + '.css']) }, []));
/* Toda fila de la hoja «Pronto» que enlaza a una sección (p. ej. #salud) cierra la hoja al tocarla; #proxCal ya lo hace app.js. */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', function (e) {
  var a = e.target && e.target.closest ? e.target.closest('#hoja a[href^="#"]') : null;
  if (!a || a.id === 'proxCal' || a.getAttribute('href') === '#pronto') return;
  var app = document.getElementById('app'), hoja = document.getElementById('hoja'), b = document.getElementById('bPronto');
  if (app) app.classList.remove('abierta'); if (hoja) hoja.inert = true; if (b) b.setAttribute('aria-expanded', 'false');
});

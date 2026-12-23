var LIOS_SECCIONES = [
  { id: 'hoy', propia: true }, { id: 'habitos', antes: ['sonido.js'] }, { id: 'midia', antes: ['sonido.js'] }, { id: 'recordatorios' }, { id: 'entrenador', antes: ['sonido.js'] }, { id: 'salud' }, { id: 'kingdom', propia: true },
  { id: 'kingdom_mandar' },
  { id: 'taller', extra: ['secciones/taller_nucleo.js', 'secciones/taller_datos.js'] }
  , { id: 'panel' }
];
var LIOS_SECCIONES_ARCHIVOS = ['secciones/base.css', 'secciones/lista.js', 'secciones/registro.js'].concat(
  LIOS_SECCIONES.reduce(function (a, s) { return a.concat(s.antes || [], ['secciones/' + s.id + '.js', 'secciones/' + s.id + '.css'], s.extra || []) }, []));
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', function (e) {
  var a = e.target && e.target.closest ? e.target.closest('#hoja a[href^="#"]') : null;
  if (!a || a.id === 'proxCal' || a.getAttribute('href') === '#pronto') return;
  var app = document.getElementById('app'), hoja = document.getElementById('hoja'), b = document.getElementById('bPronto');
  if (app) app.classList.remove('abierta'); if (hoja) hoja.inert = true; if (b) b.setAttribute('aria-expanded', 'false');
});

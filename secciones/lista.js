/* LiOS · lista de secciones. ÚNICO sitio donde se da de alta una sección nueva (la leen app.js y sw.js; el sw no se edita por apartado).
   propia:true = su pantalla ya está en index.html (Hoy, Kingdom): el .js solo la registra. Orden = orden de las pestañas. */
var LIOS_SECCIONES = [
  { id: 'hoy', propia: true }, { id: 'habitos' }, { id: 'calendario' }, { id: 'recordatorios' }, { id: 'entrenador' }, { id: 'kingdom', propia: true }
];
var LIOS_SECCIONES_ARCHIVOS = ['secciones/base.css', 'secciones/lista.js', 'secciones/registro.js'].concat(
  LIOS_SECCIONES.reduce(function (a, s) { return a.concat(['secciones/' + s.id + '.js', 'secciones/' + s.id + '.css']) }, []));

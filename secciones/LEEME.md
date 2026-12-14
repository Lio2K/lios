# LiOS · armazón por secciones

Cada apartado vive en `app/secciones/<id>.js` y `<id>.css`, para que varios agentes trabajen a la vez sin pisarse. Prueba: `node app/prueba_secciones.js`.

## Contrato
- `LiosSecciones.registra({id, titulo, icono, monta(el, s), css})`: `id` en minúsculas sin acentos; `icono` es un `#i-<icono>` de index.html; `css` por defecto `secciones/<id>.css`. `monta` recibe su `div.sec-vista[data-seccion=id]` y se llama una sola vez.
- Se carga bajo demanda (`LiosSecciones.abre(id, panel)`): script y css la primera vez, luego solo se muestra/oculta. Sin código aún = placeholder `LiosSecciones.enConstruccion(el, s)` («En construcción»).
- Solo estilos bajo `.sec-vista[data-seccion=<id>]` en su `.css`. No redefinir `--mov-*`.
- `hoy` y `kingdom` son *propias* (`propia:true`): su pantalla sigue en index.html/app.js/hoy.css; su .js solo las registra.

## Rutas por apartado (cada agente toca solo las suyas)
| Apartado | Ficheros | Estado |
|---|---|---|
| hoy | secciones/hoy.js, hoy.css | propia (pantalla en index.html + app.js) |
| habitos | secciones/habitos.js, habitos.css | en construcción |
| calendario | secciones/calendario.js, calendario.css | en construcción |
| recordatorios | secciones/recordatorios.js, recordatorios.css | en construcción (hoy el formulario sigue dentro de Hoy) |
| entrenador | secciones/entrenador.js, entrenador.css (prueba: `node prueba_entrenador.js`) | rutinas, entreno libre, catálogo y deshacer (#1809); QA 390 px pendiente |
| kingdom | secciones/kingdom.js, kingdom.css | propia (solo lectura) |

## Fichas comunes (solo el armazón las toca)
- `lista.js`: **único** sitio donde se da de alta una sección (id, `propia`). De ahí salen la caché del `sw.js` (`importScripts`) y las pestañas; añadir un apartado no obliga a editar `sw.js`. Subir `V` en sw.js solo si cambia la base (subió a `lios-v6` en #1809 por index.html y app.js).
- `registro.js`: el registro. `base.css`: estilos comunes y **variables de movimiento** (`--mov-pagina`, `--mov-salida`, `--mov-curva`, `--mov-desplaza`), único sitio para que #1762 (`diseno/MOVIMIENTO.md`) las ajuste. Con `prefers-reduced-motion` valen 0 y no hay animación.

## Navegación
Barra inferior (5, máximo a 390 px): Hoy, Hábitos (`#habitos`), Entreno (`#entrenador`, icono `kai`), Kingdom (`#kingdom`) y la hoja «Pronto». **Calendario salió de la barra** (era un placeholder vacío) y está en la hoja «Pronto» (fila que abre `#calendario`). `#recordatorios` se abre por URL hasta que el diseño decida su acceso. El cambio de pestaña anima `.pantalla.cambia` (fundido + desplazamiento corto).

## Entrenador (#1791, ampliado #1809)
Forma de uso tomada de Symmetry (GUSTO G10). Vistas: **inicio** (rutina del día con «Empezar <rutina>», «Empezar entreno» libre y «Mis rutinas» con Editar / + Nueva rutina) · **catálogo** (búsqueda sin acentos, chips por grupo muscular, marcar varios, «+ Crear ejercicio propio» con `propio=true`; si el nombre ya existe lo marca en vez de duplicar) · **entreno** (serie en 2 toques con peso y reps de la última vez, huecos de serie, «+ Ejercicio» en caliente, «Deshacer última serie», «Terminar entreno») · **editor de rutina** (nombre, ejercicios con series × reps objetivo, subir/bajar/quitar, archivar) · **fin** («Guardar como rutina» si fue libre).
- Descanso por hora de fin, a elegir 60/90/120/180 s (se recuerda en `lios-ent-desc`), +15 s, saltar, vibra al acabar. RPE 6–10 opcional en un toque durante el descanso (otro toque lo quita).
- Cola sin red en IndexedDB `lios-entrenador`: ahora admite `insert`, `update` y `delete`, ordenadas por creación y un contador global. Deshacer una serie que aún no subió la saca de la cola; si ya subió, encola un `delete`. Editar una rutina encola `update rutinas` + `delete rutina_ejercicios` + inserts nuevos, en ese orden (la RLS permite delete solo en `series` y `rutina_ejercicios`). Un 23505 cuenta como subido.
- La copia del servidor solo pisa la local si la cola está vacía (si no, se perdería una rutina o ejercicio recién creado sin subir).
- El estilo de la barra de descanso usa CSSOM, no atributo `style`: la CSP (`style-src 'self'`) bloquea los `style` en línea.
- Usa su propio cliente Supabase con la sesión `lios-sesion`. Sin sesión iniciada las series esperan en la cola.
- **Sin probar**: navegador (390 px, teclado del móvil con el buscador, scroll bajo la barra), Supabase real (la migración está aplicada, pero esta ruta de delete/update por RLS solo se probó contra un doble en node), `indexedDB` real. Pendiente: RPE tras saltar el descanso, GIFs.

## QA
Probado con node (lógica, caché del sw, orden de scripts). QA a 390 px en navegador: **pendiente**, no hay navegador en este entorno.

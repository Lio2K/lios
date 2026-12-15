# LiOS · armazón por secciones

Cada apartado vive en `app/secciones/<id>.js` y `<id>.css`, para que varios agentes trabajen a la vez sin pisarse. Prueba: `node app/prueba_secciones.js`.

## Contrato
- `LiosSecciones.registra({id, titulo, icono, monta(el, s), css})`: `id` en minúsculas sin acentos; `icono` es un `#i-<icono>` de index.html; `css` por defecto `secciones/<id>.css`. `monta` recibe su `div.sec-vista[data-seccion=id]` y se llama una sola vez.
- Se carga bajo demanda (`LiosSecciones.abre(id, panel)`): script y css la primera vez, luego solo se muestra/oculta. Sin código aún = placeholder `LiosSecciones.enConstruccion(el, s)` («En construcción»).
- Solo estilos bajo `.sec-vista[data-seccion=<id>]` en su `.css`. No redefinir `--mov-*`.
- `hoy` y `kingdom` son *propias* (`propia:true`): su pantalla está en index.html/app.js/lios.css; su .js solo las registra.
- Desde #1882 cada pestaña tiene su panel (`#panel-kai`, `#panel-habitos`, `#panel-agenda`; salud y recordatorios en `#panel-extra`): `abre` solo oculta las vistas de **ese** panel, para que la página que sale no se vacíe mientras se desliza.

## Rutas por apartado (cada agente toca solo las suyas)
| Apartado | Ficheros | Estado |
|---|---|---|
| hoy | secciones/hoy.js, hoy.css | propia (pantalla en index.html + app.js) |
| habitos | secciones/habitos.js, habitos.css | en construcción |
| calendario | secciones/calendario.js, calendario.css | en construcción |
| recordatorios | secciones/recordatorios.js, recordatorios.css | en construcción (hoy el formulario sigue dentro de Hoy) |
| entrenador | secciones/entrenador.js, entrenador.css (prueba: `node prueba_entrenador.js`) | rutinas, entreno libre, catálogo y deshacer (#1809); QA 390 px pendiente |
| salud | secciones/salud.js, salud.css (prueba: `node prueba_salud.js`) | comida, sueño, ficha médica cifrada y consejo de Kai (#1834); QA 390 px pendiente |
| kingdom | secciones/kingdom.js, kingdom.css | propia (solo lectura) |

## Fichas comunes (solo el armazón las toca)
- `lista.js`: **único** sitio donde se da de alta una sección (id, `propia`). De ahí salen la caché del `sw.js` (`importScripts`) y las pestañas; añadir un apartado no obliga a editar `sw.js`. Subir `V` en sw.js solo si cambia la base (subió a `lios-v6` en #1809 por index.html y app.js; a `lios-v7` en #1834 por index.html y lista.js; a `lios-v8` en #1882 por el armazón 3D).
- `registro.js`: el registro. `base.css`: estilos comunes y **variables de movimiento** (`--mov-pagina`, `--mov-salida`, `--mov-curva`, `--mov-desplaza`), único sitio para que #1762 (`diseno/MOVIMIENTO.md`) las ajuste. Con `prefers-reduced-motion` valen 0 y no hay animación.

## Navegación y armazón 3D (#1882)
Rediseño aprobado (#1871, `diseno/lios.html`, `diseno/REDISENO.md`) pasado a la app. Ficheros: `lios.css` (piel; sustituye a `hoy.css`), `escena.js` (sale de `diseno/lios-escena.js`, sin datos inventados: cada estación solo monta su objeto si le llegan datos), `plano.js` (plan B en 2D), `dia.js` (lógica pura de HOY, prueba `node prueba_dia.js`), `vendor/three.min.js` (r170, MIT, `LICENSE-three`) y `vendor/anybody.woff2` (OFL, `LICENSE-anybody`). `aro.js` y `hoy.css` se borraron. `sw.js` subió a `lios-v8`.
- **Barra de 5 pestañas** como la maqueta: hoy · kai (`entrenador`) · hábitos (`habitos`) · agenda (`calendario`) · kingdom. Las páginas se empujan de lado mientras la cámara vuela por el mismo suelo (una estación por pestaña). Rutas: `#hoy #kai #habitos #agenda #kingdom`; las viejas `#entrenador` y `#calendario` llevan a su pestaña; `#salud` y `#recordatorios` abren la página extra (con «‹ hoy»); `#pronto` y `#apunta` abren su hoja sobre HOY.
- **Kai, hábitos, agenda y kingdom** siguen siendo las pantallas de antes, en una hoja opaca bajo la cabecera nueva (sus estaciones 3D quedan vacías hasta su tarea).
- **HOY**: aro del día con datos reales: cuentas = recordatorios cuya próxima vez cae hoy + apuntes de hoy con hora de hoy (subidos o aún en la cola, sin repetir); «solo yo» no cuenta ni enseña texto. Tocar una cuenta la pone en el centro; tocar fuera vuelve a «ahora». Hoja con «lo que queda», «apuntado hoy» (lo que espera en la cola sale con «· sin subir»), recordatorios (formulario, quitar, avisos Web Push) y las filas Salud y Pronto. La hora y el antetítulo se ponen al día cada minuto; al cambiar de día se recargan los datos.
- **Suéltalo aquí**: hoja con el campo, la chapa «va a …» mientras se escribe, «solo yo» (frase una vez por sesión) y «soltar». Primero se guarda en la cola/Supabase y luego vuela: con hora de hoy, la chapa se convierte en la cuenta 3D, el aro da la vuelta y el sello «apuntado» se aparta al centro; sin hora, «solo yo» o varias líneas, vuela y se funde con un aviso.
- **Plan B**: sin WebGL, `?sinwebgl` o con `prefers-reduced-motion`, el aro se pinta en 2D (`plano.js`, como `diseno/capturas/lios/sinwebgl-hoy-664.png`) con los mismos datos, sin animación.
- **Ronda 5 del Crítico, lo que cae en HOY**: pendiente 2 (una sola grafía: filas, avisos y estado en minúscula, «lios» siempre así) y pendiente 4 (el vuelo de soltar rodea el aro por fuera, primero por debajo y luego por el lado de su hora: `LiosDia.vuelo`, probado en `prueba_dia.js`). Los pendientes 1, 3 y 5 son de agenda y kingdom.
- CSP sin cambios (`style-src 'self'`, sin scripts de fuera): los colores de fila van por clase `.c-*`; lo que se mueve usa CSSOM o Web Animations, nunca el atributo `style`. `prueba_dia.js` lo comprueba sobre index.html.
- **Probado** (Edge sin pantalla, copia temporal con datos de ejemplo): HOY con el aro 3D, plano 2D, Kai dentro del armazón y el vuelo de soltar hasta el sello, sin errores de JavaScript. **Sin probar**: móvil real (fps, arrastre con el dedo, vibración, teclado sobre la hoja), Supabase real con sesión, instalación del sw v8. La campana lleva al formulario de recordatorios de la hoja (la hoja «¿qué te recuerdo?» de la maqueta va con agenda). El consejo de Kai en HOY sigue pendiente.

## Entrenador (#1791, ampliado #1809)
Forma de uso tomada de Symmetry (GUSTO G10). Vistas: **inicio** (rutina del día con «Empezar <rutina>», «Empezar entreno» libre y «Mis rutinas» con Editar / + Nueva rutina) · **catálogo** (búsqueda sin acentos, chips por grupo muscular, marcar varios, «+ Crear ejercicio propio» con `propio=true`; si el nombre ya existe lo marca en vez de duplicar) · **entreno** (serie en 2 toques con peso y reps de la última vez, huecos de serie, «+ Ejercicio» en caliente, «Deshacer última serie», «Terminar entreno») · **editor de rutina** (nombre, ejercicios con series × reps objetivo, subir/bajar/quitar, archivar) · **fin** («Guardar como rutina» si fue libre).
- Descanso por hora de fin, a elegir 60/90/120/180 s (se recuerda en `lios-ent-desc`), +15 s, saltar, vibra al acabar. RPE 6–10 opcional en un toque durante el descanso (otro toque lo quita).
- Cola sin red en IndexedDB `lios-entrenador`: ahora admite `insert`, `update` y `delete`, ordenadas por creación y un contador global. Deshacer una serie que aún no subió la saca de la cola; si ya subió, encola un `delete`. Editar una rutina encola `update rutinas` + `delete rutina_ejercicios` + inserts nuevos, en ese orden (la RLS permite delete solo en `series` y `rutina_ejercicios`). Un 23505 cuenta como subido.
- La copia del servidor solo pisa la local si la cola está vacía (si no, se perdería una rutina o ejercicio recién creado sin subir).
- El estilo de la barra de descanso usa CSSOM, no atributo `style`: la CSP (`style-src 'self'`) bloquea los `style` en línea.
- Usa su propio cliente Supabase con la sesión `lios-sesion`. Sin sesión iniciada las series esperan en la cola.
- **Sin probar**: navegador (390 px, teclado del móvil con el buscador, scroll bajo la barra), Supabase real (la migración está aplicada, pero esta ruta de delete/update por RLS solo se probó contra un doble en node), `indexedDB` real. Pendiente: RPE tras saltar el descanso, GIFs.

## Salud (#1834)
Diseño: `diseno/SALUD_REGISTRO.md`; claves y formato: `salud/FICHA_MEDICA.md`. Tablas (migración `lios_salud`, aplicada): `salud_clave`, `salud_ficheros` + bucket `salud`, `comidas`, `sueno`, `kai_hoy`. Una sola vista con tres bloques y la frase aparte.
- **Comida**: la hora decide la franja (<11:30 desayuno, <17:00 comida, después cena); ración ½/1/2 (1/2/4 en la tabla); nota opcional cifrada `v1.` con la DEK. 1 toque («Apuntar cena») o 2 (ración + apuntar), y «Deshacer» 8 s: si no subió sale de la cola; si ya subió se encola un `delete`.
- **Sueño**: dos horas y calidad 1–5; `noche` = día del despertar, `origen='mano'`. Más de 16 h pide pulsar dos veces. Si esa noche ya existía (23505) la cola cae a `update`.
- **Ficha**: PDF o foto (≤ 25 MB, otro tipo se rechaza) → `.lsf` cifrado en el móvil (bloques de 1 MiB, AAD con contador y «último») → blob en `salud/<uid>/<id>.lsf` (`application/octet-stream`) y después la fila en `salud_ficheros`, en ese orden por la cola. El nombre y el tipo van dentro del cifrado: la lista solo enseña fecha y tamaño. Interruptor «Kai lo lee» por documento.
- **Clave**: DEK aleatoria de 32 B envuelta con la frase (PBKDF2 600000) y con un código de recuperación (52 letras/cifras en 13 grupos, HKDF; el diseño decía «26 grupos»: con 13 ya hay 260 bits). La frase de salud es propia (no la de «Solo yo»), mínimo 5 palabras. Sin clave en el servidor y sin red no se crea otra (evita dos claves). Los campos `v1.` cifrados con la DEK llevan una sal de 16 B que se ignora (solo mantiene la forma; el sync del PC debe descifrar con la DEK, no con PBKDF2 de cada token).
- **Kai**: el consejo de `kai_hoy` del día sale arriba de Salud. **Pendiente**: mostrarlo también en Entreno u Hoy (esos ficheros no eran de esta tarea).
- Cola sin red `lios-salud` (IndexedDB), mismo esquema que el Entrenador más la operación `subir` (Storage; 409 = ya estaba). Sin sesión la cola espera.
- **Sin probar**: navegador (390 px, selector de ficheros y cámara del móvil), Supabase real (RLS de `storage.objects`, `upload` y el `update … match` sobre `sueno`), IndexedDB real, rendimiento del cifrado de 25 MB en móvil, reducir fotos a 2000 px (no hecho), descifrado en el PC (`sync/`, ida y vuelta móvil↔PC pendiente), abrir documentos en el móvil.
- **`prueba_secciones.js` debe actualizar su lista de ids** (`…, 'entrenador', 'salud', 'kingdom'`): no era una ruta de esta tarea y hoy falla solo por eso.

## QA
Probado con node (lógica, caché del sw, orden de scripts; desde #1882 también `prueba_dia.js`: HOY, CSP y vendor). QA a 390 px en navegador: **pendiente**, no hay navegador en este entorno.

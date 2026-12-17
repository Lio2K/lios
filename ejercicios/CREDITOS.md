# Créditos de las imágenes de ejercicios (IDEA_19, LiOS)

Tarea #1898, 15/12/2026. Fuente: API pública de wger (`https://wger.de/api/v2/exerciseinfo/`), sin clave.
Cambios hechos a cada imagen de wger: primer fotograma, reducida a 400 px de ancho como máximo, fondo transparente aplanado a blanco y convertida a WebP (≤60 KB).
Las imágenes `*.webp` de esta carpeta se distribuyen con la misma licencia que su original (CC-BY-SA, «compartir igual»); no cambian la licencia del código de LiOS.
Los pictogramas `grupo-*.svg` son propios (tarea #1898) y se ceden al dominio público: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/deed.es).

## Notas

- `indice.json` da `{nombre_es: fichero}` de 58 ejercicios: 26 con imagen de wger (45 %) y 32 con el pictograma de su grupo.
- La lista de 58 es **provisional**, hecha por grupos (pecho, espalda, hombro, trapecio, bíceps, tríceps, pierna, glúteo, gemelo, core y cardio): la lista exacta de `lios.ejercicios` (propio=false) no está en el repo. Si los nombres de Supabase no coinciden, hay que renombrar las claves del índice.
- De 45 candidatas con autor en wger se descartaron 19 a mano al verlas: marcas de agua (Fitness Programer, Fitnessvolt, «TRAINING»), renders 3D de estilo comercial, fotos de banco de imágenes y una que parece hecha con IA. Quedan los dibujos de línea de Everkinetic (20) y 6 del mismo estilo.
- Prueba: `python3 prueba_indice.py` (cada fichero del índice existe, pesa ≤60 KB y cada `.webp` tiene su fila aquí).
- Los scripts de descarga y conversión quedaron fuera del repo, en /tmp (aún no existe copia versionada).

## Imágenes de wger (26)

| Fichero | Ejercicio | Original en wger | Autor | Licencia | URL de la imagen |
|---|---|---|---|---|---|
| `press-de-banca.webp` | Press de banca | [Bench Press (id 73)](https://wger.de/en/exercise/73/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/192/Bench-press-1.png |
| `press-de-banca-inclinado.webp` | Press de banca inclinado | [Incline Bench Press - Barbell (id 538)](https://wger.de/en/exercise/538/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/41/Incline-bench-press-1.png |
| `press-inclinado-con-mancuernas.webp` | Press inclinado con mancuernas | [Incline Bench Press - Dumbbell (id 537)](https://wger.de/en/exercise/537/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/16/Incline-press-1.png |
| `aperturas-con-mancuernas.webp` | Aperturas con mancuernas | [Fly With Dumbbells (id 238)](https://wger.de/en/exercise/238/view) | cshep442 | [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) | https://wger.de/media/exercise-images/238/2fc242d3-5bdd-4f97-99bd-678adb8c96fc.png |
| `cruce-de-poleas.webp` | Cruce de poleas | [Fly With Cable (id 237)](https://wger.de/en/exercise/237/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/122/Incline-cable-flyes-1.png |
| `fondos-en-paralelas.webp` | Fondos en paralelas | [Dips (id 194)](https://wger.de/en/exercise/194/view) | cshep442 | [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) | https://wger.de/media/exercise-images/194/34600351-8b0b-4cb0-8daa-583537be15b0.png |
| `dominadas.webp` | Dominadas | [Pull-ups (id 475)](https://wger.de/en/exercise/475/view) | Imobard | [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) | https://wger.de/media/exercise-images/475/b0554016-16fd-4dbe-be47-a2a17d16ae0e.jpg |
| `remo-con-barra.webp` | Remo con barra | [Bent Over Rowing (id 83)](https://wger.de/en/exercise/83/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-1.png |
| `remo-sentado-en-polea.webp` | Remo sentado en polea | [Long-Pulley (low Row) (id 394)](https://wger.de/en/exercise/394/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/143/Cable-seated-rows-2.png |
| `press-militar-con-barra.webp` | Press militar con barra | [Shoulder Press, Barbell (id 566)](https://wger.de/en/exercise/566/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/119/seated-barbell-shoulder-press-large-1.png |
| `press-de-hombros-con-mancuernas.webp` | Press de hombros con mancuernas | [Shoulder Press, Dumbbells (id 567)](https://wger.de/en/exercise/567/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/123/dumbbell-shoulder-press-large-1.png |
| `elevaciones-laterales.webp` | Elevaciones laterales | [Lateral Raises (id 348)](https://wger.de/en/exercise/348/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-2.png |
| `elevaciones-frontales.webp` | Elevaciones frontales | [Front Raises (id 256)](https://wger.de/en/exercise/256/view) | philip | [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) | https://wger.de/media/exercise-images/256/b7def5bc-2352-499b-b9e5-fff741003831.png |
| `pajaros.webp` | Pájaros | [Rear Delt Raises (id 487)](https://wger.de/en/exercise/487/view) | cshep442 | [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) | https://wger.de/media/exercise-images/487/ad724e5c-b1ed-49e8-9279-a17545b0dd0b.png |
| `remo-al-menton.webp` | Remo al mentón (imagen con mancuernas) | [Upright Row w/ Dumbbells (id 694)](https://wger.de/en/exercise/694/view) | cshep442 | [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) | https://wger.de/media/exercise-images/694/119e6823-6960-4341-a9e1-aaf78d7fb57c.png |
| `encogimientos-con-barra.webp` | Encogimientos con barra | [Shrugs, Barbells (id 571)](https://wger.de/en/exercise/571/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/150/Barbell-shrugs-1.png |
| `curl-con-barra.webp` | Curl con barra | [Biceps Curls With Barbell (id 91)](https://wger.de/en/exercise/91/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/74/Bicep-curls-1.png |
| `curl-con-mancuernas.webp` | Curl con mancuernas | [Biceps Curls With Dumbbell (id 92)](https://wger.de/en/exercise/92/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/81/Biceps-curl-1.png |
| `curl-martillo.webp` | Curl martillo | [Hammer Curls (id 272)](https://wger.de/en/exercise/272/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/86/Bicep-hammer-curl-1.png |
| `curl-predicador.webp` | Curl predicador | [Preacher Curls (id 465)](https://wger.de/en/exercise/465/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/193/Preacher-curl-3-1.png |
| `curl-en-polea.webp` | Curl en polea | [Biceps Curl With Cable (id 95)](https://wger.de/en/exercise/95/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/129/Standing-biceps-curl-1.png |
| `press-frances.webp` | Press francés | [Skullcrusher SZ-bar (id 246)](https://wger.de/en/exercise/246/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/84/Lying-close-grip-triceps-press-to-chin-1.png |
| `press-de-banca-agarre-cerrado.webp` | Press de banca agarre cerrado | [Bench Press Narrow Grip (id 76)](https://wger.de/en/exercise/76/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/88/Narrow-grip-bench-press-1.png |
| `fondos-entre-bancos.webp` | Fondos entre bancos | [Dips Between Two Benches (id 197)](https://wger.de/en/exercise/197/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/83/Bench-dips-1.png |
| `sentadilla-frontal.webp` | Sentadilla frontal | [Front Squats (id 257)](https://wger.de/en/exercise/257/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/191/Front-squat-1-857x1024.png |
| `elevacion-de-piernas-tumbado.webp` | Elevación de piernas tumbado | [Leg Raises, Lying (id 377)](https://wger.de/en/exercise/377/view) | Everkinetic | [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/deed.es) | https://wger.de/media/exercise-images/125/Leg-raises-2.png |

## Sin imagen: pictograma del grupo (32)

Sin equivalente con imagen y autor en wger, o descartada a mano por dudas de derechos (criterio pesimista).

| Ejercicio | Grupo | Motivo |
|---|---|---|
| Flexiones | pecho | wger 1551 descartada: parece generada con IA (fondo espacial), sin marcar |
| Jalón al pecho | espalda | wger no tiene ese ejercicio con imagen y autor |
| Remo con mancuerna | espalda | wger 81 descartada: ilustración de origen no claro |
| Peso muerto | espalda | wger 184 descartada: foto de banco de imágenes |
| Pullover en polea | espalda | wger 1726 descartada: render 3D de estilo comercial |
| Hiperextensiones | espalda | wger 301 descartada: render 3D de estilo comercial |
| Press Arnold | hombro | wger no tiene ese ejercicio con imagen y autor |
| Face pull en polea | hombro | wger no tiene ese ejercicio con imagen y autor |
| Extensión de tríceps en polea | triceps | wger 659 descartada: ilustración de estilo comercial |
| Extensión de tríceps sobre la cabeza | triceps | wger 1519 descartada: marca de agua Fitness Programer |
| Sentadilla con barra | pierna | wger 1801 descartada: render 3D de estilo comercial, derechos dudosos |
| Sentadilla goblet | pierna | wger 203 descartada: foto de banco de imágenes |
| Sentadilla búlgara | pierna | wger 1706 descartada: render 3D de estilo comercial |
| Prensa de piernas | pierna | wger no tiene ese ejercicio con imagen y autor |
| Zancadas | pierna | wger 984 descartada: marca de agua Fitnessvolt |
| Extensión de cuádriceps | pierna | wger 369 descartada: render 3D de estilo comercial |
| Curl femoral tumbado | pierna | wger 365 descartada: render 3D de estilo comercial |
| Peso muerto rumano | pierna | wger 1652 descartada: render 3D con logotipo tenue |
| Hip thrust | gluteo | wger 294 descartada: render 3D de estilo comercial |
| Puente de glúteo | gluteo | wger no tiene ese ejercicio con imagen y autor |
| Patada de glúteo en polea | gluteo | wger 1131 descartada: ilustración de origen no claro |
| Abducción en máquina | gluteo | wger no tiene ese ejercicio con imagen y autor |
| Elevación de gemelos de pie | gemelo | wger 622 descartada: render 3D de estilo comercial |
| Elevación de gemelos sentado | gemelo | wger 1620 descartada: render 3D con marca de agua «TRAINING» |
| Plancha | core | wger 458 descartada: ilustración de estilo comercial |
| Crunch abdominal | core | wger no tiene ese ejercicio con imagen y autor |
| Rueda abdominal | core | wger no tiene ese ejercicio con imagen y autor |
| Giro ruso | core | wger 1193 descartada: render 3D de estilo comercial |
| Cinta de correr | cardio | wger no tiene ese ejercicio con imagen y autor |
| Bicicleta estática | cardio | wger no tiene ese ejercicio con imagen y autor |
| Remo ergómetro | cardio | wger no tiene ese ejercicio con imagen y autor |
| Burpee | cardio | wger no tiene ese ejercicio con imagen y autor |

## Fotos del bucket privado `ejercicios` (no están en esta carpeta)

Las fotos de dos fotogramas que ve la app con URL firmada salen de **free-exercise-db** (https://github.com/yuhonas/free-exercise-db). Sus datos son Unlicense; sus imágenes tienen **origen sin aclarar** (https://github.com/yuhonas/free-exercise-db/issues/13). Por eso no se publican: solo las ve el dueño, en un bucket privado. Cambios hechos a cada foto: reducida a 400 px de ancho (480 en la carga de #1905) y convertida a WebP. Catálogo completo del 17/12/2026: ver `entrenador/FUENTES_EJERCICIOS.md`.

| Carpeta del bucket | Ejercicio | Original | Autor | Licencia |
|---|---|---|---|---|
| `perro-de-caza/` | Perro de caza | [Bird Dog (wger 1572)](https://wger.de/en/exercise/1572/view): https://wger.de/media/exercise-images/1572/3d14e761-a73d-49da-8804-f3016a7573ff.png | Settebello | [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) |

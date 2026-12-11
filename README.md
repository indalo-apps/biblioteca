# Biblioteca

Lector de libros EPUB para el iPhone, hecho como app web instalable (PWA). Sirve para leer tus propios libros, **subrayar con el dedo sin que salga ningún menú** y sacar todo lo subrayado como un resumen del libro ya editado.

**App publicada:** https://indalo-apps.github.io/biblioteca/

## Qué hace

Desde la 2.0 se parece a la app Libros del iPhone y del Mac: **Inicio** con «Seguir leyendo» y objetivos de lectura; biblioteca con **Todo, Para leer, Terminados** y colecciones (barra lateral en pantallas anchas, pestañas abajo en el móvil), portadas en cuadrícula o en lista; en el lector, **Contenido, Marcadores y Resaltados y notas** con número de página, temas **Original, Silencio, Papel, Negrita, Calma y Enfocado** (claro u oscuro), tipos de letra del sistema y **dos páginas** en horizontal.

- Importa EPUB sin DRM; todo queda en el dispositivo y, solo si activas la sincronización, en tu propio servidor.
- Páginas como en Libros: pasar con un toque a los lados o deslizando (la página sigue al dedo); recuerda dónde ibas.
- Subrayar sin menús: **mantener el dedo sobre una palabra y arrastrar** (con el último color), o activar «Subrayar», elegir color (Importante, Idea, Duda, Dato, Subrayado) y arrastrar. Palabra a palabra, sin selección nativa. Se puede seguir de una página a otra y de un capítulo al siguiente. Goma para quitar; tocar un subrayado abre su nota y, si es una palabra, el botón de diccionario (RAE).
- Resaltados y notas: buscar, filtrar por color o «con nota», ordenar por página o fecha, cambiar color y nota sin salir del panel, copiar o compartir la cita, y elegir varios para copiarlos, cambiarles el color o borrarlos (con Deshacer).
- **Más cerca de Libros (2.3):** texto justificado por defecto; el estilo del libro se respeta con una lista cerrada de propiedades de forma (alineación, sangrías, márgenes, versalitas, cursiva, negrita, tamaños relativos, interlineado y sobreíndices; nunca colores, tipos de letra, posiciones ni nada que oculte texto), acotadas al capítulo y con las clases con prefijo `x-` (`filtraCSS` en `epub.js`; se quita en Aa › «Respetar el estilo del libro»); en el ordenador las barras se esconden y salen al mover el ratón o con Tab, y mientras lees solo se ve el título arriba y el número de página abajo; llamadas a notas al pie elevadas y de color; interlineado «Muy junto» y columna «Ancha»; y, si el EPUB trae `page-list`, la numeración de la edición impresa.
- **Carpeta conectada (2.10, `carpeta.js`):** en Chrome y Edge de ordenador (File System Access) se conecta una vez la carpeta de los libros (iCloud Drive › Biblioteca). La app une sola los libros sin archivo que encuentra en ella, leyendo solo los archivos que se llaman como el del libro o pesan lo mismo (`tam`, guardado desde esta versión), deja ver y añadir libros de la carpeta, y escribe en `_subrayados` un `.md` (resumen con todos los subrayados y notas) y un `.json` (todo) por libro, al abrir y 20 s después de cada cambio, solo si ha cambiado. La carpeta elegida se guarda en la base de datos aparte `biblioteca-carpeta`. Si el navegador pide permiso otra vez, sale un aviso con «Dar permiso». Prueba: `tests/carpeta.py` (con una carpeta OPFS).
- **Limpiar Cloudflare (2.11, `nube.js`):** Ajustes › Sincronizar › «Libros que aún guarda tu servidor» lista los libros que quedaron subidos (`/info`) y borra (`DELETE /libro/:id`) solo los que este dispositivo tiene con la misma huella (se recalcula del archivo guardado, y otra vez justo antes de borrar). Confirmación con opción de guardar antes una copia del archivo. Lo que no está aquí no se borra. Prueba: `tests/limpieza.py`.
- **Libros sin archivo (2.9):** los libros (EPUB) ya no se suben ni se bajan del servidor; cada dispositivo usa el archivo que se le da (por ejemplo, de iCloud Drive). Un libro que está en la biblioteca pero no en este dispositivo se guarda en `libros` con `sinArchivo` (ficha con título, índice, capítulos, página, marcadores, resumen y colecciones; `fichaDe`), sale en gris con una nube y, al elegir su archivo, se une a la ficha por la huella del contenido (`unirArchivo`; si el archivo es otra edición, avisa). «Quitar solo de este dispositivo» borra el archivo y deja la ficha. Las fichas que hasta la 2.8 se guardaban en `bib.quitados` pasan a ser libros sin archivo (`fichasDeQuitados`, también al fusionar); los quitados a propósito llevan `quitado:1` y no vuelven. Prueba: `tests/sinarchivo.py`.
- **Red de seguridad (2.8):** copias automáticas de subrayados, notas, marcadores y páginas en una base de datos aparte (`biblioteca-copias`, `seguridad.js`): una al día, una al actualizar (antes de que la versión nueva toque nada) y una antes de recuperar o fusionar. El servidor guarda el historial del estado (tabla `historial`: las 30 últimas versiones y la última de cada día durante 60 días; rutas `/historial` y `/historial/:v`). En Ajustes › Copia de seguridad, «Recuperar lo perdido» compara una copia con lo de ahora y devuelve solo lo que falta (subrayados, notas vaciadas, marcadores, introducción, fichas y, si se quiere, la página más avanzada), sellado con la hora actual para que la sincronización no lo vuelva a borrar. Los marcadores borrados se comparan ya por fecha, como los subrayados. Prueba: `tests/seguridad.py`.
- **Ordenar los libros (2.6):** en «Ordenar y ver», 17 órdenes en cuatro grupos (`orden.js`): General (recientes, añadidos, título sin artículo según el idioma, autor por apellido con el `file-as` del EPUB o deducido), Lectura (lo leído, tiempo que queda, longitud, fecha en que se terminó, abandonados), Lo que has hecho (subrayados y notas, último subrayado, tiempo de lectura de cada libro, campo `tiempo`, que viaja en la copia y la sincronización quedándose con el mayor) y Datos del libro (año, editorial, idioma, serie de calibre o EPUB 3 con su número, colección). Cada orden recuerda su sentido (`bib.sentido`); los libros sin el dato van al final. Bajo cada libro se ve el dato del orden. Los libros añadidos antes se completan solos leyendo solo el OPF (`EPUB.soloMeta`, `migrarMeta`). Prueba: `tests/orden.py`.
- **Desplazamiento continuo (2.5):** en Aa › «Al leer», «Desplazamiento continuo» pone el capítulo en una sola columna que se baja con el dedo (como la vista de desplazamiento de Libros); la página y la posición se actualizan al desplazarse, se subraya igual (el dedo no desplaza mientras se subraya y, cerca del borde, el texto baja solo) y al final de cada capítulo hay un botón al siguiente. Prueba: `tests/continuo.py`.
- **Copias más fiables (2.3.2):** al recuperar una copia de solo subrayados en un móvil nuevo, la posición, los marcadores, las colecciones y el resumen de cada libro esperan a que se añada el EPUB; los marcadores quitados no vuelven al fusionar; los ajustes del resumen se quedan con el cambio más reciente.
- **Sincronizar entre dispositivos (2.4):** en Ajustes › «Sincronizar entre dispositivos» se conecta cada iPhone, iPad o Mac con la misma clave. Libros, subrayados, notas, marcadores, colecciones y página por la que vas se guardan en un servidor propio en Cloudflare (carpeta `servidor/`: un Worker con D1 para el estado y Workers KV para los EPUB, en el plan gratuito y sin tarjeta). Se sincroniza al abrir, al volver a la app, al recuperar la conexión y unos segundos después de cada cambio (`nube.js`). La app usa la fusión de la 2.2: el servidor guarda el estado con un número de versión y, si otro dispositivo se ha adelantado, se vuelve a fusionar; nada se pisa. Quitar un libro lo quita en todos («bib.fuera»), salvo que se vuelva a añadir. La clave no sale del dispositivo: se envía su SHA-256 y el servidor guarda otro SHA-256 de eso; el primer dispositivo que se conecta deja puesta la clave. Límites: libros de hasta 25 MB y unos 1.000 libros subidos al día (plan gratuito de KV).
- **Fusionar copias entre dispositivos (2.2):** «Recuperar o fusionar una copia» suma libros y subrayados nuevos, se queda con la versión más reciente de cada nota (campo `mod`), respeta los borrados (`bib.borradas`) y la posición de lectura más reciente. Se usa con la copia completa (.zip) llevada por iCloud Drive.
- **Etiquetas, fijadas y enlaces (2.1):** cada nota puede llevar etiquetas (#), fijarse arriba, enlazarse con otra nota del libro (en los dos sentidos) y ordenarse «a mi manera» con Subir y Bajar.
- **Notas de todos los libros (2.1):** sección «Notas» (barra lateral y pestaña) con los subrayados y notas de toda la biblioteca: buscar, filtrar por color, etiqueta, libro, «con nota» o fijadas, ordenar por libro o por fecha, editar sin salir y abrir cada nota en su página del libro.
- **Tarjeta de cita (2.1):** convierte un subrayado en una imagen PNG (cuadrada, vertical o de historia) con la cita, la nota si se quiere, el libro, el autor, la página y la portada; cinco estilos. Se dibuja en el dispositivo.
- **Tiempo que queda (2.1):** abajo del libro, en «Seguir leyendo» y en las opciones de cada libro se ve cuánto falta para acabar el capítulo y el libro. El ritmo (caracteres por segundo) se mide al pasar página, sin contar saltos ni pausas largas, y se puede restablecer en «Ajustar objetivos».
- Notas al pie en una ventanita; botón «Volver a donde estaba» tras cualquier salto; marcapáginas; búsqueda en el libro (sin tildes ni mayúsculas); barra para moverse por todo el libro y páginas que quedan en el capítulo.
- Resumen: agrupa lo subrayado por apartados del índice (o por tipo), con notas, retoques del texto de cada cita, ubicación (apartado y %) y elección de tipos; se exporta a Word (.docx), Markdown, texto o PDF (imprimir).
- Biblioteca con búsqueda, orden y colecciones. Al quitar un libro se pueden guardar sus subrayados: vuelven solos al añadir el mismo libro.
- Copia de seguridad de los subrayados (JSON) o completa con los libros (ZIP), con recordatorio si la última copia es vieja.
- Funciona sin conexión y se actualiza sola.

Usa la API de resaltado CSS (iOS 17.2 o más); en navegadores sin ella, los subrayados se pintan con cajas detrás del texto.

## Sacar una versión nueva

1. Cambiar la versión en `index.html` (`app-version`), `version.json` y `NOVEDADES` de `app.js`.
2. Ejecutar `node herramientas/sellar.js` (sella las versiones de los archivos y la caché de `sw.js`).
3. Pasar las pruebas: `bash tests/todas.sh` las pasa todas (sirve la carpeta, arranca el servidor de sincronización local para las que lo necesitan y dice cuáles fallan). GitHub las pasa también solo en cada PR y en cada cambio de `main` (`.github/workflows/pruebas.yml`).
4. Commit con mensaje que empiece por la versión (`v1.1: …`) y push a `main`.

## Servidor de sincronización

Carpeta `servidor/` (Cloudflare Worker `biblioteca-nube`, en https://biblioteca-nube.carlos-bd9.workers.dev). Se despliega solo desde GitHub con Workers Builds al subir cambios a `main` (carpeta raíz `servidor`); la base de datos D1 y el espacio KV los creó Cloudflare en el primer despliegue y las tablas se crean solas. Pruebas: `cd servidor && npm ci && npx wrangler dev --port 8787` y `node pruebas.mjs`; y las de la app con dos dispositivos: `python3 tests/nube.py` (servidor local vacío, ver cabecera del archivo).

## Autores

Carlos Moreno Otto.

## Fuentes

[JSZip](https://stuk.github.io/jszip/) 3.10.1 (MIT), para leer y escribir archivos zip (EPUB, .docx y copias).

El botón de diccionario abre el *Diccionario de la lengua española* de la RAE (dle.rae.es), o Wiktionary para libros en otros idiomas.

## Licencia

Todos los derechos reservados; véase `LICENSE`. Uso personal y educativo gratuito.

## Aviso

Esta app es una ayuda para leer y puede contener errores. En caso de error o duda, la fuente fiable es el propio libro.
- **Notas del libro, ficha de cierre y cita con referencia (2.28, `cuaderno.js`):** cada libro lleva `cua = {t, v, n}` (cuándo se cambió, valoración de 0 a 5 y notas del libro entero); viaja en la copia, la sincronización (gana el cambio más reciente, `uneCua`), las fichas sin archivo, `bib.quitados` y `_subrayados`. Se abre desde la hoja del libro, desde Resaltados y notas › «···» y desde el resumen (`abrirCuaderno`); la «idea general» de la hoja es `resumen.intro`. Como el lector y el resumen guardan la ficha entera, la hoja les pone lo mismo (`cuaVivos`). Al terminar un libro el aviso ofrece la «Ficha de cierre», que deja cambiar la fecha de fin. El resumen saca valoración, fecha y notas (`ficha` en `RESUMEN.modelo`; casilla para quitarlo). Orden nuevo «Mi valoración». Las citas se copian con `citaTexto` según Ajustes › «Al copiar una cita» (`bib.cita = {f, t}`: corta, completa o solo el texto; también viaja). Prueba: `tests/v228.py`.

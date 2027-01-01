# Biblioteca

Lector de libros EPUB, PDF, texto (TXT y Markdown) y cómics CBZ para el iPhone, el iPad y el ordenador, hecho como app web instalable (PWA). Sirve para leer tus propios libros, **subrayar con el dedo sin que salga ningún menú** y sacar todo lo subrayado como un resumen del libro ya editado.

**App publicada:** https://indalo-apps.github.io/biblioteca/

## Qué hace

Desde la 2.0 se parece a la app Libros del iPhone y del Mac: **Inicio** con «Seguir leyendo» y objetivos de lectura; biblioteca con **Todo, Para leer, Terminados** y colecciones (barra lateral en pantallas anchas, pestañas abajo en el móvil), portadas en cuadrícula o en lista; en el lector, **Contenido, Marcadores y Subrayados y notas** con número de página, temas **Original, Silencio, Papel, Negrita, Calma y Enfocado** (claro u oscuro), tipos de letra del sistema y **dos páginas** en horizontal.

- Importa EPUB sin DRM, PDF, texto (TXT y Markdown) y cómics CBZ; cada dispositivo usa su propio archivo (por ejemplo de iCloud Drive) y, si activas la sincronización, los subrayados, las notas y la página por la que vas pasan por tu propio servidor; desde la 3.15, con «Libros en tu nube», también los archivos de los libros, cifrados en el dispositivo con tu clave.
- Las palabras sueltas entre los subrayados pasan al Vocabulario tras revisarlas en una lista; registro de errores en Ajustes; colecciones en lista en el móvil (3.32).
- «Ordenar colecciones» (unir, mover o borrar varias a la vez) y repaso de los libros sin colección (3.31).
- «Recuperar lo perdido» también con cuadernos, vocabulario, colecciones, etiquetas y notas del libro, eligiendo qué (3.30).
- Arrastrar libros a las colecciones, en el iPad y el ordenador (3.29).
- Ajustes en tarjetas, con icono en cada apartado y lo pendiente señalado (3.28).
- Añadir muchos libros de una vez, una carpeta entera (cada subcarpeta, una colección) o soltándolos en cualquier pantalla del ordenador (3.27).
- Atajos de teclado al leer en el Mac y el PC; «?» los enseña (3.27).
- Páginas como en Libros: pasar con un toque a los lados o deslizando (la página sigue al dedo); recuerda dónde ibas.
- Subrayar sin menús: **mantener el dedo sobre una palabra y arrastrar** (con el último color), o activar «Subrayar», elegir color (Importante, Idea, Duda, Dato, Línea) y arrastrar. Palabra a palabra, sin selección nativa. Se puede seguir de una página a otra y de un capítulo al siguiente. Goma para quitar; tocar un subrayado abre su nota y, si es una palabra, el botón de diccionario (RAE).
- Repasar los subrayados (3.17): «Repaso de hoy» en Inicio, cinco al día y primero los que nunca has visto, con memoria de lo visto en todos tus dispositivos; también al azar, tal día como hoy, por libro, autor, colección, tipo, etiqueta o esenciales. Leer solo lo subrayado de un libro, ver un subrayado en su párrafo, temas (nombres y palabras que más se repiten) y cifras de tus subrayados. En Notas, filtros que se combinan, vistas guardadas, grupos plegables, elegir varios y cuadernos que se rellenan solos.
- Subrayados y notas: buscar, filtrar por color o «con nota», ordenar por página o fecha, cambiar color y nota sin salir del panel, copiar o compartir la cita, y elegir varios para copiarlos, cambiarles el color o borrarlos (con Deshacer).
- Notas al pie en una ventanita; botón «Volver a donde estaba» tras cualquier salto; marcapáginas; búsqueda en el libro (sin tildes ni mayúsculas); barra para moverse por todo el libro y páginas que quedan en el capítulo.
- Resumen: agrupa lo subrayado por apartados del índice (o por tipo), con notas, retoques del texto de cada cita, ubicación (apartado y %) y elección de tipos; se exporta a Word (.docx), Markdown, texto o PDF (imprimir).
- Biblioteca con búsqueda, orden y colecciones. Al quitar un libro se pueden guardar sus subrayados: vuelven solos al añadir el mismo libro.
- Copia de seguridad de los subrayados (JSON) o completa con los libros (ZIP), con recordatorio si la última copia es vieja.
- Funciona sin conexión y se actualiza sola.
- Biblioteca como la de Libros, con 18 órdenes, colecciones dentro de colecciones, colecciones automáticas por autor, serie y año, filtros combinados y vistas guardadas, papelera y «Limpiar la biblioteca».
- Notas de todos los libros: subrayados, notas con etiquetas y enlaces, vocabulario, consultas de Wikipedia, glosario de cada libro y cuadernos con fragmentos de varios libros.
- Tarjeta de cita, «PDF con tus subrayados» y estadísticas con «Tu año leyendo».
- PDF como los EPUB: subrayar, marcadores, dos páginas, desplazamiento continuo, recortar márgenes, «Leer como texto» y PDF escaneados (con OCR en el ordenador).
- Espacio entre letras y entre palabras; X-Ray (personajes, lugares y términos del libro); pistas de palabras encima de las palabras poco corrientes en los libros en inglés; artículos de la web guardados como libros.
- Buscar en todo (libros, subrayados, notas y texto de dentro), importar de Libros de Apple y sincronizar subrayados, notas y página entre dispositivos con tu propio servidor; los libros, cifrados, si activas «Libros en tu nube» (3.15).

El detalle de cada versión, con los archivos y nombres del código, está en [`NOVEDADES.md`](NOVEDADES.md).

Usa la API de resaltado CSS (iOS 17.2 o más); en navegadores sin ella, los subrayados se pintan con cajas detrás del texto.

## Cómo está hecha

- En la raíz: `index.html`, `sw.js` (para funcionar sin conexión), `manifest.webmanifest` y `version.json`.
- `js/`: el código de la app en partes (`lector.js`, `visorpdf.js`, `estante.js`, `notas.js`, `nube.js`…) y JSZip.
- `css/`: los estilos, por componentes.
- `iconos/`, `letras/` (Literata), `pdfjs/` (PDF.js) y `pdflib/` (pdf-lib).
- `datos/`: lo que se baja solo al usarlo y se guarda en su propia caché (`pistas-en-1.json` de las pistas de palabras y `readability.js`); ver `datos/LEEME.md`.
- `herramientas/`: `sellar.js` (versiones y caché) y `pdf_con_texto.py` (OCR de PDF escaneados en el ordenador).
- `tests/`: las pruebas, en carpetas por tema (`general`, `lector`, `subrayado`, `pdf`, `biblioteca`, `notas`, `sincronizar`); `datos/` y `hacer_epub.py` sirven a todas.
- `servidor/`: el servidor de sincronización (Cloudflare Worker).

## Sacar una versión nueva

1. Cambiar la versión en `index.html` (`app-version`) y `NOVEDADES` de `js/app.js`, y añadir la entrada en `NOVEDADES.md` (`version.json` lo pone `sellar.js`).
2. Ejecutar `node herramientas/sellar.js` (sella las versiones de los archivos y la caché de `sw.js`).
3. Pasar las pruebas: `bash tests/todas.sh` las pasa todas (sirve la carpeta, arranca el servidor de sincronización local para las que lo necesitan y dice cuáles fallan). GitHub las pasa también solo en cada PR y en cada cambio de `main` (`.github/workflows/pruebas.yml`). Con `MOTOR=webkit` se pasan con el motor de Safari las que valen para él (en GitHub, trabajo «safari»).
4. Commit con mensaje que empiece por la versión (`v1.1: …`) y push a `main`.

## Servidor de sincronización

Carpeta `servidor/` (Cloudflare Worker `biblioteca-nube`, en https://biblioteca-nube.carlos-bd9.workers.dev). Se despliega solo desde GitHub con Workers Builds al subir cambios a `main` (carpeta raíz `servidor`); la base de datos D1 y el espacio KV los creó Cloudflare en el primer despliegue y las tablas se crean solas. Desde la 3.14 trae también artículos de la web (`GET /articulo?u=…`, con la clave; solo páginas http/https públicas, hasta 6 MB) porque la app no puede pedir páginas de otras webs. Desde la 3.15 guarda los libros cifrados en R2 (`/nube`, ver NOVEDADES.md; hay que tener R2 activado en la cuenta de Cloudflare). Los de KV de antes no se suben ni bajan: solo se listan (`/info`) y se borran (`DELETE /libro/:id`); `PUT /libro` solo funciona en el servidor local de las pruebas (`--var PERMITIR_SUBIR:1`). Pruebas: `cd servidor && npm ci && npx wrangler dev --port 8787` y `node pruebas.mjs`; y las de la app con dos dispositivos: `python3 tests/sincronizar/nube.py` (servidor local vacío, ver cabecera del archivo).

## Autores

Carlos Moreno Otto.

## Fuentes

[Readability.js](https://github.com/mozilla/readability) de Mozilla (Apache 2.0), para sacar el texto de los artículos de la web (en `datos/`, se carga solo al usarlo).

Pistas de palabras (`datos/pistas-en-1.json`, CC BY-SA 4.0): frecuencias de [wordfreq](https://github.com/rspeer/wordfreq) (CC BY-SA 4.0), [WordNet 3.0](https://wordnet.princeton.edu/) (licencia de WordNet) y traducciones del [Multilingual Central Repository](http://adimen.si.ehu.es/web/MCR/) (CC BY 3.0).

[JSZip](https://stuk.github.io/jszip/) 3.10.1 (MIT), para leer y escribir archivos zip (EPUB, .docx y copias).

[PDF.js](https://mozilla.github.io/pdf.js/) 6.5.438 de Mozilla (Apache 2.0), versión `legacy`, en la carpeta `pdfjs/` con sus CMaps, letras estándar (Foxit y Liberation) y descodificadores en wasm (OpenJPEG, JBIG2, qcms), cada uno con su licencia. Se carga solo al usar un PDF; la CSP admite `'wasm-unsafe-eval'` por esos descodificadores.

[Literata](https://github.com/googlefonts/literata) de TypeTogether (SIL Open Font License 1.1), en la carpeta `letras/` con su licencia, como letra de lectura incluida.

[pdf-lib](https://pdf-lib.js.org/) 1.17.1 de Andrew Dillon (MIT), en la carpeta `pdflib/` con su licencia, para «PDF con tus subrayados». Se carga solo al usarlo.

El botón de diccionario abre el *Diccionario de la lengua española* de la RAE (dle.rae.es), o Wiktionary para libros en otros idiomas.

## Licencia

Todos los derechos reservados; véase `LICENSE`. Uso personal y educativo gratuito.

## Aviso

Esta app es una ayuda para leer y puede contener errores. En caso de error o duda, la fuente fiable es el propio libro.

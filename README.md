# Biblioteca

Lector de libros EPUB para el iPhone, hecho como app web instalable (PWA). Sirve para leer tus propios libros, **subrayar con el dedo sin que salga ningún menú** y sacar todo lo subrayado como un resumen del libro ya editado.

**App publicada:** https://indalo-apps.github.io/biblioteca/

## Qué hace

- Importa EPUB sin DRM; todo queda en el dispositivo (no se sube nada).
- Páginas como en Libros: pasar con un toque a los lados o deslizando; recuerda dónde ibas.
- Subrayar: se activa «Subrayar», se elige color (Importante, Idea, Duda, Dato, Subrayado) y se arrastra el dedo por el texto. Palabra a palabra, sin selección nativa ni menú. Goma para quitar; tocar un subrayado abre su nota.
- Resumen: agrupa lo subrayado por apartados del índice (o por color), con notas, y se exporta a Word (.docx), Markdown, texto o PDF (imprimir).
- Copia de seguridad de los subrayados en un archivo JSON.
- Funciona sin conexión y se actualiza sola.

Requiere iOS 17.2 o más (usa la API de resaltado CSS).

## Sacar una versión nueva

1. Cambiar la versión en `index.html` (`app-version`), `version.json` y `NOVEDADES` de `app.js`.
2. Ejecutar `node herramientas/sellar.js` (sella las versiones de los archivos y la caché de `sw.js`).
3. Pasar las pruebas: `python3 tests/hacer_epub.py tests/datos/prueba.epub`, servir la carpeta (`python3 -m http.server 8123`) y `python3 tests/prueba.py`.
4. Commit con mensaje que empiece por la versión (`v1.1: …`) y push a `main`.

## Autores

Carlos Moreno Otto.

## Fuentes

[JSZip](https://stuk.github.io/jszip/) 3.10.1 (MIT), para leer y escribir archivos zip (EPUB y .docx).

## Licencia

Todos los derechos reservados; véase `LICENSE`. Uso personal y educativo gratuito.

## Aviso

Esta app es una ayuda para leer y puede contener errores. En caso de error o duda, la fuente fiable es el propio libro.

// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Service worker de Biblioteca: permite usarla sin conexión.
// CACHE y PRECACHE los escribe «node herramientas/sellar.js» a partir del contenido de los archivos:
// al cambiar algo cambia el nombre de la caché y se borra la anterior.
const CACHE = "biblioteca-3.32-b7a527e8";
const PRECACHE = ["./","index.html","css/base.css?r=41fb7970","css/biblioteca.css?r=41fb7970","css/hojas.css?r=41fb7970","css/notas.css?r=41fb7970","css/inicio.css?r=41fb7970","css/ajustes.css?r=41fb7970","css/resumen.css?r=41fb7970","css/lector.css?r=41fb7970","css/pdf.css?r=41fb7970","js/errores.js?r=41fb7970","js/jszip.min.js?r=41fb7970","js/epub.js?r=41fb7970","js/formatos.js?r=41fb7970","js/lector.js?r=41fb7970","js/fluido.js?r=41fb7970","js/resumen.js?r=41fb7970","js/orden.js?r=41fb7970","js/seguridad.js?r=41fb7970","js/organizar.js?r=41fb7970","js/explorar.js?r=41fb7970","js/datos.js?r=41fb7970","js/cuaderno.js?r=41fb7970","js/saltocap.js?r=41fb7970","js/app.js?r=41fb7970","js/grande.js?r=41fb7970","js/librosnube.js?r=41fb7970","js/estante.js?r=41fb7970","js/colecciones.js?r=41fb7970","js/anadir.js?r=41fb7970","js/leer.js?r=41fb7970","js/opciones.js?r=41fb7970","js/arranque.js?r=41fb7970","js/tarjeta.js?r=41fb7970","js/notas.js?r=41fb7970","js/paneles.js?r=41fb7970","js/extras.js?r=41fb7970","js/papelera.js?r=41fb7970","js/limpieza.js?r=41fb7970","js/ajustes.js?r=41fb7970","js/inicio.js?r=41fb7970","js/estadisticas.js?r=41fb7970","js/vocab.js?r=41fb7970","js/wiki.js?r=41fb7970","js/xray.js?r=41fb7970","js/pistas.js?r=41fb7970","js/articulo.js?r=41fb7970","js/cuadernos.js?r=41fb7970","js/subrayados.js?r=41fb7970","js/palabras.js?r=41fb7970","js/etiquetas.js?r=41fb7970","js/nube.js?r=41fb7970","js/carpeta.js?r=41fb7970","js/apple.js?r=41fb7970","js/visorpdf.js?r=41fb7970","js/pdfmas.js?r=41fb7970","js/teclas.js?r=41fb7970","js/ultimavez.js?r=41fb7970","js/diag.js?r=41fb7970","manifest.webmanifest","iconos/apple-touch-icon.png","iconos/icon-192.png","iconos/icon-512.png","iconos/icon-152.png","iconos/icon-167.png","iconos/icon-maskable-512.png","iconos/favicon-32.png","letras/Literata-Regular.woff2","letras/Literata-Italic.woff2","letras/Literata-Bold.woff2","letras/Literata-BoldItalic.woff2","pdflib/pdf-lib.min.js"];
// 3.2: PDF.js (unos 5 MB) en su propia caché, que se queda al actualizar la app: así los PDF se abren sin conexión
// también después de una versión nueva. La llenan «pdfjs-guardar» (la app lo pide si hay algún PDF) y cada archivo que se usa.
const PDFJS_CACHE = "biblioteca-pdfjs-162e8f6a";
const PDFJS_ARCH = ["pdfjs/cmaps/78-EUC-H.bcmap","pdfjs/cmaps/78-EUC-V.bcmap","pdfjs/cmaps/78-H.bcmap","pdfjs/cmaps/78-RKSJ-H.bcmap","pdfjs/cmaps/78-RKSJ-V.bcmap","pdfjs/cmaps/78-V.bcmap","pdfjs/cmaps/78ms-RKSJ-H.bcmap","pdfjs/cmaps/78ms-RKSJ-V.bcmap","pdfjs/cmaps/83pv-RKSJ-H.bcmap","pdfjs/cmaps/90ms-RKSJ-H.bcmap","pdfjs/cmaps/90ms-RKSJ-V.bcmap","pdfjs/cmaps/90msp-RKSJ-H.bcmap","pdfjs/cmaps/90msp-RKSJ-V.bcmap","pdfjs/cmaps/90pv-RKSJ-H.bcmap","pdfjs/cmaps/90pv-RKSJ-V.bcmap","pdfjs/cmaps/Add-H.bcmap","pdfjs/cmaps/Add-RKSJ-H.bcmap","pdfjs/cmaps/Add-RKSJ-V.bcmap","pdfjs/cmaps/Add-V.bcmap","pdfjs/cmaps/Adobe-CNS1-0.bcmap","pdfjs/cmaps/Adobe-CNS1-1.bcmap","pdfjs/cmaps/Adobe-CNS1-2.bcmap","pdfjs/cmaps/Adobe-CNS1-3.bcmap","pdfjs/cmaps/Adobe-CNS1-4.bcmap","pdfjs/cmaps/Adobe-CNS1-5.bcmap","pdfjs/cmaps/Adobe-CNS1-6.bcmap","pdfjs/cmaps/Adobe-CNS1-UCS2.bcmap","pdfjs/cmaps/Adobe-GB1-0.bcmap","pdfjs/cmaps/Adobe-GB1-1.bcmap","pdfjs/cmaps/Adobe-GB1-2.bcmap","pdfjs/cmaps/Adobe-GB1-3.bcmap","pdfjs/cmaps/Adobe-GB1-4.bcmap","pdfjs/cmaps/Adobe-GB1-5.bcmap","pdfjs/cmaps/Adobe-GB1-UCS2.bcmap","pdfjs/cmaps/Adobe-Japan1-0.bcmap","pdfjs/cmaps/Adobe-Japan1-1.bcmap","pdfjs/cmaps/Adobe-Japan1-2.bcmap","pdfjs/cmaps/Adobe-Japan1-3.bcmap","pdfjs/cmaps/Adobe-Japan1-4.bcmap","pdfjs/cmaps/Adobe-Japan1-5.bcmap","pdfjs/cmaps/Adobe-Japan1-6.bcmap","pdfjs/cmaps/Adobe-Japan1-UCS2.bcmap","pdfjs/cmaps/Adobe-Korea1-0.bcmap","pdfjs/cmaps/Adobe-Korea1-1.bcmap","pdfjs/cmaps/Adobe-Korea1-2.bcmap","pdfjs/cmaps/Adobe-Korea1-UCS2.bcmap","pdfjs/cmaps/B5-H.bcmap","pdfjs/cmaps/B5-V.bcmap","pdfjs/cmaps/B5pc-H.bcmap","pdfjs/cmaps/B5pc-V.bcmap","pdfjs/cmaps/CNS-EUC-H.bcmap","pdfjs/cmaps/CNS-EUC-V.bcmap","pdfjs/cmaps/CNS1-H.bcmap","pdfjs/cmaps/CNS1-V.bcmap","pdfjs/cmaps/CNS2-H.bcmap","pdfjs/cmaps/CNS2-V.bcmap","pdfjs/cmaps/ETHK-B5-H.bcmap","pdfjs/cmaps/ETHK-B5-V.bcmap","pdfjs/cmaps/ETen-B5-H.bcmap","pdfjs/cmaps/ETen-B5-V.bcmap","pdfjs/cmaps/ETenms-B5-H.bcmap","pdfjs/cmaps/ETenms-B5-V.bcmap","pdfjs/cmaps/EUC-H.bcmap","pdfjs/cmaps/EUC-V.bcmap","pdfjs/cmaps/Ext-H.bcmap","pdfjs/cmaps/Ext-RKSJ-H.bcmap","pdfjs/cmaps/Ext-RKSJ-V.bcmap","pdfjs/cmaps/Ext-V.bcmap","pdfjs/cmaps/GB-EUC-H.bcmap","pdfjs/cmaps/GB-EUC-V.bcmap","pdfjs/cmaps/GB-H.bcmap","pdfjs/cmaps/GB-V.bcmap","pdfjs/cmaps/GBK-EUC-H.bcmap","pdfjs/cmaps/GBK-EUC-V.bcmap","pdfjs/cmaps/GBK2K-H.bcmap","pdfjs/cmaps/GBK2K-V.bcmap","pdfjs/cmaps/GBKp-EUC-H.bcmap","pdfjs/cmaps/GBKp-EUC-V.bcmap","pdfjs/cmaps/GBT-EUC-H.bcmap","pdfjs/cmaps/GBT-EUC-V.bcmap","pdfjs/cmaps/GBT-H.bcmap","pdfjs/cmaps/GBT-V.bcmap","pdfjs/cmaps/GBTpc-EUC-H.bcmap","pdfjs/cmaps/GBTpc-EUC-V.bcmap","pdfjs/cmaps/GBpc-EUC-H.bcmap","pdfjs/cmaps/GBpc-EUC-V.bcmap","pdfjs/cmaps/H.bcmap","pdfjs/cmaps/HKdla-B5-H.bcmap","pdfjs/cmaps/HKdla-B5-V.bcmap","pdfjs/cmaps/HKdlb-B5-H.bcmap","pdfjs/cmaps/HKdlb-B5-V.bcmap","pdfjs/cmaps/HKgccs-B5-H.bcmap","pdfjs/cmaps/HKgccs-B5-V.bcmap","pdfjs/cmaps/HKm314-B5-H.bcmap","pdfjs/cmaps/HKm314-B5-V.bcmap","pdfjs/cmaps/HKm471-B5-H.bcmap","pdfjs/cmaps/HKm471-B5-V.bcmap","pdfjs/cmaps/HKscs-B5-H.bcmap","pdfjs/cmaps/HKscs-B5-V.bcmap","pdfjs/cmaps/Hankaku.bcmap","pdfjs/cmaps/Hiragana.bcmap","pdfjs/cmaps/KSC-EUC-H.bcmap","pdfjs/cmaps/KSC-EUC-V.bcmap","pdfjs/cmaps/KSC-H.bcmap","pdfjs/cmaps/KSC-Johab-H.bcmap","pdfjs/cmaps/KSC-Johab-V.bcmap","pdfjs/cmaps/KSC-V.bcmap","pdfjs/cmaps/KSCms-UHC-H.bcmap","pdfjs/cmaps/KSCms-UHC-HW-H.bcmap","pdfjs/cmaps/KSCms-UHC-HW-V.bcmap","pdfjs/cmaps/KSCms-UHC-V.bcmap","pdfjs/cmaps/KSCpc-EUC-H.bcmap","pdfjs/cmaps/KSCpc-EUC-V.bcmap","pdfjs/cmaps/Katakana.bcmap","pdfjs/cmaps/NWP-H.bcmap","pdfjs/cmaps/NWP-V.bcmap","pdfjs/cmaps/RKSJ-H.bcmap","pdfjs/cmaps/RKSJ-V.bcmap","pdfjs/cmaps/Roman.bcmap","pdfjs/cmaps/UniCNS-UCS2-H.bcmap","pdfjs/cmaps/UniCNS-UCS2-V.bcmap","pdfjs/cmaps/UniCNS-UTF16-H.bcmap","pdfjs/cmaps/UniCNS-UTF16-V.bcmap","pdfjs/cmaps/UniCNS-UTF32-H.bcmap","pdfjs/cmaps/UniCNS-UTF32-V.bcmap","pdfjs/cmaps/UniCNS-UTF8-H.bcmap","pdfjs/cmaps/UniCNS-UTF8-V.bcmap","pdfjs/cmaps/UniGB-UCS2-H.bcmap","pdfjs/cmaps/UniGB-UCS2-V.bcmap","pdfjs/cmaps/UniGB-UTF16-H.bcmap","pdfjs/cmaps/UniGB-UTF16-V.bcmap","pdfjs/cmaps/UniGB-UTF32-H.bcmap","pdfjs/cmaps/UniGB-UTF32-V.bcmap","pdfjs/cmaps/UniGB-UTF8-H.bcmap","pdfjs/cmaps/UniGB-UTF8-V.bcmap","pdfjs/cmaps/UniJIS-UCS2-H.bcmap","pdfjs/cmaps/UniJIS-UCS2-HW-H.bcmap","pdfjs/cmaps/UniJIS-UCS2-HW-V.bcmap","pdfjs/cmaps/UniJIS-UCS2-V.bcmap","pdfjs/cmaps/UniJIS-UTF16-H.bcmap","pdfjs/cmaps/UniJIS-UTF16-V.bcmap","pdfjs/cmaps/UniJIS-UTF32-H.bcmap","pdfjs/cmaps/UniJIS-UTF32-V.bcmap","pdfjs/cmaps/UniJIS-UTF8-H.bcmap","pdfjs/cmaps/UniJIS-UTF8-V.bcmap","pdfjs/cmaps/UniJIS2004-UTF16-H.bcmap","pdfjs/cmaps/UniJIS2004-UTF16-V.bcmap","pdfjs/cmaps/UniJIS2004-UTF32-H.bcmap","pdfjs/cmaps/UniJIS2004-UTF32-V.bcmap","pdfjs/cmaps/UniJIS2004-UTF8-H.bcmap","pdfjs/cmaps/UniJIS2004-UTF8-V.bcmap","pdfjs/cmaps/UniJISPro-UCS2-HW-V.bcmap","pdfjs/cmaps/UniJISPro-UCS2-V.bcmap","pdfjs/cmaps/UniJISPro-UTF8-V.bcmap","pdfjs/cmaps/UniJISX0213-UTF32-H.bcmap","pdfjs/cmaps/UniJISX0213-UTF32-V.bcmap","pdfjs/cmaps/UniJISX02132004-UTF32-H.bcmap","pdfjs/cmaps/UniJISX02132004-UTF32-V.bcmap","pdfjs/cmaps/UniKS-UCS2-H.bcmap","pdfjs/cmaps/UniKS-UCS2-V.bcmap","pdfjs/cmaps/UniKS-UTF16-H.bcmap","pdfjs/cmaps/UniKS-UTF16-V.bcmap","pdfjs/cmaps/UniKS-UTF32-H.bcmap","pdfjs/cmaps/UniKS-UTF32-V.bcmap","pdfjs/cmaps/UniKS-UTF8-H.bcmap","pdfjs/cmaps/UniKS-UTF8-V.bcmap","pdfjs/cmaps/V.bcmap","pdfjs/cmaps/WP-Symbol.bcmap","pdfjs/pdf.min.mjs","pdfjs/pdf.worker.min.mjs","pdfjs/standard_fonts/FoxitDingbats.pfb","pdfjs/standard_fonts/FoxitFixed.pfb","pdfjs/standard_fonts/FoxitFixedBold.pfb","pdfjs/standard_fonts/FoxitFixedBoldItalic.pfb","pdfjs/standard_fonts/FoxitFixedItalic.pfb","pdfjs/standard_fonts/FoxitSerif.pfb","pdfjs/standard_fonts/FoxitSerifBold.pfb","pdfjs/standard_fonts/FoxitSerifBoldItalic.pfb","pdfjs/standard_fonts/FoxitSerifItalic.pfb","pdfjs/standard_fonts/FoxitSymbol.pfb","pdfjs/standard_fonts/LiberationSans-Bold.ttf","pdfjs/standard_fonts/LiberationSans-BoldItalic.ttf","pdfjs/standard_fonts/LiberationSans-Italic.ttf","pdfjs/standard_fonts/LiberationSans-Regular.ttf","pdfjs/wasm/jbig2.wasm","pdfjs/wasm/jbig2_nowasm_fallback.js","pdfjs/wasm/openjpeg.wasm","pdfjs/wasm/openjpeg_nowasm_fallback.js","pdfjs/wasm/qcms_bg.wasm"];
// 3.14: datos que se bajan solo al usarlos (pistas de palabras, Readability), en su caché, que tampoco se borra al actualizar.
// Si cambian, cambia el nombre del archivo (pistas-en-1.json → pistas-en-2.json).
const DATOS_CACHE = "biblioteca-datos";
const CRITICOS = n => n === "./" || n === "index.html" || /\?r=/.test(n);

self.addEventListener("install", e => {
  // La página y su código deben guardarse enteros o la instalación falla (y sigue la versión anterior);
  // los iconos son tolerantes. «reload» evita copias viejas de la caché del navegador.
  const pide = u => new Request(u, { cache: "reload" });
  // 2.36.2: GitHub Pages llegó a servir algún archivo vacío (200 sin contenido) justo después de publicar.
  // Un archivo crítico vacío hace fallar la instalación: se sigue con la versión anterior y se reintenta más tarde.
  const entero = c => u => fetch(pide(u)).then(async r => {
    if (!r.ok) throw new Error(u + ": " + r.status);
    const b = await r.clone().arrayBuffer();
    if (!b.byteLength) throw new Error(u + ": vacío");
    return c.put(u, r);
  });
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([
    ...PRECACHE.filter(CRITICOS).map(entero(c)),
    ...PRECACHE.filter(n => !CRITICOS(n)).map(u => c.add(pide(u)).catch(() => {}))
  ])));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("biblioteca-") && k !== CACHE && k !== PDFJS_CACHE && k !== DATOS_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // Comprobación de versión nueva: siempre a la red
  if (url.searchParams.has("v")) return;
  // La página: primero la red (lo último); se guarda solo si llega bien. Si la red tarda más de 3 s
  // o falla, se usa la copia guardada (así abre rápido con mala cobertura y sin conexión)
  if (req.mode === "navigate") {
    const red = fetch(url.origin + url.pathname, { cache: "no-store", credentials: "same-origin" }).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put("index.html", cp)); }
      return r;
    });
    const tope = new Promise(res => setTimeout(() => res(null), 3000));
    e.respondWith(Promise.race([red.catch(() => null), tope])
      .then(r => r || caches.match("index.html").then(c => c || caches.match("./")).then(c => c || red)));
    e.waitUntil(red.catch(() => {}));
    return;
  }
  if (url.pathname.includes("/datos/")) {
    e.respondWith(caches.open(DATOS_CACHE).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
      if (r && r.ok && r.headers.get("content-length") !== "0") c.put(req, r.clone());
      return r;
    }))));
    return;
  }
  // PDF.js: de su caché; si no está, de la red, y se guarda allí
  if (url.pathname.includes("/pdfjs/")) {
    e.respondWith(caches.open(PDFJS_CACHE).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
      if (r && r.ok && r.headers.get("content-length") !== "0") c.put(req, r.clone());
      return r;
    }))));
    return;
  }
  // Lo demás (código con «?r=huella», iconos): primero la copia guardada y, si no está, la red.
  // Cada versión del código tiene su propia dirección, así que una copia guardada nunca queda vieja.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r && r.ok && r.headers.get("content-length") !== "0") { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return r;
  })));
});
// 3.2: la app pide guardar PDF.js entero (solo lo que falte) cuando hay algún PDF en la biblioteca
async function pdfjsGuarda() {
  const c = await caches.open(PDFJS_CACHE);
  let falta = 0;
  for (const f of PDFJS_ARCH) {
    if (await c.match(f, { ignoreSearch: true })) continue;
    try { const r = await fetch(new Request(f, { cache: "reload" })); if (r.ok && r.headers.get("content-length") !== "0") await c.put(f, r); else falta++; } catch (e) { falta++; }
  }
  return { total: PDFJS_ARCH.length, falta };
}
self.addEventListener("message", e => {
  const d = e.data || {};
  if (d.tipo === "pdfjs-guardar") e.waitUntil(pdfjsGuarda().then(r => { if (e.source) e.source.postMessage({ tipo: "pdfjs-guardado", ...r }); }));
});

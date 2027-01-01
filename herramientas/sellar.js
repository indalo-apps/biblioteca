// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Sella la versión por contenido: pone el «?r=<huella>» del código en index.html y el nombre de la caché
// y la lista de archivos en sw.js. Así, cambiar un archivo cambia su dirección y su caché,
// y solo hay que acordarse de subir el número de versión (app-version en index.html y NOVEDADES en app.js).
//   node herramientas/sellar.js              escribe los cambios
//   node herramientas/sellar.js --comprobar  no escribe; falla si algo no está sellado
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const RAIZ = path.join(__dirname, "..");
const ACTIVOS = ["css/base.css", "css/biblioteca.css", "css/hojas.css", "css/notas.css", "css/inicio.css", "css/ajustes.css", "css/resumen.css", "css/lector.css", "css/pdf.css", "js/errores.js", "js/jszip.min.js", "js/epub.js", "js/formatos.js", "js/lector.js", "js/fluido.js", "js/resumen.js", "js/orden.js", "js/seguridad.js", "js/organizar.js", "js/explorar.js", "js/datos.js", "js/cuaderno.js", "js/saltocap.js", "js/app.js", "js/grande.js", "js/librosnube.js", "js/estante.js", "js/colecciones.js", "js/anadir.js", "js/leer.js", "js/opciones.js", "js/arranque.js", "js/tarjeta.js", "js/notas.js", "js/paneles.js", "js/extras.js", "js/papelera.js", "js/limpieza.js", "js/ajustes.js", "js/inicio.js", "js/estadisticas.js", "js/vocab.js", "js/wiki.js", "js/xray.js", "js/pistas.js", "js/articulo.js", "js/cuadernos.js", "js/subrayados.js", "js/palabras.js", "js/etiquetas.js", "js/nube.js", "js/carpeta.js", "js/apple.js", "js/visorpdf.js", "js/pdfmas.js", "js/teclas.js", "js/ultimavez.js", "js/diag.js"];
const OTROS = ["manifest.webmanifest", "iconos/apple-touch-icon.png", "iconos/icon-192.png", "iconos/icon-512.png", "iconos/icon-152.png", "iconos/icon-167.png", "iconos/icon-maskable-512.png", "iconos/favicon-32.png", "letras/Literata-Regular.woff2", "letras/Literata-Italic.woff2", "letras/Literata-Bold.woff2", "letras/Literata-BoldItalic.woff2", "pdflib/pdf-lib.min.js"];
const leer = f => fs.readFileSync(path.join(RAIZ, f));
// 3.2: PDF.js va en una caché propia que no se borra al actualizar (cambia solo si cambia PDF.js)
const PDFJS = (() => { const out = [], anda = d => { for (const n of fs.readdirSync(path.join(RAIZ, d)).sort()) { const r = d + "/" + n;
  if (fs.statSync(path.join(RAIZ, r)).isDirectory()) anda(r); else if (!/^LICENSE/.test(n)) out.push(r); } }; anda("pdfjs"); return out; })();
const huella = bufs => { const h = crypto.createHash("sha1"); bufs.forEach(b => h.update(b)); return h.digest("hex").slice(0, 8); };
function calcula() {
  const r = huella(ACTIVOS.map(leer));
  let html = leer("index.html").toString("utf8");
  const re = new RegExp("(" + ACTIVOS.map(f => f.replace(/\./g, "\\.")).join("|") + ")\\?r=[^\"']*", "g");
  html = html.replace(re, `$1?r=${r}`);
  const version = (html.match(/name="app-version" content="([^"]+)"/) || [])[1];
  if (!version) throw new Error("index.html no tiene app-version");
  const cache = `biblioteca-${version}-${huella([Buffer.from(html), ...ACTIVOS.map(leer), ...OTROS.map(leer)])}`;
  const precache = ["./", "index.html", ...ACTIVOS.map(f => `${f}?r=${r}`), ...OTROS];
  let sw = leer("sw.js").toString("utf8");
  sw = sw.replace(/^const CACHE = .*$/m, `const CACHE = ${JSON.stringify(cache)};`).replace(/^const PRECACHE = .*$/m, `const PRECACHE = ${JSON.stringify(precache)};`)
    .replace(/^const PDFJS_CACHE = .*$/m, `const PDFJS_CACHE = ${JSON.stringify("biblioteca-pdfjs-" + huella(PDFJS.map(leer)))};`).replace(/^const PDFJS_ARCH = .*$/m, `const PDFJS_ARCH = ${JSON.stringify(PDFJS)};`);
  const vj = JSON.stringify({ version }) + "\n";
  return { html, sw, vj, version, cache, r };
}
const c = calcula();
const vjActual = fs.existsSync(path.join(RAIZ, "version.json")) ? leer("version.json").toString("utf8") : "";
const actual = { html: leer("index.html").toString("utf8"), sw: leer("sw.js").toString("utf8"), vj: vjActual };
if (process.argv.includes("--comprobar")) {
  const mal = ["html", "sw", "vj"].filter(k => c[k] !== actual[k]);
  if (mal.length) { console.error("Sin sellar o desfasado: " + mal.join(", ") + ". Ejecuta: node herramientas/sellar.js"); process.exit(1); }
  console.log("Sellado correcto · versión " + c.version + " · " + c.cache); process.exit(0);
}
fs.writeFileSync(path.join(RAIZ, "index.html"), c.html); fs.writeFileSync(path.join(RAIZ, "sw.js"), c.sw); fs.writeFileSync(path.join(RAIZ, "version.json"), c.vj);
console.log("Sellado · versión " + c.version + " · " + c.cache + " · r=" + c.r);

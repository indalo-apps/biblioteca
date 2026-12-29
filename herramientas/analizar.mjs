// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Mira el código de la app sin abrirla (3.30): nombres que no existen en ningún archivo y código que se ha quedado dentro de un comentario
// (así se perdía la letra elegida). Los archivos de js/ comparten nombres, así que se juntan en el orden de index.html y se miran como uno.
//   npm install --no-save --prefix /tmp/eslint eslint@9 globals
//   ESLINT=/tmp/eslint node herramientas/analizar.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), req = createRequire(pathToFileURL(path.resolve(process.env.ESLINT || RAIZ) + "/"));
const { Linter } = req("eslint"), globals = req("globals");
const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8"), lineas = [], de = [];
for (const [, f] of html.matchAll(/src="(js\/[\w.]+\.js)/g)) {
  if (f.includes("jszip")) continue;
  fs.readFileSync(path.join(RAIZ, f), "utf8").split("\n").forEach((l, i) => { lineas.push(l); de.push(f + ":" + (i + 1)); });
}
const mal = [];
// «// comentario x.y=algo;otra(…)»: dos órdenes seguidas detrás de // en la misma línea
lineas.forEach((l, i) => { if (/(^|[^:"'`\/])\/\/(?!\/)[^"`]*[\w)]\.\w+=[^=>].*;\s*[\w.]+\(/.test(l)) mal.push(de[i] + "  parece código dentro de un comentario"); });
const r = new Linter().verify(lineas.join("\n"), { languageOptions: { ecmaVersion: 2024, sourceType: "script", globals: { ...globals.browser, JSZip: "readonly", Readability: "readonly" } },
  rules: { "no-undef": 2, "no-redeclare": 2, "no-dupe-keys": 2, "no-dupe-else-if": 2, "no-unreachable": 2, "no-const-assign": 2, "no-func-assign": 2, "use-isnan": 2, "valid-typeof": 2 } });
for (const m of r) mal.push(de[m.line - 1] + "  " + m.message);
if (mal.length) { console.error("El código tiene avisos:\n  " + mal.join("\n  ")); process.exit(1); }
console.log("Código sin avisos (" + new Set(de.map(x => x.split(":")[0])).size + " archivos)");

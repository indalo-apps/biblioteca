// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Service worker de Biblioteca: permite usarla sin conexión.
// CACHE y PRECACHE los escribe «node herramientas/sellar.js» a partir del contenido de los archivos:
// al cambiar algo cambia el nombre de la caché y se borra la anterior.
const CACHE = "biblioteca-2.36.2-f4cfd688";
const PRECACHE = ["./","index.html","app.css?r=cc2e8fff","jszip.min.js?r=cc2e8fff","epub.js?r=cc2e8fff","lector.js?r=cc2e8fff","resumen.js?r=cc2e8fff","orden.js?r=cc2e8fff","seguridad.js?r=cc2e8fff","organizar.js?r=cc2e8fff","explorar.js?r=cc2e8fff","datos.js?r=cc2e8fff","cuaderno.js?r=cc2e8fff","saltocap.js?r=cc2e8fff","app.js?r=cc2e8fff","tarjeta.js?r=cc2e8fff","notas.js?r=cc2e8fff","paneles.js?r=cc2e8fff","extras.js?r=cc2e8fff","papelera.js?r=cc2e8fff","ajustes.js?r=cc2e8fff","inicio.js?r=cc2e8fff","vocab.js?r=cc2e8fff","nube.js?r=cc2e8fff","carpeta.js?r=cc2e8fff","apple.js?r=cc2e8fff","diag.js?r=cc2e8fff","manifest.webmanifest","apple-touch-icon.png","icon-192.png","icon-512.png","icon-152.png","icon-167.png","icon-maskable-512.png","favicon-32.png","letras/Literata-Regular.woff2","letras/Literata-Italic.woff2","letras/Literata-Bold.woff2","letras/Literata-BoldItalic.woff2"];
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
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("biblioteca-") && k !== CACHE).map(k => caches.delete(k))))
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
  // Lo demás (código con «?r=huella», iconos): primero la copia guardada y, si no está, la red.
  // Cada versión del código tiene su propia dirección, así que una copia guardada nunca queda vieja.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r && r.ok && r.headers.get("content-length") !== "0") { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return r;
  })));
});

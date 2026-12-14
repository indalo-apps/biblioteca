// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Service worker de Biblioteca: permite usarla sin conexión.
// CACHE y PRECACHE los escribe «node herramientas/sellar.js» a partir del contenido de los archivos:
// al cambiar algo cambia el nombre de la caché y se borra la anterior.
const CACHE = "biblioteca-3.0-c94e20a0";
const PRECACHE = ["./","index.html","app.css?r=69b82a53","jszip.min.js?r=69b82a53","epub.js?r=69b82a53","lector.js?r=69b82a53","resumen.js?r=69b82a53","orden.js?r=69b82a53","seguridad.js?r=69b82a53","organizar.js?r=69b82a53","explorar.js?r=69b82a53","datos.js?r=69b82a53","cuaderno.js?r=69b82a53","saltocap.js?r=69b82a53","app.js?r=69b82a53","estante.js?r=69b82a53","leer.js?r=69b82a53","opciones.js?r=69b82a53","arranque.js?r=69b82a53","tarjeta.js?r=69b82a53","notas.js?r=69b82a53","paneles.js?r=69b82a53","extras.js?r=69b82a53","papelera.js?r=69b82a53","limpieza.js?r=69b82a53","ajustes.js?r=69b82a53","inicio.js?r=69b82a53","vocab.js?r=69b82a53","nube.js?r=69b82a53","carpeta.js?r=69b82a53","apple.js?r=69b82a53","visorpdf.js?r=69b82a53","diag.js?r=69b82a53","manifest.webmanifest","apple-touch-icon.png","icon-192.png","icon-512.png","icon-152.png","icon-167.png","icon-maskable-512.png","favicon-32.png","letras/Literata-Regular.woff2","letras/Literata-Italic.woff2","letras/Literata-Bold.woff2","letras/Literata-BoldItalic.woff2"];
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

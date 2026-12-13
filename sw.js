// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Service worker de Biblioteca: permite usarla sin conexión.
// CACHE y PRECACHE los escribe «node herramientas/sellar.js» a partir del contenido de los archivos:
// al cambiar algo cambia el nombre de la caché y se borra la anterior.
const CACHE = "biblioteca-2.34-4d1263c9";
const PRECACHE = ["./","index.html","app.css?r=fc92d1d8","jszip.min.js?r=fc92d1d8","epub.js?r=fc92d1d8","lector.js?r=fc92d1d8","resumen.js?r=fc92d1d8","orden.js?r=fc92d1d8","seguridad.js?r=fc92d1d8","organizar.js?r=fc92d1d8","explorar.js?r=fc92d1d8","datos.js?r=fc92d1d8","cuaderno.js?r=fc92d1d8","saltocap.js?r=fc92d1d8","app.js?r=fc92d1d8","tarjeta.js?r=fc92d1d8","notas.js?r=fc92d1d8","paneles.js?r=fc92d1d8","extras.js?r=fc92d1d8","ajustes.js?r=fc92d1d8","inicio.js?r=fc92d1d8","vocab.js?r=fc92d1d8","nube.js?r=fc92d1d8","carpeta.js?r=fc92d1d8","apple.js?r=fc92d1d8","diag.js?r=fc92d1d8","manifest.webmanifest","apple-touch-icon.png","icon-192.png","icon-512.png","icon-152.png","icon-167.png","icon-maskable-512.png","favicon-32.png","letras/Literata-Regular.woff2","letras/Literata-Italic.woff2","letras/Literata-Bold.woff2","letras/Literata-BoldItalic.woff2"];
const CRITICOS = n => n === "./" || n === "index.html" || /\?r=/.test(n);

self.addEventListener("install", e => {
  // La página y su código deben guardarse enteros o la instalación falla (y sigue la versión anterior);
  // los iconos son tolerantes. «reload» evita copias viejas de la caché del navegador.
  const pide = u => new Request(u, { cache: "reload" });
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([
    c.addAll(PRECACHE.filter(CRITICOS).map(pide)),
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
    if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return r;
  })));
});

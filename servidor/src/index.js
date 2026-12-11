// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Servidor de sincronización de Biblioteca (Cloudflare Worker).
//
// Guarda dos cosas, solo para quien tenga la clave:
//   · el «estado» (subrayados, notas, posiciones, colecciones…): un solo documento comprimido en D1,
//     con un número de versión para que dos dispositivos no se pisen (si la versión no coincide, 409
//     y el dispositivo vuelve a fusionar);
//   · el historial del estado (desde la 2.8): cada versión guardada se apunta también en «historial»; se conservan las
//     30 últimas y la última de cada día durante 60 días, para poder recuperar lo que se haya perdido;
//   · los libros (EPUB) en Workers KV. KV admite valores de hasta 25 MiB, así que un libro más grande se
//     guarda en partes de 20 MiB: «id» (primera parte, con {partes, tam} en los metadatos), «id#1», «id#2»…
// La fusión la hace la app (la misma de «Recuperar o fusionar una copia»); el servidor solo guarda.
//
// La clave nunca llega tal cual: la app envía SHA-256 de la clave y aquí se guarda SHA-256 de eso.
// El primer dispositivo que se conecta (con «X-Nueva: 1») deja puesta la clave de la biblioteca.
//
// Intentos (2.23): la dirección del servidor es pública, así que se cuentan las claves equivocadas por dirección IP.
// Tras MAX_FALLOS seguidos en VENTANA, esa IP no puede probar más durante BLOQUEO (429), sin mirar siquiera si la
// clave vale. Una clave buena borra la cuenta de esa IP. Cambiar la clave: PUT /clave con la clave vieja y {nuevo}.

const ORIGENES = ["https://indalo-apps.github.io"];
const MAX_ESTADO = 1_900_000;          // D1 admite filas de hasta 2 MB
const PARTE = 20 * 1024 * 1024;        // KV admite valores de hasta 25 MiB: los libros se guardan en partes de 20 MiB
const MAX_LIBRO = 95 * 1024 * 1024;    // Cloudflare (plan gratuito) admite peticiones de hasta 100 MB
const HIST_ULTIMAS = 30, HIST_DIAS = 60, DIA = 86_400_000, HORA_ES = 3_600_000;   // los días se cuentan en hora de España (invierno)
const ID_LIBRO = /^([0-9a-f]{24}|f[0-9a-f]{2,30})$/;
const MAX_FALLOS = 10, VENTANA = 15 * 60_000, BLOQUEO = 15 * 60_000;

const TABLAS = [
  "CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS estado (id INTEGER PRIMARY KEY CHECK (id = 1), v INTEGER NOT NULL, datos BLOB NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS historial (v INTEGER PRIMARY KEY, datos BLOB NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS libros (id TEXT PRIMARY KEY, tam INTEGER NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS intentos (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, desde INTEGER NOT NULL)",
];
let preparado = false;
async function prepara(env) {
  if (preparado) return;
  await env.DB.batch(TABLAS.map(s => env.DB.prepare(s)));
  preparado = true;
}

function cabecerasCors(req) {
  const o = req.headers.get("Origin") || "";
  const vale = ORIGENES.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  if (!vale) return { "Vary": "Origin" };
  return {
    "Access-Control-Allow-Origin": o,
    "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Nueva",
    "Access-Control-Expose-Headers": "X-Version",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
const json = (obj, estado = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status: estado, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });
const error = (estado, codigo, texto) => json({ error: codigo, texto }, estado);

async function sha256(texto) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function iguales(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
// null si la clave vale; si no, la respuesta de error
async function compruebaClave(req, env) {
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!/^[0-9a-f]{64}$/.test(t)) return error(401, "clave", "Falta la clave.");
  const ip = req.headers.get("CF-Connecting-IP") || "local", ahora = Date.now();
  const cuenta = await env.DB.prepare("SELECT n, desde FROM intentos WHERE ip = ?").bind(ip).first();
  if (cuenta && cuenta.n >= MAX_FALLOS && ahora - cuenta.desde < BLOQUEO) {
    const min = Math.max(1, Math.ceil((BLOQUEO - (ahora - cuenta.desde)) / 60_000));
    return json({ error: "demasiados", texto: `Demasiados intentos con una clave equivocada. Espera ${min} minuto${min === 1 ? "" : "s"} y vuelve a probar.` }, 429, { "Retry-After": String(min * 60) });
  }
  const h = await sha256("biblioteca-servidor:" + t);
  let fila = await env.DB.prepare("SELECT v FROM config WHERE k = 'clave'").first();
  if (!fila) {
    if (req.headers.get("X-Nueva") !== "1") return error(401, "sin-clave", "Esta biblioteca aún no tiene clave.");
    await env.DB.prepare("INSERT OR IGNORE INTO config (k, v) VALUES ('clave', ?)").bind(h).run();
    fila = await env.DB.prepare("SELECT v FROM config WHERE k = 'clave'").first();
  }
  if (iguales(fila.v, h)) {
    if (cuenta) await env.DB.prepare("DELETE FROM intentos WHERE ip = ?").bind(ip).run();
    return null;
  }
  // clave equivocada: se apunta (la cuenta empieza de nuevo si la anterior es vieja) y se limpian las cuentas de hace más de un día
  const nueva = cuenta && ahora - cuenta.desde < VENTANA;
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO intentos (ip, n, desde) VALUES (?, ?, ?)").bind(ip, nueva ? cuenta.n + 1 : 1, nueva ? cuenta.desde : ahora),
    env.DB.prepare("DELETE FROM intentos WHERE desde < ?").bind(ahora - DIA),
  ]);
  return error(401, "clave", "La clave no es correcta.");
}

async function atiende(req, env) {
  const url = new URL(req.url), ruta = url.pathname.replace(/\/+$/, "") || "/";
  if (ruta === "/") return new Response("Biblioteca · servidor de sincronización\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  await prepara(env);
  const mal = await compruebaClave(req, env);
  if (mal) return mal;

  if (ruta === "/info" && req.method === "GET") {
    const e = await env.DB.prepare("SELECT v, fecha FROM estado WHERE id = 1").first();
    const { results } = await env.DB.prepare("SELECT id, tam FROM libros ORDER BY fecha").all();
    return json({ v: e ? e.v : 0, fecha: e ? e.fecha : 0, libros: results });
  }

  if (ruta === "/estado" && req.method === "GET") {
    const e = await env.DB.prepare("SELECT v, datos FROM estado WHERE id = 1").first();
    if (!e) return new Response(null, { status: 204, headers: { "X-Version": "0", "Cache-Control": "no-store" } });
    return new Response(e.datos instanceof ArrayBuffer ? e.datos : new Uint8Array(e.datos), {
      headers: { "Content-Type": "application/octet-stream", "X-Version": String(e.v), "Cache-Control": "no-store" },
    });
  }

  if (ruta === "/estado" && req.method === "PUT") {
    const v = Number(url.searchParams.get("v"));
    if (!Number.isInteger(v) || v < 0) return error(400, "version", "Falta la versión.");
    const datos = await req.arrayBuffer();
    if (!datos.byteLength) return error(400, "vacio", "No llega nada.");
    if (datos.byteLength > MAX_ESTADO) return error(413, "grande", "Los subrayados y notas ocupan demasiado para guardarlos de una vez.");
    const ahora = Date.now();
    // Solo se guarda si nadie ha cambiado el estado desde que el dispositivo lo leyó (versión v)
    // El estado que se va a sustituir pasa antes al historial (si es de antes de la 2.8 aún no estaba); va en el mismo lote
    const [, r] = await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO historial (v, datos, fecha) SELECT v, datos, fecha FROM estado WHERE id = 1"),
      v === 0
        ? env.DB.prepare("INSERT OR IGNORE INTO estado (id, v, datos, fecha) VALUES (1, 1, ?, ?)").bind(datos, ahora)
        : env.DB.prepare("UPDATE estado SET v = v + 1, datos = ?, fecha = ? WHERE id = 1 AND v = ?").bind(datos, ahora, v),
    ]);
    if (!r.meta.changes) return error(409, "cambiado", "Otro dispositivo ha guardado antes.");
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO historial (v, datos, fecha) VALUES (?, ?, ?)").bind(v + 1, datos, ahora),
      env.DB.prepare(`DELETE FROM historial WHERE v NOT IN (SELECT v FROM historial ORDER BY v DESC LIMIT ${HIST_ULTIMAS})
        AND v NOT IN (SELECT MAX(v) FROM historial WHERE fecha > ? GROUP BY (fecha + ${HORA_ES}) / ${DIA})`).bind(ahora - HIST_DIAS * DIA),
    ]);
    return json({ v: v + 1, fecha: ahora });
  }

  // Cambiar la clave (2.23): con la clave de ahora se pone otra; los demás dispositivos tendrán que volver a conectarse
  if (ruta === "/clave" && req.method === "PUT") {
    let j = null;
    try { j = await req.json(); } catch (e) {}
    if (!j || !/^[0-9a-f]{64}$/.test(j.nuevo || "")) return error(400, "nuevo", "Falta la clave nueva.");
    await env.DB.prepare("UPDATE config SET v = ? WHERE k = 'clave'").bind(await sha256("biblioteca-servidor:" + j.nuevo)).run();
    return json({ ok: true });
  }

  // Historial: lista de versiones guardadas (la más nueva primero) y cada una entera
  if (ruta === "/historial" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT v, fecha, length(datos) AS tam FROM historial ORDER BY v DESC").all();
    return json({ versiones: results });
  }
  const mh = ruta.match(/^\/historial\/(\d+)$/);
  if (mh && req.method === "GET") {
    const e = await env.DB.prepare("SELECT v, datos FROM historial WHERE v = ?").bind(Number(mh[1])).first();
    if (!e) return error(404, "no-esta", "Esa versión ya no está en el historial.");
    return new Response(e.datos instanceof ArrayBuffer ? e.datos : new Uint8Array(e.datos), {
      headers: { "Content-Type": "application/octet-stream", "X-Version": String(e.v), "Cache-Control": "no-store" },
    });
  }

  const m = ruta.match(/^\/libro\/([^/]+)$/);
  if (m) {
    const id = m[1];
    if (!ID_LIBRO.test(id)) return error(400, "id", "Libro no válido.");
    if (req.method === "GET") return bajaLibro(env, id);
    if (req.method === "PUT") {
      const tam = Number(req.headers.get("Content-Length") || 0);
      if (tam > MAX_LIBRO) return error(413, "grande", "El libro pasa de 95 MB y no se puede guardar en el servidor.");
      if (!tam || !req.body) return error(411, "vacio", "No llega nada.");
      try { await guardaLibro(env, id, req.body, tam); }
      catch (e) { await borraLibro(env, id).catch(() => {}); return error(400, "corto", "El libro no ha llegado entero. Se reintentará."); }
      await env.DB.prepare("INSERT OR REPLACE INTO libros (id, tam, fecha) VALUES (?, ?, ?)").bind(id, tam, Date.now()).run();
      return json({ ok: true, tam });
    }
    if (req.method === "DELETE") {
      await borraLibro(env, id);
      await env.DB.prepare("DELETE FROM libros WHERE id = ?").bind(id).run();
      return json({ ok: true });
    }
  }
  return error(404, "ruta", "No existe.");
}

// ── Libros en partes ──────────────────────────────────────────────────────────────────────────────
const claveParte = (id, i) => (i ? id + "#" + i : id);

// Va pasando el cuerpo de la petición a KV parte a parte, sin juntarlo en memoria ni copiarlo
async function guardaLibro(env, id, cuerpo, tam) {
  const n = Math.ceil(tam / PARTE), lector = cuerpo.getReader();
  let sobra = null;
  for (let i = 0; i < n; i++) {
    const largo = Math.min(PARTE, tam - i * PARTE);
    const { readable, writable } = new FixedLengthStream(largo);
    const w = writable.getWriter();
    const guarda = env.LIBROS.put(claveParte(id, i), readable, i === 0 ? { metadata: { partes: n, tam } } : undefined);
    try {
      let falta = largo;
      while (falta > 0) {
        let t = sobra; sobra = null;
        if (!t) { const r = await lector.read(); if (r.done) throw new Error("corto"); t = r.value; }
        if (t.byteLength > falta) { sobra = t.subarray(falta); t = t.subarray(0, falta); }
        await w.write(t); falta -= t.byteLength;
      }
      await w.close();
    } catch (e) { await w.abort(e).catch(() => {}); await guarda.catch(() => {}); throw e; }
    await guarda;
  }
  if ((sobra && sobra.byteLength) || !(await lector.read()).done) throw new Error("largo");
}

async function bajaLibro(env, id) {
  const { value, metadata } = await env.LIBROS.getWithMetadata(id, { type: "stream" });
  if (!value) return error(404, "no-esta", "Ese libro no está en el servidor.");
  const cab = { "Content-Type": "application/epub+zip", "Cache-Control": "no-store" };
  const n = (metadata && metadata.partes) || 1;
  if (n === 1) return new Response(value, { headers: cab });
  const resto = await Promise.all(Array.from({ length: n - 1 }, (_, i) => env.LIBROS.get(claveParte(id, i + 1), { type: "stream" })));
  if (resto.some(x => !x)) {
    for (const x of [value, ...resto]) if (x) x.cancel().catch(() => {});
    return error(503, "incompleto", "El libro aún se está guardando en el servidor. Se reintentará.");
  }
  const { readable, writable } = new FixedLengthStream(metadata.tam);
  (async () => {
    try { for (const x of [value, ...resto]) await x.pipeTo(writable, { preventClose: true }); await writable.close(); }
    catch (e) { await writable.abort(e).catch(() => {}); }
  })();
  return new Response(readable, { headers: cab });
}

async function borraLibro(env, id) {
  const { keys } = await env.LIBROS.list({ prefix: id + "#" });
  await Promise.all([env.LIBROS.delete(id), ...keys.map(k => env.LIBROS.delete(k.name))]);
}

export default {
  async fetch(req, env) {
    const cors = cabecerasCors(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    let r;
    try { r = await atiende(req, env); }
    catch (e) { r = error(500, "servidor", "Error en el servidor: " + (e && e.message || e)); }
    const h = new Headers(r.headers);
    for (const [k, v] of Object.entries(cors)) h.set(k, v);
    return new Response(r.body, { status: r.status, headers: h });
  },
};

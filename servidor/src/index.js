// © 2026 Carlos Moreno Otto. Todos los derechos reservados.
// Servidor de sincronización de Biblioteca (Cloudflare Worker).
//
// Guarda dos cosas, solo para quien tenga la clave:
//   · el «estado» (subrayados, notas, posiciones, colecciones…): un solo documento comprimido en D1,
//     con un número de versión para que dos dispositivos no se pisen (si la versión no coincide, 409
//     y el dispositivo vuelve a fusionar);
//   · el historial del estado (desde la 2.8): cada versión guardada se apunta también en «historial»; se conservan las
//     30 últimas y la última de cada día durante 60 días, para poder recuperar lo que se haya perdido;
//   · los libros (EPUB) que quedaron en Workers KV de cuando se subían (hasta la 2.8; los de más de 25 MiB, en partes:
//     «id», «id#1», «id#2»…). 3.3: ya no se pueden subir ni bajar; solo se listan (/info) y se borran (DELETE /libro/:id).
//   · 3.15: los libros, CIFRADOS en el dispositivo con una llave que sale de la clave (Cloudflare no puede leerlos), en R2
//     (enlace «ARCHIVOS»). Cada libro va en trozos de 8 MiB: «<id>/<ll>/<n>» (ll: huella de la llave con que se cifró).
//     La tabla «nube» dice qué libros están enteros (listo = 1). Sin R2 activado, esas rutas responden 503 «sin-r2».
//   · 3.16: las portadas de los libros, en miniatura (unos 10 KB) y CIFRADAS igual que los libros, en la tabla «portadas» de D1
//     (no hace falta R2). Así un dispositivo enseña la portada de un libro que no tiene, sin guardar el libro.
// La fusión la hace la app (la misma de «Recuperar o fusionar una copia»); el servidor solo guarda.
//
// Partes (2.24): el estado de un solo documento tenía un tope (1,9 MB comprimido, el máximo de una fila de D1) y se subía entero
// en cada cambio. Ahora la app lo parte en unos 30 paquetes fijos: «base» (ajustes, colecciones, borrados…), «vocab», «d:xx»
// (fichas y subrayados de los libros que caen en ese paquete según su id) e «i:x» (índices de los libros). Cada paquete va
// comprimido por la app y aquí se guarda tal cual, sin abrirlo (el plan gratuito de Cloudflare da muy poco tiempo de cálculo
// y unas 50 consultas por petición). Solo se suben los paquetes que han cambiado.
//   · tabla «versiones»: cada versión del estado partido (v, fecha); se quedan las 30 últimas y la última de cada día durante
//     60 días (como el historial de antes). La más alta es la de ahora.
//   · tabla «partes»: cada paquete con la versión en que se escribió (k, pv, datos; datos NULL = paquete quitado). El valor
//     de un paquete en la versión N es su fila con el mayor pv ≤ N. Se borran las filas que ya no hacen falta para ninguna
//     versión que se conserva.
//   · config «partes»: existe desde que el primer dispositivo con la 2.24 pasó el estado de antes a partes. Desde entonces,
//     PUT /estado (dispositivos sin actualizar) responde 410: tienen que actualizar la app. El estado y el historial de antes
//     se quedan como estaban (se pueden seguir viendo en «Recuperar lo perdido»).
// Paquetes en una petición o respuesta: 4 bytes (longitud de la cabecera) + cabecera JSON + los paquetes seguidos.
//
// La clave nunca llega tal cual: la app envía SHA-256 de la clave y aquí se guarda SHA-256 de eso.
// El primer dispositivo que se conecta (con «X-Nueva: 1») deja puesta la clave de la biblioteca.
//
// Intentos (2.23): la dirección del servidor es pública, así que se cuentan las claves equivocadas por dirección IP.
// Tras MAX_FALLOS seguidos en VENTANA, esa IP no puede probar más durante BLOQUEO (429), sin mirar siquiera si la
// clave vale. Una clave buena borra la cuenta de esa IP. Cambiar la clave: PUT /clave con la clave vieja y {nuevo}.

const ORIGENES = ["https://indalo-apps.github.io"];
const MAX_ESTADO = 1_900_000;          // D1 admite filas de hasta 2 MB
const MAX_PRUEBA = 25 * 1024 * 1024;   // solo pruebas (PERMITIR_SUBIR): un libro de una sola parte de KV
const HIST_ULTIMAS = 30, HIST_DIAS = 60, DIA = 86_400_000, HORA_ES = 3_600_000;   // los días se cuentan en hora de España (invierno)
const ID_LIBRO = /^([0-9a-f]{24}|f[0-9a-f]{2,30})$/;
const MAX_FALLOS = 10, VENTANA = 15 * 60_000, BLOQUEO = 15 * 60_000;
const MAX_PARTE = 1_900_000, MAX_PARTES = 32;      // cada paquete cabe en una fila de D1; como mucho 32 en una petición
const CLAVE_PARTE = /^(base|vocab|[di]:[0-9a-f]{1,2})$/;
// 3.15: libros cifrados en R2
const ID_NUBE = /^[0-9a-f]{24}$/, LLAVE = /^[0-9a-f]{16}$/;
const MAX_TROZO = 8 * 1024 * 1024 + 64;           // 8 MiB de libro + el IV y la etiqueta del cifrado
const MAX_TROZOS = 128;                            // hasta 1 GiB por libro
const MAX_NUBE = 9 * 1024 * 1024 * 1024;           // tope de todo lo guardado: por debajo de los 10 GB gratis de R2
// 3.16: portadas cifradas en D1
const MAX_PORTADA = 64 * 1024, MAX_PORTADAS = 20000, LOTE_PORTADAS = 60;

const TABLAS = [
  "CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS estado (id INTEGER PRIMARY KEY CHECK (id = 1), v INTEGER NOT NULL, datos BLOB NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS historial (v INTEGER PRIMARY KEY, datos BLOB NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS libros (id TEXT PRIMARY KEY, tam INTEGER NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS intentos (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, desde INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS versiones (v INTEGER PRIMARY KEY, fecha INTEGER NOT NULL, t TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS partes (k TEXT NOT NULL, pv INTEGER NOT NULL, datos BLOB, PRIMARY KEY (k, pv))",
  "CREATE TABLE IF NOT EXISTS nube (id TEXT PRIMARY KEY, tam INTEGER NOT NULL, cif INTEGER NOT NULL, partes INTEGER NOT NULL, ll TEXT NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS portadas (id TEXT PRIMARY KEY, ll TEXT NOT NULL, datos BLOB NOT NULL, fecha INTEGER NOT NULL)",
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
    "Access-Control-Expose-Headers": "X-Version, X-Formato, X-Url, X-Tipo, X-Partes, X-Llave",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
const json = (obj, estado = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status: estado, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });
const error = (estado, codigo, texto) => json({ error: codigo, texto }, estado);

// paquetes: [4 bytes: largo de la cabecera][cabecera JSON][paquete 1][paquete 2]…
function empaqueta(cab, trozos) {
  const c = new TextEncoder().encode(JSON.stringify(cab)), total = 4 + c.length + trozos.reduce((s, t) => s + t.byteLength, 0);
  const o = new Uint8Array(total), dv = new DataView(o.buffer);
  dv.setUint32(0, c.length); o.set(c, 4);
  let p = 4 + c.length; for (const t of trozos) { o.set(t, p); p += t.byteLength; }
  return o;
}
function desempaqueta(buf) {
  const u = new Uint8Array(buf);
  if (u.length < 4) return null;
  const n = new DataView(u.buffer, u.byteOffset).getUint32(0);
  if (n > 200_000 || 4 + n > u.length) return null;
  let cab; try { cab = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))); } catch (e) { return null; }
  return { cab, cuerpo: u.subarray(4 + n) };
}
const bytes = d => d instanceof ArrayBuffer ? new Uint8Array(d) : d instanceof Uint8Array ? d : new Uint8Array(d);
// filas de los paquetes como estaban en la versión «hasta» (con pv > «desde»; con los quitados si se pide)
async function partesEn(env, hasta, desde, conQuitados) {
  const { results } = await env.DB.prepare(
    `SELECT k, pv, datos FROM partes p WHERE pv = (SELECT MAX(pv) FROM partes q WHERE q.k = p.k AND q.pv <= ?1) AND pv > ?2 ${conQuitados ? "" : "AND datos IS NOT NULL"} ORDER BY k`)
    .bind(hasta, desde).all();
  return results;
}
function respuestaPartes(v, completo, filas) {
  const trozos = [], partes = [];
  for (const f of filas) { if (f.datos === null) partes.push({ k: f.k, n: -1 }); else { const b = bytes(f.datos); partes.push({ k: f.k, n: b.byteLength }); trozos.push(b); } }
  return new Response(empaqueta({ v, completo, partes }, trozos), {
    headers: { "Content-Type": "application/octet-stream", "X-Version": String(v), "X-Formato": "partes", "Cache-Control": "no-store" },
  });
}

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
  // 3.24: «clave2», la huella nueva (sale de la llave lenta): vale igual que la de antes mientras se pasan todos los dispositivos
  let filas = (await env.DB.prepare("SELECT v FROM config WHERE k IN ('clave', 'clave2')").all()).results;
  if (!filas.length) {
    if (req.headers.get("X-Nueva") !== "1") return error(401, "sin-clave", "Esta biblioteca aún no tiene clave.");
    await env.DB.prepare("INSERT OR IGNORE INTO config (k, v) VALUES ('clave', ?)").bind(h).run();
    filas = (await env.DB.prepare("SELECT v FROM config WHERE k = 'clave'").all()).results;
  }
  if (filas.map(f => iguales(f.v, h)).some(Boolean)) {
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

  // 3.14: un artículo de la web para leerlo como libro. La app no puede pedir páginas de otras webs (el navegador no la deja),
  // así que lo pide este servidor y le pasa el HTML tal cual; la app saca el texto y lo guarda en el dispositivo. Solo con la clave.
  if (ruta === "/articulo" && req.method === "GET") return traeArticulo(url.searchParams.get("u") || "");

  // 3.25: fichas del catálogo de la Biblioteca Nacional de España, para «Datos del libro» (el navegador no deja pedirlas desde la app)
  if (ruta === "/bne" && req.method === "GET") return traeBNE(url.searchParams);

  if (ruta === "/info" && req.method === "GET") {
    const e = await env.DB.prepare(`SELECT (SELECT v FROM estado WHERE id = 1) AS v, (SELECT fecha FROM estado WHERE id = 1) AS fecha,
      (SELECT MAX(v) FROM versiones) AS pv, (SELECT v FROM config WHERE k = 'partes') AS partes, (SELECT COUNT(*) FROM config WHERE k = 'clave2') AS c2`).first();
    const { results } = await env.DB.prepare("SELECT id, tam FROM libros ORDER BY fecha").all();
    // v y fecha: el estado de un solo documento (dispositivos de antes de la 2.24); pv: la versión del estado partido
    return json({ v: e.v || 0, fecha: e.fecha || 0, libros: results, partes: e.partes !== null, pv: e.pv || 0, clave2: e.c2 ? 1 : 0 });
  }

  // Estado partido (2.24): los paquetes que han cambiado desde la versión «desde» (todos si desde=0 o es muy vieja)
  if (ruta === "/partes" && req.method === "GET") {
    const e = await env.DB.prepare(`SELECT (SELECT MAX(v) FROM versiones) AS cv, (SELECT MIN(v) FROM versiones) AS minv,
      (SELECT v FROM config WHERE k = 'partes') AS partes`).first();
    if (e.partes === null) return error(404, "sin-partes", "El servidor aún no tiene el estado partido.");
    const desde = Number(url.searchParams.get("desde")) || 0, cv = e.cv || 0;
    const completo = !(desde > 0 && desde >= (e.minv || 0) && desde <= cv);
    if (!completo && desde === cv) return respuestaPartes(cv, false, []);
    return respuestaPartes(cv, completo, await partesEn(env, cv, completo ? 0 : desde, !completo));
  }

  if (ruta === "/partes" && req.method === "PUT") {
    const v = Number(url.searchParams.get("v")), legado = url.searchParams.get("legado");
    if (!Number.isInteger(v) || v < 0) return error(400, "version", "Falta la versión.");
    const p = desempaqueta(await req.arrayBuffer());
    if (!p || !Array.isArray(p.cab.poner) || !Array.isArray(p.cab.quitar)) return error(400, "formato", "Los paquetes no se entienden.");
    const { poner, quitar } = p.cab;
    if (!poner.length && !quitar.length) return error(400, "vacio", "No llega nada.");
    if (poner.length + quitar.length > MAX_PARTES) return error(400, "muchas", "Demasiados paquetes de una vez.");
    const claves = new Set();
    for (const x of poner) {
      if (!x || !CLAVE_PARTE.test(x.k) || !Number.isInteger(x.n) || x.n <= 0 || claves.has(x.k)) return error(400, "formato", "Un paquete no es válido.");
      if (x.n > MAX_PARTE) return error(413, "grande", "Un paquete de tus subrayados y notas ocupa demasiado para guardarlo.");
      claves.add(x.k);
    }
    for (const k of quitar) if (!CLAVE_PARTE.test(k) || claves.has(k)) return error(400, "formato", "Un paquete no es válido.");
    if (poner.reduce((s, x) => s + x.n, 0) !== p.cuerpo.byteLength) return error(400, "formato", "Los paquetes no ocupan lo que dicen.");
    const ahora = Date.now(), t = crypto.randomUUID();
    let nv, primero;
    if (legado !== null) {
      // el primer dispositivo con la 2.24 pasa el estado de antes a partes: solo si nadie lo ha hecho ya y el estado de antes sigue en la versión que leyó
      const l = Number(legado);
      if (!Number.isInteger(l) || l < 0 || v !== 0) return error(400, "version", "Versión de antes no válida.");
      nv = l + 1;
      primero = [
        env.DB.prepare(`INSERT INTO versiones (v, fecha, t) SELECT ?1, ?2, ?3 WHERE NOT EXISTS (SELECT 1 FROM config WHERE k = 'partes')
          AND COALESCE((SELECT v FROM estado WHERE id = 1), 0) = ?4 AND NOT EXISTS (SELECT 1 FROM versiones)`).bind(nv, ahora, t, l),
        env.DB.prepare(`INSERT INTO config (k, v) SELECT 'partes', ?1 WHERE EXISTS (SELECT 1 FROM versiones WHERE v = ?2 AND t = ?3)`).bind(String(l), nv, t),
      ];
    } else {
      nv = v + 1;
      primero = [env.DB.prepare(`INSERT INTO versiones (v, fecha, t) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM config WHERE k = 'partes')
        AND (SELECT MAX(v) FROM versiones) = ?4`).bind(nv, ahora, t, v)];
    }
    const es = "EXISTS (SELECT 1 FROM versiones WHERE v = ?2 AND t = ?3)";
    const resto = [];
    let o = 0;
    for (const x of poner) {
      resto.push(env.DB.prepare(`INSERT INTO partes (k, pv, datos) SELECT ?1, ?2, ?4 WHERE ${es}`).bind(x.k, nv, t, p.cuerpo.slice(o, o + x.n).buffer));
      o += x.n;
    }
    if (quitar.length) resto.push(env.DB.prepare(`INSERT INTO partes (k, pv, datos) SELECT j.value, ?2, NULL FROM json_each(?1) j WHERE ${es}`).bind(JSON.stringify(quitar), nv, t));
    const r = await env.DB.batch([...primero, ...resto]);
    if (!r[0].meta.changes) return error(409, "cambiado", "Otro dispositivo ha guardado antes.");
    // limpieza de vez en cuando (pocas consultas por petición en el plan gratuito)
    if (nv % 10 === 0 && poner.length <= 20) {
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM versiones WHERE v NOT IN (SELECT v FROM versiones ORDER BY v DESC LIMIT ${HIST_ULTIMAS})
          AND v NOT IN (SELECT MAX(v) FROM versiones WHERE fecha > ? GROUP BY (fecha + ${HORA_ES}) / ${DIA})`).bind(ahora - HIST_DIAS * DIA),
        // filas que no son el paquete de ninguna versión que se conserva (ni el de ahora)
        env.DB.prepare(`DELETE FROM partes WHERE rowid IN (SELECT p.rowid FROM partes p
          WHERE p.pv < (SELECT MAX(pv) FROM partes q WHERE q.k = p.k)
          AND NOT EXISTS (SELECT 1 FROM versiones n WHERE n.v >= p.pv AND NOT EXISTS (SELECT 1 FROM partes q WHERE q.k = p.k AND q.pv > p.pv AND q.pv <= n.v)))`),
        // paquetes quitados antes de la versión más vieja que se conserva: ya no hacen falta
        env.DB.prepare(`DELETE FROM partes WHERE datos IS NULL AND pv <= (SELECT MIN(v) FROM versiones)
          AND pv = (SELECT MAX(pv) FROM partes q WHERE q.k = partes.k)`),
      ]);
    }
    return json({ v: nv, fecha: ahora });
  }

  if (ruta === "/estado" && req.method === "GET") {
    const e = await env.DB.prepare("SELECT v, datos FROM estado WHERE id = 1").first();
    if (!e) return new Response(null, { status: 204, headers: { "X-Version": "0", "Cache-Control": "no-store" } });
    return new Response(e.datos instanceof ArrayBuffer ? e.datos : new Uint8Array(e.datos), {
      headers: { "Content-Type": "application/octet-stream", "X-Version": String(e.v), "Cache-Control": "no-store" },
    });
  }

  if (ruta === "/estado" && req.method === "PUT") {
    // desde que el estado está partido (2.24), un dispositivo sin actualizar no puede guardar con la forma de antes
    if (await env.DB.prepare("SELECT 1 AS x FROM config WHERE k = 'partes'").first())
      return error(410, "actualiza", "Hay que actualizar Biblioteca en este dispositivo: ciérrala del todo y vuelve a abrirla.");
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
    await env.DB.batch([
      env.DB.prepare("UPDATE config SET v = ? WHERE k = 'clave'").bind(await sha256("biblioteca-servidor:" + j.nuevo)),
      env.DB.prepare("DELETE FROM config WHERE k = 'clave2'"),
    ]);
    return json({ ok: true });
  }
  // 3.24: apunta la huella nueva de la misma clave, sin quitar la de antes. Si ya hay otra distinta, no se cambia
  if (ruta === "/clave2" && req.method === "PUT") {
    let j = null;
    try { j = await req.json(); } catch (e) {}
    if (!j || !/^[0-9a-f]{64}$/.test(j.nuevo || "")) return error(400, "nuevo", "Falta la huella nueva.");
    const h = await sha256("biblioteca-servidor:" + j.nuevo);
    const esYa = await env.DB.prepare("SELECT 1 AS x FROM config WHERE k = 'clave' AND v = ?").bind(h).first();
    if (!esYa) await env.DB.prepare("INSERT OR IGNORE INTO config (k, v) VALUES ('clave2', ?)").bind(h).run();
    const f = await env.DB.prepare("SELECT 1 AS x FROM config WHERE k IN ('clave', 'clave2') AND v = ?").bind(h).first();
    return f ? json({ ok: true }) : error(409, "otra", "Ya hay otra huella nueva.");
  }

  // Historial: lista de versiones guardadas (la más nueva primero) y cada una entera
  if (ruta === "/historial" && req.method === "GET") {
    // las versiones del estado partido (2.24) y, después, las del estado de antes
    const { results } = await env.DB.prepare(`SELECT v, fecha, NULL AS tam, 1 AS partes FROM versiones
      UNION ALL SELECT v, fecha, length(datos) AS tam, 0 AS partes FROM historial ORDER BY v DESC`).all();
    return json({ versiones: results });
  }
  const mh = ruta.match(/^\/historial\/(\d+)$/);
  if (mh && req.method === "GET" && await env.DB.prepare("SELECT 1 AS x FROM versiones WHERE v = ?").bind(Number(mh[1])).first())
    return respuestaPartes(Number(mh[1]), true, await partesEn(env, Number(mh[1]), 0, false));
  if (mh && req.method === "GET") {
    const e = await env.DB.prepare("SELECT v, datos FROM historial WHERE v = ?").bind(Number(mh[1])).first();
    if (!e) return error(404, "no-esta", "Esa versión ya no está en el historial.");
    return new Response(e.datos instanceof ArrayBuffer ? e.datos : new Uint8Array(e.datos), {
      headers: { "Content-Type": "application/octet-stream", "X-Version": String(e.v), "Cache-Control": "no-store" },
    });
  }

  // 3.15: libros cifrados en R2
  if (ruta === "/nube" || ruta.startsWith("/nube/")) return libroNube(req, env, ruta, url);
  // 3.16: portadas cifradas
  if (ruta === "/portadas" || ruta.startsWith("/portadas/")) return portadaNube(req, env, ruta, url);

  const m = ruta.match(/^\/libro\/([^/]+)$/);
  if (m) {
    const id = m[1];
    if (!ID_LIBRO.test(id)) return error(400, "id", "Libro no válido.");
    // Desde la 2.9 la app ya no sube ni baja libros (3.3: quitado del servidor); solo borra los que quedaron.
    // Para las pruebas, que necesitan un libro en el servidor, el servidor local se arranca con «--var PERMITIR_SUBIR:1».
    if (req.method === "GET") return error(410, "no-se-bajan", "El servidor ya no guarda libros: cada dispositivo usa su propio archivo.");
    if (req.method === "PUT" && env.PERMITIR_SUBIR !== "1") return error(410, "no-se-suben", "El servidor ya no guarda libros: cada dispositivo usa su propio archivo.");
    if (req.method === "PUT") {
      const datos = await req.arrayBuffer();
      if (!datos.byteLength) return error(411, "vacio", "No llega nada.");
      if (datos.byteLength > MAX_PRUEBA) return error(413, "grande", "Demasiado grande.");
      await env.LIBROS.put(id, datos);
      await env.DB.prepare("INSERT OR REPLACE INTO libros (id, tam, fecha) VALUES (?, ?, ?)").bind(id, datos.byteLength, Date.now()).run();
      return json({ ok: true, tam: datos.byteLength });
    }
    if (req.method === "DELETE") {
      await borraLibro(env, id);
      await env.DB.prepare("DELETE FROM libros WHERE id = ?").bind(id).run();
      return json({ ok: true });
    }
  }
  return error(404, "ruta", "No existe.");
}

// ── Libros cifrados (3.15) ─────────────────────────────────────────────────────────────────────────
// GET    /nube                      lista de libros enteros: {libros: [{id, tam, cif, partes, ll, fecha}], total}
// PUT    /nube/:id/:n?partes=&ll=    un trozo (cifrado en el dispositivo)
// PUT    /nube/:id?partes=&tam=&ll=  «listo»: comprueba que están todos los trozos y lo da por entero (borra los de otra llave)
// GET    /nube/:id                  sus datos; GET /nube/:id/:n, un trozo
// DELETE /nube/:id                  lo borra entero
async function libroNube(req, env, ruta, url) {
  if (!env.ARCHIVOS) return error(503, "sin-r2", "Tu servidor aún no tiene sitio para los libros: falta activar R2 en Cloudflare.");
  if (ruta === "/nube" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT id, tam, cif, partes, ll, fecha FROM nube ORDER BY fecha").all();
    return json({ libros: results, total: results.reduce((a, x) => a + x.cif, 0), max: MAX_NUBE });
  }
  const m = ruta.match(/^\/nube\/([^/]+)(?:\/(\d+))?$/);
  if (!m || !ID_NUBE.test(m[1])) return error(400, "id", "Libro no válido.");
  const id = m[1], n = m[2] === undefined ? null : Number(m[2]);
  const fila = await env.DB.prepare("SELECT id, tam, cif, partes, ll, fecha FROM nube WHERE id = ?").bind(id).first();
  if (req.method === "GET" && n === null) return fila ? json(fila) : error(404, "no-esta", "Ese libro no está en tu servidor.");
  if (req.method === "GET") {
    if (!fila || n >= fila.partes) return error(404, "no-esta", "Ese libro no está en tu servidor.");
    const o = await env.ARCHIVOS.get(`${id}/${fila.ll}/${n}`);
    if (!o) return error(404, "no-esta", "Falta un trozo de ese libro en tu servidor.");
    return new Response(o.body, { headers: { "Content-Type": "application/octet-stream", "Content-Length": String(o.size), "X-Partes": String(fila.partes), "X-Llave": fila.ll, "Cache-Control": "no-store" } });
  }
  if (req.method === "DELETE" && n === null) {
    await borraPrefijo(env, id + "/");
    await env.DB.prepare("DELETE FROM nube WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  if (req.method !== "PUT") return error(404, "ruta", "No existe.");
  const partes = Number(url.searchParams.get("partes")), ll = url.searchParams.get("ll") || "";
  if (!Number.isInteger(partes) || partes < 1 || partes > MAX_TROZOS) return error(400, "partes", "Número de trozos no válido.");
  if (!LLAVE.test(ll)) return error(400, "llave", "Falta la huella de la llave.");
  if (n !== null) {
    if (n >= partes) return error(400, "trozo", "Trozo no válido.");
    const largo = Number(req.headers.get("Content-Length"));
    if (!largo) return error(411, "vacio", "No llega nada.");
    if (largo > MAX_TROZO) return error(413, "grande", "Ese trozo es demasiado grande.");
    const usado = (await env.DB.prepare("SELECT COALESCE(SUM(cif), 0) AS t FROM nube").first()).t;
    if (usado + largo > MAX_NUBE) return error(507, "lleno", "Tu servidor ya guarda 9 GB de libros: no caben más sin pagar a Cloudflare.");
    // el cuerpo va directo a R2, sin copiarlo (poco tiempo de cálculo en el plan gratuito)
    const o = await env.ARCHIVOS.put(`${id}/${ll}/${n}`, req.body, { customMetadata: { partes: String(partes) } });
    return json({ ok: true, n, tam: o ? o.size : largo });
  }
  // «listo»: todos los trozos de esa llave tienen que estar
  const tam = Number(url.searchParams.get("tam"));
  if (!Number.isInteger(tam) || tam < 1) return error(400, "tam", "Falta el tamaño del libro.");
  let cif = 0;
  for (let i = 0; i < partes; i++) {
    const h = await env.ARCHIVOS.head(`${id}/${ll}/${i}`);
    if (!h || (h.customMetadata && h.customMetadata.partes !== String(partes))) return error(409, "incompleto", "Faltan trozos de ese libro: vuelve a subirlo.");
    cif += h.size;
  }
  await env.DB.prepare("INSERT OR REPLACE INTO nube (id, tam, cif, partes, ll, fecha) VALUES (?, ?, ?, ?, ?, ?)").bind(id, tam, cif, partes, ll, Date.now()).run();
  // fuera lo que quedara de este libro con otra llave o con más trozos
  const { objects } = await env.ARCHIVOS.list({ prefix: id + "/" });
  const sobran = objects.map(o => o.key).filter(k => { const [, l, i] = k.split("/"); return l !== ll || Number(i) >= partes; });
  if (sobran.length) await env.ARCHIVOS.delete(sobran);
  return json({ ok: true, id, tam, cif, partes, ll });
}
// ── Portadas cifradas (3.16) ───────────────────────────────────────────────────────────────────────
// GET    /portadas                 lista: {portadas: [{id, ll, tam, fecha}]}
// GET    /portadas/lote?ids=a,b    hasta 60 a la vez: 4 bytes (largo de la cabecera) + cabecera JSON [{id, ll, n}] + los datos seguidos
// PUT    /portadas/:id?ll=         una portada (cifrada en el dispositivo; hasta 64 KB)
// DELETE /portadas/:id             la borra
async function portadaNube(req, env, ruta, url) {
  if (ruta === "/portadas" && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT id, ll, length(datos) AS tam, fecha FROM portadas").all();
    return json({ portadas: results });
  }
  if (ruta === "/portadas/lote" && req.method === "GET") {
    const ids = [...new Set((url.searchParams.get("ids") || "").split(",").filter(x => ID_NUBE.test(x)))].slice(0, LOTE_PORTADAS);
    if (!ids.length) return error(400, "ids", "Faltan los libros.");
    const { results } = await env.DB.prepare(`SELECT id, ll, datos FROM portadas WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all();
    const trozos = results.map(r => r.datos instanceof ArrayBuffer ? new Uint8Array(r.datos) : new Uint8Array(r.datos));
    const cab = new TextEncoder().encode(JSON.stringify(results.map((r, i) => ({ id: r.id, ll: r.ll, n: trozos[i].length }))));
    const total = 4 + cab.length + trozos.reduce((a, t) => a + t.length, 0), out = new Uint8Array(total);
    new DataView(out.buffer).setUint32(0, cab.length);
    out.set(cab, 4);
    let o = 4 + cab.length;
    for (const t of trozos) { out.set(t, o); o += t.length; }
    return new Response(out, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
  }
  const m = ruta.match(/^\/portadas\/([^/]+)$/);
  if (!m || !ID_NUBE.test(m[1])) return error(400, "id", "Libro no válido.");
  const id = m[1];
  if (req.method === "DELETE") {
    await env.DB.prepare("DELETE FROM portadas WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  if (req.method !== "PUT") return error(404, "ruta", "No existe.");
  const ll = url.searchParams.get("ll") || "";
  if (!LLAVE.test(ll)) return error(400, "llave", "Falta la huella de la llave.");
  const datos = await req.arrayBuffer();
  if (!datos.byteLength) return error(411, "vacio", "No llega nada.");
  if (datos.byteLength > MAX_PORTADA) return error(413, "grande", "Esa portada es demasiado grande.");
  const ya = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM portadas) AS n, (SELECT 1 FROM portadas WHERE id = ?) AS esta").bind(id).first();
  if (!ya.esta && ya.n >= MAX_PORTADAS) return error(507, "lleno", "Tu servidor ya guarda demasiadas portadas.");
  await env.DB.prepare("INSERT OR REPLACE INTO portadas (id, ll, datos, fecha) VALUES (?, ?, ?, ?)").bind(id, ll, datos, Date.now()).run();
  return json({ ok: true, id, ll, tam: datos.byteLength });
}
async function borraPrefijo(env, prefijo) {
  for (let i = 0; i < 20; i++) {
    const { objects, truncated } = await env.ARCHIVOS.list({ prefix: prefijo });
    if (objects.length) await env.ARCHIVOS.delete(objects.map(o => o.key));
    if (!truncated) break;
  }
}

// ── Traer un artículo (3.14) ─────────────────────────────────────────────────────────────────────────
const MAX_ARTICULO = 6 * 1024 * 1024;
const HOST_PRIVADO = /^(localhost|.*\.local|.*\.internal|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?|\[?f[cd][0-9a-f]{2}:)/i;
async function traeArticulo(u) {
  let dir;
  try { dir = new URL(u); } catch (e) { return error(400, "url", "La dirección no es válida."); }
  if (!/^https?:$/.test(dir.protocol) || HOST_PRIVADO.test(dir.hostname) || u.length > 4000) return error(400, "url", "Solo direcciones de páginas web (http o https).");
  let r;
  try {
    r = await fetch(dir.toString(), { redirect: "follow", signal: AbortSignal.timeout(20000),
      headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
        "Accept": "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8", "Accept-Language": "es-ES,es;q=0.9,en;q=0.8" } });
  } catch (e) { return error(502, "red", "No se ha podido abrir esa página (no contesta o tarda demasiado)."); }
  if (!r.ok) return error(502, "pagina", `La página ha contestado con un error (${r.status}).`);
  const tipo = (r.headers.get("Content-Type") || "").toLowerCase();
  if (tipo && !/text\/html|application\/xhtml|text\/plain/.test(tipo)) return error(415, "tipo", "Esa dirección no es una página de texto (quizá es un PDF o una imagen: descárgalo y añádelo como libro).");
  const lector = r.body.getReader(), trozos = []; let n = 0;
  for (;;) { const { done, value } = await lector.read(); if (done) break; n += value.byteLength;
    if (n > MAX_ARTICULO) { try { await lector.cancel(); } catch (e) {} return error(413, "grande", "La página es demasiado grande."); }
    trozos.push(value); }
  const o = new Uint8Array(n); let p = 0; for (const t of trozos) { o.set(t, p); p += t.byteLength; }
  return new Response(o, { headers: { "Content-Type": "application/octet-stream", "X-Url": r.url || dir.toString(), "X-Tipo": tipo || "text/html", "Cache-Control": "no-store" } });
}

// ── Biblioteca Nacional de España (3.25) ─────────────────────────────────────────────────────────────
// Solo a su catálogo y solo con ISBN, o con título y autor. Devuelve el MARCXML tal cual (varias respuestas, separadas por \0).
const BNE = "https://catalogo.bne.es/view/sru/34BNE_INST", MAX_BNE = 1_500_000;
function consultasBNE(p) {
  const isbns = (p.get("isbn") || "").toUpperCase().split(",").map(x => x.replace(/[^0-9X]/g, "")).filter(x => /^(97[89]\d{10}|\d{9}[\dX])$/.test(x)).slice(0, 3);
  if (isbns.length) return { todas: isbns.map(i => "alma.isbn=" + i) };
  const c = s => '"' + s.replace(/[^\p{L}\p{N}\s'.,-]/gu, " ").replace(/\s+/g, " ").trim() + '"';
  const titulo = c((p.get("titulo") || "").slice(0, 150)), autor = c((p.get("autor") || "").slice(0, 100));
  if (titulo === '""') return null;
  return autor === '""' ? { todas: ["alma.title all " + titulo] } : { todas: [`alma.title all ${titulo} and alma.creator all ${autor}`], luego: "alma.title all " + titulo };
}
async function pideBNE(cql) {
  const r = await fetch(`${BNE}?version=1.2&operation=searchRetrieve&recordSchema=marcxml&maximumRecords=20&query=${encodeURIComponent(cql)}`,
    { signal: AbortSignal.timeout(10000), headers: { "Accept": "application/xml,text/xml", "User-Agent": "Biblioteca/3.25 (+https://indalo-apps.github.io/biblioteca/)" } });
  if (!r.ok) throw new Error("BNE " + r.status);
  const t = await r.text();
  if (t.length > MAX_BNE || !/searchRetrieveResponse/.test(t.slice(0, 2000))) throw new Error("BNE: respuesta rara");
  return t;
}
async function traeBNE(p) {
  const q = consultasBNE(p);
  if (!q) return error(400, "consulta", "Falta el ISBN o el título.");
  try {
    const l = await Promise.all(q.todas.map(pideBNE));
    // algunas fichas de la BNE no llevan autor: si con él salen pocas, también solo por el título
    if (q.luego && +((/<(?:\w+:)?numberOfRecords>(\d+)</.exec(l[0]) || [])[1] || 0) < 3) l.push(await pideBNE(q.luego));
    return new Response(l.join("\0"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) { return error(502, "bne", "La Biblioteca Nacional no contesta ahora."); }
}

// ── Borrar un libro de los que quedaron (con sus partes, si era grande) ──────────────────────────────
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

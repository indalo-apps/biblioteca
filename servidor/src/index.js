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
const PARTE = 20 * 1024 * 1024;        // KV admite valores de hasta 25 MiB: los libros se guardan en partes de 20 MiB
const MAX_LIBRO = 95 * 1024 * 1024;    // Cloudflare (plan gratuito) admite peticiones de hasta 100 MB
const HIST_ULTIMAS = 30, HIST_DIAS = 60, DIA = 86_400_000, HORA_ES = 3_600_000;   // los días se cuentan en hora de España (invierno)
const ID_LIBRO = /^([0-9a-f]{24}|f[0-9a-f]{2,30})$/;
const MAX_FALLOS = 10, VENTANA = 15 * 60_000, BLOQUEO = 15 * 60_000;
const MAX_PARTE = 1_900_000, MAX_PARTES = 32;      // cada paquete cabe en una fila de D1; como mucho 32 en una petición
const CLAVE_PARTE = /^(base|vocab|[di]:[0-9a-f]{1,2})$/;

const TABLAS = [
  "CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS estado (id INTEGER PRIMARY KEY CHECK (id = 1), v INTEGER NOT NULL, datos BLOB NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS historial (v INTEGER PRIMARY KEY, datos BLOB NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS libros (id TEXT PRIMARY KEY, tam INTEGER NOT NULL, fecha INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS intentos (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, desde INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS versiones (v INTEGER PRIMARY KEY, fecha INTEGER NOT NULL, t TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS partes (k TEXT NOT NULL, pv INTEGER NOT NULL, datos BLOB, PRIMARY KEY (k, pv))",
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
    "Access-Control-Expose-Headers": "X-Version, X-Formato",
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
    const e = await env.DB.prepare(`SELECT (SELECT v FROM estado WHERE id = 1) AS v, (SELECT fecha FROM estado WHERE id = 1) AS fecha,
      (SELECT MAX(v) FROM versiones) AS pv, (SELECT v FROM config WHERE k = 'partes') AS partes`).first();
    const { results } = await env.DB.prepare("SELECT id, tam FROM libros ORDER BY fecha").all();
    // v y fecha: el estado de un solo documento (dispositivos de antes de la 2.24); pv: la versión del estado partido
    return json({ v: e.v || 0, fecha: e.fecha || 0, libros: results, partes: e.partes !== null, pv: e.pv || 0 });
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
    await env.DB.prepare("UPDATE config SET v = ? WHERE k = 'clave'").bind(await sha256("biblioteca-servidor:" + j.nuevo)).run();
    return json({ ok: true });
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

  const m = ruta.match(/^\/libro\/([^/]+)$/);
  if (m) {
    const id = m[1];
    if (!ID_LIBRO.test(id)) return error(400, "id", "Libro no válido.");
    if (req.method === "GET") return bajaLibro(env, id);
    // 2.38: desde la 2.9 la app ya no sube libros; solo se pueden bajar o borrar los que quedaron. Para las pruebas
    // (que necesitan un libro en el servidor) se arranca el servidor local con «--var PERMITIR_SUBIR:1».
    if (req.method === "PUT" && env.PERMITIR_SUBIR !== "1") return error(410, "no-se-suben", "El servidor ya no guarda libros: cada dispositivo usa su propio archivo.");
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

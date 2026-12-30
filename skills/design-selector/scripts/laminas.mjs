#!/usr/bin/env node
// design-selector: las opciones de una decisión de diseño lado a lado en una página local. El usuario toca
// «Elijo esta» y la elección queda en <carpeta>/<lámina>/eleccion.json para que Claude la lea. Solo la elegida
// pasa después a Figma o al código.
//
// Se corre desde la raíz del proyecto. La configuración (opcional) es laminas.config.json en esa raíz.
const USO = `Uso (desde la raíz del proyecto):
  node laminas.mjs nueva <nombre> <letra> <cantidad> [--ancho 960] [--idioma en] [--animada] [--directo]   arma la carpeta con lamina.json, armar.mjs y estilo.css (con la base del proyecto)
  node laminas.mjs corregir <nueva> <anterior> [--opcion C1,C3]   otra vuelta: copia la anterior con solo lo que el usuario marcó y dice qué pidió y en qué renglones está
  node laminas.mjs investigar <nombre> [ref…] [--de-nuevo]   trae del banco las "referencias" de lamina.json que ya tiene, captura las demás y arma referencias/hoja.png (--de-nuevo captura todas)
  node laminas.mjs fotos <nombre> "<búsqueda>" [--cantidad 4] [--forma horizontal|vertical]   fotos libres de Wikimedia Commons en fotos/
  node laminas.mjs preparar                     instala Playwright y Chromium una sola vez (en ~/.design-selector)
  node laminas.mjs foto <nombre> [--opcion A1] [--ancho 1440] [--alto 900] [--entera] [--salida x.png]   captura de la parte visible (ancho x alto); --entera, la página entera
  node laminas.mjs foto <nombre> [--opcion A1] --cuadros 6 --cada 400   una tira de cuadros de la opción en movimiento (después de que arranca su demo)
  node laminas.mjs foto <nombre> --pares        cada referencia al lado de la parte de la opción que sale de ella, para comparar
  node laminas.mjs variantes <pedido.json> [--salida x.png]   lo chico, sin lámina: la pieza real con cada cambio aplicado, numeradas en una sola imagen
  node laminas.mjs sesion <nombre> <lámina> <lámina>… [--titulo "…"]   junta láminas de una decisión cada una: se eligen en pestañas y al final se decide la sesión entera
  node laminas.mjs abrir [nombre] [--sin-revisar] [--igual] [--sin-navegador]   revisa cada opción y, si no hay problemas, abre la lámina (o la sesión) en el navegador; sin --sin-revisar exige revision.md del revisor; con él, la página avisa que se está revisando
  node laminas.mjs esperar <nombre> [--tope 900]   sale cuando el usuario elige (en una sesión, cuando decide la sesión; código 2 si vence el tope)
  node laminas.mjs leer <nombre>                muestra la elección guardada (con lo descartado); en una sesión, la decisión y lo elegido en cada lámina
  node laminas.mjs banco <palabras…>            busca en el banco: las referencias ya capturadas en todos los proyectos, con su nombre, fuente y lo que muestran (sin palabras, cuántas hay y de qué piezas)
  node laminas.mjs banco guardar <lámina> [--piezas "a,b"]   pasa al banco las referencias completas de la lámina (abrir ya lo hace solo)
  node laminas.mjs banco importar               pasa al banco las referencias completas de todas las láminas del proyecto
  node laminas.mjs banco usar <lámina> <ref…>   trae del banco esas referencias a la lámina, sin volver a capturar
  node laminas.mjs descartes                    lo que el usuario descartó en todas las láminas (no reusar)
  node laminas.mjs estetica <nombre> [opcion]  la opción elegida (o la indicada) pasa a ser la estética de todas las láminas
  node laminas.mjs parar                        apaga el servidor de este proyecto (después de cambiar la configuración)
  node laminas.mjs servir                       el servidor en primer plano
  node laminas.mjs css                          imprime el sistema.css que reciben las opciones`;
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { controlarFuentes, controlarReferencias, controlarMarcas, renglon, comprobarEnlaces, enlacesDe, controlarRevision, ARCHIVO_REVISION } from "./control.mjs";
import { RAIZ, PUERTO, CARPETA, LETRAS, TOKENS, ANCHO, CONF, DIR_BANCO, dirDe, leerLamina, capturasDe, listar, esSesion, leerSesion, listarSesiones, eleccionEnSesion } from "./config.mjs";
import { controlarPares, paresDe, paresSinVer, hojasDePares } from "./pares.mjs";
import { guardarEstetica } from "./estetica.mjs";
import { nuevaLamina } from "./nueva.mjs";
import { corregirLamina, TOPE_CORRECCION } from "./corregir.mjs";
import { revisar, textoRevision, marcasSinElemento } from "./revisar.mjs";
import { sistemaCss } from "./sistema.mjs";
import { docOpcion, docLamina, docIndice, docSesion } from "./pagina.mjs";
import { investigar, cargarPlaywright, lanzar, preparar, UA } from "./investigar.mjs";
import { fotos } from "./fotos.mjs";
import { variantes, controlarPedido } from "./variantes.mjs";
import { cuadrosDeOpcion } from "./movimiento.mjs";
import { guardar as guardarBanco, importar as importarBanco, pasarElViejo, buscar as buscarBanco, resumenBanco, usar as usarBanco, lineaDe as lineaBanco } from "./banco.mjs";

let BASE = `http://127.0.0.1:${PUERTO}`;

const [, , cmd, ...args] = process.argv;
const opt = (n, d) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
// Los flags sin valor (--animada, --entera, --igual) no se comen el argumento que sigue.
const SIN_VALOR = new Set(["--animada", "--directo", "--entera", "--igual", "--sin-revisar", "--sin-navegador", "--de-nuevo"]);
const libres = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && !SIN_VALOR.has(args[i - 1])));
const esperarMs = ms => new Promise(r => setTimeout(r, ms));

// ---------- servidor ----------
const TIPOS = { ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".otf": "font/otf", ".ttf": "font/ttf", ".html": "text/html; charset=utf-8", ".json": "application/json", ".mp4": "video/mp4", ".webm": "video/webm" };
function mandarArchivo(res, f, req) {
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end("no está"); }
  const tipo = TIPOS[path.extname(f).toLowerCase()] || "application/octet-stream", largo = fs.statSync(f).size;
  // Los videos se piden por pedazos (Range): sin eso el navegador no puede repetirlos en bucle.
  const m = /\.(mp4|webm)$/i.test(f) && String(req?.headers.range || "").match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    const a = m[1] ? +m[1] : Math.max(0, largo - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], largo - 1) : largo - 1;
    if (a > b || a >= largo) { res.writeHead(416, { "content-range": `bytes */${largo}` }); return res.end(); }
    res.writeHead(206, { "content-type": tipo, "cache-control": "no-store", "accept-ranges": "bytes", "content-range": `bytes ${a}-${b}/${largo}`, "content-length": b - a + 1 });
    return fs.createReadStream(f, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { "content-type": tipo, "cache-control": "no-store", "accept-ranges": "bytes", "content-length": largo });
  fs.createReadStream(f).pipe(res);
}
const html = (res, s, cod = 200) => { res.writeHead(cod, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); res.end(s); };
const dentro = (dir, rel) => { const f = path.resolve(dir, rel); return f.startsWith(dir + path.sep) ? f : null; };
function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    const partes = []; let largo = 0;
    req.on("data", c => { largo += c.length; if (largo > 64 * 1024) { mal(new Error("demasiado largo")); req.destroy(); } else partes.push(c); });
    req.on("end", () => ok(Buffer.concat(partes).toString("utf8")));
  });
}

// La versión de la skill: un servidor que sigue andando después de actualizarla sirve la página de la versión vieja
// (sin los botones nuevos), así que `abrir` lo compara con la suya y lo reemplaza si es más viejo.
const VERSION = (() => { try { return JSON.parse(fs.readFileSync(fileURLToPath(new URL("../../../.claude-plugin/plugin.json", import.meta.url)), "utf8")).version || "0"; } catch { return "0"; } })();
const masViejo = (a, b) => { const x = String(a || "0").split(".").map(Number), y = String(b || "0").split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); return false; };
function servir() {
  const permitidos = new Set([`127.0.0.1:${PUERTO}`, `localhost:${PUERTO}`]);
  // Se apaga solo tras 4 horas sin que nadie lo use; `abrir` lo vuelve a levantar. Una página abierta cuenta como uso: la
  // que se ve deja su conexión (`abiertas`) y la escondida avisa cada 5 minutos (/api/vivo). /api/hola no cuenta: es otro
  // proyecto buscando puerto. Se suman revisadas y no la hora del reloj: al despertar la compu, el reloj saltó toda la
  // noche y se apagaría antes de que la página avise.
  const inactivoMs = (Number(process.env.LAMINAS_INACTIVO_MIN) || 240) * 60000, cadaMs = Math.min(60000, inactivoMs / 3);
  let abiertas = 0, usado = false, quietoMs = 0;
  setInterval(() => {
    quietoMs = abiertas || usado ? 0 : quietoMs + cadaMs;
    usado = false;
    if (quietoMs >= inactivoMs) process.exit(0);
  }, cadaMs).unref();
  const srv = http.createServer(async (req, res) => {
    try {
      // Solo responde a sí mismo: nada de otras páginas (CSRF) ni de dominios que apunten a 127.0.0.1.
      if (!permitidos.has(req.headers.host)) { res.writeHead(421); return res.end(); }
      if (req.method === "POST") {
        const origen = req.headers.origin;
        if ((origen && !permitidos.has(origen.replace(/^https?:\/\//, ""))) || !/^application\/json/.test(req.headers["content-type"] || "")) { res.writeHead(403); return res.end("pedido de otro origen"); }
      }
      const u = new URL(req.url, BASE), p = decodeURIComponent(u.pathname);
      if (p !== "/api/hola") usado = true;
      if (p === "/api/vivo") { res.writeHead(204); return res.end(); }
      let m;
      // ¿Sigue sin la revisión del agente? La página abierta con --sin-revisar lo pregunta para sacar el aviso.
      if ((m = p.match(/^\/api\/revision\/([^/]+)$/))) {
        const l = leerLamina(m[1]);
        res.writeHead(l ? 200 : 404, { "content-type": "application/json", "cache-control": "no-store" });
        return res.end(JSON.stringify({ pendiente: !!l && revisionPendiente(l).length > 0 }));
      }
      if (p === "/api/hola") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ app: "design-selector", carpeta: CARPETA, version: VERSION })); }
      if (p === "/") return html(res, docIndice());
      if (p === "/sistema.css") { res.writeHead(200, { "content-type": "text/css", "cache-control": "no-store" }); return res.end(sistemaCss()); }
      if ((m = p.match(/^\/letras\/([^/]+)$/)) && LETRAS) return mandarArchivo(res, path.join(LETRAS, path.basename(m[1])));
      if ((m = p.match(/^\/css\/(\d+)\/(.+)$/)) && TOKENS[+m[1]]) {
        const f = dentro(path.dirname(TOKENS[+m[1]]), m[2]);
        if (!f) { res.writeHead(403); return res.end(); }
        return mandarArchivo(res, f);
      }
      if ((m = p.match(/^\/s\/([^/]+)\/?$/))) { const s = leerSesion(m[1]); return s ? html(res, docSesion(s)) : html(res, "No existe esa sesión", 404); }
      if ((m = p.match(/^\/l\/([^/]+)\/?$/))) { const l = leerLamina(m[1]); return l ? html(res, docLamina(l, { revisando: revisionPendiente(l).length > 0 })) : html(res, "No existe esa lámina", 404); }
      if ((m = p.match(/^\/l\/([^/]+)\/o\/([^/]+)$/))) {
        const l = leerLamina(m[1]), o = l?.opciones.find(x => x.id === m[2]);
        return o ? html(res, docOpcion(l, o)) : html(res, "No existe esa opción", 404);
      }
      if ((m = p.match(/^\/l\/([^/]+)\/a\/(.+)$/))) {
        const f = dentro(dirDe(m[1]), m[2]);
        if (!f) { res.writeHead(403); return res.end(); }
        return mandarArchivo(res, f, req);
      }
      if ((m = p.match(/^\/api\/cambios\/([^/]+)$/))) {
        res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
        res.write(": hola\n\n");
        // Una sesión escucha también las carpetas de sus láminas, todo con UNA conexión: las láminas de sus pestañas no abren
        // la suya (el navegador deja 6 por servidor y con 5 láminas la última no podía cargar su muestra).
        const AJENO = /^(eleccion|historial|referencias|foto|revision|cuadros)/, dirs = [];
        // La versión de lo que se vigila: la página que vuelve a escuchar la compara para saber si se perdió un cambio
        const version = () => dirs.map(d => { try { return fs.readdirSync(d).filter(f => !AJENO.test(f)).map(f => f + fs.statSync(path.join(d, f)).mtimeMs).join(); } catch { return ""; } }).join("|");
        const mandarVersion = evento => res.write(`event: ${evento}\ndata: ${createHash("sha1").update(version()).digest("hex")}\n\n`);
        const vigilar = (dir, aviso) => { let t; dirs.push(dir); return fs.watch(dir, (_, archivo) => {
          if (!archivo || AJENO.test(archivo)) return;
          clearTimeout(t); t = setTimeout(() => { res.write(`data: ${aviso}\n\n`); mandarVersion("ahora"); }, 400);
        }); };
        const ws = [vigilar(dirDe(m[1]), "cambio")];
        try { if (esSesion(m[1])) for (const n of leerSesion(m[1]).laminas) ws.push(vigilar(dirDe(n), "lamina:" + n)); } catch {}
        mandarVersion("version");
        abiertas++;
        const latido = setInterval(() => res.write(": .\n\n"), 25000);
        req.on("close", () => { ws.forEach(w => w.close()); clearInterval(latido); abiertas--; usado = true; });
        return;
      }
      if (p === "/api/elegir" && req.method === "POST") {
        const b = JSON.parse(await leerCuerpo(req)), l = leerLamina(b.lamina);
        if (!l) { res.writeHead(404); return res.end("no existe la lámina"); }
        const o = b.opcion ? l.opciones.find(x => x.id === b.opcion) : null;
        if (b.opcion && !o) { res.writeHead(400); return res.end("no existe esa opción"); }
        // Elegir partes: cada cambio marcado (de la opción que sea) con lo que el usuario le cambiaría
        const cambios = (Array.isArray(b.cambios) ? b.cambios : []).slice(0, 60).map(c => {
          const x = l.opciones.find(y => y.id === c?.opcion), t = x?.cambios?.[Number(c.i)];
          return t ? { opcion: x.id, cambio: t, nota: String(c.nota || "").trim().slice(0, 1000) } : null;
        }).filter(Boolean);
        // Lo que escribió en la barra para cada opción
        const notas = Object.fromEntries(Object.entries(b.notas && typeof b.notas === "object" ? b.notas : {})
          .filter(([id, v]) => l.opciones.some(x => x.id === id) && String(v).trim()).map(([id, v]) => [id, String(v).trim().slice(0, 2000)]));
        // Iterar: no elige nada, pide otra vuelta partiendo de lo marcado o, sin marcas, de la opción que se veía (desde)
        const iterar = b.iterar === true;
        const desde = !iterar ? [] : cambios.length ? [...new Set(cambios.map(c => c.opcion))] : l.opciones.filter(x => x.id === b.desde).map(x => x.id);
        if (iterar && !desde.length) { res.writeHead(400); return res.end("iterar necesita una opción de partida o cambios marcados"); }
        // Lo que descartó (opciones enteras o cambios sueltos): no se reusa en las vueltas siguientes
        const bd = b.descartes && typeof b.descartes === "object" ? b.descartes : {};
        const dOpciones = [...new Set(Array.isArray(bd.opciones) ? bd.opciones : [])].map(id => l.opciones.find(x => x.id === id)).filter(Boolean).map(x => ({ opcion: x.id, rotulo: x.rotulo || "" }));
        const dCambios = (Array.isArray(bd.cambios) ? bd.cambios : []).slice(0, 120).map(c => {
          const x = l.opciones.find(y => y.id === c?.opcion), t = x?.cambios?.[Number(c.i)];
          return t && !dOpciones.some(d => d.opcion === x.id) ? { opcion: x.id, cambio: t } : null;
        }).filter(Boolean);
        const descartadas = dOpciones.length || dCambios.length ? { descartadas: { opciones: dOpciones, cambios: dCambios } } : {};
        // Solo notas: escribió algo sin elegir. No es una elección (opcion null); las notas quedan para que Claude las lea
        const soloNotas = !iterar && !o && !cambios.length && b.soloNotas === true;
        if (soloNotas && !Object.keys(notas).length) { res.writeHead(400); return res.end("no hay ninguna nota"); }
        const e = { ...(iterar ? { iterar: true, desde } : {}), ...(soloNotas ? { soloNotas: true } : {}), opcion: iterar ? null : o?.id || null, rotulo: iterar ? null : o?.rotulo || null, cambios, notas, nota: iterar ? "" : String(b.nota || "").slice(0, 2000), ...(String(b.general || "").trim() ? { general: String(b.general).trim().slice(0, 2000) } : {}), ...descartadas, hora: new Date().toISOString() };
        const d = dirDe(l.nombre);
        fs.writeFileSync(path.join(d, "eleccion.json"), JSON.stringify(e, null, 2));
        fs.appendFileSync(path.join(d, "historial.jsonl"), JSON.stringify(e) + "\n");
        res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify(e));
      }
      // La decisión de toda la sesión, con lo elegido en cada lámina en ese momento (lo que Claude lee después)
      if (p === "/api/sesion" && req.method === "POST") {
        const b = JSON.parse(await leerCuerpo(req)), s = leerSesion(b.sesion);
        if (!s) { res.writeHead(404); return res.end("no existe la sesión"); }
        if (!["confirmo", "iterar", "nada"].includes(b.que)) { res.writeHead(400); return res.end("decisión desconocida"); }
        const laminas = s.laminas.map((n, i) => ({ nombre: n, titulo: s.items[i]?.titulo || n, eleccion: s.items[i] ? eleccionEnSesion(s, s.items[i]) : null }));
        // Responder alcanza: solo una nota, iterar o «ninguna» también valen (el resumen dice dónde no eligió)
        const faltan = laminas.filter(x => !x.eleccion);
        if (b.que === "confirmo" && faltan.length) { res.writeHead(400); return res.end("falta responder en " + faltan.map(x => x.titulo).join(", ")); }
        const e = { sesion: s.nombre, que: b.que, ...(String(b.nota || "").trim() ? { nota: String(b.nota).trim().slice(0, 2000) } : {}), laminas, hora: new Date().toISOString() };
        const d = dirDe(s.nombre);
        fs.writeFileSync(path.join(d, "eleccion.json"), JSON.stringify(e, null, 2));
        fs.appendFileSync(path.join(d, "historial.jsonl"), JSON.stringify(e) + "\n");
        res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify(e));
      }
      if (p === "/api/parar" && req.method === "POST") { res.end("chau"); return setTimeout(() => process.exit(0), 100); }
      res.writeHead(404); res.end("no está");
    } catch (err) { if (!res.headersSent) res.writeHead(500); res.end(String(err.message || err)); }
  });
  srv.listen(PUERTO, "127.0.0.1", () => console.log(`Láminas de ${CARPETA} en ${BASE}`));
}

// Lo que le falta a la revisión del agente (vacío = revisada). Una corrección vale con la revisión de la lámina de la que
// salió: lo que cambia lo pidió el usuario, y la revisión automática corre igual. Lo que no hereda es una cita puesta en
// un renglón que cambió: esa se compara de nuevo.
function revisionPendiente(l, vistas = new Set()) {
  const f = path.join(dirDe(l.nombre), ARCHIVO_REVISION);
  const texto = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
  const falta = [...controlarRevision(l, texto), ...(texto == null || l.confirmacion ? [] : paresSinVer(l, texto))];
  if (!falta.length || !l.corrige || l.opciones.length > TOPE_CORRECCION || vistas.has(l.nombre)) return falta;
  const previa = leerLamina(l.corrige);
  return previa && !revisionPendiente(previa, vistas.add(l.nombre)).length ? paresSinVer(l, texto, paresDe(previa)) : falta;
}

// ---------- comandos ----------
// Quién atiende en un puerto: null = nadie; {} = otra cosa; {app, carpeta} = un servidor de láminas.
async function quienAtiende(p) {
  try {
    const r = await fetch(`http://127.0.0.1:${p}/api/hola`, { signal: AbortSignal.timeout(1500) });
    try { return await r.json(); } catch { return {}; }
  } catch (e) { return e?.cause?.code === "ECONNREFUSED" ? null : {}; }
}
// En Windows la misma carpeta llega como `c:\…` o `C:\…` según quién llame: comparada letra por letra parecía otro
// proyecto y se levantaba un segundo servidor.
const mismaRuta = r => process.platform === "win32" ? path.resolve(r).toLowerCase() : path.resolve(r);
const esEste = h => h?.app === "design-selector" && mismaRuta(h.carpeta) === mismaRuta(CARPETA);
// Cada proyecto tiene su servidor: si el puerto lo usa otro proyecto u otro programa, prueba el siguiente. Se miran
// todos antes de elegir uno libre, porque el de este proyecto puede estar después de un hueco (otro se apagó).
async function buscarServidor() {
  const puertos = Array.from({ length: 20 }, (_, i) => PUERTO + i);
  const quien = await Promise.all(puertos.map(quienAtiende));
  const i = quien.findIndex(esEste);
  if (i >= 0) return puertos[i];
  const libre = quien.indexOf(null);
  if (libre >= 0) return -puertos[libre];
  throw new Error(`Los puertos ${PUERTO} a ${PUERTO + 19} están ocupados`);
}
async function asegurarServidor() {
  let p = await buscarServidor();
  BASE = `http://127.0.0.1:${Math.abs(p)}`;
  if (p > 0) {
    if (!masViejo((await quienAtiende(p))?.version, VERSION)) return;
    // Servidor de una versión anterior (con la página vieja): se apaga y se levanta este, en el mismo puerto.
    await fetch(`${BASE}/api/parar`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {});
    const apagado = Date.now() + 5000;
    while (Date.now() < apagado && (await quienAtiende(p)) !== null) await esperarMs(100);
    if ((await quienAtiende(p)) !== null) throw new Error(`El servidor del puerto ${p} es de una versión vieja y no se apagó: cerralo a mano (node laminas.mjs parar).`);
    p = -p;
  }
  fs.mkdirSync(CARPETA, { recursive: true });
  const log = fs.openSync(path.join(CARPETA, ".servidor.log"), "a");
  spawn(process.execPath, [fileURLToPath(import.meta.url), "servir"], { cwd: RAIZ, env: { ...process.env, LAMINAS_PUERTO: String(-p), LAMINAS_RAIZ: RAIZ }, detached: true, stdio: ["ignore", log, log], windowsHide: true }).unref();
  const hasta = Date.now() + 10000;
  while (Date.now() < hasta) { if (esEste(await quienAtiende(-p))) return; await esperarMs(200); }
  throw new Error(`El servidor no levantó: ver ${path.join(CARPETA, ".servidor.log")}`);
}
// Abre la lámina (o una opción) en Chromium, saca la captura si se pide `salida` y revisa cada opción a su ancho real
// (en comparar, cada iframe). null si no hay Playwright y `opcional`.
async function revisarLamina(l, o, { ancho = 1440, alto = 900, entera = false, salida, opcional } = {}) {
  const pw = cargarPlaywright(opcional), b = pw && await lanzar(pw, opcional);
  if (!b) return null;
  try {
    const pg = await b.newPage({ viewport: { width: o ? o.ancho : ancho, height: alto } });
    await pg.goto(o ? `${BASE}/l/${encodeURIComponent(l.nombre)}/o/${encodeURIComponent(o.id)}?quieto=1` : `${BASE}/l/${encodeURIComponent(l.nombre)}?modo=comparar&foto=1`);
    await pg.evaluate(() => document.fonts.ready);
    if (!o) await pg.waitForFunction(() => [...document.querySelectorAll("iframe")].every(f => f.contentDocument?.readyState === "complete" && f.style.height), null, { timeout: 20000 });
    await pg.waitForTimeout(200);
    if (salida) await pg.screenshot({ path: salida, fullPage: entera }); // por defecto, solo lo visible: la página entera pesa 3 veces más
    const docs = o ? [{ id: o.id, frame: pg.mainFrame() }]
      : pg.frames().map(fr => ({ id: decodeURIComponent(fr.url().match(/\/o\/([^/?#]+)(?:\?[^#]*)?$/)?.[1] || ""), frame: fr })).filter(d => d.id);
    const rev = await revisar(docs);
    // Los selectores de "marca" que no señalan nada: van aparte, porque son de lamina.json y no se saltean con --igual.
    rev.marcas = [];
    for (const d of docs) {
      const op = l.opciones.find(x => x.id === d.id);
      for (const { i, motivo } of await d.frame.evaluate(marcasSinElemento, op?.marcas || [])) rev.marcas.push(`${renglon(d.id, i, op.cambios[i])}: su "marca" «${op.marcas[i]}» ${motivo}`);
    }
    return rev;
  } finally { await b.close(); }
}
// La última revisión automática de la lámina entera, con la huella de lo que se revisó: si nada cambió desde entonces,
// `abrir` la usa y no prende otro navegador para repetirla (abrir una página ya revisada no tiene que esperar a nadie).
const fRevAuto = n => path.join(dirDe(n), "revision-automatica.json");
const NO_SE_VE = /^(eleccion|historial|referencias$|foto[-.]|revision|cuadros-|\.)/;
function huella(l) {
  const h = createHash("sha1").update(VERSION + sistemaCss()), base = dirDe(l.nombre);
  const sumar = dir => {
    for (const x of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (dir === base && NO_SE_VE.test(x.name)) continue;
      const f = path.join(dir, x.name);
      if (x.isDirectory()) sumar(f);
      else h.update(path.relative(base, f)).update(fs.readFileSync(f));
    }
  };
  sumar(base);
  return h.digest("hex");
}
const guardarRevAuto = (l, h, rev) => { if (rev && !rev.some(r => r.problemas.some(p => p.tipo === "error")) && h === huella(l)) fs.writeFileSync(fRevAuto(l.nombre), JSON.stringify({ huella: h, rev, marcas: rev.marcas })); };
function revAutoVigente(l) {
  try {
    const g = JSON.parse(fs.readFileSync(fRevAuto(l.nombre), "utf8"));
    return g.huella === huella(l) ? Object.assign(g.rev, { marcas: g.marcas }) : null;
  } catch { return null; }
}
// Ancho x alto de un PNG (de su encabezado), para decir cuánto pesa mirar la captura.
const pngMedidas = f => { try { const b = fs.readFileSync(f); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; } catch { return ""; } };
const hayProblemas = rev => rev.some(r => r.problemas.some(p => !p.aviso));

function exigir(n) {
  const l = n && leerLamina(n);
  if (!l) { console.error(`No existe la lámina «${n ?? ""}» en ${CARPETA}`); process.exit(1); }
  return l;
}

// La elección que Claude ya leyó (con leer o esperar) queda anotada por su hora en eleccion-leida.txt: así esperar
// devuelve al toque una elección hecha antes de arrancar y que nadie leyó. abrir no la marca: una reapertura (por
// ejemplo después de que se cae el servidor) taparía justo la elección que falta leer.
const fLeida = n => path.join(dirDe(n), "eleccion-leida.txt");
const horaLeida = n => (fs.existsSync(fLeida(n)) ? fs.readFileSync(fLeida(n), "utf8").trim() : "");
// Nunca vuelve atrás: releer una sesión vieja no puede dejar como nuevo lo que ya se leyó después
const marcarLeida = (n, e) => { if (e?.hora && e.hora > horaLeida(n)) fs.writeFileSync(fLeida(n), e.hora); };
const sinLeer = (n, e) => !!e?.hora && horaLeida(n) !== e.hora;

// Lo que escribió antes de la respuesta actual `e` y nadie leyó: eleccion.json guarda solo la última respuesta, así que
// una nota mandada antes de iterar o de elegir queda solo en historial.jsonl. `hasta` corta cuando no hay `e`.
const textosDeRespuesta = h => {
  const notas = Object.entries(h.notas || {});
  if (h.nota && !notas.some(([, v]) => v === h.nota)) notas.unshift([h.opcion || "nota", h.nota]);
  return [...(h.general ? [`cambios generales: ${h.general}`] : []), ...notas.map(([id, v]) => `${id}: ${v}`),
    ...(h.cambios || []).filter(c => c.nota).map(c => `${c.opcion}: ${c.cambio} (cambio: ${c.nota})`)];
};
const notasSinLeer = (n, e, hasta) => {
  const f = path.join(dirDe(n), "historial.jsonl");
  if (!fs.existsSync(f)) return [];
  const desde = horaLeida(n), tope = e?.hora || hasta;
  return fs.readFileSync(f, "utf8").split("\n").flatMap(x => { try { return [JSON.parse(x)]; } catch { return []; } })
    .filter(h => h?.hora > desde && h.hora !== e?.hora && (!tope || h.hora <= tope) && textosDeRespuesta(h).length);
};
const queRespondio = h => h.soloNotas ? "no eligió, solo notas" : h.iterar ? `pidió otra vuelta sobre ${(h.desde || []).join(", ")}`
  : h.opcion ? `había elegido ${h.opcion}` : h.cambios?.length ? "había elegido cambios sueltos" : "ninguna le servía";
const conNotasSinLeer = (s, ns) => (ns.length ? `${s}\nANTES dejó escrito esto, todavía sin leer (tenelo en cuenta):${ns.map(h => `\n- ${queRespondio(h)} (${h.hora})${textosDeRespuesta(h).map(x => `\n  ${x}`).join("")}`).join("")}` : s);

// Lo descartado, en renglones: «G1 entera («rótulo»)» o «G3: <cambio>».
const lineasDescarte = d => [...(d?.opciones || []).map(x => `${x.opcion} entera${x.rotulo ? ` («${x.rotulo}»)` : ""}`), ...(d?.cambios || []).map(x => `${x.opcion}: ${x.cambio}`)];
const conDescartes = (e, s) => {
  const ls = lineasDescarte(e.descartadas);
  return ls.length ? `${s}\nDESCARTÓ (no reusar en las vueltas siguientes, ni juntas ni por separado):${ls.map(x => `\n- ${x}`).join("")}` : s;
};
// Lo descartado en todas las láminas del proyecto (la última elección de cada una), para no volver a ofrecerlo.
// En una sesión con «nada me gustó», todas las opciones de cada lámina de esa vuelta.
const descartesDelProyecto = () => [
  ...listar().flatMap(l => lineasDescarte(l.eleccion?.descartadas).map(x => `${l.nombre} · ${x}`)),
  ...listarSesiones().filter(s => s.eleccion?.que === "nada").flatMap(s => s.eleccion.laminas.map(x => `${x.nombre} · todas sus opciones (en la sesión «${s.nombre}» nada le gustó)`)),
];

// La decisión de una sesión y, debajo, lo elegido en cada lámina (con el mismo resumen que una lámina suelta).
const QUE_SESION = {
  confirmo: "CONFIRMÓ lo elegido en cada lámina: seguí con eso",
  iterar: "ITERAR TODO (no confirmó): otra vuelta de todas las láminas, partiendo de lo que eligió o marcó en cada una",
  nada: "NADA LE GUSTÓ: descartá esta vuelta entera (no reusar sus opciones) y armá otra por rumbos distintos",
};
const noEligio = e => !e || !!e.iterar || (!e.opcion && !e.cambios?.length);
const resumenSesion = s => {
  const e = s.eleccion, tit = s.titulo || s.nombre;
  const ls = e ? e.laminas : s.laminas.map((n, i) => ({ nombre: n, titulo: s.items[i]?.titulo || n, eleccion: s.items[i] ? eleccionEnSesion(s, s.items[i]) : null }));
  const cab = e ? `SESIÓN «${tit}»: ${QUE_SESION[e.que] || e.que}${e.nota ? `\ncomentario general: ${e.nota}` : ""}` : `SESIÓN «${tit}»: todavía no decidió la sesión. Lo elegido hasta ahora:`;
  const sin = e?.que === "confirmo" ? ls.filter(x => noEligio(x.eleccion)).map(x => `«${x.nombre}»`) : [];
  const ojo = sin.length ? `\nOJO: no eligió ninguna opción en ${sin.join(", ")}: no apliques nada ahí, respondé a lo que escribió` : "";
  return cab + ojo + ls.map(x => `\n\n== ${x.nombre} («${x.titulo}») ==\n${conNotasSinLeer(x.eleccion ? resumen(x.eleccion) : "sin elegir", notasSinLeer(x.nombre, x.eleccion, e?.hora))}`).join("") + (e ? `\n\n(${e.hora})` : "");
};
// Leída la decisión, también quedan leídas las elecciones de sus láminas (esperar sobre una de ellas no las repite)
const marcarLeidaSesion = s => {
  if (!s.eleccion) return;
  marcarLeida(s.nombre, s.eleccion);
  for (const x of s.eleccion.laminas) try { marcarLeida(x.nombre, x.eleccion || notasSinLeer(x.nombre, null, s.eleccion.hora).pop()); } catch {}
};

const resumen = e => {
  if (!e) return "sin elegir";
  const s = resumenSolo(e);
  return conDescartes(e, s.replace(/\n\(([^)]*)\)$/, "")) + `\n(${e.hora})`;
};
const resumenSolo = e => {
  const c = e.cambios || [];
  if (e.iterar) {
    // No eligió: pide otra vuelta. Las notas de cada opción son lo que quiere que cambie en la próxima.
    const d = e.desde?.length ? e.desde : [...new Set(c.map(x => x.opcion))];
    const lista = d.length > 1 ? `${d.slice(0, -1).join(", ")} y ${d[d.length - 1]}` : d[0] || "?";
    const marcados = c.length ? ` (con estos cambios marcados):${c.map(x => `\n- ${x.opcion}: ${x.cambio}${x.nota ? ` (cambio: ${x.nota})` : ""}`).join("")}` : "";
    const notas = Object.entries(e.notas || {}).map(([id, v]) => `\nnota para ${id}: ${v}`).join("");
    return `ITERAR (no eligió): quiere otra vuelta sobre ${lista}${marcados}${e.general ? `\ncambios generales: ${e.general}` : ""}${notas}\n(${e.hora})`;
  }
  if (e.soloNotas && !e.opcion) {
    // No eligió: escribió notas sin elegir ninguna opción. Es un comentario, no una decisión.
    const ns = Object.entries(e.notas || {}).map(([id, v]) => `${id}: ${v}`).join(" | ");
    return `NO ELIGIÓ ninguna: solo notas — ${ns}${e.general ? `\ncambios generales: ${e.general}` : ""}\n(no es una elección: respondé a las notas y volvé a preguntar)\n(${e.hora})`;
  }
  const que = e.opcion ? `eligió ${e.opcion}${e.rotulo ? ` («${e.rotulo}»)` : ""}`
    : c.length ? `eligió ${c.length} cambio(s) sueltos:${c.map(x => `\n- ${x.opcion}: ${x.cambio}${x.nota ? ` (cambio: ${x.nota})` : ""}`).join("")}` : "ninguna le sirve";
  const otras = Object.entries(e.notas || {}).filter(([id]) => id !== e.opcion).map(([id, v]) => `\nnota para ${id}: ${v}`).join("");
  return `${e.general ? `cambios generales: ${e.general}\n` : ""}${que}${e.nota ? `\nnota: ${e.nota}` : ""}${otras}\n(${e.hora})`;
};

try {
  if (["banco", "nueva", "investigar"].includes(cmd)) {
    const n = pasarElViejo();
    if (n) console.log(`El banco de este proyecto pasó al común de todos los proyectos: ${n} referencias.`);
  }
  if (cmd === "servir") servir();
  else if (cmd === "css") process.stdout.write(sistemaCss());
  else if (cmd === "abrir") {
    // Una lámina o una sesión (todas sus láminas pasan por las mismas guardias antes de abrir la sesión)
    const n = libres[0], ses = esSesion(n) ? leerSesion(n) : null;
    if (ses) {
      const no = ses.laminas.filter((x, i) => !ses.items[i]);
      if (no.length) { console.error(`La sesión «${n}» nombra láminas que no existen: ${no.join(", ")}`); process.exit(1); }
    }
    const ls = ses ? ses.items : n ? [exigir(n)] : [];
    const cual = l => (ses ? `la lámina «${l.nombre}»` : "la lámina");
    const pre = l => (ses ? `«${l.nombre}»: ` : "");
    for (const l of ls) {
      let faltan = [];
      if (!l.confirmacion) {
        // Los links citados se comprueban una vez (quedan en referencias/enlaces.json por 7 días).
        const fEnl = path.join(dirDe(l.nombre), "referencias", "enlaces.json");
        let enlaces = fs.existsSync(fEnl) ? JSON.parse(fs.readFileSync(fEnl, "utf8")) : {};
        if (!process.env.LAMINAS_SIN_RED) {
          enlaces = await comprobarEnlaces(enlacesDe(l), { cache: enlaces, ua: UA });
          fs.mkdirSync(path.dirname(fEnl), { recursive: true });
          fs.writeFileSync(fEnl, JSON.stringify(enlaces, null, 2));
        }
        const dudosos = enlacesDe(l).filter(u => enlaces[u]?.estado === "dudoso");
        if (dudosos.length) console.log(pre(l) + "Links que no se pudieron comprobar (avisale al usuario):\n" + dudosos.map(u => `- ${u}: ${enlaces[u].detalle}`).join("\n"));
        const refs = capturasDe(l);
        faltan = [...controlarFuentes(l, { capturadas: refs.filter(r => r.capturas.length || r.video).length, enlaces }), ...controlarReferencias(l, refs)];
        // Referencias de componentes que se abren (diálogo, menú, popover) capturadas sin abrirlos: no muestran el patrón.
        try {
          const sin = JSON.parse(fs.readFileSync(path.join(dirDe(l.nombre), "referencias", "resultado.json"), "utf8")).filter(x => x.sinAbrir);
          if (sin.length) console.log(pre(l) + 'Referencias capturadas sin abrir el componente (avisale al usuario o corregilas con "clic" y "capturar" en lamina.json):\n' + sin.map(x => `- ${x.nombre}`).join("\n"));
        } catch {}
      }
      // Una que el usuario ya eligió se vuelve a abrir como estaba, aunque sea de antes de esta regla.
      if (!l.eleccion) faltan.push(...controlarPares(l, capturasDe(l)));
      const sinMarca = controlarMarcas(l);
      if (faltan.length || sinMarca.length) { console.error(`No se abre: ${faltan.length ? `${cual(l)} no está investigada` : `a ${cual(l)} le faltan marcas`}.\n- ` + [...faltan, ...sinMarca].join("\n- ")); process.exit(4); }
      // Una lámina de algo que se mueve (animada: true): cada opción lo muestra andando (demo), nunca un cuadro quieto.
      if (l.animada && !args.includes("--igual")) {
        const sinDemo = l.opciones.filter(o => { try { return !fs.readFileSync(path.join(dirDe(l.nombre), o.archivo), "utf8").includes("data-demo-opcion"); } catch { return true; } });
        if (sinDemo.length) { console.error(`No se abre: ${cual(l)} es de algo que se mueve y estas opciones no tienen demo (cada una se muestra andando, pasos/armar.md): ${sinDemo.map(o => o.id).join(", ")}\n(--igual solo si una opción es quieta a propósito, y decíselo al usuario).`); process.exit(7); }
      }
      // Referencias en movimiento que no se pudieron grabar o bajar bien (el usuario las ve igual: se le avisa).
      try {
        const mal = JSON.parse(fs.readFileSync(path.join(dirDe(l.nombre), "referencias", "resultado.json"), "utf8")).filter(x => (x.video || x.error || x.aviso) && (x.video || (l.referencias || []).some(r => r.nombre === x.nombre && (r.grabar || r.video))) && (x.error || x.aviso));
        if (mal.length) console.log(pre(l) + "Referencias en movimiento con problemas (avisale al usuario):\n" + mal.map(x => `- ${x.nombre}: ${x.error || x.aviso}`).join("\n"));
      } catch {}
      // La revisión de diseño por agente es obligatoria, también en una de confirmación: --igual no la saltea. Con
      // --sin-revisar la lámina se muestra antes, con el aviso en la página, y el revisor la mira en paralelo.
      const sinRevision = revisionPendiente(l);
      if (sinRevision.length && !args.includes("--sin-revisar")) { console.error(`No se abre: falta la revisión de diseño de ${cual(l)} (pasos/revisar.md; o --sin-revisar para mostrarla mientras se revisa).\n- ` + sinRevision.join("\n- ")); process.exit(6); }
      if (sinRevision.length) console.log(pre(l) + "Abierta sin revisar (la página lo avisa): lanzá ahora el revisor; lo que marque se corrige sobre esta misma lámina.");
    }
    await asegurarServidor();
    // La misma revisión automática de `foto`, como última guardia: el usuario no ve una lámina con problemas medibles,
    // y después de arreglar no hace falta otra `foto` para confirmar.
    for (const l of ls) {
      // Si la revisión misma se cae (una opción que no termina de cargar), se abre igual y se avisa.
      const antes = revAutoVigente(l), h = antes ? "" : huella(l);
      const rev = antes || await revisarLamina(l, null, { opcional: true }).catch(e => (console.log(pre(l) + "La revisión automática falló: " + String(e.message || e).split("\n")[0]), null));
      if (!antes) guardarRevAuto(l, h, rev);
      if (rev?.marcas.length) { console.error(`No se abre: ${pre(l)}hay marcas que no señalan nada.\n- ` + rev.marcas.join("\n- ")); process.exit(4); }
      if (!rev) console.log(pre(l) + "Sin revisión automática: revisala vos con la lista de pasos/revisar.md, y probá en la página que cada renglón resalte su parte.");
      else if (hayProblemas(rev) && !args.includes("--igual")) {
        console.error(`No se abre: ${pre(l)}` + textoRevision(rev, 4) + "\nArreglalos y volvé a abrir (--igual solo si es a propósito, y decíselo al usuario).");
        process.exit(5);
      } else console.log(pre(l) + textoRevision(rev, 4));
    }
    // Lo capturado y ya revisado queda en el banco para las próximas. Si falla, la lámina se abre igual.
    for (const l of ls) {
      if (!l.referencias?.length || revisionPendiente(l).length) continue;
      try { const r = guardarBanco(l.nombre); if (r.guardadas.length) console.log(pre(l) + `En el banco: ${r.guardadas.join(", ")}`); }
      catch (e) { console.log(pre(l) + "No se pudo guardar en el banco: " + String(e.message || e).split("\n")[0]); }
    }
    if (ses && sinLeer(n, ses.eleccion)) console.log(`Ya hay una decisión de la sesión sin leer (${ses.eleccion.hora}): esperar o leer la devuelve.`);
    else if (!ses && ls[0] && sinLeer(n, ls[0].eleccion)) console.log(`Ya hay una elección sin leer (${ls[0].eleccion.hora}): esperar o leer la devuelve.`);
    const u = ses ? `${BASE}/s/${encodeURIComponent(n)}` : ls[0] ? `${BASE}/l/${encodeURIComponent(n)}` : BASE + "/";
    // Comprobado acá para que nadie tenga que pedirle la página al servidor después.
    const st = await fetch(u, { signal: AbortSignal.timeout(10000) }).then(r => r.status).catch(() => 0);
    if (st !== 200) { console.error(`El servidor no devolvió la ${ses ? "sesión" : "lámina"} (${st || "sin respuesta"}): ver ${path.join(CARPETA, ".servidor.log")}`); process.exit(1); }
    console.log(`La ${ses ? "sesión" : "lámina"} responde; no hace falta comprobarla de nuevo.`);
    if (!args.includes("--sin-navegador")) {
      if (process.platform === "win32") spawn("cmd", ["/c", "start", "", u], { detached: true, stdio: "ignore", windowsHide: true }).unref();
      else spawn(process.platform === "darwin" ? "open" : "xdg-open", [u], { detached: true, stdio: "ignore" }).unref();
    }
    console.log(u);
  } else if (cmd === "leer") {
    const n = libres[0];
    if (esSesion(n)) { const s = leerSesion(n); console.log(resumenSesion(s)); marcarLeidaSesion(s); }
    else { const e = exigir(n).eleccion; console.log(conNotasSinLeer(resumen(e), notasSinLeer(n, e))); marcarLeida(n, e); }
  } else if (cmd === "esperar") {
    // En una sesión espera la decisión de la sesión entera, no la de cada lámina
    const n = libres[0], S = esSesion(n);
    if (!S) exigir(n);
    const eleccion = () => (S ? leerSesion(n).eleccion : leerLamina(n).eleccion);
    const decir = (antes = "") => {
      if (S) { const s = leerSesion(n); console.log(antes + resumenSesion(s)); marcarLeidaSesion(s); }
      else { const e = leerLamina(n).eleccion; console.log(antes + conNotasSinLeer(resumen(e), notasSinLeer(n, e))); marcarLeida(n, e); }
      process.exit(0);
    };
    // Primero la hora del archivo y después la elección: si elige justo en el medio, la ve una de las dos.
    const f = path.join(dirDe(n), "eleccion.json"), antes = fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0;
    if (sinLeer(n, eleccion())) decir(S ? "Decidió antes de este esperar:\n" : "Eligió antes de este esperar:\n");
    const tope = Date.now() + 1000 * Number(opt("tope", 900));
    while (Date.now() < tope) {
      if (fs.existsSync(f) && fs.statSync(f).mtimeMs > antes) { await esperarMs(300); decir(); }
      await esperarMs(1000);
    }
    const e = eleccion();
    if (sinLeer(n, e)) decir();
    console.log(e ? `Venció el tope sin ${S ? "decisión" : "elección"} nueva (la última ya la leíste: ${e.hora}; leer ${n} la repite).`
      : S ? "Venció el tope: todavía no decidió la sesión (leer la muestra con lo que eligió hasta ahora en cada lámina)." : "Venció el tope: todavía no eligió nada.");
    process.exit(2);
  } else if (cmd === "sesion") {
    const [n, ...ls] = libres;
    if (!n || ls.length < 2) { console.error('uso: sesion <nombre> <lámina> <lámina>… [--titulo "…"]  (una decisión por lámina, al menos dos)'); process.exit(1); }
    if (fs.existsSync(path.join(dirDe(n), "lamina.json"))) { console.error(`«${n}» ya es una lámina: la sesión necesita otro nombre`); process.exit(1); }
    if (new Set(ls).size !== ls.length) { console.error("Hay una lámina repetida en la sesión"); process.exit(1); }
    for (const x of ls) { if (esSesion(x)) { console.error(`«${x}» es una sesión, no una lámina`); process.exit(1); } exigir(x); }
    const d = dirDe(n), previa = leerSesion(n);
    if (previa && sinLeer(n, previa.eleccion)) { console.error(`La sesión «${n}» tiene una decisión sin leer: leer ${n} antes de rearmarla`); process.exit(1); }
    fs.mkdirSync(d, { recursive: true });
    // Otra vuelta: la decisión anterior queda en historial.jsonl; desde ahora solo cuenta lo que elija en esta
    for (const x of ["eleccion.json", "eleccion-leida.txt"]) fs.rmSync(path.join(d, x), { force: true });
    fs.writeFileSync(path.join(d, "sesion.json"), JSON.stringify({ titulo: opt("titulo", previa?.titulo || n), laminas: ls, desde: new Date().toISOString() }, null, 2));
    console.log(`Sesión «${n}» con ${ls.length} láminas: ${ls.join(", ")}. Abrila con: abrir ${n}`);
  } else if (cmd === "estetica") {
    const l = exigir(libres[0]), e = l.eleccion;
    const op = libres[1] || e?.opcion;
    if (!op) {
      console.error(e?.iterar ? `En «${l.nombre}» pidió otra vuelta (iterar), no eligió una estética: armá la lámina siguiente y esperá su elección`
        : e ? `En «${l.nombre}» eligió partes de varias opciones (o ninguna): armá la mezcla en ${path.join(dirDe(l.nombre), "mezcla.tokens.css")} y corré: estetica ${l.nombre} mezcla`
        : `«${l.nombre}» todavía no tiene elección: esperá a que elija o indicá la opción (estetica ${l.nombre} E1)`);
      process.exit(1);
    }
    const o = l.opciones.find(x => x.id === op);
    const r = guardarEstetica({ raiz: RAIZ, carpeta: CARPETA, dirLamina: dirDe(l.nombre), opcion: op, conf: CONF, origen: { lamina: l.nombre, rotulo: o?.rotulo, fuente: o?.fuente } });
    console.log(`Estética del proyecto: ${op}${o ? ` («${o.rotulo}»)` : ""} → ${r.tokens}${r.copiados.length ? ` (con ${r.copiados.length} archivo(s): ${r.copiados.join(", ")})` : ""}`);
    if (r.faltan.length) console.log("No se copiaron (no están o salen de la lámina): " + r.faltan.join(", "));
    // El servidor lee la configuración al arrancar: se apaga y la próxima lámina ya la usa.
    const p = await buscarServidor().catch(() => -1);
    if (p > 0) await fetch(`http://127.0.0.1:${p}/api/parar`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {});
  } else if (cmd === "parar") {
    const p = await buscarServidor();
    if (p < 0) console.log("No había servidor de este proyecto.");
    else { await fetch(`http://127.0.0.1:${p}/api/parar`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {}); console.log(`Apagado el de ${p}.`); }
  } else if (cmd === "investigar") {
    await investigar(exigir(libres[0]), libres.slice(1), { deNuevo: args.includes("--de-nuevo") });
  } else if (cmd === "preparar") {
    await preparar();
  } else if (cmd === "fotos") {
    const l = exigir(libres[0]), consulta = libres.slice(1).join(" ");
    if (!consulta) { console.error('uso: fotos <nombre> "<búsqueda>" [--cantidad 4] [--forma horizontal|vertical]'); process.exit(1); }
    const r = await fotos(dirDe(l.nombre), consulta, { cantidad: Number(opt("cantidad", 4)), forma: opt("forma") });
    if (!r.fotos.length) { console.log(`Wikimedia Commons no tiene fotos libres para «${consulta}»: probá en inglés o con otra palabra.`); process.exit(2); }
    console.log(r.fotos.map(f => `fotos/${f.archivo}  «${f.titulo}» · ${f.licencia}, ${f.autor}`).join("\n"));
    console.log(`Créditos en ${path.join(r.dir, "creditos.json")}. En las opciones: <img src="fotos/…" alt="…">.`);
    console.log(r.hoja
      ? `Todas juntas en ${r.hoja}: mirala (una sola lectura) y descartá las que no son del tema.`
      : `Sin hoja (falta Playwright: comando preparar). Descartá por el título las que no son del tema.`);
  } else if (cmd === "variantes") {
    const f = libres[0] && path.resolve(libres[0]);
    if (!f || !fs.existsSync(f)) { console.error("uso: variantes <pedido.json> [--salida x.png]  (qué lleva el pedido: SKILL.md, «Lo chico»)"); process.exit(1); }
    const p = JSON.parse(fs.readFileSync(f, "utf8")), faltan = controlarPedido(p);
    if (faltan.length) { console.error("No se puede sacar:\n- " + faltan.join("\n- ")); process.exit(1); }
    const salida = path.resolve(opt("salida", f.replace(/(\.json)?$/i, ".png")));
    const r = await variantes(p, { base: path.dirname(f), salida });
    console.log(`${salida} (${pngMedidas(salida)}): ${r.cuantas} variantes numeradas. Mirala una vez, pasale el link al usuario y que conteste el número.`);
    if (r.iguales.length) console.log(r.iguales.map(([a, b]) => `La ${a} y la ${b} se ven iguales: el "css" de una no agarra nada, o pierde contra el de la página (probá con !important).`).join("\n"));
  } else if (cmd === "foto") {
    const l = exigir(libres[0]);
    const op = opt("opcion");
    const o = op && l.opciones.find(x => x.id === op);
    if (op && !o) { console.error(`No existe la opción ${op}`); process.exit(1); }
    await asegurarServidor();
    const salida = path.resolve(opt("salida", path.join(dirDe(l.nombre), `foto${o ? "-" + o.id : ""}.png`)));
    const entera = args.includes("--entera");
    // --cuadros N --cada MS: lo que se mueve se mira en una tira de cuadros (después de que arranca la demo de la opción).
    if (args.includes("--cuadros")) {
      const pw = cargarPlaywright(), b = await lanzar(pw);
      const n = Math.min(12, Math.max(2, Number(opt("cuadros", 6)) || 6)), cada = Math.max(100, Number(opt("cada", 400)) || 400);
      const cuales = o ? [o] : l.opciones;
      try {
        for (const x of cuales) {
          const sal = o ? path.resolve(opt("salida", path.join(dirDe(l.nombre), `cuadros-${x.id}.png`))) : path.join(dirDe(l.nombre), `cuadros-${x.id}.png`);
          const r = await cuadrosDeOpcion(b, `${BASE}/l/${encodeURIComponent(l.nombre)}/o/${encodeURIComponent(x.id)}`, sal, { ancho: x.ancho, alto: Number(opt("alto", 900)), n, cada });
          const dim = pngMedidas(sal);
          if (!r.tiene) console.log(`${x.id}: no tiene demo (no llama a demo()): una opción que se mueve se muestra andando (pasos/armar.md). Tira del cuadro quieto: ${sal}`);
          else if (r.error) console.log(`${x.id}: la demo falló: ${r.error}. ${sal}`);
          else console.log(`${sal}${dim ? ` (${dim})` : ""}: ${x.id}, ${n} cuadros cada ${cada} ms (${r.segundos.toFixed(1)} s desde que arrancó la demo; estado ${r.estado}). Miralos con la lista de movimiento de pasos/revisar.md.`);
        }
      } finally { await b.close(); }
      process.exit(0);
    }
    if (args.includes("--pares")) {
      const b = await lanzar(cargarPlaywright());
      try {
        const r = await hojasDePares(b, l, capturasDe(l), dirDe(l.nombre), x => `${BASE}/l/${encodeURIComponent(l.nombre)}/o/${encodeURIComponent(x.id)}?quieto=1`);
        console.log(r.pares ? `${r.pares} pareja(s) de referencia y opción:\n${r.hojas.join("\n")}\nPor cada una: lo rodeado en la opción, ¿es lo que se ve en la captura? Contestalo en «## Referencias» de ${ARCHIVO_REVISION}: «- A1 ← nombre: sí» o «: no, <qué se ve>».` : "Ningún renglón sale de una referencia: no hay nada que comparar.");
      } finally { await b.close(); }
      process.exit(0);
    }
    const h = o ? "" : huella(l);
    const rev = await revisarLamina(l, o, { ancho: Number(opt("ancho", 1440)), alto: Number(opt("alto", 900)), entera, salida });
    if (!o && !args.includes("--ancho") && !args.includes("--alto")) guardarRevAuto(l, h, rev);
    const dim = pngMedidas(salida);
    console.log(`${salida}${dim ? ` (${dim})` : ""}${entera ? "" : ": parte visible; --entera para la página entera"}\n` + textoRevision(rev, 12));
    const marcas = [...controlarMarcas({ opciones: o ? [o] : l.opciones }), ...rev.marcas];
    if (marcas.length) console.log(`Marcas (abrir no muestra la lámina así):\n- ${marcas.join("\n- ")}`);
    // Lo mismo que frena `abrir` (largos, fuentes, referencias), sin salir a la red: se arregla ahora y no después de revisada.
    if (!o) {
      const refs = capturasDe(l);
      const faltan = [...(l.confirmacion ? [] : [...controlarFuentes(l, { capturadas: refs.filter(r => r.capturas.length || r.video).length }), ...controlarReferencias(l, refs)]), ...controlarPares(l, refs)];
      if (faltan.length) console.log(`Textos y fuentes (abrir no muestra la lámina así):\n- ${faltan.join("\n- ")}`);
    }
  } else if (cmd === "nueva") {
    const [n, letra, cant] = libres;
    if (!n || !letra || !(+cant > 0)) { console.error("uso: nueva <nombre> <letra> <cantidad> [--ancho 960] [--idioma en] [--animada] [--directo]"); process.exit(1); }
    let r;
    try { r = nuevaLamina(n, letra, cant, { ancho: opt("ancho", ANCHO), idioma: opt("idioma"), animada: args.includes("--animada"), directo: args.includes("--directo") }); } catch (e) { console.error(e.message); process.exit(1); }
    console.log(`${r.dir}\n  lamina.json · ${letra}1.html…${letra}${cant}.html (los escribe armar.mjs) · estilo.css (base de la skill + la del proyecto, y abajo lo propio) · armar.mjs (solo DATOS y OPCIONES)\n  base del proyecto: ${r.base} (estilo.css, iconos.json, fotos y archivos compartidos)`);
    if (!TOKENS.length) console.log("Este proyecto no tiene estética ni tokens: antes de la primera lámina va la de estética (pasos/estetica.md).");
    const hay = buscarBanco(n.split(/[-_\s]+/)), cerca = [...hay.exactas, ...hay.parecidas].slice(0, 5);
    if (cerca.length) console.log(`En el banco, parecido a «${n}» (banco <palabras> busca más; banco usar ${n} <ref> la trae):${cerca.map(b => `\n- ${b.nombre}: ${b.muestra}`).join("")}`);
    const ds = descartesDelProyecto();
    if (ds.length) console.log(`Descartado por el usuario en láminas anteriores (no lo vuelvas a ofrecer):${ds.slice(0, 30).map(x => `\n- ${x}`).join("")}${ds.length > 30 ? `\n… y ${ds.length - 30} más: comando descartes` : ""}`);
  } else if (cmd === "corregir") {
    const [n, anterior] = libres;
    if (!n || !anterior) { console.error("uso: corregir <nueva> <anterior> [--opcion C1,C3]"); process.exit(1); }
    let r;
    const previa = leerLamina(anterior);
    try { r = corregirLamina(n, anterior, { eleccion: previa?.eleccion, pedidas: String(opt("opcion", "")).split(",").map(x => x.trim()).filter(Boolean) }); } catch (e) { console.error(e.message); process.exit(1); }
    console.log(`${r.dir}\nParte de ${r.quedan.join(", ")}${r.salieron.length ? ` (salieron ${r.salieron.join(", ")}; en armar.mjs no hace falta borrarlas)` : ""}.`);
    console.log(`\nLo que dijo el usuario sobre «${anterior}»:\n${resumen(previa.eleccion)}`);
    if (r.citas.length) console.log(`\nCitas que siguen (si cambiás ese renglón y ya no hace lo de la referencia, sacá su "de", el link de la "fuente" y la referencia):${r.citas.map(p => `\n- ${p.id} ← ${p.nombre}: «${p.texto}»`).join("")}`);
    console.log(`\nArchivos (leé por rango, solo lo que cambia) y renglones que nombran ${r.quedan.join(", ")}:${r.archivos.map(a => `\n- ${a.archivo} (${a.renglones} renglones)${a.donde.length ? `: ${a.donde.slice(0, 12).join(", ")}${a.donde.length > 12 ? "…" : ""}` : ""}`).join("")}`);
  } else if (cmd === "banco") {
    const sub = libres[0];
    if (sub === "guardar") {
      if (!libres[1]) { console.error('uso: banco guardar <lámina> [--piezas "filtros,tabla"]'); process.exit(1); }
      const r = guardarBanco(libres[1], { piezas: String(opt("piezas", "")).split(",").map(x => x.trim()).filter(Boolean) });
      console.log(r.guardadas.length ? `Guardadas en el banco: ${r.guardadas.join(", ")}` : "No se guardó ninguna.");
      if (r.saltadas.length) console.log("No entraron (completalas en lamina.json y repetí):\n- " + r.saltadas.join("\n- "));
    } else if (sub === "usar") {
      if (!libres[1] || libres.length < 3) { console.error("uso: banco usar <lámina> <referencia> [referencia…]"); process.exit(1); }
      const r = usarBanco(libres[1], libres.slice(2));
      if (r.puestas.length) console.log(`Puestas en «${libres[1]}» (sin capturar): ${r.puestas.join(", ")}. Falta decir en "toma" qué se copia de cada una y citarla en la "fuente" de su opción.`);
      if (r.faltan.length) { console.error(`No están en el banco: ${r.faltan.join(", ")}. Si hacen falta, se capturan (pasos/investigar.md).`); process.exit(2); }
    } else if (sub === "importar") {
      const r = importarBanco();
      console.log(`${r.laminas} láminas miradas: ${r.nuevas} referencias nuevas en el banco (${r.total} en total). ${r.saltadas.length} no entraron por incompletas.`);
    } else if (!libres.length) {
      const r = resumenBanco();
      console.log(r.total ? `El banco tiene ${r.total} referencias (${DIR_BANCO}). Buscá con: banco <palabras>.\nPiezas: ${r.piezas.slice(0, 60).map(([p, n]) => `${p} (${n})`).join(", ")}` : "El banco está vacío.");
    } else {
      // Con tope: cada renglón lo relee el chat en todos los pasos que siguen.
      const { exactas, parecidas } = buscarBanco(libres), van = exactas.slice(0, 12);
      if (van.length) console.log(van.map(lineaBanco).join("\n") + (exactas.length > van.length ? `\n… y ${exactas.length - van.length} más: sumá una palabra para afinar.` : ""));
      else {
        console.log(`El banco no tiene nada de «${libres.join(" ")}». Si la pieza ya existe en el producto no hace falta; si una opción trae algo que el producto no tiene, se captura (pasos/rapido.md).`);
        if (parecidas.length) console.log("Lo más parecido:\n" + parecidas.slice(0, 5).map(lineaBanco).join("\n"));
        process.exit(2);
      }
    }
  } else if (cmd === "descartes") {
    const ds = descartesDelProyecto();
    console.log(ds.length ? `Descartado por el usuario (no reusar):${ds.map(x => `\n- ${x}`).join("")}` : "No descartó nada todavía.");
  } else console.log(USO);
} catch (e) {
  console.error(String(e.message || e));
  process.exit(1);
}

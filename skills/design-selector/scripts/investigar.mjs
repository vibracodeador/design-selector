// investigar: captura las referencias de una lámina con Playwright y arma referencias/hoja.png.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { CACHE, CONF, RAIZ, slug, esc, dirDe } from "./config.mjs";
import { traer } from "./banco.mjs";
import { sitio } from "./control.mjs";
import { pideMovimiento, referenciaEnMovimiento } from "./movimiento.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
// Playwright se instala en CACHE una sola vez por máquina (`preparar`), sin tocar el proyecto ni instalar nada global.
const FALTA = `Falta Playwright. Con permiso del usuario, corré una sola vez: node "${path.join(AQUI, "laminas.mjs")}" preparar
(lo instala en ${CACHE}, sirve para todos los proyectos; si no hay Chromium lo baja, unos 150 MB). No lo busques ni lo instales de otra forma.`;

let ORIGEN = null; // la carpeta desde la que se cargó Playwright
// Playwright: el del proyecto, el de la carpeta de la skill (`preparar`), el que esté junto a la skill o el global.
// Con `opcional`, si falta devuelve null y explica en vez de cortar (abrir sigue sin la revisión automática).
export function cargarPlaywright(opcional, { callado } = {}) {
  const desde = [RAIZ, process.cwd(), CACHE, AQUI];
  for (const d of desde) { try { const pw = createRequire(path.join(d, "x.js"))("playwright"); ORIGEN = d; return pw; } catch {} }
  try {
    const g = path.dirname(execSync("npm root -g", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15000 }).trim());
    const pw = createRequire(path.join(g, "x.js"))("playwright"); ORIGEN = g; return pw;
  } catch {}
  if (!callado) console.error(FALTA);
  if (opcional) return null;
  process.exit(3);
}
export async function lanzar(pw, opcional) {
  try { return await pw.chromium.launch(); }
  catch (e) { console.error("No arrancó Chromium: " + String(e.message).split("\n")[0] + `\nCorré: node "${path.join(AQUI, "laminas.mjs")}" preparar`); if (opcional) return null; process.exit(3); }
}

// preparar: deja Playwright y Chromium listos en CACHE. Si ya anda, no hace nada.
export async function preparar() {
  let pw = cargarPlaywright(true, { callado: true });
  if (!pw) {
    fs.mkdirSync(CACHE, { recursive: true });
    if (!fs.existsSync(path.join(CACHE, "package.json"))) fs.writeFileSync(path.join(CACHE, "package.json"), '{ "private": true }\n');
    console.log(`Instalando Playwright en ${CACHE}…`);
    execSync("npm i playwright --no-audit --no-fund --loglevel=error", { cwd: CACHE, stdio: ["ignore", "ignore", "inherit"], timeout: 300000 });
    pw = createRequire(path.join(CACHE, "x.js"))("playwright"); ORIGEN = CACHE;
  }
  try { const b = await pw.chromium.launch(); await b.close(); console.log("Playwright y Chromium listos."); return; } catch {}
  // cli.js no está en los "exports" del paquete: se llega desde su package.json, que sí lo está.
  const cli = path.join(path.dirname(createRequire(path.join(ORIGEN, "x.js")).resolve("playwright/package.json")), "cli.js");
  console.log("Bajando Chromium…");
  // Sin la barra de progreso (decenas de renglones que nadie necesita leer); los errores sí salen. Sin la limpieza
  // de Playwright, que borra los navegadores de otras versiones y deja sin Chromium a otros proyectos del usuario.
  execSync(`"${process.execPath}" "${cli}" install chromium`, { stdio: ["ignore", "ignore", "inherit"], timeout: 600000,
    env: { ...process.env, PLAYWRIGHT_SKIP_BROWSER_GC: "1" } });
  const b = await pw.chromium.launch(); await b.close();
  console.log("Playwright y Chromium listos.");
}

export const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Corre dentro de la página: saca lo que tapa el diseño (cookies, «¿estás en Argentina?», descuentos, chats) para que
// la captura muestre el sitio. Solo saca diálogos, capas fijas con nombre de cartel, barras fijas pegadas abajo y
// velos fijos semitransparentes que cubren casi toda la pantalla; nunca algo fijo arriba (la barra del sitio).
export function sacarCarteles() {
  const vw = innerWidth, vh = innerHeight, sacados = [];
  const cartel = /cookie|consent|onetrust|didomi|klaviyo|popup|pop-up|modal|newsletter|overlay|backdrop|geo-?(modal|popup|redirect)|country-?(selector|modal|popup)|intercom|chat-?widget/i;
  const sacar = el => { sacados.push((el.id || el.tagName).slice(0, 30)); el.remove(); };
  // Lo escondido (sin tamaño, visibility: hidden u opacity 0, también por un padre) es parte de la página: un diálogo
  // que se abre con un clic. Los sistemas de diseño dejan la ventana cerrada en la página, fija e invisible
  // (Carbon: .cds--modal); si se saca, el clic de "clic" después no abre nada.
  const seVe = el => { const c = el.getBoundingClientRect(); return c.width > 0 && c.height > 0 && (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true); };
  for (const el of document.querySelectorAll("dialog[open], [aria-modal='true'], [role='dialog'], [role='alertdialog']")) if (seVe(el)) sacar(el);
  for (const el of [...document.querySelectorAll("body *")]) {
    if (!el.isConnected) continue;
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed" || !seVe(el)) continue;
    const r = el.getBoundingClientRect(), nombre = `${el.id} ${typeof el.className === "string" ? el.className : ""}`;
    const alfa = +(cs.backgroundColor.match(/rgba\([^)]*,\s*([\d.]+)\)/)?.[1] ?? 1);
    if (cartel.test(nombre) || (r.top > vh * 0.55 && r.height < vh * 0.45)
      || (r.width * r.height > vw * vh * 0.9 && alfa > 0 && alfa < 1)) sacar(el);
  }
  for (const el of [document.documentElement, document.body]) el.style.setProperty("overflow", "auto", "important");
  return sacados;
}

// Captura cada referencia de lamina.json ("referencias": [{ nombre, url, selector?, cuantas?, buscar?, clic?, capturar?, ancho?, alto? }]):
// con "clic" (texto o expresión regular del botón, { boton, despues } para el de una sección, o una lista de pasos)
// aprieta y captura lo que aparece ("capturar",
// un selector; por defecto diálogos, menús y popovers): para componentes que están detrás de un botón.
// con "selector", los primeros elementos que se ven (el componente, no la página); con "buscar" (expresión regular),
// lleva a la vista el primer botón o link cuyo nombre coincide (p. ej. "next|siguiente"); si no, la pantalla.
// Lo que ya está en el banco se copia de ahí y no se captura (`deNuevo` lo captura igual).
export async function investigar(l, solo, { deNuevo } = {}) {
  const pedidas = (l.referencias || []).filter(r => !solo.length || solo.includes(r.nombre));
  if (!pedidas.length) { console.error('No hay "referencias" en lamina.json (o ninguna con ese nombre). Formato: [{ "nombre": "swiper-flechas", "url": "https://…", "selector": ".swiper" }]'); process.exit(1); }
  const dir = path.join(dirDe(l.nombre), "referencias");
  fs.mkdirSync(dir, { recursive: true });
  const { traidas, faltan: refs, delSitio } = deNuevo ? { traidas: [], faltan: pedidas, delSitio: {} } : traer(l, pedidas);
  for (const t of traidas) console.log(`${t.nombre}: ${[t.video, ...t.capturas].filter(Boolean).join(", ")} (del banco, capturada el ${t.banco}; --de-nuevo la vuelve a capturar)\n    muestra: ${t.muestra}`);
  for (const [s, ns] of Object.entries(delSitio)) console.log(`De ${s} el banco ya tiene: ${ns.slice(0, 4).join(", ")}${ns.length > 4 ? ` y ${ns.length - 4} más (banco ${s})` : ""}`);
  if (!refs.length) {
    juntar(dir, traidas);
    console.log(`Todo salió del banco, sin capturar nada. Mirá cada captura en ${dir}`);
    return;
  }
  const b = await lanzar(cargarPlaywright());
  // De a 3 a la vez: cada sitio tarda 10–20 s en cargar y asentarse, y en fila seis referencias pasaban del minuto.
  const resultados = new Array(refs.length);
  let siguiente = 0;
  const trabajador = async () => { while (siguiente < refs.length) { const i = siguiente++; resultados[i] = await capturar(b, refs[i], dir); } };
  await Promise.all(Array.from({ length: Math.min(3, refs.length) }, trabajador));
  const anim = res => res.animaciones ? `${res.animaciones} (${res.cuantasAnimaciones} animaciones)` : null;
  for (const res of resultados) console.log(`${res.nombre}: ${res.error || [res.video, ...res.capturas, anim(res)].filter(Boolean).join(", ")}${res.aviso ? ` (${res.aviso})` : ""}${res.nota ? ` [${res.nota}]` : ""}`);
  return hoja(b, dir, [...traidas, ...resultados]);
}

// Corre dentro de la página cuando "buscar" o "selector" no encuentran nada: lo que sí hay, para afinar en un intento
// en vez de probar a ciegas. Botones y links a la vista (su texto) y las clases que se repiten en bloques grandes
// (suelen ser las tarjetas o los ítems de una lista).
function pistas() {
  const vis = el => { const c = el.getBoundingClientRect(); return c.width > 8 && c.height > 8; };
  const textos = [...new Set([...document.querySelectorAll("button, a, [role=button]")].filter(vis)
    .map(el => (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim()).filter(t => t && t.length <= 40))].slice(0, 15);
  const cuenta = {};
  for (const el of document.querySelectorAll("body *")) {
    const c = el.getBoundingClientRect();
    if (c.width < 200 || c.height < 80 || typeof el.className !== "string") continue;
    for (const k of el.className.split(/\s+/)) if (k && k.length < 40) cuenta[k] = (cuenta[k] || 0) + 1;
  }
  const clases = Object.entries(cuenta).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `.${k} (${n})`);
  return { textos, clases };
}

// Componentes que se abren con un clic: una referencia con uno de estos nombres y sin "clic" se captura cerrada.
const SE_ABRE = /modal|dialog|di[aá]logo|popover|dropdown|desplegable|\bmen[uú]\b|tooltip|drawer|toast|alert|sheet/i;
const ABIERTO = "[role=dialog], [role=alertdialog], dialog[open], [role=menu], [role=listbox], [popover]:popover-open";
// Un paso de "clic" es el texto del botón o { "boton": …, "despues": … }: el primer botón que coincide DESPUÉS del
// primer título (h1–h6) que coincide con "despues". Sirve en las páginas de ejemplos, donde cada sección repite el
// mismo botón («Open modal» en Default, Warning, Danger…) y el primero abre otra cosa.
const pasoClic = p => (p && typeof p === "object" ? { boton: String(p.boton), despues: p.despues && String(p.despues) } : { boton: String(p) });
const nombrePaso = p => { const { boton, despues } = pasoClic(p); return despues ? `${boton}» después de «${despues}` : boton; };
// El primer botón, link o ítem visible cuyo texto, aria-label o título coincide con el texto o la expresión regular.
async function buscarClic(pg, paso) {
  const ok = await pg.evaluate(({ boton, despues }) => {
    document.querySelectorAll("[data-ds-clic]").forEach(e => e.removeAttribute("data-ds-clic"));
    const regex = s => { try { return new RegExp(s, "i"); } catch { return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); } };
    const re = regex(boton);
    const vis = el => { const c = el.getBoundingClientRect(); return c.width > 8 && c.height > 8; };
    const t = el => [el.getAttribute("aria-label"), el.title, el.value, el.textContent].join(" ").replace(/\s+/g, " ").trim();
    let desde = null;
    if (despues) {
      const rt = regex(despues);
      desde = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading]")].find(h => rt.test(h.textContent.replace(/\s+/g, " ").trim()));
      if (!desde) return false;
    }
    const el = [...document.querySelectorAll("button, a, summary, [role=button], [role=menuitem], [role=tab], input[type=button], input[type=submit]")]
      .find(e => vis(e) && re.test(t(e)) && (!desde || desde.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING));
    if (el) { el.setAttribute("data-ds-clic", "1"); el.scrollIntoView({ block: "center" }); }
    return !!el;
  }, pasoClic(paso)).catch(() => false);
  return ok ? pg.locator("[data-ds-clic]").first() : null;
}

async function capturar(b, r, dir) {
  const nombre = slug(r.nombre || sitio(r.url)), res = { nombre, url: r.url, capturas: [] };
  // "grabar" (pasos sobre la página, en video) o "video" (una URL que la página publica): referencias que se mueven.
  if (pideMovimiento(r)) return referenciaEnMovimiento(b, r, dir, nombre, { UA, sacarCarteles, idioma: CONF.idioma });
  const ctx = await b.newContext({ viewport: { width: r.ancho || 1440, height: r.alto || 900 }, locale: CONF.idioma || undefined, userAgent: UA });
  const pg = await ctx.newPage();
  try {
    const resp = await pg.goto(r.url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await pg.waitForTimeout(r.espera ?? 3500);
    res.titulo = (await pg.title()).slice(0, 120);
    if (resp && resp.status() >= 400) res.aviso = `respondió ${resp.status()}: puede ser un bloqueo, mirá la captura`;
    // "carteles": false deja la página como viene (por si el cartel es justo lo que se estudia).
    if (r.carteles !== false) {
      for (const t of [/^(accept|allow|agree|ok|got it|aceptar|acepto|entendido)( all| todo| todas)?( cookies)?$/i, /accept all|aceptar todo/i, /no,? thanks|no,? gracias/i])
        await pg.getByRole("button", { name: t }).first().click({ timeout: 700 }).catch(() => {});
      await pg.keyboard.press("Escape").catch(() => {});
      await pg.waitForTimeout(400);
      const sacados = await pg.evaluate(sacarCarteles).catch(() => []);
      if (sacados.length) res.carteles = sacados.length;
    }
    if (r.buscar) {
      res.hallado = await pg.evaluate(src => {
        const re = new RegExp(src, "i");
        for (const el of document.querySelectorAll("button, a, [role=button]")) {
          const t = [el.getAttribute("aria-label"), el.title, el.textContent, typeof el.className === "string" ? el.className : ""].join(" ").trim();
          const c = el.getBoundingClientRect();
          if (re.test(t) && c.width > 8 && c.height > 8) { el.scrollIntoView({ block: "center" }); return t.replace(/\s+/g, " ").slice(0, 80); }
        }
        return null;
      }, r.buscar);
      if (!res.hallado) {
        const p = await pg.evaluate(pistas).catch(() => null);
        res.aviso = `no encontré nada que coincida con «${r.buscar}»` + (p?.textos.length ? `; botones y links a la vista: ${p.textos.map(t => `«${t}»`).join(", ")}` : "");
      }
      await pg.waitForTimeout(1500);
    }
    if (r.clic) {
      for (const paso of [].concat(r.clic)) {
        const bt = await buscarClic(pg, paso);
        if (!bt) {
          const p = await pg.evaluate(pistas).catch(() => null);
          res.aviso = `no encontré el botón «${nombrePaso(paso)}» para abrirlo` + (p?.textos.length ? `; botones y links a la vista: ${p.textos.map(t => `«${t}»`).join(", ")}` : "");
          break;
        }
        await bt.click({ timeout: 5000 }).catch(e => { res.aviso = `no pude apretar «${nombrePaso(paso)}»: ${String(e.message).split("\n")[0].slice(0, 100)}`; });
        if (res.aviso) break;
        await pg.waitForTimeout(700);
      }
      if (!res.aviso) {
        const sel = r.capturar || ABIERTO;
        const el = pg.locator(sel).filter({ visible: true }).first();
        try {
          await el.waitFor({ state: "visible", timeout: 5000 });
          await pg.waitForTimeout(600);
          await el.screenshot({ path: path.join(dir, `${nombre}-1.png`) }); res.capturas.push(`${nombre}-1.png`);
        } catch {
          const p = await pg.evaluate(pistas).catch(() => null);
          res.aviso = `apreté pero no apareció nada con «${sel}»: va la pantalla` + (p?.textos.length ? `; botones y links a la vista: ${p.textos.map(t => `«${t}»`).join(", ")}` : "");
        }
      }
    } else if (SE_ABRE.test(`${r.nombre || ""} ${r.url}`) && !r.buscar && !r.selector) {
      res.sinAbrir = true;
      res.aviso = 'parece un componente que se abre con un clic y se capturó sin abrirlo: sumá "clic" (el botón) y "capturar" (lo que aparece) en lamina.json';
    }
    if (r.selector && !res.capturas.length) {
      for (const el of await pg.locator(r.selector).all()) {
        if (res.capturas.length >= (r.cuantas || 1)) break;
        const c = await el.boundingBox().catch(() => null);
        if (!c || c.width < 200 || c.height < 80) continue;
        await el.scrollIntoViewIfNeeded().catch(() => {});
        await pg.waitForTimeout(500);
        const f = `${nombre}-${res.capturas.length + 1}.png`;
        try { await el.screenshot({ path: path.join(dir, f) }); res.capturas.push(f); } catch {}
      }
      if (!res.capturas.length) {
        const p = await pg.evaluate(pistas).catch(() => null);
        res.aviso = `ningún elemento visible con «${r.selector}»: va la pantalla` + (p?.clases.length ? `; clases que se repiten en bloques grandes: ${p.clases.join(", ")}` : "");
      }
    }
    if (!res.capturas.length) { await pg.screenshot({ path: path.join(dir, `${nombre}.png`) }); res.capturas.push(`${nombre}.png`); }
  } catch (e) {
    res.error = "no cargó: " + String(e.message).split("\n")[0].slice(0, 160);
  }
  await ctx.close();
  return res;
}

// resultado.json: lo de esta corrida más las anteriores que no se repitieron.
function juntar(dir, resultados) {
  const fRes = path.join(dir, "resultado.json");
  const previos = fs.existsSync(fRes) ? JSON.parse(fs.readFileSync(fRes, "utf8")).filter(x => !resultados.some(y => y.nombre === x.nombre)) : [];
  const todos = [...previos, ...resultados];
  fs.writeFileSync(fRes, JSON.stringify(todos, null, 2));
  return todos;
}

async function hoja(b, dir, resultados) {
  const todos = juntar(dir, resultados);
  const celdas = todos.flatMap(x => x.capturas.map(c => ({ archivo: path.join(dir, c), titulo: c.replace(/\.png$/, ""), detalle: sitio(x.url) + (x.video ? " · video" : ""), ancha: c === x.tira })));
  await armarHoja(b, path.join(dir, "hoja.png"), celdas);
  await b.close();
  console.log(path.join(dir, "hoja.png"));
  if (resultados.some(x => x.error || x.aviso)) console.log("Hay referencias que no se pudieron leer bien: avisale al usuario cuáles y por qué antes de seguir.");
}

// Una hoja: varias imágenes juntas, cada una con su nombre y un detalle, para mirarlas en una sola lectura en vez de
// una por una. La usan investigar (capturas con su sitio) y fotos (fotos con su título). Las que no existen se saltean.
export async function armarHoja(b, salida, celdas) {
  const hay = celdas.filter(x => fs.existsSync(x.archivo));
  if (!hay.length) return false;
  const tipo = f => /\.jpe?g$/i.test(f) ? "jpeg" : /\.webp$/i.test(f) ? "webp" : "png";
  const pg = await b.newPage({ viewport: { width: 1520, height: 900 } });
  await pg.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#fff;font:13px/1.3 system-ui,sans-serif;color:#222}
    .g{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0;display:grid;gap:6px;align-content:start}figure.ancha{grid-column:1/-1}
    .ancha img{max-height:none;object-fit:contain}img{width:100%;max-height:440px;object-fit:cover;object-position:top;border:1px solid #ddd;border-radius:6px}b{font-weight:600}span{color:#666}</style><div class="g">${hay.map(x =>
    `<figure${x.ancha ? ' class="ancha"' : ""}><figcaption><b>${esc(x.titulo)}</b> <span>${esc(x.detalle)}</span></figcaption><img src="data:image/${tipo(x.archivo)};base64,${fs.readFileSync(x.archivo).toString("base64")}"></figure>`).join("")}</div>`);
  await pg.screenshot({ path: salida, fullPage: true });
  await pg.close();
  return true;
}


// investigar: captura las referencias de una lámina con Playwright y arma referencias/hoja.png.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { CONF, RAIZ, slug, esc, dirDe } from "./config.mjs";
import { sitio } from "./control.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));

// Playwright: el del proyecto, el que esté junto a la skill o el instalado global (npm i -g playwright).
// Con `opcional`, si falta devuelve null y explica en vez de cortar (abrir sigue sin la revisión automática).
export function cargarPlaywright(opcional) {
  const desde = [RAIZ, process.cwd(), AQUI];
  try { desde.push(path.dirname(execSync("npm root -g", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15000 }).trim())); } catch {}
  for (const d of desde) { try { return createRequire(path.join(d, "x.js"))("playwright"); } catch {} }
  console.error("Falta Playwright. Instalalo una vez con:\n  npm i -g playwright\n  npx playwright install chromium");
  if (opcional) return null;
  process.exit(3);
}
export async function lanzar(pw, opcional) {
  try { return await pw.chromium.launch(); }
  catch (e) { console.error("No arrancó Chromium: " + String(e.message).split("\n")[0] + "\nProbá: npx playwright install chromium"); if (opcional) return null; process.exit(3); }
}

export const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Corre dentro de la página: saca lo que tapa el diseño (cookies, «¿estás en Argentina?», descuentos, chats) para que
// la captura muestre el sitio. Solo saca diálogos, capas fijas con nombre de cartel, barras fijas pegadas abajo y
// velos fijos semitransparentes que cubren casi toda la pantalla; nunca algo fijo arriba (la barra del sitio).
export function sacarCarteles() {
  const vw = innerWidth, vh = innerHeight, sacados = [];
  const cartel = /cookie|consent|onetrust|didomi|klaviyo|popup|pop-up|modal|newsletter|overlay|backdrop|geo-?(modal|popup|redirect)|country-?(selector|modal|popup)|intercom|chat-?widget/i;
  const sacar = el => { sacados.push((el.id || el.tagName).slice(0, 30)); el.remove(); };
  for (const el of document.querySelectorAll("dialog[open], [aria-modal='true'], [role='dialog'], [role='alertdialog']")) sacar(el);
  for (const el of [...document.querySelectorAll("body *")]) {
    if (!el.isConnected) continue;
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed") continue;
    const r = el.getBoundingClientRect(), nombre = `${el.id} ${typeof el.className === "string" ? el.className : ""}`;
    const alfa = +(cs.backgroundColor.match(/rgba\([^)]*,\s*([\d.]+)\)/)?.[1] ?? 1);
    if (cartel.test(nombre) || (r.top > vh * 0.55 && r.height < vh * 0.45)
      || (r.width * r.height > vw * vh * 0.9 && alfa > 0 && alfa < 1)) sacar(el);
  }
  for (const el of [document.documentElement, document.body]) el.style.setProperty("overflow", "auto", "important");
  return sacados;
}

// Captura cada referencia de lamina.json ("referencias": [{ nombre, url, selector?, cuantas?, buscar?, ancho?, alto? }]):
// con "selector", los primeros elementos que se ven (el componente, no la página); con "buscar" (expresión regular),
// lleva a la vista el primer botón o link cuyo nombre coincide (p. ej. "next|siguiente"); si no, la pantalla.
export async function investigar(l, solo) {
  const refs = (l.referencias || []).filter(r => !solo.length || solo.includes(r.nombre));
  if (!refs.length) { console.error('No hay "referencias" en lamina.json (o ninguna con ese nombre). Formato: [{ "nombre": "swiper-flechas", "url": "https://…", "selector": ".swiper" }]'); process.exit(1); }
  const dir = path.join(dirDe(l.nombre), "referencias");
  fs.mkdirSync(dir, { recursive: true });
  const b = await lanzar(cargarPlaywright());
  const resultados = [];
  for (const r of refs) {
    const nombre = slug(r.nombre || sitio(r.url)), res = { nombre, url: r.url, capturas: [] };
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
        if (!res.hallado) res.aviso = `no encontré nada que coincida con «${r.buscar}»`;
        await pg.waitForTimeout(1500);
      }
      if (r.selector) {
        for (const el of await pg.locator(r.selector).all()) {
          if (res.capturas.length >= (r.cuantas || 1)) break;
          const c = await el.boundingBox().catch(() => null);
          if (!c || c.width < 200 || c.height < 80) continue;
          await el.scrollIntoViewIfNeeded().catch(() => {});
          await pg.waitForTimeout(500);
          const f = `${nombre}-${res.capturas.length + 1}.png`;
          try { await el.screenshot({ path: path.join(dir, f) }); res.capturas.push(f); } catch {}
        }
        if (!res.capturas.length) res.aviso = `ningún elemento visible con «${r.selector}»: va la pantalla`;
      }
      if (!res.capturas.length) { await pg.screenshot({ path: path.join(dir, `${nombre}.png`) }); res.capturas.push(`${nombre}.png`); }
    } catch (e) {
      res.error = "no cargó: " + String(e.message).split("\n")[0].slice(0, 160);
    }
    await ctx.close();
    resultados.push(res);
    console.log(`${nombre}: ${res.error || res.capturas.join(", ")}${res.aviso ? ` (${res.aviso})` : ""}`);
  }
  // Las anteriores que no se repitieron se conservan en resultado.json.
  const fRes = path.join(dir, "resultado.json");
  const previos = fs.existsSync(fRes) ? JSON.parse(fs.readFileSync(fRes, "utf8")).filter(x => !resultados.some(y => y.nombre === x.nombre)) : [];
  const todos = [...previos, ...resultados];
  fs.writeFileSync(fRes, JSON.stringify(todos, null, 2));
  // La hoja: todas las capturas juntas, con su nombre y su sitio, para mirarlas de una vez.
  const celdas = todos.flatMap(x => x.capturas.map(c => ({ c, x }))).filter(({ c }) => fs.existsSync(path.join(dir, c)));
  if (celdas.length) {
    const pg = await b.newPage({ viewport: { width: 1520, height: 900 } });
    await pg.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#fff;font:13px/1.3 system-ui,sans-serif;color:#222}
      .g{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0;display:grid;gap:6px;align-content:start}
      img{width:100%;border:1px solid #ddd;border-radius:6px}b{font-weight:600}span{color:#666}</style><div class="g">${celdas.map(({ c, x }) =>
      `<figure><figcaption><b>${esc(c.replace(/\.png$/, ""))}</b> <span>${esc(sitio(x.url))}</span></figcaption><img src="data:image/png;base64,${fs.readFileSync(path.join(dir, c)).toString("base64")}"></figure>`).join("")}</div>`);
    await pg.screenshot({ path: path.join(dir, "hoja.png"), fullPage: true });
  }
  await b.close();
  console.log(path.join(dir, "hoja.png"));
  if (resultados.some(x => x.error || x.aviso)) console.log("Hay referencias que no se pudieron leer bien: avisale al usuario cuáles y por qué antes de seguir.");
}


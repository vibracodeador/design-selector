// Lo que se mueve: referencias en video (`grabar` y `video` en lamina.json) y la tira de cuadros de una opción con demo
// (`foto --cuadros`). Claude no abre un video: lo mira como una tira de cuadros en una sola imagen. ffmpeg es opcional
// (recorta y saca los cuadros de un video); sin él, `grabar` deja el video entero y avisa, y `foto --cuadros` anda igual.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { esc } from "./config.mjs";

export const MAX_SEG = 6; // lo que dura como mucho un video grabado

let FF; // undefined = sin mirar todavía
export const hayFfmpeg = () => {
  if (FF === undefined) { const r = spawnSync("ffmpeg", ["-version"], { encoding: "utf8", timeout: 10000 }); FF = !r.error && r.status === 0; }
  return FF;
};
const ffmpeg = args => spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { encoding: "utf8", timeout: 120000 });
const pares = n => Math.max(2, Math.round(n / 2) * 2);

// Duración (s) y medidas de un video, leídas del encabezado que imprime ffmpeg.
export function sobreVideo(archivo) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-i", archivo], { encoding: "utf8", timeout: 30000 });
  const t = String(r.stderr || "");
  const d = t.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/), m = t.match(/Video:.*?,\s*(\d{2,5})x(\d{2,5})/);
  return { segundos: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : null, ancho: m ? +m[1] : null, alto: m ? +m[2] : null };
}

const tipoImg = f => /\.jpe?g$/i.test(f) ? "jpeg" : "png";
// Una tira: los cuadros (archivo o Buffer, con su segundo) en una fila, cada uno con su tiempo. Con Playwright, sin ffmpeg.
export async function armarTira(b, salida, cuadros, { ancho = Math.min(2400, cuadros.length * 400) } = {}) {
  const pg = await b.newPage({ viewport: { width: ancho, height: 400 } });
  const src = c => `data:image/png;base64,${(Buffer.isBuffer(c.imagen) ? c.imagen : fs.readFileSync(c.imagen)).toString("base64")}`;
  await pg.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:8px;background:#fff;font:12px/1.2 system-ui,sans-serif;color:#222}
    .f{display:grid;grid-template-columns:repeat(${cuadros.length},1fr);gap:8px}figure{margin:0;display:grid;gap:4px;align-content:start;min-width:0}
    img{width:100%;display:block;border:1px solid #ccc;border-radius:4px}b{font-weight:600}</style><div class="f">${cuadros.map(c =>
    `<figure><img src="${src(c)}"><figcaption><b>${esc(c.titulo ?? (c.t / 1000).toFixed(1).replace(".", ",") + " s")}</b></figcaption></figure>`).join("")}</div>`);
  await pg.screenshot({ path: salida, fullPage: true });
  await pg.close();
}

// Los cuadros de un video, repartidos de punta a punta (el último, un poco antes del final), en una tira.
async function tiraDeVideo(b, video, salida, n = 6) {
  const { segundos } = sobreVideo(video);
  if (!segundos) return null;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ds-tira-"));
  try {
    const cuadros = [];
    for (let i = 0; i < n; i++) {
      const t = Math.max(0, (segundos - 0.12) * i / (n - 1)), f = path.join(tmp, `c${i}.png`);
      const r = ffmpeg(["-ss", t.toFixed(2), "-i", video, "-frames:v", "1", f]);
      if (r.status === 0 && fs.existsSync(f)) cuadros.push({ imagen: f, t: t * 1000 });
    }
    if (cuadros.length < 2) return null;
    await armarTira(b, salida, cuadros);
    return { segundos, cuadros: cuadros.length };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---------- "video": una URL que la página ya publica ----------
const EXT = { "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov", "image/gif": ".gif" };
async function bajarVideo(b, r, dir, nombre, UA) {
  const res = { nombre, url: r.url, capturas: [] };
  try {
    const resp = await fetch(r.video, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(45000), redirect: "follow" });
    if (resp.status >= 400) { res.aviso = `el video respondió ${resp.status}: puede ser un bloqueo o un link vencido; probá con "grabar" (graba la página)`; return res; }
    const tipo = (resp.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const ext = path.extname(new URL(resp.url).pathname).toLowerCase();
    const sirve = EXT[tipo] || ([".mp4", ".webm", ".mov", ".gif"].includes(ext) ? ext : null);
    if (!sirve) { res.aviso = `«video» no apunta a un video (${tipo || "sin tipo"}${ext ? `, ${ext}` : ""}): ¿es una lista .m3u8 o una página? Probá con "grabar"`; return res; }
    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length > 30 * 1024 * 1024) { res.aviso = `el video pesa ${Math.round(buf.length / 1048576)} MB (el tope son 30): probá con "grabar", que lo hace corto`; return res; }
    const f = nombre + sirve;
    fs.writeFileSync(path.join(dir, f), buf);
    res.video = f;
    await tiraYAvisos(b, res, dir, nombre);
  } catch (e) { res.error = "no se pudo bajar el video: " + String(e.message).split("\n")[0].slice(0, 160); }
  return res;
}

async function tiraYAvisos(b, res, dir, nombre) {
  if (!hayFfmpeg()) { res.aviso = (res.aviso ? res.aviso + "; " : "") + "sin ffmpeg no hay tira de cuadros ni recorte: Claude no puede mirar el video (instalá ffmpeg, o abrilo vos)"; return; }
  const t = await tiraDeVideo(b, path.join(dir, res.video), path.join(dir, `${nombre}-tira.png`));
  if (t) { res.capturas.push(`${nombre}-tira.png`); res.tira = `${nombre}-tira.png`; res.segundos = +t.segundos.toFixed(1); }
  else res.aviso = (res.aviso ? res.aviso + "; " : "") + "no pude sacar los cuadros del video (¿formato que ffmpeg no lee?)";
}

// ---------- "grabar": Playwright graba la página haciendo pasos ----------
// Cursor dibujado que sigue al mouse de Playwright (el video no muestra el del sistema).
function cursorEnVideo() {
  const poner = () => {
    if (document.getElementById("__ds-cursor")) return;
    const c = document.createElement("div");
    c.id = "__ds-cursor";
    c.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform-origin:0 0;transition:transform .1s;display:none";
    c.innerHTML = '<svg viewBox="0 0 16 22" width="16" height="22" style="display:block;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))"><path d="M1 1v17l4.5-4.2 3 6.7 3-1.4-3-6.6H15z" fill="#111" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    document.documentElement.append(c);
    let x = 0, y = 0, k = 1;
    const ver = () => { c.style.display = "block"; c.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
    addEventListener("mousemove", e => { x = e.clientX; y = e.clientY; ver(); }, true);
    addEventListener("mousedown", () => { k = .85; ver(); }, true);
    addEventListener("mouseup", () => { k = 1; ver(); }, true);
  };
  if (document.documentElement) poner(); else addEventListener("DOMContentLoaded", poner);
}

// Las animaciones CSS y Web Animations que corre la página (document.getAnimations(), mirado en cada cuadro): cuándo
// arranca cada una, su duración, demora, curva, keyframes y dónde está. Son los números reales para la demo, en vez de
// estimarlos a ojo desde la tira. Lo que se mueve con JS cuadro a cuadro (rAF, GSAP sin WAAPI) o en un canvas no
// aparece: para eso queda la tira.
function anotarAnimaciones() {
  const vistas = new Set(), lista = [];
  window.__dsAnimaciones = lista;
  const nombre = el => {
    if (!el || !el.tagName) return "?";
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    if (el.classList?.length) s += "." + [...el.classList].slice(0, 3).join(".");
    return s;
  };
  const corto = v => (typeof v === "string" && v.length > 100 ? v.slice(0, 100) + "…" : v);
  const mirar = () => {
    try {
      for (const a of document.getAnimations()) {
        const el = a.effect?.target, objetivo = el?.nodeType === 1 ? el : el?.element; // un pseudo-elemento trae .element
        if (objetivo?.id === "__ds-cursor" || lista.length >= 150) continue;
        const cual = a.animationName || a.transitionProperty || a.id || "waapi";
        const clave = [nombre(objetivo), a.effect?.pseudoElement || "", cual, a.startTime ?? a.currentTime].join("|");
        if (vistas.has(clave)) continue;
        vistas.add(clave);
        const tm = a.effect?.getComputedTiming?.() || {};
        let keyframes = [], curva = tm.easing;
        try {
          const kf = a.effect.getKeyframes();
          // En una animación CSS la curva (animation-timing-function) va en cada keyframe y la del efecto queda
          // en «linear»: se toma la del primero.
          if ((!curva || curva === "linear") && kf[0]?.easing) curva = kf[0].easing;
          keyframes = kf.slice(0, 6).map(k => Object.fromEntries(Object.entries(k)
            .filter(([p, v]) => p !== "composite" && p !== "computedOffset" && v != null && v !== "")
            .map(([p, v]) => [p, corto(v)])));
        } catch {}
        const r = objetivo?.getBoundingClientRect?.();
        lista.push({
          ms: Math.round(typeof a.startTime === "number" ? a.startTime : performance.now()), // desde que empezó a cargar la página
          tipo: a.animationName ? "css" : a.transitionProperty ? "transicion" : "waapi",
          nombre: cual, elemento: nombre(objetivo) + (a.effect?.pseudoElement || ""),
          texto: (objetivo?.innerText || "").trim().replace(/\s+/g, " ").slice(0, 40) || undefined,
          // Una animación atada al scroll mide en % (un CSSNumericValue, no un número): va como texto, «100%».
          duracion: typeof tm.duration === "number" ? tm.duration : String(tm.duration ?? ""),
          scroll: a.timeline && a.timeline !== document.timeline ? true : undefined,
          demora: typeof tm.delay === "number" ? tm.delay : String(tm.delay ?? ""), curva, repeticiones: tm.iterations, relleno: tm.fill,
          direccion: tm.direction, caja: r ? [r.x, r.y, r.width, r.height].map(Math.round) : undefined, keyframes,
        });
      }
    } catch {}
    if (performance.now() < 20000) requestAnimationFrame(mirar);
  };
  requestAnimationFrame(mirar);
}

// Guarda <nombre>-animaciones.json con el segundo de cada animación en el video, y avisa (en `nota`, no es un error) si
// hubo animaciones que terminaron antes de que arranque: la entrada de la página, que el video no muestra.
async function guardarAnimaciones(pg, res, dir, nombre, inicioVideo, desdeCarga) {
  const lista = await pg.evaluate(() => window.__dsAnimaciones || []).catch(() => null);
  if (!lista) return;
  for (const a of lista) a.segundo = +((a.ms - inicioVideo) / 1000).toFixed(2);
  const f = `${nombre}-animaciones.json`;
  fs.writeFileSync(path.join(dir, f), JSON.stringify({
    url: res.url, inicioVideoMs: inicioVideo,
    nota: "ms: desde que empezó a cargar la página; segundo: en el video (negativo = antes de que arranque). repeticiones null = sin fin; scroll = atada al scroll (duración en %). Solo CSS y Web Animations: lo que se mueve con JS cuadro a cuadro o en un canvas no está.",
    animaciones: lista,
  }, null, 1));
  res.animaciones = f;
  res.cuantasAnimaciones = lista.length;
  const fin = a => a.ms + (a.demora || 0) + (Number.isFinite(a.duracion * a.repeticiones) ? a.duracion * a.repeticiones : Infinity);
  const antes = lista.filter(a => fin(a) < inicioVideo).length;
  if (antes && !desdeCarga) res.nota = `${antes} animaciones terminaron antes de que arranque el video (la entrada de la página): para verlas, "desde": "carga"`;
  if (!lista.length) res.nota = "sin animaciones CSS ni Web Animations: si se mueve, es con JS o en un canvas; mirá la tira";
}

const centro = c => ({ x: c.x + c.width / 2, y: c.y + c.height / 2 });
const nombreDe = p => { const [k] = Object.keys(p); return `${k}: ${typeof p[k] === "object" ? JSON.stringify(p[k]) : p[k]}`; };

// Pasos: { esperar: ms } · { pasar: sel } · { clic: sel } · { arrastrar: { de: sel, a: sel } }. Un selector es CSS o de
// Playwright («text=Open modal», «role=button[name="Menu"]»).
async function correrPasos(pg, pasos, t0, res) {
  let pos = { x: 20, y: 20 };
  const quedan = () => MAX_SEG * 1000 - (Date.now() - t0);
  const ir = async (a, ms = 450) => {
    const n = Math.max(3, Math.round(ms / 20)), de = pos;
    for (let i = 1; i <= n; i++) {
      const u = i / n, f = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      await pg.mouse.move(de.x + (a.x - de.x) * f, de.y + (a.y - de.y) * f);
      await pg.waitForTimeout(ms / n);
    }
    pos = a;
  };
  const donde = async sel => {
    const el = pg.locator(String(sel)).filter({ visible: true }).first();
    await el.waitFor({ state: "visible", timeout: 3000 });
    await el.scrollIntoViewIfNeeded().catch(() => {});
    return centro(await el.boundingBox());
  };
  for (const p of pasos) {
    if (quedan() < 300) { res.aviso = `los pasos pasan de ${MAX_SEG} s: se cortó en «${nombreDe(p)}»`; break; }
    try {
      if ("esperar" in p) {
        const ms = Number(p.esperar) || 500;
        if (ms > quedan()) res.aviso = `los pasos pasan de ${MAX_SEG} s: «${nombreDe(p)}» se cortó a lo que quedaba`;
        await pg.waitForTimeout(Math.max(0, Math.min(ms, quedan())));
      }
      else if ("pasar" in p) { await ir(await donde(p.pasar)); await pg.waitForTimeout(Math.min(p.ms ?? 700, Math.max(0, quedan()))); }
      else if ("clic" in p) { await ir(await donde(p.clic), 400); await pg.waitForTimeout(100); await pg.mouse.down(); await pg.waitForTimeout(80); await pg.mouse.up(); await pg.waitForTimeout(350); }
      else if ("arrastrar" in p) {
        const a = await donde(p.arrastrar.de);
        await ir(a, 400); await pg.mouse.down(); await pg.waitForTimeout(150);
        const b = await donde(p.arrastrar.a);
        await ir(b, p.arrastrar.ms ?? 900); await pg.waitForTimeout(200); await pg.mouse.up(); await pg.waitForTimeout(400);
      } else { res.aviso = `paso desconocido ${JSON.stringify(p)}: los hay «esperar», «pasar», «clic» y «arrastrar»`; break; }
    } catch (e) {
      res.aviso = `no pude hacer «${nombreDe(p)}» (${String(e.message).split("\n")[0].slice(0, 90)}): ¿el selector existe y se ve?`;
      break;
    }
  }
}

async function grabarPagina(b, r, dir, nombre, { UA, sacarCarteles, idioma }) {
  const res = { nombre, url: r.url, capturas: [] };
  const viewport = { width: r.ancho || 1280, height: r.alto || 800 };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ds-video-"));
  const pasos = r.grabar === true ? [{ esperar: 3000 }] : [].concat(r.grabar);
  // "desde": "carga" graba desde que se pide la página, sin la espera: la entrada (lo que se anima al cargar) queda en
  // el video. Sin eso arranca después de la espera y de sacar los carteles, en los pasos.
  const desdeCarga = r.desde === "carga";
  const ctx = await b.newContext({ viewport, locale: idioma || undefined, userAgent: UA, recordVideo: { dir: tmp, size: viewport } });
  const tCrea = Date.now();
  const pg = await ctx.newPage();
  let caja = null, tPasos = 0, bruto = null, inicioVideo = 0;
  try {
    await ctx.addInitScript(cursorEnVideo);
    await ctx.addInitScript(anotarAnimaciones);
    const tCarga = Date.now();
    const resp = await pg.goto(r.url, { waitUntil: "domcontentloaded", timeout: 45000 });
    if (!desdeCarga) await pg.waitForTimeout(r.espera ?? 2500);
    res.titulo = (await pg.title()).slice(0, 120);
    if (resp && resp.status() >= 400) res.aviso = `respondió ${resp.status()}: puede ser un bloqueo, mirá el video`;
    if (r.carteles !== false) {
      await pg.keyboard.press("Escape").catch(() => {});
      await pg.evaluate(sacarCarteles).catch(() => {});
    }
    if (r.selector) {
      const el = pg.locator(r.selector).filter({ visible: true }).first();
      try {
        await el.waitFor({ state: "visible", timeout: 5000 });
        await el.scrollIntoViewIfNeeded().catch(() => {});
        await pg.waitForTimeout(300);
        const c = await el.boundingBox(), p = 8;
        const x = Math.max(0, c.x - p), y = Math.max(0, c.y - p);
        caja = { x, y, w: Math.min(viewport.width - x, c.width + 2 * p), h: Math.min(viewport.height - y, c.height + 2 * p) };
      } catch { res.aviso = `ningún elemento visible con «${r.selector}»: el video es de la pantalla entera`; }
    }
    // El video arranca 0,2 s antes de los pasos (o de la carga): el mismo corte, en el reloj de la página.
    tPasos = desdeCarga ? tCarga : Date.now();
    inicioVideo = desdeCarga ? -200 : await pg.evaluate(() => performance.now()).then(v => Math.round(v) - 200, () => 0);
    await correrPasos(pg, pasos, tPasos, res);
    await pg.waitForTimeout(400);
    await guardarAnimaciones(pg, res, dir, nombre, inicioVideo, desdeCarga);
  } catch (e) {
    res.error = "no cargó: " + String(e.message).split("\n")[0].slice(0, 160);
  }
  const dur = Math.min(MAX_SEG, (Date.now() - (tPasos || tCrea)) / 1000);
  const video = pg.video();
  await ctx.close();
  try { bruto = await video.path(); } catch {}
  try {
    if (res.error || !bruto || !fs.existsSync(bruto)) { res.error ||= "no se grabó el video"; return res; }
    const salida = path.join(dir, nombre + ".webm");
    if (!hayFfmpeg()) {
      fs.copyFileSync(bruto, salida);
      res.video = nombre + ".webm";
      res.aviso = (res.aviso ? res.aviso + "; " : "") + "sin ffmpeg el video queda entero (con la carga de la página), sin recortar y sin tira de cuadros: Claude no puede mirarlo (instalá ffmpeg)";
      return res;
    }
    const desde = Math.max(0, (tPasos || tCrea) - tCrea) / 1000 - 0.2;
    const vf = (caja ? [`crop=${pares(caja.w)}:${pares(caja.h)}:${Math.round(caja.x)}:${Math.round(caja.y)}`] : []).concat("scale=min(720\\,iw):-2").join(",");
    const f = ffmpeg(["-ss", Math.max(0, desde).toFixed(2), "-t", (dur + 0.2).toFixed(2), "-i", bruto, "-vf", vf, "-an", "-c:v", "libvpx", "-b:v", "1500k", "-crf", "10", "-r", "25", salida]);
    if (f.status !== 0) { res.error = "ffmpeg no pudo recortar el video: " + String(f.stderr).split("\n")[0].slice(0, 160); return res; }
    res.video = nombre + ".webm";
    await tiraYAvisos(b, res, dir, nombre);
    return res;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// La referencia en movimiento: "grabar" (pasos sobre la página) o "video" (URL que la página publica). null si no pide ninguno.
export function pideMovimiento(r) { return !!(r.grabar || r.video); }
export async function referenciaEnMovimiento(b, r, dir, nombre, deps) {
  return r.grabar ? grabarPagina(b, r, dir, nombre, deps) : bajarVideo(b, r, dir, nombre, deps.UA);
}

// ---------- foto --cuadros: la opción en el tiempo ----------
// Abre la opción, espera a que arranque su demo y saca `n` cuadros, uno cada `cada` ms, en una tira. Devuelve cómo quedó.
export async function cuadrosDeOpcion(b, url, salida, { ancho, alto = 900, n = 6, cada = 400 }) {
  const pg = await b.newPage({ viewport: { width: ancho, height: alto } });
  const out = { salida, tiene: false, estado: null, error: null, segundos: 0 };
  try {
    await pg.goto(url);
    await pg.evaluate(() => document.fonts.ready);
    // La demo marca el estado en <html data-demo>: esperando → corriendo. Sin marca, la opción no tiene demo.
    out.tiene = await pg.waitForFunction(() => document.documentElement.dataset.demo !== undefined, null, { timeout: 2500 }).then(() => true, () => false);
    if (out.tiene) await pg.waitForFunction(() => !["esperando"].includes(document.documentElement.dataset.demo), null, { timeout: 5000 }).catch(() => {});
    const t0 = Date.now(), cuadros = [];
    for (let i = 0; i < n; i++) {
      const falta = i * cada - (Date.now() - t0);
      if (falta > 0) await pg.waitForTimeout(falta);
      const alto2 = await pg.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
      const t = Date.now() - t0;
      cuadros.push({ imagen: await pg.screenshot({ clip: { x: 0, y: 0, width: ancho, height: Math.max(1, Math.min(alto, alto2)) } }), t });
    }
    out.estado = await pg.evaluate(() => document.documentElement.dataset.demo ?? null);
    out.error = await pg.evaluate(() => document.documentElement.dataset.demoError ?? null);
    out.segundos = (cuadros.at(-1).t) / 1000;
    await armarTira(b, salida, cuadros);
  } finally { await pg.close(); }
  return out;
}

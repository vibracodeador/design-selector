// Con algo marcado, «Iterar sobre lo marcado» se ve siempre sin hacer scroll (adentro de la ventana y sin nada encima),
// en las dos vistas y con marcas de una o de varias opciones. Y un servidor que quedó andando de una versión anterior
// (sirve la página vieja, sin el botón) lo reemplaza `abrir`.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { spawnSync, spawn, execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const EJ = fileURLToPath(new URL("../ejemplo", import.meta.url));
const esperar = ms => new Promise(r => setTimeout(r, ms));
const hola = async p => { try { return await (await fetch(`http://127.0.0.1:${p}/api/hola`)).json(); } catch { return null; } };
const limpiar = async d => { for (let i = 0; i < 40; i++) { try { fs.rmSync(d, { recursive: true, force: true }); return; } catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await esperar(250); } } };

async function servidor(puerto) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-iterar-"));
  fs.cpSync(EJ, raiz, { recursive: true });
  const env = { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(puerto) };
  const srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env, stdio: "ignore" });
  for (let i = 0; i < 150 && !(await hola(puerto)); i++) await esperar(200);
  assert.ok(await hola(puerto), "el servidor no arrancó");
  return { raiz, srv };
}

test("«Iterar sobre lo marcado» queda a la vista, adentro de la ventana y sin nada encima", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("no arrancó Chromium");
  const puerto = 5200 + Math.floor(Math.random() * 90);
  const { raiz, srv } = await servidor(puerto);
  try {
    for (const [ancho, alto] of [[1920, 1080], [1440, 900], [800, 600], [800, 480], [390, 800]]) {
      for (const comparar of [false, true]) for (const variasOpciones of [false, true]) {
        const pg = await b.newPage({ viewport: { width: ancho, height: alto } });
        const donde = `${ancho}x${alto}${comparar ? " comparar" : ""}${variasOpciones ? " varias opciones" : ""}`;
        await pg.goto(`http://127.0.0.1:${puerto}/l/precios`);
        await pg.locator("#panel .cambio").first().waitFor({ state: "attached" });
        if (comparar) await pg.click('[data-accion="comparar"]');
        // DIAGNÓSTICO (temporal): qué se mueve mientras se marca
        await pg.evaluate(() => { const t0 = performance.now(), log = window.__mov = [], ms = () => Math.round(performance.now() - t0);
          new MutationObserver(m => m.forEach(x => { const e = x.target; if (e.classList?.contains("carta") || e.classList?.contains("etq") || e.id === "escena") log.push([ms(), (e.className || e.id) + (e.dataset?.i ?? ""), x.attributeName, (e.getAttribute(x.attributeName) || "").slice(0, 90)]); }))
            .observe(document.getElementById("escena"), { subtree: true, attributes: true, attributeFilter: ["style", "class"] });
          addEventListener("resize", () => log.push([ms(), "resize", innerWidth + "x" + innerHeight]));
          addEventListener("scroll", () => log.push([ms(), "scroll", scrollY]), { passive: true }); });
        const marcar = async n => {
          const cs = pg.locator(".cambio label >> visible=true");
          for (let i = 0; i < n; i++) {
            await cs.nth(i).scrollIntoViewIfNeeded();
            try { await cs.nth(i).click({ timeout: 8000 }); } catch (e) {
              // Si algo la tapa, decir dónde quedó cada cosa (en otra compu cambian las fuentes y las alturas)
              const caja = el => { const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
              const info = await cs.nth(i).evaluate((l, f) => { const caja = eval(f), r = l.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                return { casilla: caja(l), encima: t && (t.className || t.tagName), scrollY, cartas: [...document.querySelectorAll(".carta")].map(c => [c.className, caja(c)]), etqs: [...document.querySelectorAll(".etq")].map(caja), zona: caja(document.getElementById("zona")) }; }, caja.toString());
              const mov = await pg.evaluate(() => window.__mov);
              const tapa = [...new Set(e.message.match(/<[^>]*> (from <[^>]*> )?(subtree )?intercepts/g) || [])].slice(0, 4);
              throw new Error(`${donde}: no se pudo marcar la casilla ${i}: ${JSON.stringify(info)}\nTAPA ${JSON.stringify(tapa)}\nMOV ${mov.length} ${JSON.stringify(mov.slice(0, 25))} ... ${JSON.stringify(mov.slice(-25))}\n${e.message.split("\n")[0]}`);
            }
          }
        };
        await marcar(3);
        await pg.locator(".cnota >> visible=true").first().fill("más chico");
        if (variasOpciones) {
          if (comparar) { const extra = pg.locator('.cambio:not(:has(input:checked)) label >> visible=true'); await extra.last().scrollIntoViewIfNeeded(); await extra.last().click(); }
          else { await pg.keyboard.press("ArrowRight"); await pg.locator(".cambio label >> visible=true").first().click(); }
        }
        const boton = pg.locator('[data-iterar="marcado"]');
        assert.equal(await boton.count(), 1, `${donde}: no existe el botón`);
        // Sin hacer scroll: se mide donde está ahora.
        const r = await boton.evaluate(e => {
          const c = e.getBoundingClientRect(), t = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2);
          return { x: c.x, y: c.y, w: c.width, h: c.height, tapado: !(t === e || e.contains(t)), iw: innerWidth, ih: innerHeight };
        });
        assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= r.iw && r.y + r.h <= r.ih, `${donde}: fuera de la ventana ${JSON.stringify(r)}`);
        assert.equal(r.tapado, false, `${donde}: hay algo encima`);
        assert.ok(await boton.isVisible());
        await pg.close();
      }
    }
  } finally { srv.kill(); await b.close(); await limpiar(raiz); }
});

test("abrir reemplaza un servidor que quedó andando de una versión anterior", async () => {
  const puerto = 5300 + Math.floor(Math.random() * 90);
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-vieja-"));
  fs.cpSync(EJ, raiz, { recursive: true });
  const carpeta = path.resolve(raiz, "laminas");
  // Un servidor «viejo»: dice ser de la 0.6.4 y se apaga con /api/parar, como el real.
  const viejo = http.createServer((req, res) => {
    if (req.url === "/api/hola") { res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ app: "design-selector", carpeta })); }
    if (req.url === "/api/parar") { res.end("chau"); return setTimeout(() => viejo.close() && viejo.closeAllConnections(), 50); }
    res.writeHead(404); res.end();
  });
  await new Promise(r => viejo.listen(puerto, "127.0.0.1", r));
  try {
    // Asincrónico: el servidor viejo vive en este proceso y tiene que poder contestar mientras `abrir` corre.
    const r = await new Promise(res => execFile(process.execPath, [S, "abrir", "--sin-navegador"], { cwd: raiz, timeout: 60000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(puerto) } }, (e, stdout, stderr) => res({ status: e ? (e.code ?? 1) : 0, stdout, stderr })));
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const h = await hola(puerto);
    assert.ok(h?.version && h.version !== "0", "el servidor nuevo informa su versión");
    const v = JSON.parse(fs.readFileSync(fileURLToPath(new URL("../.claude-plugin/plugin.json", import.meta.url)), "utf8")).version;
    assert.equal(h.version, v);
  } finally {
    spawnSync(process.execPath, [S, "parar"], { cwd: raiz, timeout: 60000, env: { ...process.env, LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(puerto) } });
    viejo.close(); await esperar(500); await limpiar(raiz);
  }
});

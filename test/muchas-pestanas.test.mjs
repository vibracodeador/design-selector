// Con muchas láminas abiertas, elegir tiene que andar. (24/12: cada pestaña dejaba una conexión abierta y el navegador deja
// 6 por servidor entre todas; con 6 tandas abiertas el clic en «Elegir» quedaba trabado sin avisar nada.)
// Chromium sin ventana dice que todas las pestañas se ven: acá `esconder` hace de cuenta que se pasó a otra.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import net from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const EJ = fileURLToPath(new URL("../ejemplo", import.meta.url));
const esperar = ms => new Promise(r => setTimeout(r, ms));
const hola = async p => { try { return await (await fetch(`http://127.0.0.1:${p}/api/hola`)).json(); } catch { return null; } };
const limpiar = async d => { for (let i = 0; i < 40; i++) { try { fs.rmSync(d, { recursive: true, force: true }); return; } catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await esperar(100); } } };
// Un puerto libre que da el sistema: sorteado en 5500-5589 podía tocarle el servidor de otra prueba, sin esta lámina
const libre = () => new Promise((ok, mal) => { const s = net.createServer().once("error", mal); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const esconder = (pg, si) => pg.evaluate(v => { window.__oculta = v; document.dispatchEvent(new Event("visibilitychange")); }, si);

test("con ocho pestañas abiertas se puede elegir, y la que vuelve ve lo que cambió mientras tanto", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("no arrancó Chromium");
  const puerto = await libre();
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-pestanas-"));
  fs.cpSync(EJ, raiz, { recursive: true });
  const env = { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(puerto) };
  const srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env, stdio: "ignore" });
  try {
    for (let i = 0; i < 150 && !(await hola(puerto)); i++) await esperar(200);
    assert.ok(await hola(puerto), "el servidor no arrancó");
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await c.addInitScript(() => Object.defineProperty(document, "hidden", { get: () => !!window.__oculta }));
    const abrir = async () => { const pg = await c.newPage(); await pg.goto(`http://127.0.0.1:${puerto}/l/precios`, { timeout: 8000 }); await pg.locator("#nota").waitFor(); await esperar(300); return pg; };
    const primera = await abrir();
    await esconder(primera, true);
    for (let i = 0; i < 6; i++) await esconder(await abrir(), true);
    // La primera vuelve sin que nada haya cambiado: no se recarga
    await primera.evaluate(() => { window.__misma = true; });
    await esconder(primera, false); await esperar(700);
    assert.equal(await primera.evaluate(() => window.__misma), true, "se recargó sin que cambiara nada");
    // Cambia la lámina mientras está escondida: al volver, se recarga sola
    await esconder(primera, true);
    fs.appendFileSync(path.join(raiz, "laminas", "precios", "estilo.css"), "\n/* otra vuelta */\n");
    await esperar(800);
    await Promise.all([primera.waitForEvent("load", { timeout: 8000 }), esconder(primera, false)]);
    // Escondida, avisa cada 5 minutos que sigue abierta (si no, el servidor se apagaría y al volver no se podría elegir)
    const dormida = await c.newPage();
    await dormida.clock.install();
    await dormida.goto(`http://127.0.0.1:${puerto}/l/precios`, { timeout: 8000 });
    await dormida.locator("#nota").waitFor();
    await esconder(dormida, true);
    await Promise.all([dormida.waitForRequest(/\/api\/vivo$/, { timeout: 8000 }), dormida.clock.runFor(301000)]);
    const octava = await abrir();
    await octava.locator('#elegir-barra [data-elegir]:not([data-elegir="marcado"]):not([data-elegir=""])').first().click();
    const f = path.join(raiz, "laminas", "precios", "eleccion.json");
    for (let i = 0; i < 40 && !fs.existsSync(f); i++) await esperar(100);
    assert.ok(fs.existsSync(f), "el clic en Elegir no guardó nada");
  } finally {
    await b.close(); srv.kill(); await limpiar(raiz);
  }
});

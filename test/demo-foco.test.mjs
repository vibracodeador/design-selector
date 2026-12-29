import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// La demo no le corta la escritura a quien mira: ni en la nota de la página de afuera ni en un campo de la opción.
const DEMO_JS = fs.readFileSync(fileURLToPath(new URL("../skills/design-selector/base/demo.js", import.meta.url)), "utf8");
const OPCION = `<!doctype html><html lang="es"><body style="margin:0"><div id="papel"></div><script>
const pintar = () => { document.getElementById("papel").innerHTML = '<input id="motivo" style="width:300px;height:40px"><button id="otro">Otro</button>'; };
pintar();
window.vueltas = 0;
</script><script src="/demo.js"></script><script>
demo(async ({ clic, escribir, pausa }) => {
  await clic("#motivo", 60); document.getElementById("motivo").focus(); await escribir("hola", 20); window.vueltas++; await pausa(150);
}, { espera: 100, entre: 100, reiniciar: pintar });
</script></body></html>`;
const AFUERA = `<!doctype html><html lang="es"><body style="margin:0"><textarea id="nota" style="width:300px;height:60px"></textarea><iframe id="f" src="/opcion.html" style="display:block;border:0;width:600px;height:200px"></iframe></body></html>`;

async function abrir(t) {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { t.skip("falta Playwright"); return null; }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) { t.skip("no arrancó Chromium"); return null; }
  t.after(() => b.close());
  const ctx = await b.newContext({ viewport: { width: 700, height: 400 } });
  await ctx.route("http://demo.test/**", r => {
    const p = new URL(r.request().url()).pathname;
    return p === "/demo.js" ? r.fulfill({ contentType: "text/javascript", body: DEMO_JS }) : r.fulfill({ contentType: "text/html", body: p === "/opcion.html" ? OPCION : AFUERA });
  });
  const pg = await ctx.newPage();
  await pg.goto("http://demo.test/");
  const opcion = pg.frames().find(f => f.url().endsWith("/opcion.html"));
  await opcion.waitForFunction(() => window.vueltas >= 1, null, { timeout: 5000 });
  return { pg, opcion };
}

test("demo: mientras se escribe la nota de afuera, la demo espera y no se lleva el cursor", async t => {
  const a = await abrir(t);
  if (!a) return;
  const nota = "así pero con el interruptor más cerca del nombre";
  await a.pg.click("#nota");
  await a.pg.keyboard.type(nota, { delay: 25 });
  assert.equal(await a.pg.inputValue("#nota"), nota);
  assert.equal(await a.pg.evaluate(() => document.activeElement.id), "nota");
  // Al salir de la nota, la demo sigue
  const antes = await a.opcion.evaluate(() => window.vueltas);
  await a.pg.evaluate(() => document.activeElement.blur());
  await a.opcion.waitForFunction(n => window.vueltas > n, antes, { timeout: 5000 });
});

test("demo: el primer clic en un campo de la opción deja escribir ahí, sin redibujarla debajo", async t => {
  const a = await abrir(t);
  if (!a) return;
  await a.pg.mouse.click(100, 60 + 30);
  await a.pg.keyboard.press("ControlOrMeta+A");
  await a.pg.keyboard.type("Se cortó la luz", { delay: 25 });
  assert.equal(await a.opcion.inputValue("#motivo"), "Se cortó la luz");
  assert.equal(await a.opcion.evaluate(() => document.documentElement.dataset.demo), "parada");
});

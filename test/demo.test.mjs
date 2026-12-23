// La demo en bucle de una opción que se mueve (base/demo.js): manda eventos de puntero reales, anda con la opción
// achicada, arranca sola después de la espera, se frena para siempre cuando toca el usuario sin dejar nada colgado, y con
// movimiento reducido no arranca sola (un botón «Ver» la corre una vez).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const DEMO_JS = fs.readFileSync(fileURLToPath(new URL("../skills/design-selector/base/demo.js", import.meta.url)), "utf8");
const esperar = ms => new Promise(r => setTimeout(r, ms));

// Una página con: un botón dentro de algo achicado a la mitad (transform), una caja que se arrastra con pointer events y
// setPointerCapture, y un registro de lo que llega. `demoSrc` es el cuerpo de la demo.
const pagina = (demoSrc, opciones = "{ espera: 300, entre: 400 }") => `<!doctype html><html lang="es"><body style="margin:0">
<div style="transform:scale(.5);transform-origin:0 0;width:800px;height:400px;position:relative">
  <button id="b" style="position:absolute;left:100px;top:100px;width:200px;height:80px">Botón</button>
  <div id="caja" style="position:absolute;left:100px;top:250px;width:100px;height:60px;background:#468;touch-action:none"></div>
  <div id="meta" style="position:absolute;left:500px;top:250px;width:200px;height:100px;background:#cdd"></div>
</div>
<style>#b:hover,#b[data-demo-hover]{background:#fc0}</style>
<script>
window.log = []; window.clics = 0;
// Cada estado de la demo con su hora y los clics que había, y la hora del load (desde ahí cuenta la espera): la prueba
// lee la historia después, sin depender de cuánto tarda en mirar (goto vuelve con el mismo load, y en CI tarda).
window.estados = [];
addEventListener("load", () => { window.cargada = performance.now(); });
new MutationObserver(() => window.estados.push({ e: document.documentElement.dataset.demo, t: performance.now(), clics: window.clics }))
  .observe(document.documentElement, { attributes: true, attributeFilter: ["data-demo"] });
const reg = (t, e) => window.log.push({ t, trusted: e.isTrusted, tipo: e.pointerType, x: e.clientX, y: e.clientY, id: e.target.id });
for (const t of ["pointerdown", "pointerup", "pointercancel"]) addEventListener(t, e => reg(t, e), true);
// Lo que la prueba mira se anota en el momento: 60 ms después del clic o de soltar, la demo termina la vuelta, saca el
// cursor y reinicia la caja, y la prueba lee más tarde (en CI, más de 60 ms después).
document.getElementById("b").addEventListener("click", () => { window.clics++; window.cursorAlClic ??= !!document.querySelector("[data-demo-ui]"); });
const caja = document.getElementById("caja");
caja.addEventListener("pointerdown", e => { caja.setPointerCapture(e.pointerId); caja.dataset.agarrada = "1"; caja.dataset.x0 = e.clientX; });
caja.addEventListener("pointermove", e => { if (caja.dataset.agarrada) caja.style.transform = "translateX(" + (e.clientX - caja.dataset.x0) / .5 + "px)"; });
caja.addEventListener("pointerup", () => { delete caja.dataset.agarrada; caja.dataset.suelta = "1"; caja.dataset.alSoltar = caja.style.transform; });
</script>
<script src="/demo.js"></script>
<script>demo(${demoSrc}, ${opciones});</script></body></html>`;

async function abrir(t, body, { reducido = false, query = "", demoSrc, opciones } = {}) {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { t.skip("falta Playwright"); return null; }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) { t.skip("no arrancó Chromium"); return null; }
  t.after(() => b.close());
  const ctx = await b.newContext({ viewport: { width: 900, height: 500 }, reducedMotion: reducido ? "reduce" : "no-preference" });
  await ctx.route("http://demo.test/**", r => {
    const u = new URL(r.request().url());
    return u.pathname === "/demo.js" ? r.fulfill({ contentType: "text/javascript", body: DEMO_JS }) : r.fulfill({ contentType: "text/html", body: pagina(demoSrc, opciones) });
  });
  const pg = await ctx.newPage();
  await pg.goto("http://demo.test/p.html" + query);
  return pg;
}
const estado = pg => pg.evaluate(() => document.documentElement.dataset.demo);

test("demo: arranca sola después de la espera, con eventos de puntero reales y bien ubicados aunque la opción esté achicada", async t => {
  const pg = await abrir(t, null, { demoSrc: `async ({ clic }) => { await clic("#b", 250); }` });
  if (!pg) return;
  await pg.waitForFunction(() => window.clics >= 1, null, { timeout: 5000 });
  assert.equal(await estado(pg), "corriendo");
  const { estados, cargada } = await pg.evaluate(() => ({ estados: window.estados, cargada: window.cargada }));
  assert.deepEqual(estados.map(s => s.e), ["esperando", "corriendo"], "antes de arrancar queda el cuadro quieto");
  const [esperando, corriendo] = estados;
  assert.equal(corriendo.clics, 0, "nada se movió mientras esperaba");
  assert.ok(esperando.t <= cargada, "queda esperando desde antes del load");
  // La espera de esta página es 300 ms contados desde el load (1 ms de margen por el redondeo de performance.now).
  assert.ok(corriendo.t - cargada >= 299, `arrancó ${Math.round(corriendo.t - cargada)} ms después del load, antes de la espera`);
  const r = await pg.evaluate(() => { const c = document.getElementById("b").getBoundingClientRect(); return { cx: c.left + c.width / 2, cy: c.top + c.height / 2, log: window.log }; });
  const down = r.log.find(e => e.t === "pointerdown");
  assert.ok(down, "mandó pointerdown");
  assert.equal(down.trusted, false, "es un evento sintético, el mismo que recibe el código de la opción");
  assert.equal(down.tipo, "mouse");
  assert.equal(down.id, "b", "al elemento que está bajo el punto");
  assert.ok(Math.abs(down.x - r.cx) < 2 && Math.abs(down.y - r.cy) < 2, `en el centro del botón achicado (${down.x},${down.y} vs ${r.cx},${r.cy})`);
  assert.equal(await pg.evaluate(() => window.cursorAlClic), true, "se ve el cursor");
});

test("demo: arrastra con setPointerCapture, repite en bucle y el usuario la frena para siempre sin dejar nada colgado", async t => {
  const pg = await abrir(t, null, { demoSrc: `async ({ cursor, ir, apretar, soltar, pausa }) => { cursor("#caja"); await ir("#caja", 100); await apretar(); await ir("#meta", 700); window.vuelta = (window.vuelta || 0) + 1; await pausa(window.vuelta > 1 ? 5000 : 150); await soltar(); }`, opciones: `{ espera: 200, entre: 300, reiniciar: () => { const c = document.getElementById("caja"); c.style.transform = ""; delete c.dataset.agarrada; } }` });
  if (!pg) return;
  await pg.waitForFunction(() => document.getElementById("caja").dataset.suelta === "1", null, { timeout: 6000 });
  const alSoltar = await pg.evaluate(() => document.getElementById("caja").dataset.alSoltar);
  assert.ok(parseFloat(alSoltar.replace(/[^\d.-]/g, "")) > 100, `la caja siguió al cursor (captura simulada): «${alSoltar}» al soltar`);
  // En el segundo bucle, la agarra (y la sostiene 5 s, para que el toque llegue aunque la prueba vaya lenta) y a mitad
  // del arrastre toca el usuario de verdad.
  await pg.evaluate(() => { document.getElementById("caja").dataset.suelta = ""; });
  await pg.waitForFunction(() => document.getElementById("caja").dataset.agarrada === "1", null, { timeout: 6000 });
  await pg.mouse.move(850, 480);
  await pg.mouse.down();
  await esperar(100);
  assert.equal(await estado(pg), "parada");
  const log = await pg.evaluate(() => window.log.map(e => e.t + (e.trusted ? "*" : "")));
  assert.ok(log.includes("pointercancel"), "lo que llevaba apretado se cancela, no queda a medias: " + log.join(","));
  assert.equal(await pg.evaluate(() => document.querySelector("[data-demo-ui]")), null, "el cursor desaparece");
  assert.equal(await pg.evaluate(() => document.getElementById("caja").dataset.agarrada ?? null), null, "reiniciar dejó la caja como al principio");
  await pg.mouse.up();
  await esperar(1200);
  const sinteticos = () => pg.evaluate(() => window.log.filter(e => !e.trusted && e.t === "pointerdown").length);
  const despues = await sinteticos();
  await esperar(1500);
  assert.equal(await sinteticos(), despues, "no vuelve a arrancar");
});

test("demo: el hover se simula con data-demo-hover y las teclas llegan al elemento con foco", async t => {
  const pg = await abrir(t, null, { demoSrc: `async ({ ir, pausa, tecla }) => { await ir("#b", 200); window.hoverVisto = document.getElementById("b").hasAttribute("data-demo-hover"); document.getElementById("b").focus(); await tecla("Enter"); await pausa(5000); }` });
  if (!pg) return;
  await pg.waitForFunction(() => window.clics >= 1, null, { timeout: 5000 });
  assert.equal(await pg.evaluate(() => window.hoverVisto), true);
  assert.equal(await pg.evaluate(() => getComputedStyle(document.getElementById("b")).backgroundColor), "rgb(255, 204, 0)");
});

test("demo: con ?quieto=1 no arranca (es lo que usa foto)", async t => {
  const pg = await abrir(t, null, { query: "?quieto=1", demoSrc: `async ({ clic }) => { await clic("#b", 100); }`, opciones: `{ espera: 100 }` });
  if (!pg) return;
  await esperar(900);
  assert.equal(await estado(pg), "quieta");
  assert.equal(await pg.evaluate(() => window.clics), 0);
});

test("demo: con movimiento reducido no arranca sola; el botón «Ver» la corre una vez", async t => {
  const pg = await abrir(t, null, { reducido: true, demoSrc: `async ({ clic }) => { await clic("#b", 200); }`, opciones: `{ espera: 100, entre: 100 }` });
  if (!pg) return;
  await esperar(1000);
  assert.equal(await pg.evaluate(() => window.clics), 0, "no arrancó sola");
  assert.equal(await estado(pg), "manual");
  await pg.getByRole("button", { name: "Ver" }).click();
  await pg.waitForFunction(() => window.clics >= 1, null, { timeout: 5000 });
  await esperar(900);
  assert.equal(await pg.evaluate(() => window.clics), 1, "una sola vez, sin bucle");
  assert.equal(await pg.evaluate(() => document.querySelector("#__x, [data-demo-ui]:not(button)")), null, "el cursor se fue");
});

test("demo: si el selector no existe, lo dice en vez de repetir el error", async t => {
  const pg = await abrir(t, null, { demoSrc: `async ({ ir }) => { await ir("#no-existe", 100); }`, opciones: `{ espera: 100 }` });
  if (!pg) return;
  await pg.waitForFunction(() => document.documentElement.dataset.demo === "error", null, { timeout: 4000 });
  assert.match(await pg.evaluate(() => document.documentElement.dataset.demoError), /#no-existe/);
});

test("demo: prender() y apagar() muestran el hover en el lugar, sin cursor dibujado", async t => {
  const pg = await abrir(t, null, { demoSrc: `async ({ prender, apagar, pausa }) => {
    const b = document.getElementById("b");
    prender("#b"); window.prendido = [b.hasAttribute("data-demo-hover"), !!document.querySelector("[data-demo-ui]")];
    await pausa(100); apagar(); window.apagado = !b.hasAttribute("data-demo-hover"); await pausa(5000); }` });
  if (!pg) return;
  await pg.waitForFunction(() => window.apagado !== undefined);
  assert.deepEqual(await pg.evaluate(() => window.prendido), [true, false], "prendido y sin cursor");
  assert.equal(await pg.evaluate(() => window.apagado), true);
});

// Elegir una opción con una nota escrita: la nota queda en eleccion.json y la página no dice «el servidor no responde».
// (09/12: la página de una lámina sola llamaba a `cambiosSrv.close()`, que solo existe en la de la sesión; el error saltaba
// después de guardar y de borrar las notas, el catch avisaba «el servidor no responde» y el segundo clic guardaba sin la nota.)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const EJ = fileURLToPath(new URL("../ejemplo", import.meta.url));
const esperar = ms => new Promise(r => setTimeout(r, ms));
const hola = async p => { try { return await (await fetch(`http://127.0.0.1:${p}/api/hola`)).json(); } catch { return null; } };
const limpiar = async d => { for (let i = 0; i < 40; i++) { try { fs.rmSync(d, { recursive: true, force: true }); return; } catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await esperar(250); } } };

test("elegir con una nota la guarda y la página no avisa un error falso", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("no arrancó Chromium");
  const puerto = 5400 + Math.floor(Math.random() * 90);
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-nota-"));
  fs.cpSync(EJ, raiz, { recursive: true });
  const env = { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(puerto) };
  const srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env, stdio: "ignore" });
  try {
    for (let i = 0; i < 150 && !(await hola(puerto)); i++) await esperar(200);
    assert.ok(await hola(puerto), "el servidor no arrancó");
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const errores = [];
    pg.on("pageerror", e => errores.push(e.message));
    await pg.goto(`http://127.0.0.1:${puerto}/l/precios`);
    await pg.locator("#nota").waitFor();
    await pg.locator("#nota").fill("el ícono va a la izquierda");
    const boton = pg.locator('#elegir-barra [data-elegir]:not([data-elegir="marcado"]):not([data-elegir=""])').first();
    const id = await boton.getAttribute("data-elegir");
    await boton.click();
    await pg.waitForFunction(() => !!document.querySelector("main.fin") || /no se pudo/i.test(document.getElementById("aviso")?.textContent || ""), null, { timeout: 10000 });
    const aviso = await pg.evaluate(() => document.getElementById("aviso")?.textContent || "");
    assert.doesNotMatch(aviso, /no se pudo/i, "avisó que no se pudo guardar");
    assert.deepEqual(errores, [], "la página tiró un error");
    const e = JSON.parse(fs.readFileSync(path.join(raiz, "laminas", "precios", "eleccion.json"), "utf8"));
    assert.equal(e.opcion, id);
    assert.equal(e.nota, "el ícono va a la izquierda");
    await pg.close();
  } finally { srv.kill(); await b.close(); await limpiar(raiz); }
});

// Una nota sin elegir no es una elección (08 y 17/12: «solo era la nota, nada me convence» quedó guardado como «eligió B1»).
test("mandar solo la nota no elige: soloNotas, opcion null, y leer dice NO ELIGIÓ", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("no arrancó Chromium");
  const puerto = 5500 + Math.floor(Math.random() * 90);
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-solonota-"));
  fs.cpSync(EJ, raiz, { recursive: true });
  const env = { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(puerto) };
  const srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env, stdio: "ignore" });
  try {
    for (let i = 0; i < 150 && !(await hola(puerto)); i++) await esperar(200);
    assert.ok(await hola(puerto), "el servidor no arrancó");
    const ruta = path.join(raiz, "laminas", "precios", "eleccion.json");
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await pg.goto(`http://127.0.0.1:${puerto}/l/precios`);
    await pg.locator("#nota").waitFor();
    assert.equal(await pg.locator('#elegir-barra [data-elegir="notas"]').count(), 0, "sin nota no hay botón de solo notas");
    await pg.locator("#nota").fill("se ve todo chiquito");
    await pg.locator("#nota").press("Enter");
    await esperar(400);
    assert.ok(!fs.existsSync(ruta), "Enter en la nota no puede elegir");
    await pg.locator('#elegir-barra [data-elegir="notas"]').click();
    await pg.waitForFunction(() => !!document.querySelector("main.fin"), null, { timeout: 10000 }).catch(() => {});
    const e = JSON.parse(fs.readFileSync(ruta, "utf8"));
    assert.equal(e.opcion, null);
    assert.equal(e.soloNotas, true);
    assert.ok(Object.values(e.notas).includes("se ve todo chiquito"));
    const leer = await new Promise(r => { let o = ""; const p = spawn(process.execPath, [S, "leer", "precios"], { cwd: raiz, env }); p.stdout.on("data", d => { o += d; }); p.on("close", () => r(o)); });
    assert.match(leer, /NO ELIGIÓ ninguna: solo notas — .*se ve todo chiquito/);
    assert.doesNotMatch(leer, /eligió/);
    await pg.close();
  } finally { srv.kill(); await b.close(); await limpiar(raiz); }
});

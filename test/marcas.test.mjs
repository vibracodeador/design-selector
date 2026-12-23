// Cada renglón de «cambios» se puede señalar: sin "marca", o con un selector que no muestra nada, `abrir` no abre y `foto`
// avisa. En la página, el resaltado sale con el mouse, el foco o un clic o toque (que lo deja fijo).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 5520 + Math.floor(Math.random() * 70);
let raiz, pw, navegador;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 60000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(PUERTO) } });
const esperar = ms => new Promise(r => setTimeout(r, ms));

// Fondo oscuro, una parte arriba, otra lejos (hay que bajar para verla) y una escondida
const HTML = `<main style="background:#0b0d12;color:#eee;padding:24px;min-height:2200px">
<h1 class="titulo">Turnos</h1><p class="escondida" style="display:none">no se ve</p><p class="transparente" style="opacity:0">tampoco</p>
<button class="boton" style="margin-top:1900px;width:200px;height:48px">Reservar</button></main>`;

function cambiar(cambios) {
  const f = path.join(raiz, "laminas", "marcas", "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.opciones.forEach(o => { o.cambios = cambios; });
  fs.writeFileSync(f, JSON.stringify(l));
}
const BIEN = [{ texto: "Título más grande", marca: ".titulo" }, { texto: "Botón al final", marca: ".boton" }];

before(async () => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-marcas-"));
  assert.equal(correr("nueva", "marcas", "A", "2").status, 0);
  const d = path.join(raiz, "laminas", "marcas"), f = path.join(d, "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  Object.assign(l, { titulo: "Marcas", pregunta: "¿Cuál?", referencias: [], opciones: ["A1", "A2"].map((id, i) => ({ id, rotulo: "Opción " + id, fuente: "proyecto: la pantalla de turnos actual", recomendada: !i, cambios: BIEN, fundamentos: fund })) });
  fs.writeFileSync(f, JSON.stringify(l));
  for (const id of ["A1", "A2"]) fs.writeFileSync(path.join(d, id + ".html"), HTML);
  try { pw = createRequire(import.meta.url)("playwright"); navegador = await pw.chromium.launch(); } catch {}
});
after(async () => {
  await navegador?.close();
  correr("parar");
  for (let i = 0; i < 40; i++) { try { fs.rmSync(raiz, { recursive: true, force: true }); return; } catch { await esperar(250); } }
});

test("abrir se niega (código 4, ni con --igual) si un renglón no tiene marca, y dice opción y renglón", () => {
  cambiar(["Sin marca", BIEN[1]]);
  const r = correr("abrir", "marcas", "--sin-navegador", "--sin-revisar", "--igual");
  assert.equal(r.status, 4, r.stdout + r.stderr);
  assert.match(r.stderr, /A1, renglón 1 \(«Sin marca»\): no tiene "marca"/);
  assert.match(r.stderr, /A2, renglón 1 /);
});

test("también si el selector no encuentra nada a la vista, y foto lo avisa", t => {
  if (!navegador) return t.skip("falta Playwright");
  cambiar([{ texto: "No existe", marca: ".nada" }, { texto: "Escondida", marca: ".escondida" }, { texto: "Transparente", marca: ".transparente" }, { texto: "Mal escrito", marca: "[" }, BIEN[0], "Sin marca"]);
  const r = correr("abrir", "marcas", "--sin-navegador", "--sin-revisar", "--igual");
  assert.equal(r.status, 4, r.stdout + r.stderr);
  assert.match(r.stderr, /A1, renglón 6 .*no tiene "marca"/);
  cambiar([{ texto: "No existe", marca: ".nada" }, { texto: "Escondida", marca: ".escondida" }, { texto: "Transparente", marca: ".transparente" }, { texto: "Mal escrito", marca: "[" }, BIEN[0]]);
  const s = correr("abrir", "marcas", "--sin-navegador", "--sin-revisar", "--igual");
  assert.equal(s.status, 4, s.stdout + s.stderr);
  assert.match(s.stderr, /A1, renglón 1 .*no encuentra ningún elemento/);
  assert.match(s.stderr, /A2, renglón 2 .*no se ven/);
  assert.match(s.stderr, /A2, renglón 3 .*no se ven/);
  assert.match(s.stderr, /A1, renglón 4 .*no es un selector/);
  assert.doesNotMatch(s.stderr, /renglón 5/);
  const f = correr("foto", "marcas", "--opcion", "A1");
  assert.match(f.stdout, /Marcas \(abrir no muestra la lámina así\):/);
  assert.match(f.stdout, /A1, renglón 1 /);
});

const marca = pg => pg.evaluate(() => {
  const f = document.querySelector(".carta.actual iframe, .carta iframe"), todos = [...document.querySelectorAll(".carta iframe")];
  const i = todos.findIndex(x => x.contentDocument.querySelector("#__ds-marca"));
  if (i < 0) return null;
  const d = todos[i].contentDocument, a = d.querySelector("#__ds-marca .aro"), r = todos[i].getBoundingClientRect(), x = a.getBoundingClientRect(), k = r.width / todos[i].offsetWidth;
  const elemento = x.height < 100 && x.top > 1000 ? "boton" : "titulo";
  const cy = r.top + (x.top + x.height / 2) * k;
  return { opcion: i, elemento, aLaVista: cy > 0 && cy < innerHeight, sombra: d.defaultView.getComputedStyle(a).boxShadow };
});

for (const [vista, filas] of [["una opción", ".panel li.cambio[data-cm]"], ["comparar", ".etq li.cambio[data-cm]"]]) {
  test(`el resaltado en ${vista}: mouse, clic que queda fijo, otro, el mismo de nuevo y teclado`, async t => {
    if (!navegador) return t.skip("falta Playwright");
    cambiar(BIEN);
    const a = correr("abrir", "marcas", "--sin-navegador", "--sin-revisar");
    assert.equal(a.status, 0, a.stdout + a.stderr);
    const url = a.stdout.match(/http:\/\/127\.0\.0\.1:\d+\/l\/marcas/)[0];
    const pg = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    t.after(() => pg.close());
    const errores = [];
    pg.on("pageerror", e => errores.push(e.message));
    await pg.goto(url + (vista === "comparar" ? "?modo=comparar" : "")); await esperar(900);
    const titulo = pg.locator(filas).nth(0).locator("span").first(), boton = pg.locator(filas).nth(1).locator("span").first();
    const fuera = async () => { await pg.mouse.move(5, 5); await esperar(150); };
    await titulo.hover(); await esperar(250);
    assert.equal((await marca(pg))?.elemento, "titulo", "con el mouse encima");
    await fuera();
    assert.equal(await marca(pg), null, "al salir el mouse se va");
    await boton.click(); await esperar(900); await fuera(); await esperar(2300);
    let m = await marca(pg);
    assert.equal(m?.elemento, "boton", "con un clic queda fijo");
    assert.ok(m.aLaVista, "la vista se movió hasta la parte que estaba fuera de la pantalla");
    assert.match(m.sombra, /rgb\(255, 255, 255\).*rgb\(16, 18, 43\)/, "aro claro y oscuro: se ve sobre cualquier fondo");
    assert.equal(await pg.locator("li.cambio.fijo").count() > 0, true, "el renglón activo se distingue");
    await titulo.click(); await esperar(900); await fuera();
    assert.equal((await marca(pg))?.elemento, "titulo", "tocar otro lo cambia");
    await titulo.click(); await esperar(300);
    assert.equal(await marca(pg), null, "tocarlo de nuevo lo saca, aun con el mouse encima");
    await fuera();
    await pg.locator(filas).nth(0).locator('input[type="checkbox"]').focus();
    await pg.keyboard.press("Shift+Tab"); await pg.keyboard.press("Tab"); await esperar(300);
    assert.equal((await marca(pg))?.elemento, "titulo", "con el foco del teclado");
    assert.deepEqual(errores, []);
  });
}

test("el resaltado al tocar en un celular queda hasta tocarlo de nuevo", async t => {
  if (!navegador) return t.skip("falta Playwright");
  cambiar(BIEN);
  const a = correr("abrir", "marcas", "--sin-navegador", "--sin-revisar");
  const url = a.stdout.match(/http:\/\/127\.0\.0\.1:\d+\/l\/marcas/)[0];
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  t.after(() => ctx.close());
  const pg = await ctx.newPage();
  await pg.goto(url); await esperar(900);
  const fila = pg.locator(".panel li.cambio[data-cm]").nth(0).locator("span").first();
  await fila.tap(); await esperar(2600);
  assert.equal((await marca(pg))?.elemento, "titulo");
  await fila.tap(); await esperar(400);
  assert.equal(await marca(pg), null);
});

// Sesión de láminas: varias láminas de una decisión cada una, elegidas en pestañas, y la decisión de la sesión entera.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 5500 + Math.floor(Math.random() * 60); // un rango que no usa otra prueba (corren en paralelo)
let raiz, url;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 60000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz } });
const dir = n => path.join(raiz, "laminas", n);
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
const REVISION = "# Revisión\n\n## A1\nNada.\n\n## A2\nNada.\n\n## Referencias\n- A1 ← sitio-uno: sí\n- A1 ← Sitio Dos: sí\n- A2 ← sitio-tres: sí\n\n## Distintas\nSí.\n\n## Aplicado\nNada que arreglar.\n";

// Una lámina lista para abrir (investigada y revisada), con su título
function lamina(n, titulo) {
  assert.equal(correr("nueva", n, "A", "2").status, 0);
  const f = path.join(dir(n), "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  Object.assign(l, {
    titulo, pregunta: "¿Cuál?",
    referencias: [{ nombre: "sitio-uno", url: "https://uno.example", tipo: "producto", toma: "La forma de la barra", muestra: "La primera forma, entera" }, { nombre: "Sitio Dos", url: "https://dos.example", tipo: "producto", toma: "La forma de la barra", muestra: "La segunda forma, entera" }, { nombre: "sitio-tres", url: "https://tres.example", tipo: "producto", toma: "La forma de la barra", muestra: "La tercera forma, entera" }],
    opciones: [
      { id: "A1", rotulo: "Primera", fuente: "como https://uno.example y https://dos.example", recomendada: true, cambios: [{ texto: "Ancho completo", marca: "button", de: ["sitio-uno", "Sitio Dos"] }, { texto: "Fijo abajo", marca: "button" }], fundamentos: fund },
      { id: "A2", rotulo: "Segunda", fuente: "como https://tres.example", cambios: [{ texto: "Más chico", marca: "button", de: "sitio-tres" }, { texto: "A la derecha", marca: "button" }], fundamentos: fund },
    ],
  });
  fs.writeFileSync(f, JSON.stringify(l));
  fs.mkdirSync(path.join(dir(n), "referencias"), { recursive: true });
  fs.writeFileSync(path.join(dir(n), "referencias", "sitio-uno.png"), PNG);
  fs.writeFileSync(path.join(dir(n), "referencias", "sitio-dos-1.png"), PNG);
  fs.writeFileSync(path.join(dir(n), "referencias", "sitio-tres.png"), PNG);
  fs.writeFileSync(path.join(dir(n), "A1.html"), "<button>Uno</button>");
  fs.writeFileSync(path.join(dir(n), "A2.html"), "<button>Dos</button>");
  fs.writeFileSync(path.join(dir(n), "revision.md"), REVISION);
}
const post = (ruta, cuerpo) => fetch(new URL(url).origin + ruta, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });

before(() => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "sesion-prueba-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto: PUERTO }));
  lamina("forma", "Cómo se ve la tormenta");
  lamina("lista", "De dónde sale la lista");
});
after(async () => {
  correr("parar");
  for (let i = 0; i < 40; i++) {
    try { fs.rmSync(raiz, { recursive: true, force: true }); return; }
    catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await new Promise(r => setTimeout(r, 250)); }
  }
});

test("sesion pide al menos dos láminas que existan y un nombre que no sea de una lámina", () => {
  assert.equal(correr("sesion", "tormentas", "forma").status, 1);
  assert.equal(correr("sesion", "tormentas", "forma", "no-existe").status, 1);
  assert.equal(correr("sesion", "forma", "forma", "lista").status, 1, "el nombre de una lámina no sirve para la sesión");
  const r = correr("sesion", "tormentas", "forma", "lista", "--titulo", "Tormentas");
  assert.equal(r.status, 0, r.stderr);
  const s = JSON.parse(fs.readFileSync(path.join(dir("tormentas"), "sesion.json"), "utf8"));
  assert.deepEqual(s.laminas, ["forma", "lista"]);
  assert.equal(s.titulo, "Tormentas");
});

test("abrir la sesión pasa cada lámina por las guardias y da el link de la sesión", () => {
  fs.rmSync(path.join(dir("lista"), "revision.md"));
  const sin = correr("abrir", "tormentas", "--sin-navegador");
  assert.equal(sin.status, 6, "sin la revisión de una de sus láminas no se abre");
  assert.match(sin.stderr, /«lista»/);
  fs.writeFileSync(path.join(dir("lista"), "revision.md"), REVISION);
  const r = correr("abrir", "tormentas", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr);
  url = r.stdout.trim().split("\n").pop();
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/s\/tormentas$/);
});

test("confirmar sin elegir en todas se rechaza; una decisión desconocida también", async () => {
  assert.equal((await post("/api/sesion", { sesion: "tormentas", que: "confirmo" })).status, 400);
  assert.equal((await post("/api/sesion", { sesion: "tormentas", que: "borrar" })).status, 400);
  assert.equal((await post("/api/sesion", { sesion: "no-existe", que: "nada" })).status, 404);
  const leer = correr("leer", "tormentas").stdout;
  assert.match(leer, /todavía no decidió la sesión/);
});

test("en el navegador: se elige en cada pestaña, pasa sola a la siguiente y se confirma la sesión", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("falta Chromium");
  try {
    const pg = await b.newPage({ viewport: { width: 1400, height: 900 } });
    const errores = [];
    pg.on("pageerror", e => errores.push(e.message));
    await pg.goto(url);
    assert.equal(await pg.locator('[role="tab"]').count(), 3, "una pestaña por lámina y «Decidir»");
    assert.equal(await pg.getAttribute("#tab0", "aria-selected"), "true");
    const lam = n => pg.frameLocator(`iframe.lam[src*="/l/${n}?"]`);
    await lam("forma").locator('[data-elegir="A1"]').first().click();
    await pg.waitForFunction(() => document.querySelector("#tab1")?.getAttribute("aria-selected") === "true", null, { timeout: 5000 });
    assert.match(await pg.textContent("#tab0"), /A1/, "la pestaña dice lo elegido");
    // El botón de elegir es el de la opción a la vista: primero se pasa a A2
    await lam("lista").locator('[data-accion="siguiente"]').click();
    await lam("lista").locator('[data-elegir="A2"]').first().click();
    await pg.waitForFunction(() => !document.getElementById("dec").hidden, null, { timeout: 5000 });
    assert.match(await pg.textContent("#dec"), /Elegiste A1 · Primera/);
    assert.equal(await pg.isEnabled('[data-que="confirmo"]'), true);
    await pg.fill("#comentario", "todo más oscuro");
    await pg.click('[data-que="confirmo"]');
    await pg.waitForSelector(".fin", { timeout: 5000 });
    assert.deepEqual(errores, []);
  } finally { await b.close(); }
  const leer = correr("leer", "tormentas").stdout;
  assert.match(leer, /CONFIRMÓ lo elegido/);
  assert.match(leer, /comentario general: todo más oscuro/);
  assert.match(leer, /== forma \(«Cómo se ve la tormenta»\) ==\neligió A1/);
  assert.match(leer, /== lista \(«De dónde sale la lista»\) ==\neligió A2/);
  assert.equal(correr("esperar", "tormentas", "--tope", "1").status, 2, "ya leída: esperar no la repite");
  assert.equal(correr("esperar", "lista", "--tope", "1").status, 2, "las elecciones de sus láminas quedaron leídas");
});

test("otra vuelta: rearmar la sesión olvida lo elegido antes; iterar y nada me gustó se leen distinto", async () => {
  // Las elecciones de la vuelta anterior quedan atrás: la hora de corte es la de la sesión nueva
  await new Promise(r => setTimeout(r, 20));
  assert.equal(correr("sesion", "tormentas", "forma", "lista").status, 0);
  assert.match(correr("leer", "tormentas").stdout, /todavía no decidió[\s\S]*== forma[^\n]*\nsin elegir/);
  assert.equal((await post("/api/sesion", { sesion: "tormentas", que: "iterar", nota: "más contraste" })).status, 200);
  assert.equal(correr("sesion", "tormentas", "forma", "lista").status, 1, "con una decisión sin leer no se rearma");
  const leer = correr("leer", "tormentas").stdout;
  assert.match(leer, /ITERAR TODO/);
  assert.match(leer, /comentario general: más contraste/);
  assert.equal(correr("sesion", "tormentas", "forma", "lista").status, 0);
  assert.equal((await post("/api/sesion", { sesion: "tormentas", que: "nada" })).status, 200);
  assert.match(correr("esperar", "tormentas", "--tope", "2").stdout, /NADA LE GUSTÓ/);
  assert.match(correr("descartes").stdout, /forma · todas sus opciones/);
  const indice = await (await fetch(new URL(url).origin + "/")).text();
  assert.match(indice, /href="\/s\/tormentas"/);
});

// Una lámina respondida con solo una nota no frena la sesión: si no se pudiera confirmar, habría que tocar «Iterar»
// sobre una opción que no gusta, y Claude leería que quiere seguir con esa.
const conNavegador = async (t, f) => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("falta Chromium");
  try {
    const pg = await b.newPage({ viewport: { width: 1400, height: 900 } });
    pg.setDefaultTimeout(8000);
    const errores = [];
    pg.on("pageerror", e => errores.push(e.message));
    await pg.goto(url);
    await f(pg, n => pg.frameLocator(`iframe.lam[src*="/l/${n}?"]`));
    assert.deepEqual(errores, []);
  } finally { await b.close(); }
};
const enDecidir = pg => pg.waitForFunction(() => !document.getElementById("dec").hidden, null, { timeout: 5000 });
const pausa = () => new Promise(r => setTimeout(r, 20));
const rearmar = async () => {
  correr("leer", "tormentas");
  await pausa();
  const r = correr("sesion", "tormentas", "forma", "lista");
  assert.equal(r.status, 0, r.stderr);
};
const elegirEn = (lamina, b) => post("/api/elegir", { lamina, cambios: [], notas: {}, ...b });

test("una elegida y la otra con solo una nota: se confirma, y leer trae la elección y la nota", async t => {
  await rearmar();
  await conNavegador(t, async (pg, lam) => {
    await lam("forma").locator('[data-elegir="A1"]').first().click();
    await pg.waitForFunction(() => document.querySelector("#tab1")?.getAttribute("aria-selected") === "true", null, { timeout: 5000 });
    await lam("lista").locator("#nota").fill("se ve rara, busquemos otros diseños");
    await lam("lista").locator('#elegir-barra [data-elegir="notas"]').click();
    await enDecidir(pg);
    assert.match(await pg.textContent("#tab1"), /Sin elegir, con nota/);
    assert.match(await pg.textContent("#dec"), /No elegiste: dejaste una nota/);
    assert.equal(await pg.locator("#dec .falta").count(), 0);
    assert.equal(await pg.isEnabled('[data-que="confirmo"]'), true);
    await pg.click('[data-que="confirmo"]');
    await pg.waitForSelector(".fin");
    for (const cmd of [["esperar", "tormentas", "--tope", "1"], ["leer", "tormentas"]]) {
      const { stdout } = correr(...cmd);
      assert.match(stdout, /CONFIRMÓ/);
      assert.match(stdout, /no eligió ninguna opción en «lista»/);
      assert.match(stdout, /== forma [^\n]*\neligió A1/);
      assert.match(stdout, /== lista [^\n]*\nNO ELIGIÓ ninguna: solo notas — A1: se ve rara, busquemos otros diseños/);
    }
  });
});

test("«Ninguna me sirve» permite confirmar y lleva todo lo escrito", async t => {
  await rearmar();
  await conNavegador(t, async (pg, lam) => {
    await lam("forma").locator('[data-elegir="A1"]').first().click();
    await pg.waitForFunction(() => document.querySelector("#tab1")?.getAttribute("aria-selected") === "true", null, { timeout: 5000 });
    const l = lam("lista");
    await l.locator("#nota").fill("muy cargada");
    // Con un cambio marcado aparecen su nota y los cambios generales: tampoco se pierden
    await l.locator('#cuerpo input[type="checkbox"]').first().check();
    await l.locator("#cuerpo .cnota").first().fill("más angosto");
    await l.locator("#general").fill("todo más liviano");
    await l.locator('#pie [data-elegir=""]').click();
    await enDecidir(pg);
    assert.equal(await pg.isEnabled('[data-que="confirmo"]'), true);
    await pg.click('[data-que="confirmo"]');
    await pg.waitForSelector(".fin");
    const leer = correr("leer", "tormentas").stdout;
    assert.match(leer, /no eligió ninguna opción en «lista»/);
    assert.match(leer, /ninguna le sirve/);
    assert.match(leer, /nota para A1: muy cargada\nAncho completo: más angosto/);
    assert.match(leer, /cambios generales: todo más liviano/);
  });
});

test("una nota sin leer no se pierde si después toca iterar o elige; ya leída, no se repite", async () => {
  await rearmar();
  assert.equal((await elegirEn("lista", { soloNotas: true, notas: { A1: "ninguna me convence" } })).status, 200);
  await pausa();
  assert.equal((await elegirEn("lista", { iterar: true, desde: "A1" })).status, 200);
  await pausa();
  assert.equal((await elegirEn("forma", { opcion: "A2" })).status, 200);
  assert.equal((await post("/api/sesion", { sesion: "tormentas", que: "confirmo" })).status, 200);
  const leer = correr("leer", "tormentas").stdout;
  assert.match(leer, /ITERAR \(no eligió\)[\s\S]*ANTES[^\n]*sin leer[^\n]*\n- no eligió, solo notas[^\n]*\n {2}A1: ninguna me convence/);
  assert.doesNotMatch(leer.split("== lista")[0], /ANTES/, "la lámina sin notas anteriores no lo dice");
  assert.doesNotMatch(correr("leer", "lista").stdout, /ninguna me convence/, "ya se leyó con la sesión");
  // También en una lámina suelta, con leer y con esperar
  for (const cmd of [["leer", "lista"], ["esperar", "lista", "--tope", "1"]]) {
    await pausa();
    await elegirEn("lista", { soloNotas: true, notas: { A2: "otra nota" } });
    await pausa();
    await elegirEn("lista", { opcion: "A1" });
    assert.match(correr(...cmd).stdout, /eligió A1[\s\S]*ANTES[\s\S]*A2: otra nota/);
    assert.doesNotMatch(correr("leer", "lista").stdout, /otra nota/);
  }
});

test("rearmar la sesión no se lleva una nota que nadie leyó", async () => {
  await rearmar();
  assert.equal((await elegirEn("forma", { soloNotas: true, notas: { A1: "esperá, falta algo" } })).status, 200);
  await rearmar();
  assert.match(correr("leer", "tormentas").stdout, /== forma [^\n]*\nsin elegir[\s\S]*A1: esperá, falta algo[\s\S]*== lista/);
});

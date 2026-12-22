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
const REVISION = "# Revisión\n\n## A1\nNada.\n\n## A2\nNada.\n\n## Referencias\nSe ven.\n\n## Distintas\nSí.\n\n## Aplicado\nNada que arreglar.\n";

// Una lámina lista para abrir (investigada y revisada), con su título
function lamina(n, titulo) {
  assert.equal(correr("nueva", n, "A", "2").status, 0);
  const f = path.join(dir(n), "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  Object.assign(l, {
    titulo, pregunta: "¿Cuál?",
    referencias: [{ nombre: "sitio-uno", url: "https://uno.example", tipo: "producto", toma: "La forma de la barra", muestra: "La primera forma, entera" }, { nombre: "Sitio Dos", url: "https://dos.example", tipo: "producto", toma: "La forma de la barra", muestra: "La segunda forma, entera" }, { nombre: "sitio-tres", url: "https://tres.example", tipo: "producto", toma: "La forma de la barra", muestra: "La tercera forma, entera" }],
    opciones: [
      { id: "A1", rotulo: "Primera", fuente: "como https://uno.example y https://dos.example", recomendada: true, cambios: ["Ancho completo", "Fijo abajo"], fundamentos: fund },
      { id: "A2", rotulo: "Segunda", fuente: "como https://tres.example", cambios: ["Más chico", "A la derecha"], fundamentos: fund },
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

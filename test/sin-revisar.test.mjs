// La lámina se muestra antes de la revisión del agente (abrir --sin-revisar) y se corrige con la página abierta: se
// actualiza sola sin perder lo marcado, lo escrito ni el cursor.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 5620 + Math.floor(Math.random() * 60); // un rango que no usa otra prueba (corren en paralelo)
let raiz, url;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 60000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz } });
const dir = n => path.join(raiz, "laminas", n);
const REVISION = "# Revisión\n\n## A1\nNada.\n\n## A2\nNada.\n\n## Distintas\nSí.\n\n## Aplicado\nNada que arreglar.\n";

// Una lámina solo con piezas del producto: no lleva referencias.
function lamina(n) {
  assert.equal(correr("nueva", n, "A", "2").status, 0);
  const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  const f = path.join(dir(n), "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  Object.assign(l, {
    titulo: "Botón", pregunta: "¿Cuál?", referencias: [],
    opciones: [
      { id: "A1", rotulo: "Primera", fuente: "proyecto: el botón principal de src/Boton.jsx", recomendada: true, cambios: [{ texto: "Ancho completo", marca: "body > *" }, { texto: "Fijo abajo", marca: "body > *" }], fundamentos: fund },
      { id: "A2", rotulo: "Segunda", fuente: "proyecto: el botón chico de src/Boton.jsx", cambios: [{ texto: "Más chico", marca: "body > *" }, { texto: "A la derecha", marca: "body > *" }], fundamentos: fund },
    ],
  });
  fs.writeFileSync(f, JSON.stringify(l));
  fs.writeFileSync(path.join(dir(n), "A1.html"), "<button>Uno</button>");
  fs.writeFileSync(path.join(dir(n), "A2.html"), "<button>Dos</button>");
}
const cambiar = (n, f) => { const p = path.join(dir(n), "lamina.json"), l = JSON.parse(fs.readFileSync(p, "utf8")); f(l); fs.writeFileSync(p, JSON.stringify(l)); };
const pendiente = async n => (await (await fetch(`${new URL(url).origin}/api/revision/${n}`)).json()).pendiente;

async function conNavegador(t, f) {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("falta Chromium");
  try {
    const pg = await b.newPage({ viewport: { width: 1400, height: 900 } });
    pg.setDefaultTimeout(10000);
    const errores = [];
    pg.on("pageerror", e => errores.push(e.message));
    await f(pg);
    assert.deepEqual(errores, []);
  } finally { await b.close(); }
}

before(() => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "sinrevisar-prueba-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto: PUERTO }));
});
after(async () => {
  correr("parar");
  for (let i = 0; i < 40; i++) {
    try { fs.rmSync(raiz, { recursive: true, force: true }); return; }
    catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await new Promise(r => setTimeout(r, 250)); }
  }
});

test("abrir --sin-revisar abre sin revision.md y corre igual los controles; sin él, código 6", async () => {
  lamina("boton");
  assert.equal(correr("abrir", "boton", "--sin-navegador").status, 6);
  // Los flags van también antes del nombre
  const r = correr("abrir", "--sin-revisar", "--sin-navegador", "boton");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Abierta sin revisar/);
  url = r.stdout.trim().split("\n").pop();
  assert.match(url, /\/l\/boton$/);
  assert.equal(await pendiente("boton"), true);

  lamina("mala");
  cambiar("mala", l => { l.opciones[0].fundamentos = []; });
  assert.equal(correr("abrir", "mala", "--sin-revisar", "--sin-navegador").status, 4, "sigue exigiendo la investigación");
  lamina("rota");
  fs.writeFileSync(path.join(dir("rota"), "A1.html"), '<img src="no-esta.png" alt="x" width="40" height="40">');
  assert.equal(correr("abrir", "rota", "--sin-revisar", "--sin-navegador").status, 5, "y la revisión automática");
});

test("abrir guarda en el banco las referencias de una lámina recién cuando está revisada", () => {
  lamina("conref");
  const url = "https://linear.app/docs", ficha = path.join(raiz, "laminas", "_banco", "linear", "ficha.json");
  cambiar("conref", l => {
    l.referencias = [{ nombre: "linear", url, tipo: "producto", muestra: "La barra de costado con sus grupos", toma: "Los grupos con su título", piezas: ["barra lateral"] }];
    l.opciones[1].fuente = `los grupos de ${url}`;
    l.opciones[1].cambios[0].de = "linear";
  });
  fs.mkdirSync(path.join(dir("conref"), "referencias"), { recursive: true });
  fs.writeFileSync(path.join(dir("conref"), "referencias", "linear.png"), Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64"));
  let r = correr("abrir", "conref", "--sin-revisar", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!fs.existsSync(ficha), "sin revisar no entra");
  fs.writeFileSync(path.join(dir("conref"), "revision.md"), REVISION.replace("## Distintas", "## Referencias\n- A2 ← linear: sí\n\n## Distintas"));
  r = correr("abrir", "conref", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /En el banco: linear/);
  assert.deepEqual(JSON.parse(fs.readFileSync(ficha, "utf8")).piezas, ["barra lateral"]);
});

test("la página avisa que se está revisando y se actualiza sin perder lo marcado, lo escrito ni el cursor", async t => {
  await conNavegador(t, async pg => {
    await pg.goto(url);
    await pg.locator("#revisando").waitFor({ state: "visible" });
    await pg.locator('#cuerpo input[type="checkbox"]').nth(0).check();
    await pg.locator("#cuerpo .cnota").nth(0).fill("menos alto");
    await pg.locator('#cuerpo input[type="checkbox"]').nth(1).check();
    await pg.locator("#general").fill("todo más liviano");
    await pg.locator("#nota").fill("me gusta el color");
    await pg.evaluate(() => { window.__vieja = 1; const n = document.getElementById("nota"); n.focus(); n.setSelectionRange(3, 3); });

    // Un archivo a medio guardar no deja la página en un error: espera a que vuelva a estar entero
    const f = path.join(dir("boton"), "lamina.json"), entera = fs.readFileSync(f, "utf8");
    fs.writeFileSync(f, entera.slice(0, 40));
    await pg.waitForTimeout(2600);
    assert.equal(await pg.evaluate(() => window.__vieja), 1, "no recargó sobre el archivo roto");
    fs.writeFileSync(f, entera);
    cambiar("boton", l => { l.opciones[0].cambios = [{ texto: "Ancho completo, más bajo", marca: "body > *" }, { texto: "Fijo abajo", marca: "body > *" }]; });
    await pg.waitForFunction(() => !window.__vieja && document.getElementById("cuerpo")?.textContent.includes("más bajo"));
    await pg.waitForFunction(() => document.activeElement?.id === "nota");
    assert.equal(await pg.evaluate(() => document.activeElement.selectionStart), 3);
    const nota = await pg.inputValue("#nota");
    assert.match(nota, /^me gusta el color · Marcado «Ancho completo»: menos alto$/);
    assert.equal(await pg.locator('#cuerpo input[type="checkbox"]').nth(1).isChecked(), true, "lo que no cambió sigue marcado");
    assert.equal(await pg.inputValue("#general"), "todo más liviano");

    // Termina la revisión: el aviso se va sin recargar
    await pg.evaluate(() => { window.__vieja = 1; });
    fs.writeFileSync(path.join(dir("boton"), "revision.md"), REVISION);
    await pg.locator("#revisando").waitFor({ state: "hidden" });
    assert.equal(await pg.evaluate(() => window.__vieja), 1);
    assert.equal(await pendiente("boton"), false);
  });
});

test("dentro de una sesión, la pestaña también se actualiza y conserva lo escrito", async t => {
  lamina("uno"); lamina("dos");
  assert.equal(correr("sesion", "junta", "uno", "dos").status, 0);
  const r = correr("abrir", "junta", "--sin-revisar", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr);
  await conNavegador(t, async pg => {
    await pg.goto(r.stdout.trim().split("\n").pop());
    const lam = pg.frameLocator('iframe.lam[src*="/l/uno?"]');
    await lam.locator("#revisando").waitFor({ state: "visible" });
    await lam.locator("#nota").fill("dejar el borde");
    cambiar("uno", l => { l.opciones[0].rotulo = "Primera, corregida"; });
    await lam.locator("#cuerpo h2", { hasText: "corregida" }).waitFor();
    assert.equal(await lam.locator("#nota").inputValue(), "dejar el borde");
  });
});

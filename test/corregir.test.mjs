// Otra vuelta de una lámina (`corregir`): parte de la anterior con solo lo que el usuario marcó y no vuelve a pagar la
// revisión del agente, salvo que la anterior no la tenga o que la corrección ya sea otra lámina.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 5900 + Math.floor(Math.random() * 60);
let raiz;
const env = () => ({ ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz });
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 90000, env: env() });
const f = (n, a) => path.join(raiz, "laminas", n, a);
const json = (n) => JSON.parse(fs.readFileSync(f(n, "lamina.json"), "utf8"));
const REVISION = "## A1\nNada.\n\n## A2\nNada.\n\n## Distintas\nSí.\n\n## Aplicado\nNada.\n";

function lamina(n, { revisada = true } = {}) {
  assert.equal(correr("nueva", n, "A", "2").status, 0);
  const l = json(n), fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  const cambios = [{ texto: "Ancho completo", marca: "button" }, { texto: "Fijo abajo", marca: "button" }];
  Object.assign(l, { titulo: "Botón", pregunta: "¿Cuál?", referencias: [], opciones: ["A1", "A2"].map((id, i) => ({ id, rotulo: `Opción ${i + 1}`, fuente: "proyecto: el botón de src/Boton.jsx", recomendada: !i, cambios, fundamentos: fund })) });
  fs.writeFileSync(f(n, "lamina.json"), JSON.stringify(l));
  fs.writeFileSync(f(n, "armar.mjs"), `import { lamina } from "./_base/lamina.mjs";\n`.replace("./", "../") + `const L = lamina(import.meta.url);\nL.armar({\n  A1: { t: "Uno" },\n  A2: { t: "Dos" },\n}, (id, o) => \`<button>\${o.t}</button>\`);\n`);
  const r = spawnSync(process.execPath, ["armar.mjs"], { cwd: f(n, "."), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  if (revisada) fs.writeFileSync(f(n, "revision.md"), REVISION);
  fs.writeFileSync(f(n, "foto.png"), "x");
  fs.writeFileSync(f(n, "foto-local.jpg"), "x");
  fs.writeFileSync(f(n, "eleccion.json"), JSON.stringify({ iterar: true, desde: ["A2"], opcion: null, cambios: [], notas: { A2: "más chico y sin borde" }, hora: "2026-01-01T00:00:00.000Z" }));
}

before(() => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "corregir-prueba-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto: PUERTO }));
});
after(async () => {
  correr("parar");
  for (let i = 0; i < 40; i++) {
    try { fs.rmSync(raiz, { recursive: true, force: true }); return; } catch { await new Promise(r => setTimeout(r, 100)); }
  }
});

test("copia solo la opción marcada y dice qué pidió el usuario y dónde está", () => {
  lamina("boton");
  const r = correr("corregir", "boton-2", "boton");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /más chico y sin borde/);
  assert.match(r.stdout, /armar\.mjs \(\d+ renglones\).*5/);
  const l = json("boton-2");
  assert.deepEqual(l.opciones.map(o => o.id), ["A2"]);
  assert.equal(l.corrige, "boton");
  assert.equal(l.confirmacion, true);
  for (const no of ["eleccion.json", "revision.md", "foto.png", "A1.html"]) assert.ok(!fs.existsSync(f("boton-2", no)), `no se copia ${no}`);
  assert.ok(fs.existsSync(f("boton-2", "foto-local.jpg")), "una foto de la lámina sí se copia");
  assert.ok(fs.existsSync(f("boton", "eleccion.json")), "la anterior queda como estaba");
});

test("armar.mjs anda sin sacarle a mano las opciones que se fueron", () => {
  const r = spawnSync(process.execPath, ["armar.mjs"], { cwd: f("boton-2", "."), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!fs.existsSync(f("boton-2", "A1.html")));
  assert.match(fs.readFileSync(f("boton-2", "A2.html"), "utf8"), /Dos/);
});

test("abre sin otra revisión si la anterior está revisada, también en una vuelta de la vuelta", () => {
  let r = correr("abrir", "boton-2", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(correr("corregir", "boton-3", "boton-2").status, 0);
  r = correr("abrir", "boton-3", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr + r.stdout);
});

test("sin revisión en la anterior, o con más de 3 opciones, sigue pidiendo el revisor", () => {
  lamina("otro", { revisada: false });
  assert.equal(correr("corregir", "otro-2", "otro").status, 0);
  assert.equal(correr("abrir", "otro-2", "--sin-navegador").status, 6);

  assert.equal(correr("corregir", "boton-4", "boton").status, 0);
  const l = json("boton-4");
  l.opciones = ["A2", "A3", "A4", "A5"].map(id => ({ ...l.opciones[0], id }));
  fs.writeFileSync(f("boton-4", "lamina.json"), JSON.stringify(l));
  for (const id of ["A3", "A4", "A5"]) fs.copyFileSync(f("boton-4", "A2.html"), f("boton-4", `${id}.html`));
  assert.equal(correr("abrir", "boton-4", "--sin-navegador").status, 6);
});

test("--opcion manda sobre lo marcado, y lo que no existe se dice", () => {
  assert.equal(correr("corregir", "boton-5", "boton", "--opcion", "A1").status, 0);
  assert.deepEqual(json("boton-5").opciones.map(o => o.id), ["A1"]);
  assert.match(correr("corregir", "boton-6", "boton", "--opcion", "Z9").stderr, /No existe la opción Z9/);
  assert.match(correr("corregir", "boton-6", "nada").stderr, /No existe la lámina/);
  assert.match(correr("corregir", "boton-5", "boton").stderr, /Ya existe/);
});

// `abrir` no repite la revisión automática (ni prende un navegador) si nada cambió desde la última.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 5820 + Math.floor(Math.random() * 60); // un rango que no usa otra prueba (corren en paralelo)
let raiz;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 60000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz } });
const enLamina = f => path.join(raiz, "laminas", "boton", f);
const abrir = () => correr("abrir", "boton", "--sin-revisar", "--sin-navegador");

before(() => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "yarevisada-prueba-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto: PUERTO }));
});
after(async () => {
  correr("parar");
  for (let i = 0; i < 40; i++) {
    try { fs.rmSync(raiz, { recursive: true, force: true }); return; }
    catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await new Promise(r => setTimeout(r, 250)); }
  }
});

test("usa la revisión de la última foto y la repite solo si cambió algo que se ve", t => {
  assert.equal(correr("nueva", "boton", "A", "2").status, 0);
  const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  const f = enLamina("lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  const cambios = [{ texto: "Ancho completo", marca: "body > *" }, { texto: "Fijo abajo", marca: "body > *" }];
  Object.assign(l, {
    titulo: "Botón", pregunta: "¿Cuál?", referencias: [],
    opciones: ["A1", "A2"].map((id, i) => ({ id, rotulo: `Opción ${id}`, fuente: "proyecto: el botón de src/Boton.jsx", recomendada: !i, cambios, fundamentos: fund })),
  });
  fs.writeFileSync(f, JSON.stringify(l));
  fs.writeFileSync(enLamina("A1.html"), "<button>Uno</button>");
  fs.writeFileSync(enLamina("A2.html"), "<button>Dos</button>");

  const foto = correr("foto", "boton");
  if (/Playwright|Chromium/.test(foto.stderr)) return t.skip("falta Playwright o Chromium");
  assert.equal(foto.status, 0, foto.stderr);
  const g = enLamina("revision-automatica.json");
  assert.ok(fs.existsSync(g), "la foto de la lámina entera deja su revisión");

  // Un problema puesto a mano en la revisión guardada: si abrir lo muestra, leyó esa y no volvió a mirar la página
  const guardada = JSON.parse(fs.readFileSync(g, "utf8"));
  guardada.rev = [{ id: "A1", problemas: [{ texto: "marca de prueba" }] }];
  fs.writeFileSync(g, JSON.stringify(guardada));
  assert.equal(abrir().status, 5, "usa la guardada");

  // Lo que no se ve (la elección, las capturas, la revisión del agente) no la vence
  fs.writeFileSync(enLamina("eleccion.json"), "{}");
  fs.writeFileSync(enLamina("cuadros-A1.png"), "x");
  assert.equal(abrir().status, 5);

  // Lo que se ve, sí: vuelve a mirar la página, que está bien
  fs.writeFileSync(enLamina("A1.html"), "<button>Uno, distinto</button>");
  const r = abrir();
  assert.equal(r.status, 0, r.stderr);
  assert.notEqual(JSON.parse(fs.readFileSync(g, "utf8")).huella, guardada.huella, "y guarda la nueva");

  // También un archivo de una carpeta de la lámina
  fs.mkdirSync(enLamina("fotos"), { recursive: true });
  const antes = JSON.parse(fs.readFileSync(g, "utf8")).huella;
  fs.writeFileSync(enLamina("fotos/nueva.svg"), "<svg/>");
  assert.equal(abrir().status, 0);
  assert.notEqual(JSON.parse(fs.readFileSync(g, "utf8")).huella, antes);
});

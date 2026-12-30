// Cada cita apunta al renglón de la opción que sale de ella, y el revisor contesta si es lo mismo.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { controlarPares, paresSinVer, paresDe } from "../skills/design-selector/scripts/pares.mjs";

const ref = (nombre, extra = {}) => ({ nombre, url: `https://${nombre}.example/p`, tipo: "producto", toma: "La forma de la barra", muestra: "La barra en una tarjeta con aire", ...extra });
const op = (id, de, fuente) => ({ id, rotulo: `Opción ${id}`, fuente: fuente ?? `como https://${de}.example/p`, cambios: [{ texto: `Lo que distingue a ${id}`, marca: ".a", ...(de ? { de } : {}) }, { texto: "Un detalle", marca: ".b" }] });
const lamina = () => ({ referencias: ["uno", "dos", "tres"].map(n => ref(n)), opciones: [op("A1", "uno"), op("A2", "dos"), op("A3", "tres")] });
const capt = n => Array.from({ length: n }, () => ({ capturas: ["x.png"] }));
const falta = (l, n = l.referencias.length) => controlarPares(l, capt(n)).join("\n");

test("cada opción sale de su referencia en el primer renglón: pasa", () => {
  assert.equal(falta(lamina()), "");
});

test("citar un link sin decir qué renglón sale de ahí no abre, aunque la opción también sea del proyecto", () => {
  const l = lamina();
  l.opciones.push(op("A4", null, "proyecto: la lista de hoy; https://uno.example/p"));
  assert.match(falta(l), /A4: cita «uno» y ningún renglón/);
  l.opciones[3].cambios[1].de = "uno";
  assert.equal(falta(l), "", "en una mezclada alcanza con cualquier renglón");
});

test("en una opción de afuera, la referencia tiene que estar en lo que la distingue", () => {
  const l = lamina();
  delete l.opciones[1].cambios[0].de;
  l.opciones[1].cambios[1].de = "dos";
  assert.match(falta(l), /A2: su primer renglón/);
  assert.match(falta(l), /hay 2 diseño\(s\) real\(es\)/);
});

test("una referencia que citan todas las opciones no distingue a ninguna", () => {
  const l = { referencias: [ref("uno")], opciones: ["A1", "A2", "A3"].map(id => op(id, "uno", "proyecto: la tabla de hoy; https://uno.example/p")) };
  assert.match(falta(l), /«uno» la citan todas las opciones/);
});

test("un nombre que no existe, o uno que la fuente no cita", () => {
  const l = lamina();
  l.opciones[0].cambios[1].de = ["dos", "nadie"];
  assert.match(falta(l), /A1, renglón 2 .* la "fuente" de A1 no cita su link/);
  assert.match(falta(l), /sale de «nadie» y esa referencia no está/);
});

test("dos opciones pueden tomar cosas distintas de la misma referencia", () => {
  const l = lamina();
  l.opciones.push(op("A4", { nombre: "uno", toma: "El contador de arriba" }, "como https://uno.example/p"));
  assert.equal(falta(l), "");
  assert.equal(paresDe(l).at(-1).toma, "El contador de arriba");
  l.opciones[3].cambios[0].de.toma = "x".repeat(61);
  assert.match(falta(l), /la "toma" de «uno» tiene 61 letras/);
});

test("dos capturas de la misma página: la que no usa ningún renglón se saca", () => {
  const l = lamina();
  l.referencias.push(ref("uno-tabla", { url: "https://uno.example/p" }));
  assert.match(falta(l), /«uno-tabla» no la nombra ningún renglón/);
});

test("una confirmación a mano no se controla; una corrección de una sola opción, sí", () => {
  const l = { confirmacion: true, referencias: [ref("uno")], opciones: [op("A1", null, "usuario: que se lea; https://uno.example/p")] };
  assert.equal(falta(l), "");
  l.corrige = "anterior";
  assert.match(falta(l), /A1: cita «uno»/);
});

test("el revisor contesta pareja por pareja, y solo vale el sí", () => {
  const l = lamina(), con = (...r) => paresSinVer(l, `## A1\nBien.\n## Referencias\n${r.join("\n")}\n## Aplicado\n- A3 ← tres: sí\n`).join("\n");
  assert.equal(con("- A1 ← uno: sí", "- **A2 ← dos**: si, la barra", "- A3 ← `tres`: Sí."), "");
  const f = con("- A1 ← uno: no, son dos columnas", "- A2 ← dos: a medias");
  assert.match(f, /A1 no hace lo que se ve en «uno» \(«no, son dos columnas»\)/);
  assert.match(f, /A2 no hace lo que se ve/);
  assert.match(f, /falta comparar A3 con «tres»/, "lo de otra sección no cuenta");
  assert.match(con("- uno: sí", "- dos: sí", "- tres: sí"), /falta comparar A1/, "la referencia sola no alcanza");
});

test("una corrección hereda la pareja que sigue igual, no la cita en un renglón que cambió", () => {
  const previa = lamina(), l = lamina();
  l.opciones[0].cambios[0].texto = "Lo mismo, dicho más corto";
  assert.deepEqual(paresSinVer(l, null, paresDe(previa)), []);
  Object.assign(l.opciones[0].cambios[0], { texto: "Los estudios en dos columnas", marca: ".columnas" });
  assert.match(paresSinVer(l, null, paresDe(previa)).join("\n"), /falta comparar A1 con «uno»/);
});

test("corregir se lleva solo las citas de lo que queda, y foto --pares arma la hoja", async t => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "pares-prueba-"));
  const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto: 5900 + Math.floor(Math.random() * 60) }));
  const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 60000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz } });
  try {
    assert.equal(correr("nueva", "barra", "A", "3").status, 0);
    const d = path.join(raiz, "laminas", "barra"), f = path.join(d, "lamina.json");
    fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, "utf8")), titulo: "Barra", ...lamina() }));
    fs.mkdirSync(path.join(d, "referencias"), { recursive: true });
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    for (const n of ["uno", "dos", "tres"]) fs.writeFileSync(path.join(d, "referencias", `${n}.png`), png);
    for (const id of ["A1", "A2", "A3"]) fs.writeFileSync(path.join(d, `${id}.html`), `<button class="a">Uno</button><p class="b">Dos</p>`);

    const c = correr("corregir", "barra-2", "barra", "--opcion", "A2");
    assert.equal(c.status, 0, c.stderr);
    assert.match(c.stdout, /A2 ← dos: «Lo que distingue a A2»/);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(raiz, "laminas", "barra-2", "lamina.json"), "utf8")).referencias.map(r => r.nombre), ["dos"]);

    const r = correr("foto", "barra", "--pares");
    if (/Playwright|Chromium/.test(r.stderr)) return t.skip("falta Playwright o Chromium");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /3 pareja\(s\)/);
    assert.ok(fs.statSync(path.join(d, "revision-pares-1.png")).size > 2000);
  } finally {
    correr("parar");
    for (let i = 0; i < 40; i++) {
      try { fs.rmSync(raiz, { recursive: true, force: true }); break; }
      catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await new Promise(r => setTimeout(r, 250)); }
    }
  }
});

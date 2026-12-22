// El banco de referencias: lo capturado en una lámina se guarda con su nombre y fuente y se reusa en otra sin capturar.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
let raiz;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 30000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz } });
const dir = n => path.join(raiz, "laminas", n);
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");

before(() => { raiz = fs.mkdtempSync(path.join(os.tmpdir(), "banco-prueba-")); fs.writeFileSync(path.join(raiz, "laminas.config.json"), "{}"); });
after(() => fs.rmSync(raiz, { recursive: true, force: true }));

test("guardar pasa al banco solo lo completo; buscar lo encuentra; usar lo trae a otra lámina sin capturar", () => {
  assert.equal(correr("nueva", "uno", "A", "2").status, 0);
  const f = path.join(dir("uno"), "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.referencias = [
    { nombre: "Notion filtros", url: "https://notion.so/x", tipo: "producto", muestra: "La fila de filtros arriba de la tabla", toma: "Filtros en fila" },
    { nombre: "Sin muestra", url: "https://a.example", tipo: "producto" },
    { nombre: "Sin captura", url: "https://b.example", tipo: "producto", muestra: "Algo que se ve en la captura" },
  ];
  fs.writeFileSync(f, JSON.stringify(l));
  fs.mkdirSync(path.join(dir("uno"), "referencias"), { recursive: true });
  fs.writeFileSync(path.join(dir("uno"), "referencias", "notion-filtros.png"), PNG);
  fs.writeFileSync(path.join(dir("uno"), "referencias", "sin-muestra.png"), PNG);

  let r = correr("banco", "guardar", "uno", "--piezas", "filtros,tabla");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Guardadas en el banco: Notion filtros/);
  assert.match(r.stdout, /Sin muestra: sin "muestra"/);
  assert.match(r.stdout, /Sin captura: sin captura/);
  assert.ok(fs.existsSync(path.join(raiz, "laminas", "_banco", "notion-filtros", "notion-filtros.png")));

  // buscar: por pieza y sin tildes; lo que no hay sale con código 2 (falta esa referencia = cadena completa)
  r = correr("banco", "FILTROS");
  assert.match(r.stdout, /Notion filtros \[producto\] https:\/\/notion\.so\/x/);
  r = correr("banco", "calendario");
  assert.equal(r.status, 2);
  assert.match(r.stdout, /cadena completa/);

  // usar en otra lámina: copia el archivo y la referencia, sin capturar
  assert.equal(correr("nueva", "dos", "B", "2").status, 0);
  r = correr("banco", "usar", "dos", "notion-filtros");
  assert.equal(r.status, 0, r.stderr);
  const ld = JSON.parse(fs.readFileSync(path.join(dir("dos"), "lamina.json"), "utf8"));
  assert.equal(ld.referencias.length, 1);
  assert.equal(ld.referencias[0].url, "https://notion.so/x");
  assert.equal(ld.referencias[0].muestra, "La fila de filtros arriba de la tabla");
  assert.ok(fs.existsSync(path.join(dir("dos"), "referencias", "notion-filtros.png")));
  r = correr("banco", "usar", "dos", "no-existe");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /No están en el banco: no-existe/);
});

test("guardar se lleva solo los archivos de cada referencia, y los de una sin nombre (se llaman por su sitio)", () => {
  assert.equal(correr("nueva", "tres", "C", "2").status, 0);
  const f = path.join(dir("tres"), "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.referencias = [
    { nombre: "Linear", url: "https://linear.app", tipo: "producto", muestra: "La lista de tareas con su estado" },
    { nombre: "Linear app", url: "https://linear.app/x", tipo: "producto", muestra: "Otra pantalla de la misma marca" },
    { url: "https://stripe.com/pricing", tipo: "producto", muestra: "La tabla de precios con tres planes" },
  ];
  fs.writeFileSync(f, JSON.stringify(l));
  const refs = path.join(dir("tres"), "referencias");
  fs.mkdirSync(refs, { recursive: true });
  for (const a of ["linear.png", "linear-2.png", "linear-tira.png", "linear-animaciones.json", "linear.webm", "linear-app.png", "stripe-com.png"]) fs.writeFileSync(path.join(refs, a), PNG);

  const r = correr("banco", "guardar", "tres");
  assert.equal(r.status, 0, r.stderr);
  const banco = JSON.parse(fs.readFileSync(path.join(raiz, "laminas", "_banco", "banco.json"), "utf8"));
  const de = n => banco.find(b => b.nombre === n)?.archivos.sort();
  assert.deepEqual(de("Linear"), ["linear-2.png", "linear-animaciones.json", "linear-tira.png", "linear.png", "linear.webm"]);
  assert.deepEqual(de("Linear app"), ["linear-app.png"]);
  assert.deepEqual(de("https://stripe.com/pricing"), ["stripe-com.png"]);
});

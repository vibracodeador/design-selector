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
const fichas = () => { const d = path.join(raiz, "laminas", "_banco"); return fs.readdirSync(d).filter(x => fs.existsSync(path.join(d, x, "ficha.json"))).map(x => JSON.parse(fs.readFileSync(path.join(d, x, "ficha.json"), "utf8"))); };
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

  // buscar: por pieza y sin tildes; lo que no hay sale con código 2 (esa referencia no está capturada)
  r = correr("banco", "FILTROS");
  assert.match(r.stdout, /Notion filtros \[producto\] https:\/\/notion\.so\/x/);
  r = correr("banco", "calendario");
  assert.equal(r.status, 2);
  assert.match(r.stdout, /pasos\/rapido\.md/);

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
  const banco = fichas();
  const de = n => banco.find(b => b.nombre === n)?.archivos.sort();
  assert.deepEqual(de("Linear"), ["linear-2.png", "linear-animaciones.json", "linear-tira.png", "linear.png", "linear.webm"]);
  assert.deepEqual(de("Linear app"), ["linear-app.png"]);
  assert.deepEqual(de("stripe.com"), ["stripe-com.png"]);
});

// Una lámina con estas referencias, cada una con su captura si trae `png`.
const lamina = (n, letra, referencias, titulo = `${letra} · `) => {
  assert.equal(correr("nueva", n, letra, "2").status, 0);
  const f = path.join(dir(n), "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8")), refs = path.join(dir(n), "referencias");
  fs.mkdirSync(refs, { recursive: true });
  for (const { png, nombre } of referencias) if (png) fs.writeFileSync(path.join(refs, `${nombre}.png`), png);
  fs.writeFileSync(f, JSON.stringify({ ...l, titulo, referencias: referencias.map(({ png, ...r }) => r) }));
};
const leerRefs = n => JSON.parse(fs.readFileSync(path.join(dir(n), "lamina.json"), "utf8")).referencias;
const otra = Buffer.concat([PNG, Buffer.from("x")]);

test("dos referencias con el mismo nombre y distinta página no se pisan; la misma página suma sus piezas", () => {
  lamina("cuatro", "D", [{ nombre: "vercel", url: "https://vercel.com/", tipo: "producto", muestra: "El menú de arriba con su botón", piezas: ["menú"], png: PNG }]);
  lamina("cinco", "E", [{ nombre: "vercel", url: "https://vercel.com/pricing", tipo: "producto", muestra: "Los tres planes en columnas", piezas: ["precios"], png: otra }]);
  lamina("seis", "F", [{ nombre: "vercel-otra-vez", url: "https://vercel.com", tipo: "producto", muestra: "El menú de arriba con su botón", piezas: ["cabecera"], png: PNG }]);
  for (const n of ["cuatro", "cinco", "seis"]) assert.equal(correr("banco", "guardar", n).status, 0);
  const v = fichas().filter(b => b.url.startsWith("https://vercel.com")).sort((a, b) => a.nombre.localeCompare(b.nombre));
  assert.deepEqual(v.map(b => b.nombre), ["vercel", "vercel v2"]);
  assert.deepEqual(v[0].piezas, ["menú", "cabecera"]);
  assert.deepEqual(v[1].archivos, ["vercel-v2.png"]);
});

test("investigar saca del banco lo que ya está, sin navegador, y completa la lámina con el nombre que lleva ahí", () => {
  lamina("siete", "G", [{ nombre: "planes", url: "https://vercel.com/pricing", tipo: "", muestra: "" }]);
  const r = correr("investigar", "siete");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /planes: planes\.png \(del banco, capturada el \d{4}-\d\d-\d\d/);
  assert.match(r.stdout, /Todo salió del banco/);
  assert.deepEqual(fs.readFileSync(path.join(dir("siete"), "referencias", "planes.png")), otra);
  assert.equal(leerRefs("siete")[0].muestra, "Los tres planes en columnas");
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir("siete"), "referencias", "resultado.json"), "utf8"))[0].nombre, "planes");
});

test("traer: lo vencido y lo que se captura de otra forma se vuelve a capturar", async () => {
  process.env.LAMINAS_RAIZ = raiz; process.env.LAMINAS_SIN_RED = "1";
  const { traer, VENCE_DIAS } = await import("../skills/design-selector/scripts/banco.mjs");
  const l = { nombre: "siete" }, r = { nombre: "planes", url: "https://vercel.com/pricing" };
  assert.equal(traer(l, [r]).traidas.length, 1);
  assert.equal(traer(l, [r], Date.now() + (VENCE_DIAS + 2) * 864e5).faltan.length, 1);
  const x = traer(l, [{ ...r, selector: ".plan" }]);
  assert.equal(x.faltan.length, 1);
  assert.deepEqual(x.delSitio["vercel.com"].sort(), ["vercel", "vercel v2"]);
});

test("buscar entiende plurales y el tema de la lámina, y si no hay nada exacto muestra lo parecido", () => {
  lamina("ocho", "H", [{ nombre: "mercury", url: "https://mercury.com/", tipo: "producto", muestra: "Renglones con monto a la derecha", png: PNG }], "H · Los movimientos de la caja");
  assert.equal(correr("banco", "guardar", "ocho").status, 0);
  assert.match(correr("banco", "movimiento").stdout, /mercury/);
  const r = correr("banco", "renglones", "calendario");
  assert.equal(r.status, 2);
  assert.match(r.stdout, /Lo más parecido:\nmercury/);
  assert.match(correr("banco").stdout, /El banco tiene \d+ referencias/);
});

test("importar suma las láminas del proyecto y deja afuera lo de la propia máquina", () => {
  lamina("nueve", "I", [
    { nombre: "mia", url: "http://localhost:3000/ventas", tipo: "producto", muestra: "La página del proyecto", png: PNG },
    { nombre: "arc", url: "https://arc.net/", tipo: "producto", muestra: "La barra de costado con pestañas", png: PNG },
  ]);
  assert.match(correr("banco", "importar").stdout, /1 referencias nuevas/);
  assert.ok(fichas().some(b => b.nombre === "arc") && !fichas().some(b => b.nombre === "mia"));
});

test("el banco viejo de un proyecto pasa una sola vez al común", t => {
  const viejo = fs.mkdtempSync(path.join(os.tmpdir(), "banco-viejo-")), comun = path.join(viejo, "comun");
  t.after(() => fs.rmSync(viejo, { recursive: true, force: true }));
  fs.writeFileSync(path.join(viejo, "laminas.config.json"), '{ "banco": "comun" }');
  const d = path.join(viejo, "laminas", "_banco");
  fs.mkdirSync(path.join(d, "linear"), { recursive: true });
  fs.writeFileSync(path.join(d, "linear", "linear.png"), PNG);
  fs.writeFileSync(path.join(d, "banco.json"), JSON.stringify([{ nombre: "linear", url: "https://linear.app/", tipo: "producto", muestra: "La lista de tareas", piezas: ["lista"], captura: {}, archivos: ["linear.png"], fecha: "2026-12-22", deLamina: "x" }]));
  const c = () => spawnSync(process.execPath, [S, "banco", "lista"], { cwd: viejo, encoding: "utf8", timeout: 30000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: viejo } }).stdout;
  assert.match(c(), /pasó al común de todos los proyectos: 1 referencias[^]*linear \[producto\]/);
  assert.doesNotMatch(c(), /pasó al común/);
  assert.ok(fs.existsSync(path.join(comun, "linear", "linear.png")) && fs.existsSync(path.join(d, "banco.json")));
});

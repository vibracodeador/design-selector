// Pruebas del control de `abrir`: qué lámina se deja mostrar y cuál no.
import { test } from "node:test";
import assert from "node:assert/strict";
import { controlarFuentes, controlarReferencias, controlarRevision, mismaPagina, juzgar, comprobarEnlaces, enlacesDe } from "../skills/design-selector/scripts/control.mjs";

const fund = [{ nombre: "Ley de Jakob", texto: "La gente espera que funcione como los sitios que ya usa.", url: "https://lawsofux.com/jakobs-law/" }];
const op = (id, fuente, extra = {}) => ({ id, rotulo: `Opción ${id}`, fuente, cambios: ["Una cosa que trae", "Otra cosa que trae"], fundamentos: fund, ...extra });
const lamina = (opciones, extra = {}) => ({ titulo: "T", pregunta: "¿Cuál?", opciones, ...extra });
const buena = () => lamina([
  op("A1", "como en https://ejemplo.com/a", { recomendada: true }),
  op("A2", "como en https://otro.com/b"),
  op("A3", "propia: el proyecto ya usa este orden en otra pantalla"),
]);

test("una lámina investigada pasa", () => {
  assert.deepEqual(controlarFuentes(buena(), { capturadas: 2 }), []);
});

const refs = () => [
  { nombre: "uno", url: "https://ejemplo.com/a", muestra: "La barra en una tarjeta con aire" },
  { nombre: "dos", url: "https://www.otro.com/b/", muestra: "La barra pegada al borde de abajo" },
];
const capt = (...con) => con.map(c => ({ capturas: c ? ["x.png"] : [] }));

test("cada link con su captura y cada captura dice qué muestra: pasa", () => {
  assert.deepEqual(controlarReferencias({ ...buena(), referencias: refs() }, capt(true, true)), []);
});

test("una captura que no salió no abre, salvo que diga por qué", () => {
  const l = { ...buena(), referencias: refs() };
  assert.match(controlarReferencias(l, capt(true, false)).join("\n"), /«dos» no tiene captura/);
  l.referencias[1] = { nombre: "dos", url: "https://otro.com/b", sinCaptura: "pide iniciar sesión" };
  assert.deepEqual(controlarReferencias(l, capt(true, false)), []);
});

test("una captura sin decir qué muestra no abre", () => {
  const l = { ...buena(), referencias: refs() };
  delete l.referencias[0].muestra;
  assert.match(controlarReferencias(l, capt(true, true)).join("\n"), /«uno» no dice qué muestra/);
});

test("un link citado sin captura no abre, ni una referencia que nadie usa", () => {
  const l = { ...buena(), referencias: [refs()[0], { nombre: "tres", url: "https://tres.com", muestra: "Algo que ninguna opción usa" }] };
  const f = controlarReferencias(l, capt(true, true)).join("\n");
  assert.match(f, /A2: su "fuente" cita https:\/\/otro\.com\/b y no hay captura/);
  assert.match(f, /«tres» no la usa ninguna opción/);
});

test("la misma página con www, barra final o ancla; otra del mismo sitio, no", () => {
  assert.ok(mismaPagina("https://www.a.com/x/", "https://a.com/x#y"));
  assert.ok(!mismaPagina("https://a.com/x", "https://a.com/z"));
});

test("la revisión dice si cada captura muestra lo que promete", () => {
  const l = { ...buena(), referencias: refs() }, texto = "## A1\n## A2\n## A3\n## Aplicado\n";
  assert.match(controlarRevision(l, texto).join("\n"), /## Referencias/);
  assert.deepEqual(controlarRevision(l, "## Referencias\n- uno: sí\n" + texto), []);
});

test("sin capturas no abre", () => {
  const f = controlarFuentes(buena(), { capturadas: 0 });
  assert.ok(f.some(x => /referencia\(s\) capturada/.test(x)), f.join("\n"));
});

test("más de dos opciones propias no abre", () => {
  const l = lamina([
    op("A1", "https://a.com", { recomendada: true }), op("A2", "https://b.com"), op("A3", "https://c.com"),
    op("A4", "propia: una razón del proyecto bien dicha"), op("A5", "propia: otra razón del proyecto bien dicha"), op("A6", "propia: y una tercera razón del proyecto"),
  ]);
  const f = controlarFuentes(l, { capturadas: 3 });
  assert.ok(f.some(x => /3 opciones «propia»/.test(x)), f.join("\n"));
});

test("la mayoría tiene que tener links leídos", () => {
  const l = lamina([
    op("A1", "https://a.com", { recomendada: true }),
    op("A2", "propia: una razón del proyecto bien dicha"),
    op("A3", "usuario: la que trajo de su otra app"),
    op("A4", "propia: otra razón del proyecto bien dicha"),
  ]);
  const f = controlarFuentes(l, { capturadas: 2 });
  assert.ok(f.some(x => /solo 1 de 4 opciones/.test(x)), f.join("\n"));
});

test("una propia que nombra un link sigue contando como propia", () => {
  const l = lamina([op("A1", "propia: sale de https://a.com pero cambiado", { recomendada: true }), op("A2", "propia: otra razón con https://b.com")]);
  const f = controlarFuentes(l, { capturadas: 2 });
  assert.ok(f.some(x => /solo 0 de 2/.test(x)), f.join("\n"));
});

test("estándar con un solo sitio no abre", () => {
  const l = buena(); l.opciones[0].estandar = true;
  assert.ok(controlarFuentes(l, { capturadas: 2 }).some(x => /"estandar" va solo/.test(x)));
});

test("falta la recomendada, o hay dos", () => {
  const l = buena(); l.opciones[0].recomendada = false;
  assert.ok(controlarFuentes(l, { capturadas: 2 }).some(x => /y una sola/.test(x)));
  l.opciones[0].recomendada = l.opciones[1].recomendada = true;
  assert.ok(controlarFuentes(l, { capturadas: 2 }).some(x => /hay 2/.test(x)));
});

test("rótulo, cambios, pregunta y fundamentos con sus topes", () => {
  const l = buena();
  l.opciones[0].rotulo = "x".repeat(71);
  l.opciones[1].cambios = ["uno solo"];
  l.opciones[2].fundamentos = [{ nombre: "Sin link", texto: "algo" }];
  l.pregunta = "p".repeat(221);
  const f = controlarFuentes(l, { capturadas: 2 }).join("\n");
  assert.match(f, /A1: el "rotulo" tiene 71/);
  assert.match(f, /A2: "cambios" lleva de 2 a 6/);
  assert.match(f, /A3: falta "fundamentos"/);
  assert.match(f, /la "pregunta" tiene 221/);
});

test("un cambio puede ser un texto o { texto, marca }: los dos cuentan igual", () => {
  const l = buena();
  l.opciones[0].cambios = [{ texto: "Pro levantado", marca: ".plan-pro" }, "Sin puntos abajo"];
  assert.deepEqual(controlarFuentes(l, { capturadas: 2 }), []);
  l.opciones[0].cambios = [{ texto: "x".repeat(91), marca: ".a" }, { texto: "ok", marca: ".b" }];
  assert.match(controlarFuentes(l, { capturadas: 2 }).join("\n"), /A1: el cambio .* tiene 91 letras/);
  l.opciones[0].cambios = [{ texto: "solo", marca: ".a" }];
  assert.match(controlarFuentes(l, { capturadas: 2 }).join("\n"), /A1: "cambios" lleva de 2 a 6/);
});

test("un link muerto no abre; uno dudoso sí", () => {
  const l = buena();
  assert.ok(controlarFuentes(l, { capturadas: 2, enlaces: { "https://ejemplo.com/a": { estado: "muerto", detalle: "respondió 404" } } }).some(x => /no existe/.test(x)));
  assert.deepEqual(controlarFuentes(l, { capturadas: 2, enlaces: { "https://ejemplo.com/a": { estado: "dudoso", detalle: "403" } } }), []);
});

test("confirmación no se controla", () => {
  assert.deepEqual(controlarFuentes({ confirmacion: true, opciones: [{ id: "A1" }] }), []);
});

test("juzgar: 404 y DNS son muertos; 403 y tiempo, dudosos", () => {
  assert.equal(juzgar(200).estado, "ok");
  assert.equal(juzgar(404).estado, "muerto");
  assert.equal(juzgar(403).estado, "dudoso");
  assert.equal(juzgar(0, Object.assign(new Error("x"), { cause: { code: "ENOTFOUND" } })).estado, "muerto");
  assert.equal(juzgar(0, Object.assign(new Error("x"), { name: "TimeoutError" })).estado, "dudoso");
});

test("comprobarEnlaces usa la cache y pide solo lo que falta", async () => {
  const pedidos = [];
  const buscar = async u => { pedidos.push(u); return { status: u.includes("no-hay") ? 404 : 200, body: null }; };
  const cache = { "https://ya.com": { estado: "ok", hora: Date.now() } };
  const r = await comprobarEnlaces(["https://ya.com", "https://nuevo.com", "https://no-hay.com"], { cache, buscar });
  assert.deepEqual(pedidos.sort(), ["https://no-hay.com", "https://nuevo.com"]);
  assert.equal(r["https://no-hay.com"].estado, "muerto");
  assert.equal(r["https://ya.com"].estado, "ok");
});

test("enlacesDe junta fuentes y fundamentos sin repetir", () => {
  assert.deepEqual(enlacesDe(buena()).sort(), ["https://ejemplo.com/a", "https://lawsofux.com/jakobs-law/", "https://otro.com/b"]);
});

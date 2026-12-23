// Pruebas del control de `abrir`: qué lámina se deja mostrar y cuál no.
import { test } from "node:test";
import assert from "node:assert/strict";
import { controlarFuentes, controlarReferencias, controlarRevision, controlarMarcas, mismaPagina, juzgar, comprobarEnlaces, enlacesDe } from "../skills/design-selector/scripts/control.mjs";

const fund = [{ nombre: "Ley de Jakob", texto: "La gente espera que funcione como los sitios que ya usa.", url: "https://lawsofux.com/jakobs-law/" }];
const op = (id, fuente, extra = {}) => ({ id, rotulo: `Opción ${id}`, fuente, cambios: ["Una cosa que trae", "Otra cosa que trae"], fundamentos: fund, ...extra });
const lamina = (opciones, extra = {}) => ({ titulo: "T", pregunta: "¿Cuál?", opciones, ...extra });
const buena = () => lamina([
  op("A1", "como en https://ejemplo.com/a", { recomendada: true }),
  op("A2", "como en https://otro.com/b"),
  op("A3", "como el shot de https://dribbble.com/shots/1-barra"),
]);

test("una lámina investigada pasa", () => {
  assert.deepEqual(controlarFuentes(buena(), { capturadas: 3 }), []);
});

const refs = () => [
  { nombre: "uno", url: "https://ejemplo.com/a", tipo: "producto", toma: "La forma de la barra", muestra: "La barra en una tarjeta con aire" },
  { nombre: "dos", url: "https://www.otro.com/b/", tipo: "producto", toma: "La forma de la barra", muestra: "La barra pegada al borde de abajo" },
  { nombre: "tres", url: "https://dribbble.com/shots/1-barra", tipo: "diseñador", autor: "Estudio Uno", toma: "La forma de la barra", muestra: "La barra flotando sobre la foto" },
];
const capt = (...con) => con.map(c => ({ capturas: c ? ["x.png"] : [] }));

test("cada link con su captura y cada captura dice qué muestra: pasa", () => {
  assert.deepEqual(controlarReferencias({ ...buena(), referencias: refs() }, capt(true, true, true)), []);
});

test("una captura que no salió no abre, y con su motivo tampoco cuenta como diseño real", () => {
  const l = { ...buena(), referencias: refs() };
  assert.match(controlarReferencias(l, capt(true, false, true)).join("\n"), /«dos» no tiene captura/);
  l.referencias[1] = { nombre: "dos", url: "https://otro.com/b", tipo: "producto", sinCaptura: "pide iniciar sesión" };
  const f = controlarReferencias(l, capt(true, false, true)).join("\n");
  assert.doesNotMatch(f, /«dos» no tiene captura/);
  assert.match(f, /A2: no sale de ningún diseño real/);
});

test("una captura sin decir qué muestra no abre", () => {
  const l = { ...buena(), referencias: refs() };
  delete l.referencias[0].muestra;
  assert.match(controlarReferencias(l, capt(true, true, true)).join("\n"), /«uno» no dice qué muestra/);
});

test("un link citado sin captura no abre, ni una referencia que nadie usa", () => {
  const l = { ...buena(), referencias: [refs()[0], refs()[2], { nombre: "cuatro", url: "https://cuatro.com", tipo: "producto", toma: "La forma de la barra", muestra: "Algo que ninguna opción usa" }] };
  const f = controlarReferencias(l, capt(true, true, true)).join("\n");
  assert.match(f, /A2: su "fuente" cita https:\/\/otro\.com\/b y no hay captura/);
  assert.match(f, /«cuatro» no la usa ninguna opción/);
});

test("cada referencia dice qué es, y la de un diseñador dice quién", () => {
  const l = { ...buena(), referencias: refs() };
  delete l.referencias[0].tipo;
  delete l.referencias[2].autor;
  const f = controlarReferencias(l, capt(true, true, true)).join("\n");
  assert.match(f, /«uno» no dice qué es/);
  assert.match(f, /«tres» es de un diseñador y no dice quién/);
});

test("una opción que sale solo de una librería o una guía no abre", () => {
  const l = { ...buena(), referencias: refs() };
  l.referencias[1] = { ...l.referencias[1], tipo: "sistema" };
  const f = controlarReferencias(l, capt(true, true, true)).join("\n");
  assert.match(f, /A2: no sale de ningún diseño real/);
  assert.match(f, /hay 2 diseño\(s\) real\(es\)/);
});

test("la opción del usuario no necesita un diseño real", () => {
  const l = { ...buena(), referencias: refs() };
  l.opciones.push(op("A4", "usuario: la que trajo de su otra app"));
  assert.deepEqual(controlarReferencias(l, capt(true, true, true)), []);
});

test("una opción de usuario y proyecto, sin links, abre sin referencias externas ni mínimo de diseños reales", () => {
  const l = lamina([
    op("A1", "usuario: barras de los estados negras; proyecto: el cuadradito de color del ícono, como ya está", { recomendada: true }),
    op("A2", "proyecto: la barra clara que ya tiene el producto, con sus colores actuales"),
  ]);
  assert.deepEqual(controlarFuentes(l, { capturadas: 0 }), []);
  assert.deepEqual(controlarReferencias(l, []), []);
});

test("el mínimo de diseños reales vale solo para lo que sale de afuera, y no pide más que opciones de afuera", () => {
  const l = { ...buena(), referencias: refs() };
  l.opciones.push(op("A4", "usuario: la que trajo de su otra app"), op("A5", "proyecto: la pieza que ya existe en el producto"));
  assert.deepEqual(controlarReferencias(l, capt(true, true, true)), []);
  const una = { ...lamina([op("A1", "https://ejemplo.com/a", { recomendada: true }), op("A2", "usuario: la que trajo de su otra app")]), referencias: [refs()[0]] };
  assert.deepEqual(controlarReferencias(una, capt(true)), []);
  assert.deepEqual(controlarFuentes(una, { capturadas: 1 }), []);
});

test("una opción mezclada (usuario + link) sigue pidiendo captura del link", () => {
  const l = { ...lamina([op("A1", "usuario: barras negras; la flecha de https://ejemplo.com/a", { recomendada: true }), op("A2", "proyecto: lo que ya hay en la pantalla actual")]), referencias: [] };
  assert.match(controlarReferencias(l, []).join("\n"), /A1: su "fuente" cita https:\/\/ejemplo\.com\/a y no hay captura/);
});

test("cada referencia dice qué se toma de ahí, en 60 letras o menos", () => {
  const l = { ...buena(), referencias: refs() };
  delete l.referencias[0].toma;
  l.referencias[1].toma = "x".repeat(61);
  const f = controlarReferencias(l, capt(true, true, true)).join("\n");
  assert.match(f, /«uno» no dice qué se toma de ahí/);
  assert.match(f, /la "toma" de «dos» tiene 61 letras/);
});

test("una fuente sin link necesita usuario: o proyecto:", () => {
  const l = lamina([op("A1", "algo que se me ocurrió, sin más"), op("A2", "proyecto: la barra clara que ya tiene el producto"), op("A3", "https://ejemplo.com/a", { recomendada: true })]);
  const f = controlarFuentes(l, { capturadas: 2 }).join("\n");
  assert.match(f, /A1: falta "fuente"/);
  assert.doesNotMatch(f, /A2:/);
});

test("dos piezas de autores distintos en la misma galería cuentan como dos", () => {
  const l = lamina([
    op("A1", "https://dribbble.com/shots/1", { recomendada: true }), op("A2", "https://dribbble.com/shots/2"), op("A3", "https://dribbble.com/shots/3"),
  ], { referencias: [1, 2, 3].map(i => ({ nombre: `s${i}`, url: `https://dribbble.com/shots/${i}`, tipo: "diseñador", autor: i === 3 ? "Ana" : `Autor ${i}`, toma: "La forma de la barra", muestra: "La barra flotando sobre la foto" })) });
  assert.deepEqual(controlarReferencias(l, capt(true, true, true)), []);
  l.referencias[2].autor = "Autor 2";
  assert.match(controlarReferencias(l, capt(true, true, true)).join("\n"), /hay 2 diseño/);
});

test("la misma página con www, barra final o ancla; otra del mismo sitio, no", () => {
  assert.ok(mismaPagina("https://www.a.com/x/", "https://a.com/x#y"));
  assert.ok(!mismaPagina("https://a.com/x", "https://a.com/z"));
});

test("la revisión dice si cada captura muestra lo que promete", () => {
  const l = { ...buena(), referencias: refs() }, texto = "## A1\n## A2\n## A3\n## Aplicado\n";
  assert.match(controlarRevision(l, texto).join("\n"), /## Referencias/);
  assert.match(controlarRevision(l, "## Referencias\n- uno: sí\n" + texto).join("\n"), /## Distintas/);
  assert.deepEqual(controlarRevision(l, "## Referencias\n- uno: sí\n## Distintas\nsí\n" + texto), []);
});

test("sin capturas no abre", () => {
  const f = controlarFuentes(buena(), { capturadas: 0 });
  assert.ok(f.some(x => /referencia\(s\) capturada/.test(x)), f.join("\n"));
});

test("ninguna opción «propia», aunque nombre un link", () => {
  const l = lamina([
    op("A1", "https://a.com", { recomendada: true }),
    op("A2", "propia: una razón del proyecto bien dicha"),
    op("A3", "propia: sale de https://b.com pero cambiado"),
  ]);
  const f = controlarFuentes(l, { capturadas: 3 }).join("\n");
  assert.match(f, /A2: «propia» ya no va/);
  assert.match(f, /A3: «propia» ya no va/);
  assert.doesNotMatch(f, /A1:/);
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
  l.opciones[1].cambios = ["1", "2", "3", "4", "5", "6", "7"];
  l.opciones[2].fundamentos = [{ nombre: "Sin link", texto: "algo" }];
  l.pregunta = "p".repeat(221);
  const f = controlarFuentes(l, { capturadas: 2 }).join("\n");
  assert.match(f, /A1: el "rotulo" tiene 71/);
  assert.match(f, /A2: "cambios" lleva los renglones útiles/);
  assert.match(f, /A3: falta "fundamentos"/);
  assert.match(f, /la "pregunta" tiene 221/);
});

test("un cambio puede ser un texto o { texto, marca }: los dos cuentan igual", () => {
  const l = buena();
  l.opciones[0].cambios = [{ texto: "Pro levantado", marca: ".plan-pro" }, "Sin puntos abajo"];
  assert.deepEqual(controlarFuentes(l, { capturadas: 2 }), []);
  l.opciones[0].cambios = [{ texto: "x".repeat(91), marca: ".a" }, { texto: "ok", marca: ".b" }];
  assert.match(controlarFuentes(l, { capturadas: 2 }).join("\n"), /A1: el cambio .* tiene 91 letras/);
  // Un solo renglón útil vale: no se completa para llegar a un número
  l.opciones[0].cambios = [{ texto: "solo", marca: ".a" }];
  assert.doesNotMatch(controlarFuentes(l, { capturadas: 2 }).join("\n"), /A1: "cambios"/);
});

test("un link muerto no abre; uno dudoso sí", () => {
  const l = buena();
  assert.ok(controlarFuentes(l, { capturadas: 2, enlaces: { "https://ejemplo.com/a": { estado: "muerto", detalle: "respondió 404" } } }).some(x => /no existe/.test(x)));
  assert.deepEqual(controlarFuentes(l, { capturadas: 2, enlaces: { "https://ejemplo.com/a": { estado: "dudoso", detalle: "403" } } }), []);
});

test("confirmación no se controla", () => {
  assert.deepEqual(controlarFuentes({ confirmacion: true, opciones: [{ id: "A1" }] }), []);
});

test("la propuesta del modo directo es una sola opción, sin recomendada, y se controla igual", () => {
  const p = (...ops) => lamina(ops, { directo: true });
  assert.deepEqual(controlarFuentes(p(op("A1", "https://ejemplo.com/a https://otro.com/b")), { capturadas: 2 }), []);
  assert.match(controlarFuentes(p(op("A1", "https://ejemplo.com/a"), op("A2", "https://otro.com/b")), { capturadas: 2 }).join("\n"), /una sola opción/);
  // no se salta el control: sin fuente ni fundamentos, no abre
  assert.match(controlarFuentes(p(op("A1", "", { fundamentos: [] })), { capturadas: 2 }).join("\n"), /falta "fuente"[\s\S]*falta "fundamentos"/);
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
  assert.deepEqual(enlacesDe(buena()).sort(), ["https://dribbble.com/shots/1-barra", "https://ejemplo.com/a", "https://lawsofux.com/jakobs-law/", "https://otro.com/b"]);
});

test("un renglón sin marca se nombra con su opción y su número, también en una confirmación", () => {
  const o = { id: "A1", cambios: [{ texto: "Con marca", marca: ".a" }, "Sin marca", { texto: "Vacía", marca: " " }] };
  const f = controlarMarcas({ confirmacion: true, opciones: [o] });
  assert.equal(f.length, 2);
  assert.match(f[0], /^A1, renglón 2 \(«Sin marca»\): no tiene "marca"/);
  assert.match(f[1], /^A1, renglón 3 /);
  // Ya leída: los textos en "cambios" y los selectores en "marcas"
  assert.deepEqual(controlarMarcas({ opciones: [{ id: "A1", cambios: ["x"], marcas: [".a"] }] }), []);
});

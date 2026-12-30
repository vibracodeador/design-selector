// Pruebas de punta a punta: los comandos en un proyecto de mentira, el servidor y la página en un navegador real.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 4800 + Math.floor(Math.random() * 150);
let raiz;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 30000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz } });
const dir = n => path.join(raiz, "laminas", n);
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");

// La revisión de diseño por agente que `abrir` exige: una sección por opción y lo aplicado.
const REVISION = "# Revisión\n\n## A1\nNada.\n\n## A2\nNada.\n\n## Referencias\n- A1 ← sitio-uno: sí\n- A1 ← Sitio Dos: sí\n- A2 ← sitio-tres: sí\n\n## Distintas\nSí.\n\n## Aplicado\nNada que arreglar.\n";
function completar(n, idioma, { revision = REVISION } = {}) {
  const f = path.join(dir(n), "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  Object.assign(l, {
    titulo: "A · Botón de pagar", pregunta: "¿Dónde va el botón?", idioma,
    referencias: [{ nombre: "sitio-uno", url: "https://uno.example", tipo: "producto", toma: "La forma de la barra", muestra: "La primera forma, entera" }, { nombre: "Sitio Dos", url: "https://dos.example", tipo: "producto", toma: "La forma de la barra", muestra: "La segunda forma, entera" }, { nombre: "sitio-tres", url: "https://tres.example", tipo: "producto", toma: "La forma de la barra", muestra: "La tercera forma, entera" }],
    opciones: [
      { id: "A1", rotulo: "Botón abajo, ancho completo", fuente: "como https://uno.example y https://dos.example", recomendada: true, cambios: [{ texto: "Ancho completo", marca: "body > *", de: ["sitio-uno", "Sitio Dos"] }, { texto: "Fijo abajo", marca: "body > *" }], fundamentos: fund },
      { id: "A2", rotulo: "Botón a la derecha", fuente: "como https://tres.example", cambios: [{ texto: "A la derecha", marca: "body > *", de: "sitio-tres" }, { texto: "Más chico", marca: "body > *" }], fundamentos: fund },
    ],
  });
  fs.writeFileSync(f, JSON.stringify(l));
  fs.mkdirSync(path.join(dir(n), "referencias"), { recursive: true });
  // investigar guarda con el nombre pasado a slug ("Sitio Dos" → sitio-dos-1.png)
  fs.writeFileSync(path.join(dir(n), "referencias", "sitio-uno.png"), PNG);
  fs.writeFileSync(path.join(dir(n), "referencias", "sitio-dos-1.png"), PNG);
  fs.writeFileSync(path.join(dir(n), "referencias", "sitio-tres.png"), PNG);
  fs.writeFileSync(path.join(dir(n), "A1.html"), "<button>Pagar</button>");
  fs.writeFileSync(path.join(dir(n), "A2.html"), "<button>Pagar</button>");
  if (revision) fs.writeFileSync(path.join(dir(n), "revision.md"), revision);
}

before(() => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-prueba-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto: PUERTO }));
});
after(async () => {
  correr("parar");
  // En Windows el servidor tarda en soltar la carpeta (es su directorio de trabajo): se espera a que se apague.
  for (let i = 0; i < 40; i++) {
    try { fs.rmSync(raiz, { recursive: true, force: true }); return; }
    catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await new Promise(r => setTimeout(r, 250)); }
  }
  console.log("no se pudo borrar " + raiz);
});

test("nueva arma la carpeta y abrir se niega sin investigar (código 4)", () => {
  assert.equal(correr("nueva", "pago", "A", "2", "--idioma", "en").status, 0);
  assert.ok(fs.existsSync(path.join(dir("pago"), "A1.html")));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir("pago"), "lamina.json"), "utf8")).idioma, "en");
  const r = correr("abrir", "pago", "--sin-navegador");
  assert.equal(r.status, 4, r.stderr);
  assert.match(r.stderr, /referencia\(s\) capturada/);
  assert.equal(correr("nueva", "pago", "A", "2").status, 1, "no pisa una lámina que ya existe");
});

test("nueva deja la base del proyecto y un armar.mjs que escribe las opciones con los helpers", () => {
  const base = path.join(raiz, "laminas", "_base");
  assert.ok(fs.existsSync(path.join(base, "lamina.mjs")), "copia el armador genérico a la base del proyecto");
  assert.equal(fs.readFileSync(path.join(base, "iconos.json"), "utf8").trim(), "{}");
  // lo del proyecto (estilo e íconos) se respeta: no se pisa y la lámina siguiente lo recibe
  fs.writeFileSync(path.join(base, "estilo.css"), ".pieza-del-proyecto { color: red; }\n");
  fs.writeFileSync(path.join(base, "iconos.json"), JSON.stringify({ Check: '<path d="M5 12l5 5L20 7"/>' }));
  assert.equal(correr("nueva", "otra", "B", "2").status, 0);
  const css = fs.readFileSync(path.join(dir("otra"), "estilo.css"), "utf8");
  assert.match(css, /prefers-reduced-motion/, "trae la base genérica de la skill");
  assert.match(css, /\.pieza-del-proyecto/, "trae la base del proyecto");
  assert.match(css, /Lo propio de esta lámina/);
  assert.ok(JSON.parse(fs.readFileSync(path.join(base, "iconos.json"), "utf8")).Check, "no pisa los íconos del proyecto");
  const armar = path.join(dir("otra"), "armar.mjs");
  const src = fs.readFileSync(armar, "utf8");
  assert.match(src, /from "\.\.\/_base\/lamina\.mjs"/);
  fs.writeFileSync(armar, src.replace("B1: {},", 'B1: { t: "Hola <b>" },').replace("B2: {},", 'B2: { t: "Chau" },')
    .replace(/const cuerpo = [\s\S]*?`;\n/, 'const cuerpo = (id, o) => `<p>${esc(o.t)}${L.ico("Check")}</p>`;\n'));
  const r = spawnSync(process.execPath, [armar], { encoding: "utf8", timeout: 20000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(dir("otra"), "B1.html"), "utf8"), /<p>Hola &lt;b&gt;<svg class="ico"/);
  // una opción de más o de menos respecto de lamina.json es un error claro
  fs.writeFileSync(armar, fs.readFileSync(armar, "utf8").replace('B2: { t: "Chau" },', ""));
  const mal = spawnSync(process.execPath, [armar], { encoding: "utf8", timeout: 20000 });
  assert.notEqual(mal.status, 0);
  assert.match(mal.stderr, /no coinciden \(faltan: B2/);
  fs.rmSync(dir("otra"), { recursive: true, force: true });
});

test("abrir se niega sin la revisión de diseño por agente (código 6), ni con --igual", () => {
  correr("nueva", "revi", "R", "2");
  completar("revi", "es-AR", { revision: null });
  let r = correr("abrir", "revi", "--sin-navegador", "--igual");
  assert.equal(r.status, 6, r.stderr);
  assert.match(r.stderr, /falta revision\.md/);
  // A medias: una opción sin revisar y sin decir qué se aplicó
  fs.writeFileSync(path.join(dir("revi"), "revision.md"), "## A1\nEl botón queda chico.\n");
  r = correr("abrir", "revi", "--sin-navegador");
  assert.equal(r.status, 6, r.stderr);
  assert.match(r.stderr, /no revisa A2/);
  assert.match(r.stderr, /## Aplicado/);
  assert.doesNotMatch(r.stderr, /no revisa A1/);
  // «## A10» no cuenta como la sección de A1
  fs.writeFileSync(path.join(dir("revi"), "revision.md"), "## A10\n## A2\n## Aplicado\nnada\n");
  assert.match(correr("abrir", "revi", "--sin-navegador").stderr, /no revisa A1\b/);
  fs.rmSync(dir("revi"), { recursive: true, force: true });
});

test("foto avisa los textos largos y las fuentes que abrir frenaría, y con todo en orden no dice nada", () => {
  correr("nueva", "larga", "A", "2");
  completar("larga", "es-AR");
  assert.doesNotMatch(correr("foto", "larga").stdout, /Textos y fuentes/);
  const f = path.join(dir("larga"), "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.opciones[0].rotulo = "x".repeat(71);
  l.opciones[1].cambios[0].texto = "y".repeat(91);
  fs.writeFileSync(f, JSON.stringify(l));
  const r = correr("foto", "larga");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Textos y fuentes \(abrir no muestra la lámina así\)[\s\S]*A1: el "rotulo" tiene 71 letras[\s\S]*A2: el cambio .* tiene 91 letras/);
  fs.rmSync(dir("larga"), { recursive: true, force: true });
});

let url;
test("abrir con todo completo levanta el servidor y da el link", () => {
  completar("pago", "en");
  const r = correr("abrir", "pago", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr);
  url = r.stdout.trim().split("\n").pop();
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/l\/pago$/);
});

test("el servidor: página en el idioma de la lámina, opciones, capturas y rutas cerradas", async () => {
  const base = new URL(url).origin;
  const pag = await (await fetch(url)).text();
  assert.match(pag, /<html lang="en">/);
  assert.match(pag, /"elegirMarcado":"Choose what's ticked"/);
  assert.equal((await fetch(base + "/l/pago/o/A1")).status, 200);
  assert.equal((await fetch(base + "/l/pago/o/Z9")).status, 404);
  assert.equal((await fetch(base + "/l/pago/a/referencias/sitio-dos-1.png")).status, 200);
  assert.equal((await fetch(base + "/l/pago/a/..%2F..%2Flaminas.config.json")).status, 403);
  const sinJson = await fetch(base + "/api/elegir", { method: "POST", body: "{}" });
  assert.equal(sinJson.status, 403, "un POST sin JSON (formulario de otra página) se rechaza");
  const otroOrigen = await fetch(base + "/api/elegir", { method: "POST", headers: { "content-type": "application/json", origin: "https://malo.example" }, body: "{}" });
  assert.equal(otroOrigen.status, 403);
});

test("elegir cambios sueltos queda en eleccion.json y leer lo arma", async () => {
  const base = new URL(url).origin;
  const r = await fetch(base + "/api/elegir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lamina: "pago", opcion: null, cambios: [{ opcion: "A1", i: 0, nota: "más alto" }, { opcion: "A2", i: 1 }], general: "en verde", notas: {} }) });
  assert.equal(r.status, 200);
  const leer = correr("leer", "pago").stdout;
  assert.match(leer, /cambios generales: en verde/);
  assert.match(leer, /A1: Ancho completo \(cambio: más alto\)/);
  assert.match(leer, /A2: Más chico/);
});

test("lo descartado queda en eleccion.json, leer lo lista y nueva y descartes lo recuerdan", async () => {
  const base = new URL(url).origin;
  const r = await fetch(base + "/api/elegir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lamina: "pago", opcion: null, cambios: [], notas: {},
    // A2 entera y un cambio de A1; el cambio de A2 sobra (ya va con la opción) y Z9 no existe
    descartes: { opciones: ["A2", "Z9"], cambios: [{ opcion: "A1", i: 1 }, { opcion: "A2", i: 0 }, { opcion: "A1", i: 9 }] } }) });
  assert.equal(r.status, 200);
  const e = JSON.parse(fs.readFileSync(path.join(dir("pago"), "eleccion.json"), "utf8"));
  assert.deepEqual(e.descartadas, { opciones: [{ opcion: "A2", rotulo: "Botón a la derecha" }], cambios: [{ opcion: "A1", cambio: "Fijo abajo" }] });
  const leer = correr("leer", "pago").stdout;
  assert.match(leer, /DESCARTÓ \(no reusar[^\n]*\n- A2 entera \(«Botón a la derecha»\)\n- A1: Fijo abajo\n\(/);
  assert.match(correr("descartes").stdout, /- pago · A2 entera[\s\S]*- pago · A1: Fijo abajo/);
  const nueva = correr("nueva", "siguiente", "S", "2");
  assert.equal(nueva.status, 0, nueva.stderr);
  assert.match(nueva.stdout, /Descartado por el usuario en láminas anteriores[\s\S]*- pago · A1: Fijo abajo/);
  fs.rmSync(dir("siguiente"), { recursive: true, force: true });
  // Sin nada descartado, la elección no lleva el campo
  await fetch(base + "/api/elegir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lamina: "pago", opcion: "A1", cambios: [], notas: {} }) });
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir("pago"), "eleccion.json"), "utf8")).descartadas, undefined);
  assert.doesNotMatch(correr("leer", "pago").stdout, /DESCARTÓ/);
});

test("iterar no elige: queda en eleccion.json con la partida y leer/esperar lo distinguen de una elección", async () => {
  const base = new URL(url).origin, post = b => fetch(base + "/api/elegir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lamina: "pago", ...b }) });
  assert.equal((await post({ iterar: true, cambios: [], notas: {} })).status, 400, "sin partida no hay qué iterar");
  assert.equal((await post({ iterar: true, desde: "Z9", cambios: [], notas: {} })).status, 400);
  // Varias: lo marcado de A1 y A2, con nota por cambio, por opción y cambios generales
  let r = await post({ iterar: true, opcion: "A1", cambios: [{ opcion: "A1", i: 0, nota: "más alto" }, { opcion: "A2", i: 1 }], notas: { A1: "probá sin borde" }, general: "en verde" });
  assert.equal(r.status, 200);
  const e = await r.json();
  assert.equal(e.iterar, true);
  assert.equal(e.opcion, null, "iterar no elige ninguna");
  assert.deepEqual(e.desde, ["A1", "A2"]);
  let leer = correr("leer", "pago").stdout;
  assert.match(leer, /^ITERAR \(no eligió\): quiere otra vuelta sobre A1 y A2 \(con estos cambios marcados\):/);
  assert.match(leer, /- A1: Ancho completo \(cambio: más alto\)/);
  assert.match(leer, /cambios generales: en verde/);
  assert.match(leer, /nota para A1: probá sin borde/);
  assert.doesNotMatch(leer, /eligió A/);
  // Una sola, sin nada marcado: la que se veía
  r = await post({ iterar: true, desde: "A2", cambios: [], notas: { A2: "más aire" } });
  assert.equal(r.status, 200);
  const esp = correr("esperar", "pago", "--tope", "1");
  assert.equal(esp.status, 0);
  assert.match(esp.stdout, /Eligió antes de este esperar:\nITERAR \(no eligió\): quiere otra vuelta sobre A2\n/);
  assert.match(esp.stdout, /nota para A2: más aire/);
  const hist = fs.readFileSync(path.join(dir("pago"), "historial.jsonl"), "utf8").trim().split("\n").map(x => JSON.parse(x));
  assert.deepEqual(hist.filter(x => x.iterar).map(x => x.desde), [["A1", "A2"], ["A2"]]);
});

test("esperar devuelve al toque una elección hecha antes y no leída; la ya leída no la repite", async () => {
  const base = new URL(url).origin;
  const r = await fetch(base + "/api/elegir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lamina: "pago", opcion: "A2", cambios: [], notas: {} }) });
  assert.equal(r.status, 200);
  const primero = correr("esperar", "pago", "--tope", "1");
  assert.equal(primero.status, 0);
  assert.match(primero.stdout, /Eligió antes de este esperar:\neligió A2/);
  const segundo = correr("esperar", "pago", "--tope", "1");
  assert.equal(segundo.status, 2);
  assert.match(segundo.stdout, /sin elección nueva/);
});

test("la página en un navegador real: sin errores, en castellano y elige", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  correr("nueva", "menu", "B", "2");
  completar("menu", "es-AR");
  const r = correr("abrir", "menu", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr);
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("no arrancó Chromium");
  try {
    const pg = await b.newPage({ viewport: { width: 1400, height: 900 } });
    const errores = [];
    pg.on("pageerror", e => errores.push(e.message));
    await pg.goto(r.stdout.trim().split("\n").pop());
    await pg.getByRole("button", { name: "Elegir A1" }).first().waitFor();
    const panel = pg.locator("#panel");
    assert.ok(await panel.getByText("Ninguna me sirve").isVisible());
    assert.ok(await panel.getByText("De uno.example, dos.example", { exact: true }).isVisible());
    assert.ok(await panel.getByText("Se toma:").first().isVisible(), "cada referencia dice qué se toma");
    await pg.keyboard.press("ArrowRight");
    assert.ok(await panel.getByText("De tres.example", { exact: true }).isVisible(), "A2 sale de un diseño real");
    await pg.getByRole("button", { name: "Elegir A2" }).last().click();
    await pg.locator("main.fin h1").filter({ hasText: "Listo" }).waitFor(); // el cartel, no el texto de la página: ahí está también el código
    assert.deepEqual(errores, []);
    const e = JSON.parse(fs.readFileSync(path.join(dir("menu"), "eleccion.json"), "utf8"));
    assert.equal(e.opcion, "A2");
    // «Iterar» junto a Elegir, en el panel y en la barra, con el mismo foco por teclado
    const p2 = await b.newPage({ viewport: { width: 1400, height: 900 } });
    await p2.goto(r.stdout.trim().split("\n").pop());
    await p2.getByRole("button", { name: "Iterar sobre A1" }).first().waitFor();
    assert.equal(await p2.getByRole("button", { name: "Iterar sobre A1" }).count(), 1, "solo la barra, la del panel sale con algo marcado");
    assert.equal(await p2.getByRole("button", { name: "Iterar sobre lo marcado" }).count(), 0);
    assert.ok(await p2.locator("#panel").getByText("Ninguna me sirve").isVisible());
    await p2.locator(".cambio label >> visible=true").first().click();
    assert.ok(await p2.locator("#pie").getByRole("button", { name: "Iterar sobre lo marcado" }).isVisible());
    await p2.locator(".cambio label >> visible=true").first().click();
    await p2.getByRole("button", { name: "Iterar sobre lo marcado" }).waitFor({ state: "detached" });
    await p2.locator("#nota").fill("más grande");
    await p2.locator("#elegir-barra [data-iterar]").focus();
    await p2.keyboard.press("Enter");
    await p2.locator("main.fin h1").filter({ hasText: "Listo" }).waitFor(); // el cartel, no el texto de la página: ahí está también el código
    const i = JSON.parse(fs.readFileSync(path.join(dir("menu"), "eleccion.json"), "utf8"));
    assert.equal(i.iterar, true);
    assert.deepEqual(i.desde, ["A1"]);
    assert.equal(i.notas.A1, "más grande");
    // Descartar: un cambio (queda tachado y no se marca) y la opción entera (no se elige); va con la elección
    const p3 = await b.newPage({ viewport: { width: 1400, height: 900 } });
    p3.on("pageerror", e => errores.push(e.message));
    await p3.goto(r.stdout.trim().split("\n").pop());
    const panel3 = p3.locator("#panel");
    await panel3.getByRole("button", { name: "Descartar: Fijo abajo" }).click();
    const fijo = panel3.locator(".cambio", { hasText: "Fijo abajo" });
    assert.match(await fijo.getAttribute("class"), /descartado/);
    assert.ok(await fijo.locator("input[type=checkbox]").isDisabled());
    assert.ok(await panel3.getByRole("button", { name: "Recuperar: Fijo abajo" }).isVisible());
    await p3.keyboard.press("ArrowRight");
    await panel3.getByRole("button", { name: "Descartar la opción" }).click();
    assert.ok(await panel3.getByRole("button", { name: "Recuperar" }).isVisible());
    assert.ok(await panel3.getByRole("button", { name: "Elegir A2" }).isDisabled(), "una opción descartada no se elige");
    assert.equal(await panel3.locator(".cambio.descartado").count(), 2, "sus cambios van tachados");
    await panel3.getByRole("button", { name: "Ninguna me sirve" }).click();
    await p3.locator("main.fin h1").filter({ hasText: "Listo" }).waitFor(); // el cartel, no el texto de la página: ahí está también el código
    const d = JSON.parse(fs.readFileSync(path.join(dir("menu"), "eleccion.json"), "utf8"));
    assert.deepEqual(d.descartadas, { opciones: [{ opcion: "A2", rotulo: "Botón a la derecha" }], cambios: [{ opcion: "A1", cambio: "Fijo abajo" }] });
    assert.deepEqual(errores, []);
  } finally { await b.close(); }
});

test("foto revisa cada opción en su iframe y nombra la que tiene problemas", t => {
  try { createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  correr("nueva", "fotito", "C", "2");
  completar("fotito", "es-AR");
  fs.writeFileSync(path.join(dir("fotito"), "A2.html"), `<p style="color:#bbb">gris muy claro</p>`);
  const r = correr("foto", "fotito");
  if (/Chromium|playwright install/i.test(r.stderr)) return t.skip("no arrancó Chromium");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /: 1 problema\(s\)/);
  assert.match(r.stdout, /A2: .*gris muy claro.*#bbbbbb sobre #ffffff/);
  assert.doesNotMatch(r.stdout, /A1:/);
});

test("abrir revisa: con un problema no abre (código 5) y --igual abre igual", t => {
  try { createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  correr("nueva", "guardia", "D", "2");
  completar("guardia", "es-AR");
  fs.writeFileSync(path.join(dir("guardia"), "A2.html"), `<p style="color:#bbb">gris muy claro</p>`);
  const r = correr("abrir", "guardia", "--sin-navegador");
  if (/Chromium|playwright install/i.test(r.stderr) && r.status === 0) return t.skip("no arrancó Chromium");
  assert.equal(r.status, 5, r.stderr);
  assert.match(r.stderr, /No se abre[\s\S]*A2: .*gris muy claro/);
  assert.doesNotMatch(r.stdout, /\/l\/guardia/);
  const igual = correr("abrir", "guardia", "--sin-navegador", "--igual");
  assert.equal(igual.status, 0, igual.stderr);
  assert.match(igual.stdout, /A2: .*gris muy claro[\s\S]*\/l\/guardia\s*$/);
});

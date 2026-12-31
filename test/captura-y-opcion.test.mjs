// «De dónde sale»: cada captura acercada a la zona que se toma, con un número que aparece sobre la opción solo al pasar
// por su tarjeta o por el renglón que sale de ella.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { controlarPares, vistaDe, recorteDe } from "../skills/design-selector/scripts/pares.mjs";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 5700 + Math.floor(Math.random() * 70);
let raiz, navegador;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 60000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(PUERTO) } });
const esperar = ms => new Promise(r => setTimeout(r, ms));

const ref = (nombre, extra) => ({ nombre, url: `https://${nombre}.example/p`, tipo: "producto", toma: "La forma de la barra", muestra: "La barra en una tarjeta con aire", ...extra });
const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
const lamina = () => ({
  titulo: "Captura", pregunta: "¿Cuál?",
  referencias: [ref("uno", { zona: [900, 600, 300, 100] }), ref("dos", { zona: [0, 0, 600, 200] })],
  opciones: [
    { id: "A1", rotulo: "Con dos", fundamentos: fund, recomendada: true, fuente: "la barra, como https://uno.example/p y https://dos.example/p; proyecto: el pie de hoy",
      cambios: [{ texto: "La barra arriba", marca: ".a", de: ["uno", "dos"] }, { texto: "El pie igual", marca: ".b" }, { texto: "El botón", marca: ".c", de: { nombre: "dos", toma: "El botón redondo", zona: [100, 700, 200, 80] } }] },
    { id: "A2", rotulo: "Del proyecto", fundamentos: fund, fuente: "proyecto: la pantalla de hoy", cambios: [{ texto: "La barra abajo", marca: ".a" }] },
  ],
});

before(async () => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-captura-"));
  try { navegador = await createRequire(import.meta.url)("playwright").chromium.launch(); } catch { return; }
  assert.equal(correr("nueva", "captura", "A", "2").status, 0);
  const d = path.join(raiz, "laminas", "captura"), f = path.join(d, "lamina.json");
  fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, "utf8")), ...lamina() }));
  fs.mkdirSync(path.join(d, "referencias"), { recursive: true });
  const pg = await navegador.newPage({ viewport: { width: 1440, height: 1000 } });
  await pg.setContent('<body style="margin:0;background:#dde"><h1>Captura</h1>');
  for (const n of ["uno", "dos"]) await pg.screenshot({ path: path.join(d, "referencias", `${n}.png`) });
  await pg.close();
  for (const id of ["A1", "A2"]) fs.writeFileSync(path.join(d, `${id}.html`), '<main style="padding:60px;min-height:600px"><button class="a" style="width:200px;height:48px">Uno</button><p class="b">Dos</p><button class="c" style="width:200px;height:48px">Tres</button></main>');
});
after(async () => {
  await navegador?.close();
  correr("parar");
  for (let i = 0; i < 40; i++) { try { fs.rmSync(raiz, { recursive: true, force: true }); return; } catch { await esperar(250); } }
});

test("la vista contiene la zona, no se sale de la captura y nunca queda ni muy alta ni muy chata", () => {
  for (const [z, m] of [[[900, 600, 300, 100], [1440, 1000]], [[0, 0, 40, 40], [1440, 1000]], [[947, 515, 358, 474], [1440, 1000]], [[0, 400, 360, 383], [360, 1682]], [[0, 0, 1280, 60], [1280, 9000]]]) {
    const v = vistaDe(z, m), r = v.h / v.w;
    assert.ok(v.x <= z[0] && v.y <= z[1] && v.x + v.w >= z[0] + z[2] && v.y + v.h >= z[1] + z[3], `contiene ${z}`);
    assert.ok(r > .199 && r < .621, `proporción ${r} de ${z}`);
    if (v.w <= m[0]) assert.ok(v.x >= 0 && v.x + v.w <= m[0]);
  }
  assert.doesNotMatch(recorteDe("x.png", null, [800, 400]), /class="zona"/, "sin zona va entera, sin rodear nada");
});

test("una captura grande necesita su zona, y la zona tiene que caer adentro", () => {
  const falta = (cambiar, extra = {}) => { const l = lamina(); cambiar(l); return controlarPares({ ...l, ...extra }, l.referencias.map(() => ({ capturas: ["x.png"], medidas: [1440, 1000] }))).filter(x => /zona/.test(x)).join("\n"); };
  assert.equal(falta(() => {}), "");
  const sin = l => { delete l.referencias[0].zona; };
  assert.match(falta(sin), /«uno»: falta la "zona" \(la captura mide 1440x1000/);
  assert.equal(falta(sin, { corrige: "anterior" }), "", "una corrección puede venir de antes de las zonas");
  assert.match(falta(l => { l.referencias[0].zona = [1300, 600, 300, 100]; }), /se sale de la captura \(1440x1000\)/);
  assert.match(falta(l => { l.referencias[0].zona = "arriba"; }), /cuatro números/);
  assert.match(falta(l => { l.referencias[0].zona = [10, 10, 5, 5]; }), /mide 5x5/);
  assert.match(falta(l => { delete l.opciones[0].cambios[2].de.zona; }), /A1, lo que toma de «dos»: falta la "zona"/, "la de la referencia es de otra toma");
  const l = lamina(); delete l.referencias[0].zona;
  assert.doesNotMatch(controlarPares(l, [{ capturas: ["uno-tira.png"], video: "uno.webm" }, { capturas: ["x.png"], medidas: [1440, 1000] }]).join("\n"), /zona/, "un video va entero");
});

test("en la página, el número sale sobre la opción solo al pasar por la tarjeta o el renglón", async t => {
  if (!navegador) return t.skip("falta Playwright");
  const a = correr("abrir", "captura", "--sin-navegador", "--sin-revisar", "--igual"), url = a.stdout.match(/http:\/\/127\.0\.0\.1:\d+\/l\/captura/)?.[0];
  assert.ok(url, a.stdout + a.stderr);
  const pg = await navegador.newPage({ viewport: { width: 1440, height: 900 } }), errores = [];
  t.after(() => pg.close());
  pg.on("pageerror", e => errores.push(e.message));
  await pg.goto(url); await esperar(900);
  const nums = () => pg.evaluate(() => [...document.querySelector(".carta:not(.fuera) iframe").contentDocument.querySelectorAll("#__ds-marca .num")].map(n => n.textContent).join());
  const fuera = async () => { await pg.mouse.move(5, 450); await esperar(200); };
  assert.deepEqual(await pg.locator(".fila .num").allTextContents(), ["1", "2", "3"], "la misma referencia con otra toma va aparte");
  assert.equal(await pg.locator(".fila .zona").count(), 3);
  assert.ok(await pg.evaluate(() => document.querySelector(".filas").compareDocumentPosition(document.querySelector(".panel .cambios")) & Node.DOCUMENT_POSITION_FOLLOWING), "va antes que las características");
  assert.match(await pg.locator(".filas + .texto").textContent(), /el pie de hoy/i);
  assert.doesNotMatch(await pg.locator(".filas + .texto").textContent(), /la barra/, "lo que dicen las tarjetas no se repite");
  assert.equal(await nums(), "", "quieto no hay números");
  await pg.locator(".fila .toma").nth(1).hover(); await esperar(250);
  assert.equal(await nums(), "2");
  await fuera(); assert.equal(await nums(), "");
  await pg.locator(".panel li.cambio").nth(0).hover(); await esperar(250);
  assert.equal(await nums(), "1,2", "de un renglón salen dos");
  await pg.locator(".panel li.cambio").nth(1).hover(); await esperar(250);
  assert.equal(await nums(), "", "un renglón sin referencia se rodea sin número");
  await pg.locator(".fila .toma").nth(2).click(); await fuera();
  assert.equal(await nums(), "3", "con un clic queda fijo");
  await pg.keyboard.press("2"); await esperar(300);
  assert.equal(await pg.locator(".fila").count(), 0, "una opción del proyecto no tiene tarjetas");
  assert.deepEqual(errores, []);
});

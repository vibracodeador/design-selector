// investigar y fotos: lo que devuelven para que Claude acierte al segundo intento y no tenga que buscar a mano.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { elegirFotos, hojaDeFotos } from "../skills/design-selector/scripts/fotos.mjs";
import { cargarPlaywright, lanzar } from "../skills/design-selector/scripts/investigar.mjs";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const pagina = cuerpo => "data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><body style="margin:0">${cuerpo}</body>`);
const tarjetas = Array.from({ length: 4 }, (_, i) => `<div class="tarjeta-producto" style="width:300px;height:120px">Pan ${i}</div>`).join("");

test("investigar: si buscar o selector no encuentran nada, dice qué hay en la página", t => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "investigar-"));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), "{}");
  const env = { ...process.env, LAMINAS_RAIZ: raiz };
  spawnSync(process.execPath, [S, "nueva", "t", "T", "2"], { cwd: raiz, env });
  const f = path.join(raiz, "laminas", "t", "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.referencias = [
    { nombre: "botones", url: pagina(`<button>Sumar al pedido</button><a href="#">Ver más</a>`), buscar: "agregar", espera: 100 },
    { nombre: "clases", url: pagina(tarjetas), selector: ".card", espera: 100 },
    { nombre: "bien", url: pagina(tarjetas), selector: ".tarjeta-producto", espera: 100 },
  ];
  fs.writeFileSync(f, JSON.stringify(l));
  const r = spawnSync(process.execPath, [S, "investigar", "t"], { cwd: raiz, env, encoding: "utf8", timeout: 90000 });
  if (/Chromium|preparar/i.test(r.stderr)) return t.skip("no arrancó Chromium");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /botones:.*no encontré.*«agregar».*«Sumar al pedido», «Ver más»/);
  assert.match(r.stdout, /clases:.*\.tarjeta-producto \(4\)/);
  assert.match(r.stdout, /bien: bien-1\.png\n/);
  // En el orden de lamina.json aunque se capturen a la vez.
  assert.deepEqual(r.stdout.split("\n").slice(0, 3).map(x => x.split(":")[0]), ["botones", "clases", "bien"]);
  assert.ok(fs.existsSync(path.join(raiz, "laminas", "t", "referencias", "hoja.png")));
});

const pag = (title, mime, w, h, lic, extra = {}) => ({ title: `File:${title}`, index: extra.index ?? 1, imageinfo: [{ mime, width: w, height: h,
  url: "https://u/" + title, thumburl: "https://t/" + title, descriptionurl: "https://c/" + title,
  extmetadata: { LicenseShortName: { value: lic }, Artist: { value: '<a href="x">Ana</a>' } } }] });

test("fotos: solo licencias libres, fotos y de buen tamaño, en el orden de la búsqueda", () => {
  const json = { query: { pages: {
    a: pag("logo.png", "image/png", 2000, 1000, "CC0", { index: 1 }),
    b: pag("pan.jpg", "image/jpeg", 1600, 1000, "CC BY-SA 4.0", { index: 3 }),
    c: pag("prohibida.jpg", "image/jpeg", 1600, 1000, "Fair use", { index: 2 }),
    d: pag("chica.jpg", "image/jpeg", 400, 300, "CC0", { index: 4 }),
    e: pag("vertical.jpg", "image/jpeg", 1000, 1500, "Public domain", { index: 5 }),
    f: pag("primera.jpg", "image/jpeg", 1200, 800, "CC0", { index: 0 }),
  } } };
  assert.deepEqual(elegirFotos(json).map(x => x.titulo), ["primera.jpg", "pan.jpg", "vertical.jpg"]);
  assert.deepEqual(elegirFotos(json, { forma: "horizontal" }).map(x => x.titulo), ["primera.jpg", "pan.jpg"]);
  assert.deepEqual(elegirFotos(json, { forma: "vertical" }).map(x => x.titulo), ["vertical.jpg"]);
  assert.equal(elegirFotos(json, { cantidad: 1 }).length, 1);
  assert.equal(elegirFotos(json)[0].autor, "Ana", "sin el HTML del autor");
  assert.deepEqual(elegirFotos({}), []);
});

test("fotos: arma fotos/hoja.png con las jpg de la carpeta y saltea las que se borraron", async t => {
  const pw = cargarPlaywright(true, { callado: true }), b = pw && await lanzar(pw, true);
  if (!b) return t.skip("no arrancó Chromium");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fotos-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const pg = await b.newPage({ viewport: { width: 600, height: 400 } });
  for (const [archivo, color] of [["pan-1.jpg", "#c84"], ["pan-2.jpg", "#48c"]]) {
    await pg.setContent(`<body style="margin:0;background:${color}">`);
    await pg.screenshot({ path: path.join(dir, archivo), type: "jpeg" });
  }
  await b.close();
  const creditos = ["pan-1.jpg", "pan-2.jpg", "borrada.jpg"].map(archivo => ({ archivo, titulo: `Bread ${archivo}.jpg` }));
  const hoja = await hojaDeFotos(dir, creditos);
  assert.equal(hoja, path.join(dir, "hoja.png"));
  // PNG válido y del ancho de la hoja (1520), no una captura vacía.
  const png = fs.readFileSync(hoja);
  assert.equal(png.toString("latin1", 1, 4), "PNG");
  assert.equal(png.readUInt32BE(16), 1520);
});

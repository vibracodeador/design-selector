// Pruebas de la revisión automática de `foto`: encuentra lo que está mal y no marca lo que está bien.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { revisarPagina, textoRevision } from "../skills/design-selector/scripts/revisar.mjs";

let b;
before(async () => {
  try { b = await createRequire(import.meta.url)("playwright").chromium.launch(); } catch { b = null; }
});
after(async () => { await b?.close(); });

// Una opción de mentira, al ancho dado, con el cuerpo que se pasa.
async function revisarHtml(t, cuerpo, ancho = 390) {
  if (!b) { t.skip("falta Playwright o Chromium"); return null; }
  const pg = await b.newPage({ viewport: { width: ancho, height: 900 } });
  try {
    await pg.setContent(`<!doctype html><html><head><style>body{margin:0;width:${ancho}px;background:#fff;color:#111;font:16px/1.4 Arial,sans-serif}</style></head><body>${cuerpo}</body></html>`);
    return await pg.evaluate(revisarPagina);
  } finally { await pg.close(); }
}
const tipos = p => p.filter(x => !x.aviso).map(x => x.tipo);

test("una opción prolija no tiene problemas", async t => {
  const p = await revisarHtml(t, `<h1>Gomería</h1><p>Texto oscuro sobre blanco, <a href="#">un link en la frase</a> que no cuenta como botón.</p>
    <button style="width:48px;height:48px">+</button>
    <div style="overflow:hidden;width:300px"><div style="display:flex;width:900px"><span>carrusel recortado a propósito</span></div></div>`);
  if (!p) return;
  assert.deepEqual(p, []);
});

test("contraste: texto gris claro chico falla, el mismo gris grande pasa", async t => {
  const p = await revisarHtml(t, `<p style="color:#999">gris claro chico</p><p style="color:#949494;font-size:28px">gris grande</p>`);
  if (!p) return;
  const c = p.filter(x => x.tipo === "contraste");
  assert.equal(c.length, 1, JSON.stringify(p));
  assert.match(c[0].texto, /gris claro chico.*#999999 sobre #ffffff da 2\.8:1 \(pide 4\.5:1\)/);
});

test("contraste: el fondo semitransparente se mezcla y un texto sobre una foto queda como aviso", async t => {
  const p = await revisarHtml(t, `<div style="background:#000"><p style="background:rgb(255 255 255/.5);color:#fff">blanco sobre gris</p></div>
    <div style="position:relative;height:200px"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" style="width:100%;height:100%">
    <h2 style="position:absolute;bottom:0;color:#fff">Título sobre la foto</h2></div>`);
  if (!p) return;
  assert.ok(p.some(x => x.tipo === "contraste" && !x.aviso && /blanco sobre gris/.test(x.texto)), JSON.stringify(p));
  assert.ok(p.some(x => x.aviso && /sobre una foto.*Título sobre la foto/.test(x.texto)), JSON.stringify(p));
});

test("desborde y texto cortado", async t => {
  const p = await revisarHtml(t, `<div style="width:600px">ancho de más</div><div style="width:80px;overflow:hidden;white-space:nowrap">un texto largo que no entra</div>`);
  if (!p) return;
  assert.deepEqual(tipos(p).sort(), ["cortado", "desborde"]);
  assert.match(p.find(x => x.tipo === "desborde").texto, /0 a 600 de 390 px/);
});

test("áreas de toque: dos botones chicos pegados fallan; uno solo, en celular, es aviso", async t => {
  const pegados = await revisarHtml(t, `<button style="width:16px;height:16px;padding:0">a</button><button style="width:16px;height:16px;padding:0">b</button>`);
  if (!pegados) return;
  assert.equal(tipos(pegados).filter(x => x === "toque").length, 2, JSON.stringify(pegados));
  const solo = await revisarHtml(t, `<button style="width:30px;height:30px;padding:0">x</button>`);
  assert.deepEqual(tipos(solo), []);
  assert.match(solo.find(x => x.aviso).texto, /menos de 44×44.*30×30/);
  const escritorio = await revisarHtml(t, `<button style="width:30px;height:30px;padding:0">x</button>`, 1200);
  assert.deepEqual(escritorio, [], "en escritorio, 30×30 pasa");
});

test("un botón que es solo un ícono necesita nombre", async t => {
  const svg = `<svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 12h18" stroke="#111"/></svg>`;
  const p = await revisarHtml(t, `<button style="width:44px;height:44px" id="mal">${svg}</button>
    <button style="width:44px;height:44px;margin-left:40px" aria-label="Cerrar">${svg}</button>
    <a href="#" style="display:inline-block;width:44px;height:44px;margin-left:40px">${svg.replace("<path", "<title>Buscar</title><path")}</a>`);
  if (!p) return;
  const n = p.filter(x => x.tipo === "nombre");
  assert.equal(n.length, 1, JSON.stringify(p));
  assert.match(n[0].texto, /^button es solo un ícono/);
});

// La negrita inventada (falta ese peso de la letra) necesita una letra web cargada: se probó en una lámina real.
test("imágenes y letras que no cargan", async t => {
  const p = await revisarHtml(t, `<img src="no-existe.png" alt="falta"><p style="font-family:'Letra Que No Existe'">hola</p>`);
  if (!p) return;
  assert.ok(p.some(x => x.tipo === "imagen" && /no-existe\.png/.test(x.texto)), JSON.stringify(p));
  assert.ok(p.some(x => x.tipo === "letra" && /Letra Que No Existe/.test(x.texto)), JSON.stringify(p));
});

test("el texto para Claude: limpio, o con tope de renglones", () => {
  assert.match(textoRevision([]), /nada que arreglar/);
  const muchos = Array.from({ length: 10 }, (_, i) => ({ tipo: "contraste", texto: `cosa ${i}` }));
  const s = textoRevision([{ id: "A1", problemas: [...muchos, { tipo: "toque", aviso: true, texto: "chico" }] }], 3);
  assert.match(s, /10 problema\(s\), 1 aviso\(s\)/);
  assert.match(s, /… y 8 más/);
  assert.doesNotMatch(s, /cosa 5/);
});

test("el texto para Claude: el mismo problema en varias opciones sale una vez con su lista", () => {
  const igual = { tipo: "contraste", texto: "p «hola»: #bbbbbb sobre #ffffff da 1.9:1" };
  const aviso = { tipo: "toque", aviso: true, texto: "chico" };
  const s = textoRevision([
    { id: "Y1", problemas: [igual, aviso] }, { id: "Y2", problemas: [igual] }, { id: "Y3", problemas: [igual] },
    { id: "Y4", problemas: [igual, { tipo: "desborde", texto: "solo de Y4" }] }, { id: "Y5", problemas: [igual] },
    { id: "Y7", problemas: [aviso] }]);
  assert.equal(s.split("p «hola»").length, 2, s);
  assert.match(s, /Y1–Y5: p «hola»/);
  assert.match(s, /Y4: solo de Y4/);
  assert.match(s, /Y1, Y7: aviso: chico/);
  assert.ok(s.indexOf("solo de Y4") < s.indexOf("aviso: chico"), "los problemas van antes que los avisos");
});

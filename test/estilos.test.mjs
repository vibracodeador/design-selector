// El catálogo de estilos (skills/design-selector/estilos) y la limpieza de carteles de investigar.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { sacarCarteles } from "../skills/design-selector/scripts/investigar.mjs";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "skills", "design-selector", "estilos");
const VARS = ["--bg", "--surface", "--text", "--muted", "--accent", "--on-accent", "--line", "--font-display", "--font-body",
  "--display-weight", "--display-case", "--display-tracking", "--radius", "--border", "--shadow", "--space"];
const estilos = fs.readdirSync(DIR).filter(f => f.endsWith(".tokens.css")).map(f => f.replace(".tokens.css", ""));

const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("el catálogo tiene al menos 8 estilos y el README los lista a todos", () => {
  assert.ok(estilos.length >= 8, `hay ${estilos.length}`);
  const readme = fs.readFileSync(path.join(DIR, "README.md"), "utf8");
  for (const e of estilos) assert.match(readme, new RegExp(`\\(${e}\\.md\\)`), `el README no lista ${e}`);
});

test("cada plantilla define todas las variables, carga sus letras primero y pasa WCAG AA", () => {
  for (const e of estilos) {
    const css = fs.readFileSync(path.join(DIR, `${e}.tokens.css`), "utf8");
    assert.match(css.replace(/\/\*[\s\S]*?\*\//g, "").trim(), /^@import url\("https:\/\/fonts\.googleapis\.com\//, `${e}: el @import va primero`);
    const v = Object.fromEntries([...css.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
    for (const n of VARS) assert.ok(v[n], `${e}: falta ${n}`);
    for (const [a, b] of [["--text", "--bg"], ["--text", "--surface"], ["--muted", "--bg"], ["--muted", "--surface"], ["--on-accent", "--accent"]]) {
      const r = contraste(v[a], v[b]);
      assert.ok(r >= 4.5, `${e}: ${a} sobre ${b} da ${r.toFixed(2)}:1`);
    }
  }
});

test("cada ficha tiene 3 o más sitios de referencia, una fuente y nombra su plantilla", () => {
  for (const e of estilos) {
    const md = fs.readFileSync(path.join(DIR, `${e}.md`), "utf8");
    const refs = md.split("## Referencias")[1]?.split("## ")[0] || "";
    assert.ok((refs.match(/\]\(https:\/\//g) || []).length >= 3, `${e}: menos de 3 referencias`);
    assert.match(md, /## Fuente/, `${e}: sin fuente`);
    assert.match(md, new RegExp(`${e}\\.tokens\\.css`), `${e}: no nombra su plantilla`);
  }
});

test("investigar saca cookies, diálogos y velos, y deja la barra de arriba y el contenido", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("no arrancó Chromium");
  try {
    const pg = await b.newPage({ viewport: { width: 1200, height: 800 } });
    await pg.setContent(`<body style="margin:0;overflow:hidden">
      <header id="barra" style="position:fixed;top:0;left:0;right:0;height:64px;background:#fff">Menú</header>
      <main id="contenido" style="padding-top:80px"><h1>Título</h1></main>
      <div id="velo" style="position:fixed;inset:0;background:rgba(0,0,0,.5)"></div>
      <div role="dialog" id="pais" style="position:fixed;top:30%;left:30%">¿Estás en Argentina?</div>
      <div id="onetrust-banner-sdk" style="position:fixed;top:40%;left:0">cookies</div>
      <div id="aviso" style="position:fixed;bottom:0;left:0;right:0;height:120px">Usamos cookies</div>
      <div id="app" style="position:fixed;inset:0;z-index:-1;background:#fafafa"></div></body>`);
    const sacados = await pg.evaluate(sacarCarteles);
    const quedan = await pg.evaluate(() => ["barra", "contenido", "velo", "pais", "onetrust-banner-sdk", "aviso", "app"].filter(id => document.getElementById(id)));
    assert.deepEqual(quedan, ["barra", "contenido", "app"], `sacó: ${sacados.join(", ")}`);
    assert.equal(await pg.evaluate(() => getComputedStyle(document.body).overflow), "auto");
  } finally { await b.close(); }
});

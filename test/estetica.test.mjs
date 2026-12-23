// El paso de estética: cada opción con sus tokens, y la elegida pasa a ser la base de todas las láminas.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { guardarEstetica, urlsRelativas } from "../skills/design-selector/scripts/estetica.mjs";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 4960 + Math.floor(Math.random() * 30);
let raiz;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 30000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz } });
const leerConf = () => JSON.parse(fs.readFileSync(path.join(raiz, "laminas.config.json"), "utf8"));
const TOK = id => `@font-face{font-family:"X${id}";src:url("letras/x-${id}.woff2") format("woff2")}\n:root{--bg:#fff;--accent:#${id === "E1" ? "c00" : "00c"}}\n.hero{background:url(data:image/png;base64,AAAA)}`;

// Una lámina de estética con dos opciones, cada una con sus tokens y su letra.
function armar(n) {
  const d = path.join(raiz, "laminas", n);
  fs.mkdirSync(path.join(d, "letras"), { recursive: true });
  const opciones = ["E1", "E2"].map(id => ({ id, rotulo: `Estilo ${id}`, fuente: "https://ejemplo.com", cambios: [{ texto: "a", marca: ".hero" }, { texto: "b", marca: ".hero" }] }));
  fs.writeFileSync(path.join(d, "lamina.json"), JSON.stringify({ titulo: "E · Estética", confirmacion: true, opciones }));
  for (const o of opciones) {
    fs.writeFileSync(path.join(d, `${o.id}.html`), `<h1 class="hero">Don Rulo</h1>`);
    fs.writeFileSync(path.join(d, `${o.id}.tokens.css`), TOK(o.id));
    fs.writeFileSync(path.join(d, "letras", `x-${o.id}.woff2`), "letra " + o.id);
  }
  // La revisión de diseño por agente que `abrir` exige
  fs.writeFileSync(path.join(d, "revision.md"), "## E1\nnada\n## E2\nnada\n## Distintas\nsí\n## Aplicado\nnada\n");
  return d;
}

before(() => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "estetica-prueba-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto: PUERTO, idioma: "es" }));
});
after(async () => {
  correr("parar");
  for (let i = 0; i < 40; i++) {
    try { fs.rmSync(raiz, { recursive: true, force: true }); return; }
    catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await new Promise(r => setTimeout(r, 250)); }
  }
});

test("urlsRelativas: solo las que apuntan a archivos al lado", () => {
  assert.deepEqual(urlsRelativas(`a{src:url("letras/a.woff2")}b{src:url('b.png?v=1')}c{background:url(data:x)}d{src:url(https://x.com/a.woff2)}e{src:url(/abs.png)}f{src:url(letras/a.woff2)}`),
    ["letras/a.woff2", "b.png?v=1"]);
});

test("la página de cada opción carga sus propios tokens entre sistema.css y estilo.css", async () => {
  const d = armar("estetica");
  fs.writeFileSync(path.join(d, "estilo.css"), ".hero{color:var(--accent)}");
  const r = correr("abrir", "estetica", "--sin-navegador");
  assert.equal(r.status, 0, r.stderr);
  const base = r.stdout.trim().split("\n").pop().replace(/\/l\/.*$/, "");
  const h = await (await fetch(`${base}/l/estetica/o/E2`)).text();
  const i = [h.indexOf("/sistema.css"), h.indexOf("/a/E2.tokens.css"), h.indexOf("/a/estilo.css")];
  assert.ok(i.every(x => x > 0) && i[0] < i[1] && i[1] < i[2], h.slice(0, 600));
  assert.ok(!h.includes("E1.tokens.css"), "cada opción carga solo los suyos");
});

test("estetica sin elección ni opción no hace nada y dice qué falta", () => {
  const r = correr("estetica", "estetica");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /todavía no tiene elección/);
  assert.ok(!fs.existsSync(path.join(raiz, "laminas", "_estetica")));
});

test("estetica copia la elegida con sus letras, la suma a la configuración y apaga el servidor", async () => {
  fs.writeFileSync(path.join(raiz, "laminas", "estetica", "eleccion.json"), JSON.stringify({ opcion: "E1", rotulo: "Estilo E1", cambios: [] }));
  const r = correr("estetica", "estetica");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /E1 .*laminas\/_estetica\/tokens\.css/);
  const dest = path.join(raiz, "laminas", "_estetica");
  assert.match(fs.readFileSync(path.join(dest, "tokens.css"), "utf8"), /--accent:#c00/);
  assert.equal(fs.readFileSync(path.join(dest, "letras", "x-E1.woff2"), "utf8"), "letra E1");
  const c = leerConf();
  assert.deepEqual(c.tokens, ["laminas/_estetica/tokens.css"]);
  assert.equal(c.puerto, PUERTO, "el resto de la configuración queda");
  // sistema.css la incluye, y el servidor la sirve con sus letras
  assert.match(correr("css").stdout, /@import url\("\/css\/0\/tokens\.css"\)/);
  const a = correr("abrir", "--sin-navegador");
  assert.equal(a.status, 0, a.stderr);
  const base = a.stdout.trim().split("\n").pop().replace(/\/$/, "");
  assert.equal(await (await fetch(`${base}/css/0/letras/x-E1.woff2`)).text(), "letra E1");
});

test("elegir otra reemplaza la anterior y respeta los otros tokens", () => {
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ ...leerConf(), tokens: ["laminas/_estetica/tokens.css", "src/marca.css"] }));
  const r = correr("estetica", "estetica", "E2");
  assert.equal(r.status, 0, r.stderr);
  const dest = path.join(raiz, "laminas", "_estetica");
  assert.match(fs.readFileSync(path.join(dest, "tokens.css"), "utf8"), /--accent:#00c/);
  assert.ok(!fs.existsSync(path.join(dest, "letras", "x-E1.woff2")), "no queda nada de la anterior");
  assert.deepEqual(leerConf().tokens, ["laminas/_estetica/tokens.css", "src/marca.css"]);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dest, "origen.json"), "utf8")).opcion, "E2");
});

test("una opción sin tokens o una url que sale de la lámina no se copian", () => {
  const d = path.join(raiz, "laminas", "estetica");
  assert.throws(() => guardarEstetica({ raiz, carpeta: path.join(raiz, "laminas"), dirLamina: d, opcion: "E9" }), /no tiene E9\.tokens\.css/);
  fs.writeFileSync(path.join(raiz, "laminas", "afuera.tokens.css"), ":root{--bg:#000}");
  assert.throws(() => guardarEstetica({ raiz, carpeta: path.join(raiz, "laminas"), dirLamina: d, opcion: "../afuera" }), /no es un id de opción válido/);
  fs.writeFileSync(path.join(d, "mezcla.tokens.css"), `a{src:url(../../secreto.txt)}b{src:url(letras/x-E2.woff2)}`);
  fs.writeFileSync(path.join(raiz, "secreto.txt"), "no");
  const r = guardarEstetica({ raiz, carpeta: path.join(raiz, "laminas"), dirLamina: d, opcion: "mezcla", conf: {} });
  assert.deepEqual(r.copiados, ["letras/x-E2.woff2"]);
  assert.deepEqual(r.faltan, ["../../secreto.txt"]);
});

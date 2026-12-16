// La propuesta del modo directo (lamina.json con "directo": true y una sola opción): el botón dice «Aplicar» y, con
// una parte marcada, el principal pide opciones de lo marcado (no «elegir lo marcado») y lo guarda como iterar.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const EJ = fileURLToPath(new URL("../ejemplo", import.meta.url));
const esperar = ms => new Promise(r => setTimeout(r, ms));
const hola = async p => { try { return await (await fetch(`http://127.0.0.1:${p}/api/hola`)).json(); } catch { return null; } };

test("propuesta del modo directo: «Aplicar» y «Ver opciones de lo marcado»", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("no arrancó Chromium");
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-directo-"));
  fs.cpSync(EJ, raiz, { recursive: true });
  const f = path.join(raiz, "laminas", "precios", "lamina.json");
  const l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.directo = true; l.opciones = l.opciones.slice(0, 1);
  fs.writeFileSync(f, JSON.stringify(l));
  const puerto = 6100 + Math.floor(Math.random() * 90);
  const env = { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(puerto) };
  const srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env, stdio: "ignore" });
  try {
    for (let i = 0; i < 150 && !(await hola(puerto)); i++) await esperar(200);
    assert.ok(await hola(puerto), "el servidor no arrancó");
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto(`http://127.0.0.1:${puerto}/l/precios`);
    const pie = p.locator("#pie");
    await pie.getByRole("button", { name: "Aplicar", exact: true }).waitFor();
    assert.equal(await pie.getByRole("button", { name: "No me gusta" }).count(), 1);
    await p.locator("#cuerpo input[type=checkbox]").first().check();
    const ver = pie.getByRole("button", { name: "Ver opciones de lo marcado" });
    await ver.waitFor();
    assert.match(await ver.getAttribute("class"), /lleno/, "con algo marcado, pedir opciones es el botón principal");
    assert.equal(await p.getByRole("button", { name: /Elegir lo marcado/ }).count(), 0, "en la propuesta no se eligen partes sueltas");
    await ver.click();
    let e;
    for (let i = 0; i < 50 && !e; i++) { try { e = JSON.parse(fs.readFileSync(path.join(raiz, "laminas", "precios", "eleccion.json"), "utf8")); } catch { await esperar(100); } }
    assert.ok(e?.iterar, "se guarda como iterar sobre lo marcado");
  } finally {
    await b.close();
    srv.kill();
    await esperar(300);
    fs.rmSync(raiz, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
});

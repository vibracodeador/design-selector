// Sesión de cinco láminas recorridas en orden: la última tiene que armarse igual que si se entrara directo a ella.
// (Al mostrar una pestaña, su iframe se mide con el tamaño ya a la vista, no mientras estaba oculto.)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const esperar = ms => new Promise(r => setTimeout(r, ms));
const REVISION = "# Revisión\n\n## C1\nNada.\n\n## C2\nNada.\n\n## Referencias\n- C1 ← sitio-uno: sí\n- C1 ← Sitio Dos: sí\n- C2 ← sitio-tres: sí\n\n## Distintas\nSí.\n\n## Aplicado\nNada que arreglar.\n";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");

test("sesión de 5 láminas: recorrer las pestañas en orden y la última se ve, hace zoom y cambia con las flechas", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("falta Chromium");
  const puerto = 5700 + Math.floor(Math.random() * 90); // rango propio: ninguna otra prueba lo usa
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "sesion-cinco-"));
  const env = { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz };
  const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 60000, env });
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto }));
  const nombres = ["uno", "dos", "tres", "cuatro", "cinco"];
  const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  for (const n of nombres) {
    assert.equal(correr("nueva", n, "C", "2").status, 0);
    const d = path.join(raiz, "laminas", n), f = path.join(d, "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
    Object.assign(l, { titulo: "Lámina " + n, pregunta: "¿Cuál?", referencias: [{ nombre: "sitio-uno", url: "https://uno.example", tipo: "producto", toma: "La forma de la barra", muestra: "La primera forma, entera" }, { nombre: "Sitio Dos", url: "https://dos.example", tipo: "producto", toma: "La forma de la barra", muestra: "La segunda forma, entera" }, { nombre: "sitio-tres", url: "https://tres.example", tipo: "producto", toma: "La forma de la barra", muestra: "La tercera forma, entera" }],
      opciones: [{ id: "C1", rotulo: "Primera", fuente: "como https://uno.example y https://dos.example", recomendada: true, cambios: [{ texto: "Ancho completo", marca: "button", de: ["sitio-uno", "Sitio Dos"] }, { texto: "Fijo abajo", marca: "button" }], fundamentos: fund },
        { id: "C2", rotulo: "Segunda", fuente: "como https://tres.example", cambios: [{ texto: "Más chico", marca: "button", de: "sitio-tres" }, { texto: "A la derecha", marca: "button" }], fundamentos: fund }] });
    fs.writeFileSync(f, JSON.stringify(l));
    fs.mkdirSync(path.join(d, "referencias"), { recursive: true });
    fs.writeFileSync(path.join(d, "referencias", "sitio-uno.png"), PNG);
    fs.writeFileSync(path.join(d, "referencias", "sitio-dos-1.png"), PNG);
    fs.writeFileSync(path.join(d, "referencias", "sitio-tres.png"), PNG);
    fs.writeFileSync(path.join(d, "C1.html"), "<button>Uno</button>");
    fs.writeFileSync(path.join(d, "C2.html"), "<button>Dos</button>");
    fs.writeFileSync(path.join(d, "revision.md"), REVISION);
  }
  try {
    assert.equal(correr("sesion", "cinco-laminas", ...nombres).status, 0);
    const r = correr("abrir", "cinco-laminas", "--sin-navegador");
    assert.equal(r.status, 0, r.stderr);
    const url = r.stdout.trim().split("\n").pop();
    const pg = await b.newPage({ viewport: { width: 1920, height: 900 } });
    const errores = [];
    pg.on("pageerror", e => errores.push(e.message));
    await pg.goto(url);
    for (let i = 0; i < 5; i++) { await pg.click("#tab" + i); await esperar(500); }
    const lam = pg.frameLocator('iframe.lam[src*="/l/cinco?"]');
    await lam.locator("#zpct").waitFor();
    await esperar(600);
    const est = () => pg.evaluate(() => {
      const f = document.querySelector('iframe.lam[src*="/l/cinco?"]'), d = f.contentDocument, w = f.contentWindow;
      const c = d.querySelector(".carta:not(.fuera)"), r = c?.getBoundingClientRect();
      return { pct: parseInt(d.getElementById("zpct").textContent), iw: w.innerWidth, ancho: r?.width ?? 0, alto: r?.height ?? 0, i: c?.dataset.i };
    });
    const e = await est();
    assert.ok(e.iw > 500, `el iframe de la última tiene ancho (${e.iw})`);
    assert.ok(e.ancho > 50 && e.alto > 10, `la muestra de la última no queda en blanco (${e.ancho}x${e.alto})`);
    assert.ok(await lam.locator("body").evaluate(() => cartas.every(x => x.o.alto > 0)), "la última midió sus opciones (si no, sus diseños no terminaron de cargar)");
    assert.ok(e.pct > 10 && e.pct <= 200, `el zoom de la última es razonable (${e.pct} %)`);
    assert.equal(e.i, "0");
    await lam.locator("#zpct").focus(); await pg.keyboard.press("ArrowRight"); await esperar(700);
    assert.equal((await est()).i, "1", "la flecha cambia a la segunda opción de la última lámina");
    await lam.locator('input[type="checkbox"]:visible').first().check();
    assert.deepEqual(errores, []);
  } finally {
    await b.close();
    correr("parar");
    for (let i = 0; i < 40; i++) { try { fs.rmSync(raiz, { recursive: true, force: true }); break; } catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await esperar(250); } }
  }
});

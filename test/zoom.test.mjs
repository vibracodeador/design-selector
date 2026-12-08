// La zona donde se ven los diseños se agranda, se achica y se mueve en las dos direcciones, con el navegador al 67 %,
// 100 % o 150 % (la ventana en píxeles CSS cambia): el diseño nunca queda en cero ni fuera de la zona, el panel sigue a la
// vista, las teclas de siempre andan y el zoom propio no rompe la marca de cambios.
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
const limpiar = async d => { for (let i = 0; i < 40; i++) { try { fs.rmSync(d, { recursive: true, force: true }); return; } catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await esperar(250); } } };

test("zoom propio y desplazamiento libre, con el navegador al 67, 100 y 150 %", async t => {
  let pw;
  try { pw = createRequire(import.meta.url)("playwright"); } catch { return t.skip("falta Playwright"); }
  const b = await pw.chromium.launch().catch(() => null);
  if (!b) return t.skip("no arrancó Chromium");
  const puerto = 5400 + Math.floor(Math.random() * 90); // iterar-visible usa 5300-5389: si comparten puerto, uno apaga al otro
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-zoom-"));
  fs.cpSync(EJ, raiz, { recursive: true });
  const srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(puerto) }, stdio: "ignore" });
  try {
    for (let i = 0; i < 150 && !(await hola(puerto)); i++) await esperar(200);
    assert.ok(await hola(puerto), "el servidor no arrancó");
    const U = `http://127.0.0.1:${puerto}/l/precios`;
    const est = pg => pg.evaluate(() => ({ pct: parseInt(document.getElementById("zpct").textContent), zw: zona.clientWidth, zch: zona.clientHeight, zsw: zona.scrollWidth, zsh: zona.scrollHeight, sl: zona.scrollLeft, st: zona.scrollTop, panel: document.getElementById("panel").getBoundingClientRect().left, iw: innerWidth }));
    for (const z of [0.67, 1, 1.5]) {
      const pg = await b.newPage({ viewport: { width: Math.round(1440 / z), height: Math.round(900 / z) }, deviceScaleFactor: z });
      await pg.goto(U); await esperar(900);
      let e = await est(pg);
      assert.ok(e.pct > 10, `a ${z} la escala se ve (${e.pct} %)`);
      assert.ok(e.panel < e.iw && e.panel >= e.zw, "el panel queda a la vista, a la derecha de la zona");
      await pg.click("#zpct"); e = await est(pg);
      assert.equal(e.pct, 100, "un clic en el porcentaje lleva a tamaño real");
      for (let i = 0; i < 20 && (await est(pg)).pct < 195; i++) await pg.click("#zmas");
      e = await est(pg);
      assert.ok(e.zsw > e.zw && e.zsh > e.zch, `a 200 % la zona se desplaza en las dos direcciones (${e.zsw}x${e.zsh} en ${e.zw}x${e.zch})`);
      await pg.mouse.move(e.zw / 2, e.zch / 2); await pg.mouse.wheel(150, 200); await esperar(150);
      e = await est(pg);
      assert.ok(e.sl > 0 && e.st > 0, "la rueda mueve de costado y de arriba abajo");
      await pg.click('[data-accion="ajustar"]'); e = await est(pg);
      assert.ok(e.sl === 0 && e.st === 0 && e.pct <= 200, "ajustar vuelve a la vista entera");
      await pg.close();
    }
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await pg.goto(U); await esperar(900);
    const antes = (await est(pg)).pct;
    await pg.keyboard.press("+"); await pg.keyboard.press("+");
    assert.ok((await est(pg)).pct > antes, "la tecla + agranda");
    await pg.keyboard.press("0"); assert.equal((await est(pg)).pct, antes, "la tecla 0 ajusta");
    await pg.keyboard.down("Control"); await pg.mouse.move(500, 500); await pg.mouse.wheel(0, -300); await pg.keyboard.up("Control"); await esperar(100);
    assert.ok((await est(pg)).pct > antes, "Ctrl y rueda, encima del diseño, agranda");
    const s0 = await est(pg);
    await pg.keyboard.down(" "); await pg.mouse.move(600, 500); await pg.mouse.down(); await pg.mouse.move(400, 380, { steps: 5 }); await pg.mouse.up(); await pg.keyboard.up(" ");
    const s1 = await est(pg);
    assert.ok(s1.sl > s0.sl && s1.st > s0.st, "arrastrar con la barra espaciadora mueve");
    await pg.mouse.move(600, 500); await pg.mouse.down({ button: "middle" }); await pg.mouse.move(700, 560, { steps: 5 }); await pg.mouse.up({ button: "middle" });
    assert.ok((await est(pg)).sl < s1.sl, "arrastrar con el botón del medio mueve");
    await pg.keyboard.press("2"); await esperar(100);
    assert.match(await pg.evaluate(() => document.getElementById("cual").textContent), /P2/, "los números siguen cambiando de opción");
    await pg.keyboard.press("1");
    for (let i = 0; i < 6; i++) await pg.click("#zmas");
    await pg.locator(".panel li.cambio[data-cm]").first().hover(); await esperar(800);
    const marca = await pg.evaluate(() => { const f = document.querySelector(".carta.actual iframe"), a = f.contentDocument.querySelector("#__ds-marca .aro"); if (!a) return null; const r = f.getBoundingClientRect(), x = a.getBoundingClientRect(), k = r.width / f.offsetWidth, z = zona.getBoundingClientRect(), cx = r.left + (x.left + x.width / 2) * k, cy = r.top + (x.top + x.height / 2) * k; return cx >= z.left && cx <= z.right && cy >= z.top && cy <= z.bottom; });
    assert.equal(marca, true, "con zoom grande, la marca se dibuja y el elemento marcado queda a la vista");
    await pg.keyboard.press("g"); await esperar(600);
    assert.equal(await pg.evaluate(() => document.body.classList.contains("comparar")), true, "G sigue mostrando todas juntas");
    await pg.close();
    // La escala elegida no se pierde al pasar de opción, al volver de comparar ni al abrir otra vez la lámina
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p2 = await ctx.newPage();
    await p2.goto(U); await esperar(900);
    await p2.keyboard.press("1"); await p2.click("#zpct");
    for (let i = 0; i < 3; i++) await p2.click("#zmas");
    const z = (await est(p2)).pct;
    await p2.keyboard.press("2"); await esperar(150);
    assert.equal((await est(p2)).pct, z, "al pasar de opción la escala queda igual");
    await p2.keyboard.press("g"); await esperar(300); await p2.locator(".carta").first().click(); await esperar(300);
    assert.equal((await est(p2)).pct, z, "al volver de comparar la escala queda igual");
    await p2.reload(); await esperar(900);
    assert.equal((await est(p2)).pct, z, "al abrir otra vez la lámina la escala queda igual");
    await p2.click('[data-accion="ajustar"]'); const aj = (await est(p2)).pct;
    await p2.reload(); await esperar(900);
    assert.equal((await est(p2)).pct, aj, "ajustar la olvida");
    await ctx.close();
  } finally { srv.kill(); await b.close(); await limpiar(raiz); }
});

// variantes: la pieza real con cada cambio, numeradas en una imagen. Con un navegador de verdad.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
let raiz;
const correr = (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 40000, env: { ...process.env, LAMINAS_RAIZ: raiz } });
const pedir = p => fs.writeFileSync(path.join(raiz, "boton.json"), JSON.stringify(p));
const medidas = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

before(() => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "variantes-prueba-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), "{}");
  fs.writeFileSync(path.join(raiz, "app.html"), '<style>.menu{display:none}.abierto+.menu{display:block;width:300px;height:80px;background:#ccc}</style><button onclick="this.className=\'abierto\'" onkeydown="if(event.key===\'x\')this.className=\'\'">Abrir</button><div class="menu"><p>Pagar</p></div>');
});
after(() => fs.rmSync(raiz, { recursive: true, force: true }));

test("saca cada variante de la pieza real, abierta antes, en una sola imagen", () => {
  pedir({ pagina: "app.html", parte: ".menu", antes: ["button"], variantes: [{ nombre: "Hoy" }, { nombre: "Teal", css: ".menu{background:teal!important}" }, { nombre: "Otro texto", html: "<p>Cobrar</p>" }, { nombre: "Alto", css: ".menu{height:200px!important}" }] });
  const r = correr("variantes", "boton.json");
  assert.equal(r.status, 0, r.stderr);
  const f = path.join(raiz, "boton.png");
  assert.ok(r.stdout.includes(f));
  assert.match(r.stdout, /4 variantes/);
  assert.doesNotMatch(r.stdout, /se ven iguales/, "cada una parte de cómo está hoy, sin lo de la anterior");
  const [w, h] = medidas(f);
  assert.ok(w >= 4 * 300 && h > 200, `a tamaño real, una al lado de la otra (${w}x${h})`);
});

test("avisa si dos variantes salieron iguales (un selector que no agarra nada)", () => {
  pedir({ pagina: "app.html", parte: ".menu", antes: ["button"], variantes: [{ nombre: "Hoy" }, { nombre: "Azul", css: ".no-existe{color:blue}" }] });
  assert.match(correr("variantes", "boton.json").stdout, /La 1 y la 2 se ven iguales/);
});

test("antes de la foto también se puede apretar una tecla", () => {
  pedir({ pagina: "app.html", parte: "button", antes: ["button", "tecla:x"], variantes: [{ nombre: "Hoy" }, { nombre: "Abierto", css: ".abierto{padding:20px}" }] });
  assert.match(correr("variantes", "boton.json").stdout, /se ven iguales/, "la tecla lo cerró: el estilo de abierto no agarra nada");
});

test("un pedido incompleto dice qué falta y no abre el navegador", () => {
  pedir({ variantes: [{ css: "a{}" }] });
  const r = correr("variantes", "boton.json");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /"pagina"[\s\S]*"parte"[\s\S]*al menos dos[\s\S]*la variante 1 no tiene "nombre"/);
});

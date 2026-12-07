// investigar con "clic" y "capturar": aprieta el botón y captura lo que aparece (no la página con el botón); si no
// aparece, lo dice con los botones que hay; y avisa cuando un componente que se abre se capturó sin abrirlo.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const pagina = cuerpo => "data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><body style="margin:0">${cuerpo}</body>`);
const CON_MODAL = `<button id="b" onclick="document.getElementById('m').style.display='block'">Open modal</button>
  <div id="m" role="dialog" style="display:none;width:420px;height:200px;background:#fee">Borrar la cuenta</div>`;
const CON_PASOS = `<button onclick="document.getElementById('menu').style.display='block'">Opciones</button>
  <div id="menu" style="display:none"><button onclick="document.getElementById('m').style.display='block'">Eliminar</button></div>
  <div id="m" role="alertdialog" style="display:none;width:420px;height:200px">¿Seguro?</div>`;

test("investigar: clic abre el componente y captura lo que aparece; avisa si no aparece o si quedó cerrado", t => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "investigar-clic-"));
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), "{}");
  const env = { ...process.env, LAMINAS_RAIZ: raiz };
  spawnSync(process.execPath, [S, "nueva", "t", "T", "2"], { cwd: raiz, env });
  const f = path.join(raiz, "laminas", "t", "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.referencias = [
    { nombre: "abierto", url: pagina(CON_MODAL), clic: "open modal", capturar: "[role=dialog]", espera: 100 },
    { nombre: "pasos", url: pagina(CON_PASOS), clic: ["Opciones", "^Eliminar$"], espera: 100 },
    { nombre: "nada", url: pagina(CON_MODAL), clic: "open modal", capturar: "#no-existe", espera: 100 },
    { nombre: "sin-boton", url: pagina(CON_MODAL), clic: "Abrir", espera: 100 },
    { nombre: "modal-cerrado", url: pagina(CON_MODAL), espera: 100 },
  ];
  fs.writeFileSync(f, JSON.stringify(l));
  const r = spawnSync(process.execPath, [S, "investigar", "t"], { cwd: raiz, env, encoding: "utf8", timeout: 120000 });
  if (/Chromium|preparar/i.test(r.stderr)) return t.skip("no arrancó Chromium");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /abierto: abierto-1\.png\n/);
  assert.match(r.stdout, /pasos: pasos-1\.png\n/);
  assert.match(r.stdout, /nada:.*no apareció nada con «#no-existe».*«Open modal»/);
  assert.match(r.stdout, /sin-boton:.*no encontré el botón «Abrir».*«Open modal»/);
  assert.match(r.stdout, /modal-cerrado:.*sin abrirlo/);
  // La captura es el diálogo (420x200), no la página entera.
  const dim = fs.readFileSync(path.join(raiz, "laminas", "t", "referencias", "abierto-1.png"));
  assert.equal(dim.readUInt32BE(16), 420);
  assert.equal(dim.readUInt32BE(20), 200);
  // abrir repite el aviso de lo que se capturó sin abrir.
  const lam = JSON.parse(fs.readFileSync(f, "utf8"));
  assert.ok(JSON.parse(fs.readFileSync(path.join(raiz, "laminas", "t", "referencias", "resultado.json"), "utf8")).some(x => x.nombre === "modal-cerrado" && x.sinAbrir), String(lam.titulo));
});

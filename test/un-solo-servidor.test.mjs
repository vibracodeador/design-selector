// Un proyecto tiene un solo servidor, y no queda prendido para siempre: en Windows `c:\` y `C:\` son la misma carpeta
// (se levantaban dos), y sin una página abierta (aunque esté escondida) ni pedidos se apaga solo.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const esperar = ms => new Promise(r => setTimeout(r, ms));
const atiende = async p => { try { return (await fetch(`http://127.0.0.1:${p}/api/hola`)).ok; } catch { return false; } };
const libre = () => new Promise((ok, mal) => {
  const s = net.createServer().once("error", mal);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); });
});

async function conServidor(extra, hacer) {
  const puerto = await libre(), raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-uno-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto }));
  fs.mkdirSync(path.join(raiz, "laminas", "x"), { recursive: true });
  const env = { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_PUERTO: String(puerto), LAMINAS_RAIZ: raiz, ...extra };
  const srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env, stdio: "ignore" });
  try {
    for (let i = 0; i < 150 && srv.exitCode === null && !(await atiende(puerto)); i++) await esperar(100);
    assert.ok(await atiende(puerto), "el servidor arrancó");
    await hacer({ puerto, raiz, env, srv });
  } finally {
    srv.kill();
    for (let i = 0; i < 40; i++) {
      try { fs.rmSync(raiz, { recursive: true, force: true }); break; }
      catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await esperar(250); }
    }
  }
}

test("la letra del disco en mayúscula o minúscula es el mismo proyecto", { skip: process.platform !== "win32" }, async () => {
  await conServidor({}, async ({ puerto, raiz, env }) => {
    const otra = (raiz[0] === raiz[0].toLowerCase() ? raiz[0].toUpperCase() : raiz[0].toLowerCase()) + raiz.slice(1);
    const r = spawnSync(process.execPath, [S, "parar"], { cwd: raiz, encoding: "utf8", timeout: 30000, env: { ...env, LAMINAS_RAIZ: otra } });
    assert.match(r.stdout, new RegExp(`Apagado el de ${puerto}`), r.stdout + r.stderr);
  });
});

test("se apaga solo sin uso, y no mientras hay una página abierta", async () => {
  await conServidor({ LAMINAS_INACTIVO_MIN: "0.05" }, async ({ puerto, srv }) => {
    const pagina = new AbortController();
    const r = await fetch(`http://127.0.0.1:${puerto}/api/cambios/x`, { signal: pagina.signal });
    assert.equal(r.status, 200);
    await esperar(7000);
    assert.equal(srv.exitCode, null, "con la página abierta sigue");
    pagina.abort();
    // Una pestaña escondida no deja conexión: solo avisa que sigue ahí
    for (let i = 0; i < 14; i++) { assert.equal((await fetch(`http://127.0.0.1:${puerto}/api/vivo`)).status, 204); await esperar(500); }
    assert.equal(srv.exitCode, null, "con una página escondida que avisa, sigue");
    // /api/hola no cuenta como uso: aunque otro proyecto pregunte, se apaga igual
    for (let i = 0; i < 150 && srv.exitCode === null; i++) { await atiende(puerto); await esperar(100); }
    assert.equal(srv.exitCode, 0, "sin nadie se apaga");
  });
});

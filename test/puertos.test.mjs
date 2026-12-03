// El servidor de un proyecto se encuentra aunque haya un puerto libre antes del suyo (otro servidor se apagó y dejó
// el hueco): si no, `parar` no lo apaga y `abrir` levanta un segundo servidor del mismo proyecto.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const PUERTO = 5000 + Math.floor(Math.random() * 150);
const esperar = ms => new Promise(r => setTimeout(r, ms));
const atiende = async p => { try { return (await fetch(`http://127.0.0.1:${p}/api/hola`)).ok; } catch { return false; } };

test("parar encuentra el servidor del proyecto pasando un puerto libre", async () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-puertos-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify({ puerto: PUERTO }));
  fs.mkdirSync(path.join(raiz, "laminas"));
  const env = { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz };
  // El servidor queda en el puerto siguiente, como cuando el primero estaba ocupado al arrancar y después se liberó.
  const srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env: { ...env, LAMINAS_PUERTO: String(PUERTO + 1) }, stdio: "ignore" });
  try {
    for (let i = 0; i < 50 && !(await atiende(PUERTO + 1)); i++) await esperar(200);
    assert.ok(await atiende(PUERTO + 1), "el servidor arrancó");
    const r = spawnSync(process.execPath, [S, "parar"], { cwd: raiz, encoding: "utf8", timeout: 60000, env });
    assert.match(r.stdout, new RegExp(`Apagado el de ${PUERTO + 1}`), r.stdout + r.stderr);
    for (let i = 0; i < 25 && (await atiende(PUERTO + 1)); i++) await esperar(200);
    assert.equal(await atiende(PUERTO + 1), false, "quedó apagado");
  } finally {
    srv.kill();
    for (let i = 0; i < 40; i++) {
      try { fs.rmSync(raiz, { recursive: true, force: true }); break; }
      catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await esperar(250); }
    }
  }
});

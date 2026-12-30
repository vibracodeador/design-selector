// Lo que se mueve: `nueva --animada` + demo(), `foto --cuadros` (la tira de cuadros), las referencias en video
// (`grabar` y `video` de lamina.json) y cómo las muestra la página. Sin internet: páginas y servidores locales.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { hayFfmpeg, sobreVideo } from "../skills/design-selector/scripts/movimiento.mjs";

const S = fileURLToPath(new URL("../skills/design-selector/scripts/laminas.mjs", import.meta.url));
const esperar = ms => new Promise(r => setTimeout(r, ms));
const hola = async p => { try { return await (await fetch(`http://127.0.0.1:${p}/api/hola`)).json(); } catch { return null; } };
const limpiar = async d => { for (let i = 0; i < 40; i++) { try { fs.rmSync(d, { recursive: true, force: true }); return; } catch (e) { if (e.code !== "EBUSY" && e.code !== "EPERM") throw e; await esperar(250); } } };
const conPlaywright = t => { try { createRequire(import.meta.url)("playwright"); return true; } catch { t.skip("falta Playwright"); return false; } };
const proyecto = () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-mov-"));
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), "{}");
  return { raiz, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz }, correr: (...a) => spawnSync(process.execPath, [S, ...a], { cwd: raiz, encoding: "utf8", timeout: 120000, env: { ...process.env, LAMINAS_SIN_RED: "1", LAMINAS_RAIZ: raiz, LAMINAS_PUERTO: String(PUERTO) } }) };
};
const PUERTO = 5900 + Math.floor(Math.random() * 90);
const pagina = cuerpo => "data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><body style="margin:0;font:16px sans-serif">${cuerpo}</body>`);
const pngAncho = f => fs.readFileSync(f).readUInt32BE(16), pngAlto = f => fs.readFileSync(f).readUInt32BE(20);

const ARMAR = `import { lamina } from "../_base/lamina.mjs";
const L = lamina(import.meta.url);
const OPCIONES = { T1: {}, T2: {} };
const cuerpo = (id) => \`<main style="padding:20px"><button id="b" style="position:relative;transition:transform .4s">Mover</button>
  \${id === "T1" ? L.demo(async ({ clic, pausa }) => { await clic("#b", 300); await pausa(300); document.getElementById("b").style.transform = "translateX(150px)"; await pausa(1500); }, { espera: 300, entre: 500, reiniciar: () => { document.getElementById("b").style.transform = ""; } }) : ""}</main>\`;
L.armar(OPCIONES, cuerpo);
`;

test("nueva --animada deja el reproductor y la plantilla; armar carga demo.js solo; foto --cuadros saca la tira y avisa si no hay demo", async t => {
  if (!conPlaywright(t)) return;
  const { raiz, correr } = proyecto();
  t.after(async () => { correr("parar"); await limpiar(raiz); });
  assert.equal(correr("nueva", "mov", "T", "2", "--animada").status, 0);
  const d = path.join(raiz, "laminas", "mov");
  assert.equal(JSON.parse(fs.readFileSync(path.join(d, "lamina.json"), "utf8")).animada, true);
  assert.ok(fs.existsSync(path.join(raiz, "laminas", "_base", "demo.js")), "demo.js queda en la base del proyecto");
  assert.match(fs.readFileSync(path.join(d, "armar.mjs"), "utf8"), /L\.demo\(/);
  // La lámina quieta de siempre no cambia: sin --animada, la plantilla de antes.
  correr("nueva", "quieta", "Q", "2");
  assert.doesNotMatch(fs.readFileSync(path.join(raiz, "laminas", "quieta", "armar.mjs"), "utf8"), /demo/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(raiz, "laminas", "quieta", "lamina.json"), "utf8")).animada, undefined);

  fs.writeFileSync(path.join(d, "armar.mjs"), ARMAR);
  const ar = spawnSync(process.execPath, [path.join(d, "armar.mjs")], { cwd: d, encoding: "utf8" });
  assert.equal(ar.status, 0, ar.stderr);
  const t1 = fs.readFileSync(path.join(d, "T1.html"), "utf8");
  assert.match(t1, /data-demo-opcion/);
  assert.match(t1, /<script src="demo\.js">/);
  assert.ok(fs.existsSync(path.join(d, "demo.js")));
  assert.doesNotMatch(fs.readFileSync(path.join(d, "T2.html"), "utf8"), /demo\.js/, "la opción sin demo no carga el reproductor");

  const r = correr("foto", "mov", "--opcion", "T1", "--cuadros", "4", "--cada", "350");
  if (/Chromium|playwright install/i.test(r.stderr)) return t.skip("no arrancó Chromium");
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.match(r.stdout, /T1, 4 cuadros cada 350 ms/);
  const tira = path.join(d, "cuadros-T1.png");
  assert.ok(pngAncho(tira) > pngAlto(tira) * 2, `una fila de cuadros (${pngAncho(tira)}x${pngAlto(tira)})`);
  const sin = correr("foto", "mov", "--opcion", "T2", "--cuadros", "3", "--cada", "200");
  assert.match(sin.stdout, /T2: no tiene demo/);
});

test("abrir se niega (código 7) si una lámina animada tiene una opción sin demo", t => {
  if (!conPlaywright(t)) return;
  const { raiz, correr } = proyecto();
  t.after(async () => { correr("parar"); await limpiar(raiz); });
  correr("nueva", "anim", "T", "2", "--animada");
  const d = path.join(raiz, "laminas", "anim");
  const fund = [{ nombre: "Ley de Fitts", texto: "Un blanco grande se toca más rápido.", url: "https://lawsofux.com/fittss-law/" }];
  const l = JSON.parse(fs.readFileSync(path.join(d, "lamina.json"), "utf8"));
  Object.assign(l, {
    titulo: "T · Mover", pregunta: "¿Cómo se mueve?",
    referencias: [{ nombre: "sitio-uno", url: "https://uno.example", tipo: "producto", toma: "La forma de la barra", muestra: "La primera forma, entera" }, { nombre: "sitio-dos", url: "https://dos.example", tipo: "producto", toma: "La forma de la barra", muestra: "La segunda forma, entera" }, { nombre: "sitio-tres", url: "https://tres.example", tipo: "producto", toma: "La forma de la barra", muestra: "La tercera forma, entera" }],
    opciones: [
      { id: "T1", rotulo: "Se desliza", fuente: "como https://uno.example y https://dos.example", recomendada: true, cambios: [{ texto: "Desliza", marca: "button", de: ["sitio-uno", "sitio-dos"] }, { texto: "Con curva", marca: "button" }], fundamentos: fund },
      { id: "T2", rotulo: "Salta", fuente: "como https://tres.example", cambios: [{ texto: "Salta", marca: "button", de: "sitio-tres" }, { texto: "Sin curva", marca: "button" }], fundamentos: fund },
    ],
  });
  fs.writeFileSync(path.join(d, "lamina.json"), JSON.stringify(l));
  fs.mkdirSync(path.join(d, "referencias"));
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
  fs.writeFileSync(path.join(d, "referencias", "sitio-uno.png"), PNG);
  fs.writeFileSync(path.join(d, "referencias", "sitio-dos.png"), PNG);
  fs.writeFileSync(path.join(d, "referencias", "sitio-tres.png"), PNG);
  fs.writeFileSync(path.join(d, "T1.html"), `<button>x</button><script data-demo-opcion></script>`);
  fs.writeFileSync(path.join(d, "T2.html"), `<button>x</button>`);
  fs.writeFileSync(path.join(d, "revision.md"), "# Revisión\n\n## T1\nNada.\n\n## T2\nNada.\n\n## Referencias\n- T1 ← sitio-uno: sí\n- T1 ← sitio-dos: sí\n- T2 ← sitio-tres: sí\n\n## Distintas\nSí.\n\n## Aplicado\nNada.\n");
  const r = correr("abrir", "anim", "--sin-navegador");
  assert.equal(r.status, 7, r.stderr);
  assert.match(r.stderr, /no tienen demo[\s\S]*T2/);
  assert.doesNotMatch(r.stderr, /T1,|: T1\b/);
});

test("grabar y video: la referencia queda en video recortado al elemento, con su tira de cuadros, y la página la muestra andando", async t => {
  if (!conPlaywright(t)) return;
  const { raiz, env, correr } = proyecto();
  const puerto = PUERTO + 0;
  let srv, ext;
  t.after(async () => { srv?.kill(); ext?.close(); correr("parar"); await limpiar(raiz); });
  correr("nueva", "ref", "R", "2");
  const d = path.join(raiz, "laminas", "ref"), f = path.join(d, "lamina.json"), l = JSON.parse(fs.readFileSync(f, "utf8"));
  const CAJAS = `<style>.caja{margin:40px;width:300px;height:200px;background:#468;transition:transform .5s,background .5s}.caja:hover{transform:translateX(60px);background:#c84}
    .puntos{display:flex;gap:150px;margin:40px}.puntos div{width:80px;height:80px;background:#6a8;position:relative}</style>
    <div class="caja">Pasame el mouse</div><div class="puntos"><div id="a"></div><div id="z" style="background:#ccc"></div></div>
    <script>let q=0;document.getElementById("a").addEventListener("pointerdown",e=>{const el=e.target;el.setPointerCapture(e.pointerId);el.dataset.d=e.clientX});
    document.getElementById("a").addEventListener("pointermove",e=>{const el=e.target;if(el.dataset.d)el.style.left=(e.clientX-el.dataset.d)+"px"});
    document.getElementById("a").addEventListener("pointerup",e=>{delete e.target.dataset.d})</script>`;
  // Una entrada: la tarjeta aparece al cargar (400 ms con su curva), antes de que una grabación común arranque.
  const ENTRADA = `<style>@keyframes entra{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
    .tarjeta{margin:40px;width:300px;height:160px;background:#468;animation:entra .4s cubic-bezier(0.22,1,0.36,1) .1s both}</style>
    <div class="tarjeta">Hola</div>`;
  l.referencias = [
    { nombre: "hover", url: pagina(CAJAS), selector: ".caja", grabar: [{ pasar: ".caja" }, { esperar: 500 }], espera: 200 },
    { nombre: "arrastre", url: pagina(CAJAS), grabar: [{ arrastrar: { de: "#a", a: "#z" } }], espera: 200 },
    { nombre: "largo", url: pagina(CAJAS), grabar: [{ esperar: 4000 }, { esperar: 4000 }], espera: 200 },
    { nombre: "malo", url: pagina(CAJAS), grabar: [{ clic: "#no-existe" }], espera: 200 },
    { nombre: "entrada", url: pagina(ENTRADA), grabar: [{ esperar: 500 }], espera: 1200 },
    { nombre: "entrada-carga", url: pagina(ENTRADA), grabar: [{ esperar: 1200 }], desde: "carga" },
  ];
  fs.writeFileSync(f, JSON.stringify(l));
  const r = correr("investigar", "ref");
  if (/Chromium|preparar/i.test(r.stderr)) return t.skip("no arrancó Chromium");
  assert.equal(r.status, 0, r.stderr);
  const ref = n => path.join(d, "referencias", n);
  for (const n of ["hover", "arrastre", "largo"]) assert.ok(fs.existsSync(ref(`${n}.webm`)), `${n}.webm`);
  assert.match(r.stdout, /malo:.*no pude hacer «clic: #no-existe»/);
  assert.match(r.stdout, /largo:.*pasan de 6 s/);

  // Las animaciones de la página, con sus números: la transición del hover y la entrada al cargar.
  const anims = n => JSON.parse(fs.readFileSync(ref(`${n}-animaciones.json`), "utf8")).animaciones;
  const tr = anims("hover").find(a => a.tipo === "transicion" && a.elemento.startsWith("div.caja"));
  assert.ok(tr, "anotó la transición del hover");
  assert.equal(tr.duracion, 500);
  assert.ok(tr.segundo >= 0, `la transición cae dentro del video (${tr.segundo} s)`);
  assert.ok(!anims("hover").some(a => a.elemento.includes("__ds-cursor")), "el cursor dibujado no cuenta");
  const en = anims("entrada").find(a => a.nombre === "entra");
  assert.deepEqual([en.duracion, en.demora, en.curva], [400, 100, "cubic-bezier(0.22, 1, 0.36, 1)"]);
  assert.ok(en.segundo < 0, `sin "desde", la entrada pasa antes del video (${en.segundo} s)`);
  assert.match(r.stdout, /entrada:.*entrada-animaciones\.json \(\d+ animaciones\).*antes de que arranque el video.*"desde": "carga"/);
  const enCarga = anims("entrada-carga").find(a => a.nombre === "entra");
  assert.ok(enCarga.segundo >= 0 && enCarga.segundo < 1.5, `con "desde": "carga", la entrada queda en el video (${enCarga.segundo} s)`);
  assert.doesNotMatch(r.stdout, /entrada-carga:.*antes de que arranque/);

  if (hayFfmpeg()) {
    const v = sobreVideo(ref("hover.webm"));
    assert.ok(v.ancho >= 300 && v.ancho <= 330 && v.alto >= 200 && v.alto <= 230, `recortado al elemento (${v.ancho}x${v.alto})`);
    assert.ok(v.segundos > 0.8 && v.segundos <= 6.5, `dura lo que los pasos (${v.segundos} s)`);
    assert.ok(sobreVideo(ref("largo.webm")).segundos <= 6.5, "tope de 6 s");
    for (const n of ["hover", "arrastre", "largo"]) assert.ok(fs.existsSync(ref(`${n}-tira.png`)), `${n}-tira.png`);
    assert.ok(pngAncho(ref("hover-tira.png")) > pngAlto(ref("hover-tira.png")) * 2, "la tira es una fila de cuadros");
    assert.ok(fs.existsSync(ref("hoja.png")), "la hoja.png usa las tiras");
    assert.ok(JSON.parse(fs.readFileSync(ref("resultado.json"), "utf8")).find(x => x.nombre === "hover").tira);
  } else assert.match(r.stdout, /sin ffmpeg/);

  // "video": una URL que la página ya publica (un servidor local con soporte de Range, como el de la skill)
  const bytes = fs.readFileSync(ref("hover.webm"));
  ext = http.createServer((q, s) => {
    if (q.url === "/v.webm") { s.writeHead(200, { "content-type": "video/webm" }); return s.end(bytes); }
    s.writeHead(404); s.end("no");
  });
  await new Promise(ok => ext.listen(0, "127.0.0.1", ok));
  const U = `http://127.0.0.1:${ext.address().port}`;
  const l2 = JSON.parse(fs.readFileSync(f, "utf8"));
  l2.referencias = [
    { nombre: "publicado", url: "https://uno.example/animacion", video: `${U}/v.webm` },
    { nombre: "vencido", url: "https://dos.example/animacion", video: `${U}/nada.webm` },
  ];
  l2.opciones[0].fuente = "como https://uno.example/animacion";
  fs.writeFileSync(f, JSON.stringify(l2));
  // Asíncrono: el servidor de prueba vive en este proceso y spawnSync lo dejaría sin responder.
  const r2 = await new Promise(ok => {
    const p = spawn(process.execPath, [S, "investigar", "ref"], { cwd: raiz, env });
    let stdout = "", stderr = "";
    p.stdout.on("data", c => stdout += c); p.stderr.on("data", c => stderr += c);
    p.on("close", status => ok({ status, stdout, stderr }));
  });
  assert.equal(r2.status, 0, r2.stderr);
  assert.ok(fs.existsSync(ref("publicado.webm")), "bajó el video");
  assert.match(r2.stdout, /vencido:.*respondió 404/);
  if (hayFfmpeg()) assert.ok(fs.existsSync(ref("publicado-tira.png")));

  // La página: la referencia con video se ve como <video loop muted>, carga al entrar en pantalla y se reproduce; con Range.
  fs.writeFileSync(path.join(d, "R1.html"), "<p>x</p>");
  const pw = createRequire(import.meta.url)("playwright"), b = await pw.chromium.launch();
  srv = spawn(process.execPath, [S, "servir"], { cwd: raiz, env: { ...env, LAMINAS_PUERTO: String(puerto) }, stdio: "ignore" });
  try {
    for (let i = 0; i < 150 && !(await hola(puerto)); i++) await esperar(200);
    assert.ok(await hola(puerto), "el servidor no arrancó");
    const rango = await fetch(`http://127.0.0.1:${puerto}/l/ref/a/referencias/publicado.webm`, { headers: { range: "bytes=0-99" } });
    assert.equal(rango.status, 206, "los videos se sirven por pedazos (si no, no se repiten en bucle)");
    assert.equal((await rango.arrayBuffer()).byteLength, 100);
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await pg.goto(`http://127.0.0.1:${puerto}/l/ref`);
    const v = pg.locator("video[data-src]").first();
    await v.waitFor({ state: "attached", timeout: 8000 });
    assert.equal(await v.evaluate(e => [e.muted, e.loop, e.playsInline]).then(a => a.join()), "true,true,true");
    await pg.waitForFunction(() => { const e = document.querySelector("video[data-src]"); return e && e.src && !e.paused && e.readyState >= 2; }, null, { timeout: 8000 });
  } finally { await b.close(); }
});

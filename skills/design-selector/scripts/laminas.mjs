#!/usr/bin/env node
// design-selector: las opciones de una decisión de diseño lado a lado en una página local. El usuario toca
// «Elijo esta» y la elección queda en <carpeta>/<lámina>/eleccion.json para que Claude la lea. Solo la elegida
// pasa después a Figma o al código.
//
// Se corre desde la raíz del proyecto. La configuración (opcional) es laminas.config.json en esa raíz.
const USO = `Uso (desde la raíz del proyecto):
  node laminas.mjs nueva <nombre> <letra> <cantidad> [--ancho 960]   arma la carpeta con lamina.json y A1.html…
  node laminas.mjs investigar <nombre> [ref…]   captura las "referencias" de lamina.json y arma referencias/hoja.png
  node laminas.mjs foto <nombre> [--opcion A1] [--salida x.png] [--ancho 1920]   captura para revisar el diseño
  node laminas.mjs abrir [nombre]               levanta el servidor si no corre y abre la lámina en el navegador
  node laminas.mjs esperar <nombre> [--tope 900]   sale cuando el usuario elige (código 2 si vence el tope)
  node laminas.mjs leer <nombre>                muestra la elección guardada
  node laminas.mjs parar                        apaga el servidor de este proyecto (después de cambiar la configuración)
  node laminas.mjs servir                       el servidor en primer plano
  node laminas.mjs css                          imprime el sistema.css que reciben las opciones`;
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const AQUI = path.dirname(fileURLToPath(import.meta.url));

// La raíz del proyecto: la carpeta con laminas.config.json más cercana subiendo desde donde se corre, o esta misma.
function buscarRaiz() {
  if (process.env.LAMINAS_RAIZ) return path.resolve(process.env.LAMINAS_RAIZ);
  for (let d = process.cwd(); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, "laminas.config.json"))) return d;
    if (path.dirname(d) === d) return process.cwd();
  }
}
const RAIZ = buscarRaiz();
const CONF_F = path.join(RAIZ, "laminas.config.json");
const CONF = fs.existsSync(CONF_F) ? JSON.parse(fs.readFileSync(CONF_F, "utf8")) : {};
const PUERTO = Number(process.env.LAMINAS_PUERTO || CONF.puerto || 4747);
const CARPETA = path.resolve(RAIZ, CONF.carpeta || "laminas");
const LETRAS = CONF.letras ? path.resolve(RAIZ, CONF.letras) : null;
// "tokens": un archivo o una lista. .css se incluye tal cual (con sus url() relativas); .txt es lo que devuelve
// leer-figma.js (variables y estilos de texto de un archivo de Figma).
const TOKENS = [].concat(CONF.tokens || []).map(t => path.resolve(RAIZ, t));
const FONDO = CONF.fondo || "#ffffff";
const ANCHO = CONF.anchoPorDefecto || 960;
let BASE = `http://127.0.0.1:${PUERTO}`;

const [, , cmd, ...args] = process.argv;
const opt = (n, d) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
const libres = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const esperarMs = ms => new Promise(r => setTimeout(r, ms));

// ---------- sistema.css: lo que reciben todas las opciones ----------
const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const PESOS = { thin: 100, hairline: 100, extralight: 200, ultralight: 200, light: 300, regular: 400, normal: 400, book: 400, medium: 500, semibold: 600, demibold: 600, bold: 700, extrabold: 800, black: 900, heavy: 900, ultra: 900 };
const peso = estilo => PESOS[estilo.toLowerCase().replace(/[\s-]|italic/g, "")] ?? 400;

function leerFigma(f) {
  const vars = [], textos = [];
  for (const l of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    if (!l || l.startsWith("#")) continue;
    const c = l.split("|");
    if (c[0] === "V") {
      const resto = c.slice(4), alias = resto[0]?.startsWith("=") ? resto.shift().slice(1) : "";
      vars.push({ nombre: c[2], valor: c[3], alias, web: (resto[0] || "").match(/var\((--[^)]+)\)/)?.[1] || "" });
    } else if (c[0] === "T") {
      textos.push({ nombre: c[1], familia: c[2], estilo: c[3], tam: +c[4], alto: c[5], esp: c[6], caja: c[7] });
    }
  }
  return { vars, textos };
}

// Variables con el nombre de código de Figma (--papel) y con el nombre de Figma pasado a guiones (--fondo-papel);
// una clase por estilo de texto (Texto/Meta fuerte → .texto-meta-fuerte); las letras, de la carpeta "letras".
function cssDeFigma(f) {
  const { vars, textos } = leerFigma(f);
  const archivos = LETRAS && fs.existsSync(LETRAS) ? fs.readdirSync(LETRAS) : [];
  const caras = new Map();
  for (const t of textos) {
    const k = t.familia + "|" + t.estilo;
    if (caras.has(k)) continue;
    const base = `${t.familia.replace(/\s+/g, "")}-${t.estilo.replace(/\s+/g, "")}`.toLowerCase();
    const arch = archivos.find(a => a.toLowerCase().replace(/\.(woff2?|otf|ttf)$/, "") === base);
    const src = [arch ? `url("/letras/${encodeURIComponent(arch)}")` : null, `local("${t.familia} ${t.estilo}")`, `local("${t.familia}")`].filter(Boolean).join(", ");
    caras.set(k, `@font-face{font-family:"${t.familia}";font-weight:${peso(t.estilo)};font-style:${/italic/i.test(t.estilo) ? "italic" : "normal"};font-display:block;src:${src}}`);
  }
  const lineas = [];
  for (const v of vars) {
    const val = /^#/.test(v.valor) ? v.valor : isNaN(+v.valor) ? v.valor : `${v.valor}px`;
    for (const n of new Set([v.web, "--" + slug(v.nombre)].filter(Boolean))) lineas.push(`  ${n}: ${val};`);
  }
  const clases = textos.map(t => {
    const alto = t.alto === "auto" ? "normal" : t.alto;
    const esp = t.esp.endsWith("%") ? `${parseFloat(t.esp) / 100}em` : t.esp;
    const caja = { UPPER: "uppercase", LOWER: "lowercase", TITLE: "capitalize" }[t.caja] || "none";
    return `.${slug(t.nombre)}{font-family:"${t.familia}",system-ui,sans-serif;font-weight:${peso(t.estilo)};font-size:${t.tam}px;line-height:${alto};letter-spacing:${esp};text-transform:${caja}}`;
  });
  return `/* ${path.basename(f)} */\n${[...caras.values()].join("\n")}\n:root{\n${lineas.join("\n")}\n}\n${clases.join("\n")}\n`;
}

function sistemaCss() {
  const imports = [], resto = [];
  TOKENS.forEach((t, i) => {
    if (!fs.existsSync(t)) resto.push(`/* No está ${t} (laminas.config.json → tokens) */`);
    else if (/\.css$/i.test(t)) imports.push(`@import url("/css/${i}/${encodeURIComponent(path.basename(t))}");`);
    else resto.push(cssDeFigma(t));
  });
  // Lo de base va en una capa: cualquier regla del proyecto o de la lámina le gana.
  return `/* Generado por design-selector: no editar. */\n@layer base-lamina;\n${imports.join("\n")}\n` +
    `@layer base-lamina{*,*::before,*::after{box-sizing:border-box}html,body{background:${FONDO}}` +
    `body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}}\n${resto.join("\n")}`;
}

// ---------- láminas ----------
const dirDe = n => { const d = path.join(CARPETA, String(n)); if (!d.startsWith(CARPETA + path.sep)) throw new Error("nombre inválido"); return d; };
function leerLamina(n) {
  const d = dirDe(n), f = path.join(d, "lamina.json");
  if (!fs.existsSync(f)) return null;
  const l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.nombre = n;
  l.ancho ||= ANCHO;
  l.opciones = (l.opciones || []).map(o => ({ ...o, archivo: o.archivo || `${o.id}.html`, ancho: o.ancho || l.ancho }));
  const e = path.join(d, "eleccion.json");
  l.eleccion = fs.existsSync(e) ? JSON.parse(fs.readFileSync(e, "utf8")) : null;
  return l;
}
const listar = () => (fs.existsSync(CARPETA) ? fs.readdirSync(CARPETA) : []).map(n => { try { return leerLamina(n); } catch { return null; } }).filter(Boolean);

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function docOpcion(l, o) {
  const d = dirDe(l.nombre);
  const cuerpo = fs.readFileSync(path.join(d, o.archivo), "utf8");
  const estilo = fs.existsSync(path.join(d, "estilo.css")) ? `<link rel="stylesheet" href="/l/${encodeURIComponent(l.nombre)}/a/estilo.css">` : "";
  return `<!doctype html><html lang="${esc(CONF.idioma || "es")}"><head><meta charset="utf-8"><title>${esc(o.id)} · ${esc(l.titulo)}</title>
<link rel="stylesheet" href="/sistema.css">${estilo}<base href="/l/${encodeURIComponent(l.nombre)}/a/">
<style>body{width:${o.ancho}px}</style></head>
<body class="lamina-opcion" data-opcion="${esc(o.id)}">${cuerpo}</body></html>`;
}

// La página de elegir tiene su propio estilo: no depende de los tokens del proyecto.
// La opción se ve entera, a su ancho. Abajo, una barra chica para pasar de una a otra; al tocar la descripción
// sale un panel del costado con todo lo que sirve para decidir y el lugar para elegir. Comparar pone todas en
// una sola pantalla: cada página viaja a su lugar en la grilla (las mismas páginas, movidas con transform).
const SHELL_CSS = `
:root{color-scheme:light;--f:#e8e7e3;--s:#fff;--t:#1c1c1a;--t2:#4f4f4a;--t3:#5f5f59;--l:#d6d5cf;--a:#3346c4;--sa:#fff;--ac:#e9ecfb;--at:#28379e;--ok:#1c6e43;--okc:#e1f2e8;--mi:#7a4b00;--mic:#fbeed6;--sombra:0 8px 28px rgb(0 0 0/.16),0 0 0 1px rgb(0 0 0/.06);--sale:cubic-bezier(.2,.8,.2,1)}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--f:#141413;--s:#252521;--t:#ededea;--t2:#c4c4be;--t3:#a6a6a0;--l:#3a3a35;--a:#8c9bff;--sa:#10131f;--ac:#2d3355;--at:#cdd3ff;--ok:#7fd3a5;--okc:#173426;--mi:#f3c77d;--mic:#3a2c12;--sombra:0 8px 28px rgb(0 0 0/.55),0 0 0 1px rgb(255 255 255/.08)}}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--f);color:var(--t);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh;-webkit-font-smoothing:antialiased;overflow-x:hidden}
button,textarea{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--a);outline-offset:2px}
.meta{font-size:13px;line-height:1.35}.fuerte{font-weight:600}
/* Escena: cada opción es una carta con su iframe a tamaño real; se mueve y se achica con transform */
#escena{position:relative;width:100%;transition:height .38s var(--sale)}
.carta{position:absolute;left:0;top:0;transform-origin:0 0;border-radius:10px;overflow:hidden;background:${FONDO};box-shadow:0 0 0 1px var(--l);transition:transform .42s var(--sale),opacity .24s ease-out,box-shadow .2s}
.carta iframe{border:0;display:block;background:${FONDO}}
.carta.fuera{opacity:0;pointer-events:none}
body.comparar .carta{cursor:pointer}
body.comparar .carta iframe{pointer-events:none}
body.comparar .carta.actual{box-shadow:0 0 0 3px var(--a)}
.etq{position:absolute;left:0;top:0;opacity:0;pointer-events:none;transition:opacity .2s ease-out;color:var(--t2);text-wrap:pretty}.etq b{margin-right:6px}.etq .pastilla{margin-left:6px;vertical-align:1px}
.etq b{color:var(--at)}
body.comparar .etq{opacity:1;transition-delay:.18s}
/* Barra de abajo: solo pasar de una a otra y la descripción corta */
.barra{position:fixed;left:50%;bottom:16px;z-index:20;display:flex;align-items:center;gap:2px;padding:6px;max-width:calc(100vw - 32px);background:var(--s);border-radius:14px;box-shadow:var(--sombra);transform:translateX(-50%);transition:transform .32s var(--sale),left .32s var(--sale),opacity .2s}
body.con-panel .barra{left:calc((100vw - var(--panel)) / 2)}
body.plegada .barra{transform:translate(-50%,calc(100% + 28px))}
.cual{white-space:nowrap;padding:0 6px;color:var(--t2);font-variant-numeric:tabular-nums}.cual b{color:var(--t)}
.desc{all:unset;cursor:pointer;display:flex;align-items:center;gap:8px;max-width:440px;min-height:36px;padding:0 10px;border-radius:9px;color:var(--t);transition:background-color .15s}
.desc span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.desc svg{flex:none;width:16px;height:16px;color:var(--t3);transition:transform .32s var(--sale)}
.desc[aria-expanded=true]{background:var(--ac);color:var(--at)}.desc[aria-expanded=true] svg{transform:rotate(180deg);color:var(--at)}
.desc:focus-visible{outline:2px solid var(--a)}
.sep{width:1px;height:22px;background:var(--l);flex:none;margin:0 4px}
.ib{all:unset;flex:none;display:inline-grid;place-items:center;width:36px;height:36px;border-radius:9px;color:var(--t2);cursor:pointer;transition:background-color .15s,transform .12s ease-out}
.ib svg{width:20px;height:20px}
.ib[aria-pressed=true]{background:var(--ac);color:var(--at)}
.ib:active,.elegir:active,.desc:active{transform:scale(.96)}
.ib:focus-visible{outline:2px solid var(--a);outline-offset:1px}
.ya-elegida{flex:none;margin-right:4px}
/* Lengüeta: lo que queda de la barra plegada; se aprieta para volver a abrirla */
.lengueta{all:unset;position:fixed;left:50%;bottom:0;z-index:19;width:64px;height:26px;border-radius:12px 12px 0 0;background:var(--s);box-shadow:var(--sombra);display:grid;place-items:center;color:var(--t2);cursor:pointer;transform:translate(-50%,100%);transition:transform .32s var(--sale),left .32s var(--sale)}
body.con-panel .lengueta{left:calc((100vw - var(--panel)) / 2)}
body.plegada .lengueta{transform:translate(-50%,0);transition-delay:.12s}
.lengueta svg{width:18px;height:18px}
.lengueta:focus-visible{outline:2px solid var(--a)}
/* Lengüeta de la derecha: avisa que hay un panel que se abre */
.lengueta-der{all:unset;position:fixed;right:0;top:50%;z-index:19;display:grid;justify-items:center;gap:6px;padding:12px 6px;border-radius:12px 0 0 12px;background:var(--s);box-shadow:var(--sombra);color:var(--t2);cursor:pointer;transform:translateY(-50%);transition:transform .3s var(--sale)}
.lengueta-der span{writing-mode:vertical-rl;transform:rotate(180deg);font-size:13px;font-weight:600;letter-spacing:.02em}
.lengueta-der svg{width:16px;height:16px}
.lengueta-der:focus-visible{outline:2px solid var(--a)}
body.con-panel .lengueta-der{transform:translate(110%,-50%)}
body.oculto .lengueta-der,body.foto .lengueta-der{display:none}
/* Panel del costado: todo lo que sirve para decidir */
:root{--panel:min(420px,100vw)}
.panel{position:fixed;top:0;right:0;bottom:0;z-index:30;width:var(--panel);background:var(--s);box-shadow:var(--sombra);display:flex;flex-direction:column;transform:translateX(calc(100% + 24px));transition:transform .34s var(--sale);visibility:hidden}
body.con-panel .panel{transform:none;visibility:visible}
.panel .cab{display:flex;align-items:center;gap:8px;padding:14px 12px 10px 20px;border-bottom:1px solid var(--l)}
.panel .cab h1{margin:0;font-size:15px;font-weight:650;flex:1;line-height:1.3}
.panel .cuerpo{flex:1;overflow:auto;padding:16px 20px 20px;display:grid;gap:18px;align-content:start}
.panel h2{margin:0 0 6px;font-size:12px;font-weight:650;letter-spacing:.02em;color:var(--t3);text-transform:uppercase}
.panel p{margin:0}
.pregunta{color:var(--t2);text-wrap:pretty;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;cursor:pointer}.pregunta.entera{-webkit-line-clamp:unset}
.lista{display:grid;gap:2px;margin:0 -8px}
.item span:nth-child(2){white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.lista+.teclas{margin-top:14px}
.item{all:unset;cursor:pointer;display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:6px;align-items:baseline;padding:8px;border-radius:9px;color:var(--t2);transition:background-color .15s}
.item b{color:var(--t)}
.item[aria-current=true]{background:var(--ac);color:var(--at)}.item[aria-current=true] b{color:var(--at)}
.item:focus-visible{outline:2px solid var(--a)}
.detalle{display:grid;gap:10px;transition:opacity .2s ease-out}
.detalle.cambiando{opacity:0}
.detalle .titulo{font-size:16px;font-weight:650;line-height:1.35;color:var(--t)}
.pastillas{display:flex;flex-wrap:wrap;gap:6px}
.pastilla{display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;font-weight:600;font-size:12px;background:var(--l);color:var(--t2)}
.pastilla.estandar{background:var(--okc);color:var(--ok)}.pastilla.tuya{background:var(--mic);color:var(--mi)}.pastilla.elegida{background:var(--ac);color:var(--at)}
.fuente{color:var(--t2);overflow-wrap:anywhere}.fuente a,.ref a{color:var(--at)}
.refs{display:grid;gap:10px}
.ref{display:grid;gap:6px}
.ref img{width:100%;height:120px;object-fit:cover;object-position:top;border-radius:8px;box-shadow:0 0 0 1px var(--l);display:block}
.ref .sitio{color:var(--t3)}
.eleccion{display:grid;gap:10px;border-top:1px solid var(--l);padding:12px 20px 16px;background:var(--s)}
.nota{font:inherit;color:var(--t);background:transparent;border:1px solid var(--l);border-radius:9px;padding:9px 11px;min-height:44px;max-height:30vh;resize:vertical;width:100%}
.nota::placeholder{color:var(--t3)}
.acciones{display:flex;align-items:center;justify-content:space-between;gap:12px}
.elegir{border:0;border-radius:10px;background:var(--a);color:var(--sa);font-weight:600;height:42px;padding:0 18px;cursor:pointer;transition:transform .12s ease-out,background-color .2s,color .2s;white-space:nowrap}
.elegir.ya{background:var(--okc);color:var(--ok)}
.ninguna{all:unset;cursor:pointer;color:var(--t2);text-decoration:underline;text-underline-offset:3px;min-height:36px;display:inline-flex;align-items:center}
.ninguna:focus-visible{outline:2px solid var(--a)}
.teclas{color:var(--t3)}
.aviso{position:fixed;left:50%;top:16px;z-index:40;transform:translate(-50%,-8px);background:var(--t);color:var(--f);padding:9px 14px;border-radius:10px;font-weight:600;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s var(--sale)}
.aviso.ver{opacity:1;transform:translate(-50%,0)}
body.oculto .barra,body.oculto .lengueta{opacity:0;pointer-events:none}
body.foto .barra,body.foto .lengueta,body.foto .panel{display:none}
@media (max-width:700px){
  .barra{left:8px!important;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));max-width:none;transform:none;justify-content:space-between}
  body.plegada .barra{transform:translateY(calc(100% + 28px))}
  .desc{max-width:none;flex:1;min-width:0}
  .ib{width:44px;height:44px}
  .teclas{display:none}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important}html{scroll-behavior:auto}}
`;

const ICONOS = {
  izq: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5l-5 5 5 5"/></svg>',
  der: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l5 5-5 5"/></svg>',
  grilla: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/></svg>',
  abajo: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l5 5 5-5"/></svg>',
  arriba: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5-5 5 5"/></svg>',
  abrir: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l5 5-5 5"/></svg>',
  cerrar: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 5l10 10M15 5L5 15"/></svg>',
};

// Las capturas de cada referencia que ya bajó `investigar` (referencias/<nombre>.png o <nombre>-1.png…)
function capturasDe(l) {
  const dir = path.join(dirDe(l.nombre), "referencias");
  const hay = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  return (l.referencias || []).map(r => ({ nombre: r.nombre, url: r.url, capturas: hay.filter(f => f === r.nombre + ".png" || (f.startsWith(r.nombre + "-") && /-\d+\.png$/.test(f))) }));
}

function docLamina(l) {
  const datos = JSON.stringify({ nombre: l.nombre, titulo: l.titulo, opciones: l.opciones.map(({ id, rotulo, ancho, fuente, estandar }) => ({ id, rotulo, ancho, fuente, estandar })), refs: capturasDe(l), eleccion: l.eleccion, columnas: l.columnas || 0 }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(l.titulo)} · Láminas</title><style>${SHELL_CSS}</style></head><body>
<main id="escena"></main>
<nav class="barra" aria-label="Opciones">
  <button class="ib" data-accion="anterior" aria-label="Anterior" title="Anterior (←)">${ICONOS.izq}</button>
  <span class="cual meta" id="cual"></span>
  <button class="ib" data-accion="siguiente" aria-label="Siguiente" title="Siguiente (→)">${ICONOS.der}</button>
  <span class="sep"></span>
  <button class="desc" data-accion="panel" aria-expanded="false" aria-controls="panel" title="Ver todo para decidir (I)"><span id="corta"></span>${ICONOS.abrir}</button>
  <span class="sep"></span>
  <button class="ib" data-accion="comparar" aria-pressed="false" aria-label="Ver todas juntas (G)" title="Ver todas juntas (G)">${ICONOS.grilla}</button>
  <button class="ib" data-accion="plegar" aria-label="Plegar la barra (B)" title="Plegar la barra (B)">${ICONOS.abajo}</button>
</nav>
<button class="lengueta" data-accion="desplegar" aria-label="Mostrar la barra (B)" title="Mostrar la barra (B)">${ICONOS.arriba}</button>
<button class="lengueta-der" data-accion="panel" aria-label="Ver todo para decidir (I)" title="Ver todo para decidir (I)">${ICONOS.izq}<span>Elegir</span></button>
<aside class="panel" id="panel" aria-label="Para decidir">
  <div class="cab"><h1>${esc(l.titulo)}</h1><button class="ib" data-accion="panel" aria-label="Cerrar (Esc)" title="Cerrar (Esc)">${ICONOS.cerrar}</button></div>
  <div class="cuerpo">
    ${l.pregunta ? `<section><h2>La pregunta</h2><p class="pregunta" title="Tocá para leerla entera">${esc(l.pregunta)}</p></section>` : ""}
    <section class="detalle" id="detalle" aria-live="polite"></section>
    <section><h2>Todas las opciones</h2><div class="lista" id="lista"></div>
      <p class="teclas meta">Flechas o 1 a 9 cambian de opción, G las muestra juntas, I abre y cierra esto, B pliega la barra, H esconde todo.</p>
    </section>
  </div>
  <section class="eleccion" aria-label="Elegir">
    <textarea class="nota" placeholder="¿Algo para cambiarle a la que elegís? (opcional)" aria-label="Nota para Claude">${esc(l.eleccion?.nota || "")}</textarea>
    <div class="acciones"><button class="ninguna meta" data-elegir="">Ninguna me sirve</button><button class="elegir" id="elegir"></button></div>
  </section>
</aside>
<div class="aviso" id="aviso" role="status"></div>
<script>
const D = ${datos};
const $ = id => document.getElementById(id);
const escena = $("escena"), nota = document.querySelector(".nota");
const mem = { get(k) { try { return localStorage.getItem(k + ":" + D.nombre); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k + ":" + D.nombre, v); } catch {} } };
const q = new URLSearchParams(location.search), FOTO = q.has("foto"), N = D.opciones.length;
let comparar = (q.get("modo") || mem.get("modo")) === "comparar", actual = Math.min(+(mem.get("actual") || 0), N - 1);
if (FOTO) document.body.classList.add("foto");
// Arrancan plegadas: la barra como lengüeta y el panel cerrado, para ver la página sola
if (!FOTO) document.body.classList.add("plegada");
const panelAbierto = false;
const url = id => "/l/" + encodeURIComponent(D.nombre) + "/o/" + encodeURIComponent(id);
const activo = "/l/" + encodeURIComponent(D.nombre) + "/a/";
const escH = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const URLS = /(https?:\\/\\/[^\\s,;)]+)/;
const corto = u => u.replace(/^https?:\\/\\/(www\\.)?/, "").slice(0, 48);
const conLinks = t => String(t).split(URLS).map((p, i) => i % 2 ? '<a href="' + escH(p) + '" target="_blank" rel="noopener">' + escH(corto(p)) + "</a>" : escH(p)).join("");
const tipo = o => /^usuario/i.test(o.fuente || "") ? ["tuya", "La tuya"] : /^propia/i.test(o.fuente || "") ? ["", "Propia"] : o.estandar ? ["estandar", "Estándar"] : o.fuente ? ["", "De fuentes"] : null;
function avisar(t) { const a = $("aviso"); a.textContent = t; a.classList.add("ver"); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove("ver"), 2400); }

// Cartas: una por opción, todas cargadas desde el principio para pasar sin esperas
const cartas = D.opciones.map((o, i) => {
  const c = document.createElement("div"); c.className = "carta fuera"; c.dataset.i = i; c.style.width = o.ancho + "px";
  const f = document.createElement("iframe"); f.src = url(o.id); f.title = "Opción " + o.id; f.tabIndex = -1; f.style.width = o.ancho + "px"; f.style.height = "900px"; c.style.height = "900px";
  c.appendChild(f);
  const e = document.createElement("div"); e.className = "etq"; const t0 = tipo(o); e.innerHTML = "<b>" + escH(o.id) + "</b><span>" + escH(o.rotulo || "") + "</span>" + (t0 ? '<span class="pastilla ' + t0[0] + '">' + t0[1] + "</span>" : "");
  escena.append(c, e);
  const medir = () => { const d = f.contentDocument; if (!d || !d.body) return; const h = Math.ceil(d.body.getBoundingClientRect().height); if (h && h !== o.alto) { o.alto = h; f.style.height = h + "px"; c.style.height = h + "px"; acomodar(); } };
  f.addEventListener("load", () => { medir(); new ResizeObserver(medir).observe(f.contentDocument.body); });
  return { c, e, o };
});
function acomodar() {
  const vw = document.documentElement.clientWidth - (document.body.classList.contains("con-panel") && innerWidth >= 900 ? Math.min(420, innerWidth) : 0), vh = innerHeight, m = 16, abajo = FOTO ? 16 : 96, gap = 20;
  if (!comparar) {
    const { o } = cartas[actual], k = (vw - 2 * m) / o.ancho, alto = (o.alto || 900) * k;
    cartas.forEach(({ c, e }, i) => { const x = (vw - o.ancho * k) / 2; c.style.transform = "translate(" + x + "px," + m + "px) scale(" + k + ")"; c.classList.toggle("fuera", i !== actual); c.classList.toggle("actual", i === actual); e.style.transform = "translate(" + x + "px," + m + "px)"; });
    escena.style.height = alto + m + abajo + "px";
    return;
  }
  // Todas en una sola pantalla, centradas: se prueba cada cantidad de columnas y gana la que las deja más grandes.
  // Debajo de cada una, su descripción entera; en cada fila las descripciones arrancan a la misma altura.
  const W = vw - 2 * m, H = FOTO ? Infinity : vh - m - abajo, anchoMax = Math.max(...cartas.map(({ o }) => o.ancho));
  const altoDe = o => o.alto || 900;
  const medirEtq = w => { cartas.forEach(({ e }) => { e.style.width = w + "px"; }); return Math.max(...cartas.map(({ e }) => e.offsetHeight)) + 12; };
  let etq = 56, mejor = null;
  for (let pasada = 0; pasada < 2; pasada++) {
    mejor = null;
    for (let cols = 1; cols <= N; cols++) {
      const filas = Math.ceil(N / cols), cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (filas - 1)) / filas - etq;
      const k = Math.min(...cartas.map(({ o }) => Math.min(cw / o.ancho, ch / altoDe(o))), 1);
      if (!mejor || k > mejor.k + 1e-4) mejor = { cols, k };
    }
    if (FOTO) mejor = { cols: D.columnas || Math.min(N, 2), k: Math.min(1, ((W - gap * ((D.columnas || Math.min(N, 2)) - 1)) / (D.columnas || Math.min(N, 2))) / anchoMax) };
    etq = medirEtq(anchoMax * mejor.k);
  }
  const { cols, k } = mejor, celda = anchoMax * k, filas = [];
  for (let i = 0; i < N; i += cols) filas.push(cartas.slice(i, i + cols));
  const altosFila = filas.map(f => Math.max(...f.map(({ o }) => altoDe(o) * k)));
  const total = altosFila.reduce((a, h) => a + h + etq, 0) + gap * (filas.length - 1);
  const x0 = m + (W - (cols * celda + gap * (cols - 1))) / 2;
  let y = m + (FOTO ? 0 : Math.max(0, (H - total) / 2));
  filas.forEach((f, r) => {
    f.forEach((t, col) => {
      const i = r * cols + col, x = x0 + col * (celda + gap) + (celda - t.o.ancho * k) / 2;
      t.c.style.transform = "translate(" + x + "px," + y + "px) scale(" + k + ")"; t.c.classList.remove("fuera"); t.c.classList.toggle("actual", i === actual);
      t.e.style.transform = "translate(" + (x0 + col * (celda + gap)) + "px," + (y + altosFila[r] + 8) + "px)";
    });
    y += altosFila[r] + etq + gap;
  });
  escena.style.height = (FOTO ? y : Math.max(y, vh - abajo)) + abajo + "px";
}
function pintar(cambio) {
  const o = D.opciones[actual], e = D.eleccion, ya = !!e && e.opcion === o.id;
  document.body.classList.toggle("comparar", comparar);
  document.querySelector('[data-accion="comparar"]').setAttribute("aria-pressed", comparar);
  $("cual").innerHTML = "<b>" + escH(o.id) + "</b> de " + N + (ya ? ' <span class="pastilla elegida ya-elegida">Elegida</span>' : "");
  $("corta").textContent = o.rotulo || "Ver todo para decidir";
  $("lista").innerHTML = D.opciones.map((x, i) => { const t = tipo(x); return '<button class="item" data-i="' + i + '" aria-current="' + (i === actual) + '"><b>' + escH(x.id) + "</b><span>" + escH(x.rotulo || "") + "</span>" + (t ? '<span class="pastilla ' + t[0] + '">' + t[1] + "</span>" : "<span></span>") + "</button>"; }).join("");
  const det = $("detalle"), t = tipo(o);
  const urls = (o.fuente || "").match(new RegExp(URLS.source, "g")) || [];
  const refs = D.refs.filter(r => r.capturas.length && urls.some(u => u.startsWith(r.url) || r.url.startsWith(u.replace(/[).,]+$/, ""))));
  const html = "<h2>" + escH(o.id) + "</h2><p class=\\"titulo\\">" + escH(o.rotulo || "") + "</p>" +
    '<div class="pastillas">' + (t ? '<span class="pastilla ' + t[0] + '">' + t[1] + "</span>" : "") + (ya ? '<span class="pastilla elegida">Elegida</span>' : "") + "</div>" +
    (o.fuente ? '<p class="fuente">' + conLinks(o.fuente) + "</p>" : "") +
    (refs.length ? '<div class="refs">' + refs.map(r => '<div class="ref"><a href="' + activo + "referencias/" + encodeURIComponent(r.capturas[0]) + '" target="_blank" rel="noopener"><img src="' + activo + "referencias/" + encodeURIComponent(r.capturas[0]) + '" alt="Captura de ' + escH(r.nombre) + '" loading="lazy"></a><span class="sitio meta">' + escH(r.nombre) + ' <a href="' + escH(r.url) + '" target="_blank" rel="noopener">' + escH(corto(r.url)) + "</a></span></div>").join("") + "</div>" : "");
  if (cambio) { det.classList.add("cambiando"); setTimeout(() => { det.innerHTML = html; det.classList.remove("cambiando"); }, 160); } else det.innerHTML = html;
  const b = $("elegir"); b.dataset.elegir = o.id; b.textContent = ya ? "Opción elegida" : "Elegir opción"; b.classList.toggle("ya", ya);
  acomodar();
}
function ir(i) { actual = (i + N) % N; mem.set("actual", actual); pintar(true); }
function verComparar(si) { comparar = si; mem.set("modo", si ? "comparar" : "una"); if (si) scrollTo({ top: 0 }); pintar(); }
function panel(si) { document.body.classList.toggle("con-panel", si); document.querySelectorAll('[data-accion="panel"].desc').forEach(b => b.setAttribute("aria-expanded", si)); mem.set("panel", si ? "1" : "0"); acomodar(); }
function plegar(si) { document.body.classList.toggle("plegada", si); mem.set("plegada", si ? "1" : "0"); }
async function elegir(opcion) {
  try {
    const r = await fetch("/api/elegir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lamina: D.nombre, opcion, nota: nota.value.trim() }) });
    if (r.ok) { D.eleccion = await r.json(); pintar(); avisar(opcion ? "Elegiste " + opcion + ". Claude ya lo ve." : "Marcaste que ninguna sirve. Claude ya lo ve."); }
    else avisar("No se pudo guardar: " + (await r.text()));
  } catch { avisar("No se pudo guardar: el servidor no responde."); }
}
document.addEventListener("click", ev => {
  const carta = ev.target.closest(".carta"); if (carta && comparar) { actual = +carta.dataset.i; mem.set("actual", actual); return verComparar(false); }
  const preg = ev.target.closest(".pregunta"); if (preg) return preg.classList.toggle("entera");
  const item = ev.target.closest(".item"); if (item) return ir(+item.dataset.i);
  const el = ev.target.closest("[data-elegir]"); if (el) return elegir(el.dataset.elegir || null);
  const a = ev.target.closest("[data-accion]")?.dataset.accion; if (!a) return;
  if (a === "anterior") ir(actual - 1);
  else if (a === "siguiente") ir(actual + 1);
  else if (a === "comparar") verComparar(!comparar);
  else if (a === "panel") panel(!document.body.classList.contains("con-panel"));
  else if (a === "plegar") plegar(true);
  else if (a === "desplegar") plegar(false);
});
document.addEventListener("keydown", e => {
  if (e.target === nota || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (e.key === "ArrowRight") ir(actual + 1);
  else if (e.key === "ArrowLeft") ir(actual - 1);
  else if (/^[1-9]$/.test(e.key) && +e.key <= N) ir(+e.key - 1);
  else if (k === "g") verComparar(!comparar);
  else if (k === "i") panel(!document.body.classList.contains("con-panel"));
  else if (k === "b") plegar(!document.body.classList.contains("plegada"));
  else if (k === "h") document.body.classList.toggle("oculto");
  else if (e.key === "Escape") { if (document.body.classList.contains("con-panel")) panel(false); else if (comparar) verComparar(false); else document.body.classList.remove("oculto"); }
  else return;
  e.preventDefault();
});
addEventListener("resize", acomodar);
// Si Claude cambia un archivo de la lámina, se recarga sola (la nota escrita se guarda antes).
const cambios = new EventSource("/api/cambios/" + encodeURIComponent(D.nombre));
cambios.onmessage = () => { try { sessionStorage.setItem("nota:" + D.nombre, nota.value); } catch {} location.reload(); };
try { const g = sessionStorage.getItem("nota:" + D.nombre); if (g) { nota.value = g; sessionStorage.removeItem("nota:" + D.nombre); } } catch {}
// Primera vez sin animar (que no se vea todo volando al cargar)
document.body.style.setProperty("--sale", "steps(1,start)");
document.querySelectorAll(".carta").forEach(c => c.style.transition = "none");
pintar(); panel(panelAbierto && !FOTO);
requestAnimationFrame(() => requestAnimationFrame(() => { document.body.style.removeProperty("--sale"); document.querySelectorAll(".carta").forEach(c => c.style.transition = ""); }));
</script></body></html>`;
}

function docIndice() {
  const ls = listar().sort((a, b) => (a.eleccion ? 1 : 0) - (b.eleccion ? 1 : 0) || a.nombre.localeCompare(b.nombre));
  const filas = ls.map(l => `<li><a class="fuerte" href="/l/${encodeURIComponent(l.nombre)}">${esc(l.titulo)}</a> <span class="meta" style="color:var(--t3)">${l.opciones.length} opciones${l.eleccion ? ` · elegida ${esc(l.eleccion.opcion || "ninguna")}` : " · sin elegir"}</span></li>`).join("");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Láminas</title>
<style>${SHELL_CSS}body{padding:32px}h1{margin:0 0 16px;font-size:22px}ul{list-style:none;padding:0;display:grid;gap:12px}a{color:var(--at)}</style></head>
<body><h1>Láminas</h1><ul>${filas || "<li>Todavía no hay láminas.</li>"}</ul></body></html>`;
}

// ---------- servidor ----------
const TIPOS = { ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".otf": "font/otf", ".ttf": "font/ttf", ".html": "text/html; charset=utf-8", ".json": "application/json", ".mp4": "video/mp4", ".webm": "video/webm" };
function mandarArchivo(res, f) {
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end("no está"); }
  res.writeHead(200, { "content-type": TIPOS[path.extname(f).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(f).pipe(res);
}
const html = (res, s, cod = 200) => { res.writeHead(cod, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); res.end(s); };
const dentro = (dir, rel) => { const f = path.resolve(dir, rel); return f.startsWith(dir + path.sep) ? f : null; };
function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    const partes = []; let largo = 0;
    req.on("data", c => { largo += c.length; if (largo > 64 * 1024) { mal(new Error("demasiado largo")); req.destroy(); } else partes.push(c); });
    req.on("end", () => ok(Buffer.concat(partes).toString("utf8")));
  });
}

function servir() {
  const permitidos = new Set([`127.0.0.1:${PUERTO}`, `localhost:${PUERTO}`]);
  const srv = http.createServer(async (req, res) => {
    try {
      // Solo responde a sí mismo: nada de otras páginas (CSRF) ni de dominios que apunten a 127.0.0.1.
      if (!permitidos.has(req.headers.host)) { res.writeHead(421); return res.end(); }
      if (req.method === "POST") {
        const origen = req.headers.origin;
        if ((origen && !permitidos.has(origen.replace(/^https?:\/\//, ""))) || !/^application\/json/.test(req.headers["content-type"] || "")) { res.writeHead(403); return res.end("pedido de otro origen"); }
      }
      const u = new URL(req.url, BASE), p = decodeURIComponent(u.pathname);
      let m;
      if (p === "/api/hola") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ app: "design-selector", carpeta: CARPETA })); }
      if (p === "/") return html(res, docIndice());
      if (p === "/sistema.css") { res.writeHead(200, { "content-type": "text/css", "cache-control": "no-store" }); return res.end(sistemaCss()); }
      if ((m = p.match(/^\/letras\/([^/]+)$/)) && LETRAS) return mandarArchivo(res, path.join(LETRAS, path.basename(m[1])));
      if ((m = p.match(/^\/css\/(\d+)\/(.+)$/)) && TOKENS[+m[1]]) {
        const f = dentro(path.dirname(TOKENS[+m[1]]), m[2]);
        if (!f) { res.writeHead(403); return res.end(); }
        return mandarArchivo(res, f);
      }
      if ((m = p.match(/^\/l\/([^/]+)\/?$/))) { const l = leerLamina(m[1]); return l ? html(res, docLamina(l)) : html(res, "No existe esa lámina", 404); }
      if ((m = p.match(/^\/l\/([^/]+)\/o\/([^/]+)$/))) {
        const l = leerLamina(m[1]), o = l?.opciones.find(x => x.id === m[2]);
        return o ? html(res, docOpcion(l, o)) : html(res, "No existe esa opción", 404);
      }
      if ((m = p.match(/^\/l\/([^/]+)\/a\/(.+)$/))) {
        const f = dentro(dirDe(m[1]), m[2]);
        if (!f) { res.writeHead(403); return res.end(); }
        return mandarArchivo(res, f);
      }
      if ((m = p.match(/^\/api\/cambios\/([^/]+)$/))) {
        res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
        res.write(": hola\n\n");
        let t;
        const w = fs.watch(dirDe(m[1]), (_, archivo) => {
          if (!archivo || /^(eleccion|historial|referencias|foto)/.test(archivo)) return;
          clearTimeout(t); t = setTimeout(() => res.write("data: cambio\n\n"), 150);
        });
        const latido = setInterval(() => res.write(": .\n\n"), 25000);
        req.on("close", () => { w.close(); clearInterval(latido); });
        return;
      }
      if (p === "/api/elegir" && req.method === "POST") {
        const b = JSON.parse(await leerCuerpo(req)), l = leerLamina(b.lamina);
        if (!l) { res.writeHead(404); return res.end("no existe la lámina"); }
        const o = b.opcion ? l.opciones.find(x => x.id === b.opcion) : null;
        if (b.opcion && !o) { res.writeHead(400); return res.end("no existe esa opción"); }
        const e = { opcion: o?.id || null, rotulo: o?.rotulo || null, nota: String(b.nota || "").slice(0, 2000), hora: new Date().toISOString() };
        const d = dirDe(l.nombre);
        fs.writeFileSync(path.join(d, "eleccion.json"), JSON.stringify(e, null, 2));
        fs.appendFileSync(path.join(d, "historial.jsonl"), JSON.stringify(e) + "\n");
        res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify(e));
      }
      if (p === "/api/parar" && req.method === "POST") { res.end("chau"); return setTimeout(() => process.exit(0), 100); }
      res.writeHead(404); res.end("no está");
    } catch (err) { if (!res.headersSent) res.writeHead(500); res.end(String(err.message || err)); }
  });
  srv.listen(PUERTO, "127.0.0.1", () => console.log(`Láminas de ${CARPETA} en ${BASE}`));
}

// ---------- comandos ----------
// Quién atiende en un puerto: null = nadie; {} = otra cosa; {app, carpeta} = un servidor de láminas.
async function quienAtiende(p) {
  try {
    const r = await fetch(`http://127.0.0.1:${p}/api/hola`, { signal: AbortSignal.timeout(1500) });
    try { return await r.json(); } catch { return {}; }
  } catch (e) { return e?.cause?.code === "ECONNREFUSED" ? null : {}; }
}
const esEste = h => h?.app === "design-selector" && path.resolve(h.carpeta) === CARPETA;
// Cada proyecto tiene su servidor: si el puerto lo usa otro proyecto u otro programa, prueba el siguiente.
async function buscarServidor() {
  for (let p = PUERTO; p < PUERTO + 20; p++) {
    const h = await quienAtiende(p);
    if (esEste(h)) return p;
    if (h === null) return -p;
  }
  throw new Error(`Los puertos ${PUERTO} a ${PUERTO + 19} están ocupados`);
}
async function asegurarServidor() {
  const p = await buscarServidor();
  BASE = `http://127.0.0.1:${Math.abs(p)}`;
  if (p > 0) return;
  fs.mkdirSync(CARPETA, { recursive: true });
  const log = fs.openSync(path.join(CARPETA, ".servidor.log"), "a");
  spawn(process.execPath, [fileURLToPath(import.meta.url), "servir"], { cwd: RAIZ, env: { ...process.env, LAMINAS_PUERTO: String(-p), LAMINAS_RAIZ: RAIZ }, detached: true, stdio: ["ignore", log, log], windowsHide: true }).unref();
  const hasta = Date.now() + 10000;
  while (Date.now() < hasta) { if (esEste(await quienAtiende(-p))) return; await esperarMs(200); }
  throw new Error(`El servidor no levantó: ver ${path.join(CARPETA, ".servidor.log")}`);
}
function exigir(n) {
  const l = n && leerLamina(n);
  if (!l) { console.error(`No existe la lámina «${n ?? ""}» en ${CARPETA}`); process.exit(1); }
  return l;
}

// Guardia: no se muestra una lámina sin investigar. Cada opción lleva "fuente": los links leídos (https://…),
// «propia: <razón>» o «usuario: <qué trajo>». Una lleva "estandar": true y su fuente nombra al menos dos sitios
// distintos (el estándar sale de contar, nunca de una sola fuente). Una lámina de confirmación (una sola opción con
// lo que el usuario ya eligió) lleva "confirmacion": true y no se controla.
const links = s => String(s || "").match(/https?:\/\/[^\s,;)]+/g) || [];
const sitio = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
function controlarFuentes(l) {
  if (l.confirmacion) return [];
  const faltan = [];
  if (l.opciones.length < 2) faltan.push("una lámina compara: hacen falta al menos dos opciones (o \"confirmacion\": true)");
  const estandar = l.opciones.filter(o => o.estandar);
  if (!estandar.length) faltan.push("ninguna opción tiene \"estandar\": true (lo más común, investigado, va siempre como opción)");
  for (const o of estandar) {
    const sitios = new Set(links(o.fuente).map(sitio));
    if (sitios.size < 2) faltan.push(`${o.id}: el estándar tiene que salir de contar fuentes; su "fuente" nombra ${sitios.size} sitio(s) y hacen falta al menos 2 distintos`);
  }
  for (const o of l.opciones) {
    const f = String(o.fuente || "").trim();
    if (!links(f).length && !/^(propia|usuario):\s*\S.{10,}/i.test(f)) faltan.push(`${o.id}: falta "fuente" con el link leído (o «propia: <razón>», «usuario: <qué trajo>»)`);
    if (!String(o.rotulo || "").trim() || /^Qué cambia y dónde/.test(o.rotulo)) faltan.push(`${o.id}: falta el "rotulo" (qué cambia y dónde, en lo que se ve)`);
  }
  return faltan;
}
const resumen = e => !e ? "sin elegir" : `${e.opcion ? `eligió ${e.opcion}${e.rotulo ? ` («${e.rotulo}»)` : ""}` : "ninguna le sirve"}${e.nota ? `\nnota: ${e.nota}` : ""}\n(${e.hora})`;

// Playwright: el del proyecto, el que esté junto a la skill o el instalado global (npm i -g playwright).
function cargarPlaywright() {
  const desde = [RAIZ, process.cwd(), AQUI];
  try { desde.push(path.dirname(execSync("npm root -g", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15000 }).trim())); } catch {}
  for (const d of desde) { try { return createRequire(path.join(d, "x.js"))("playwright"); } catch {} }
  console.error("Falta Playwright. Instalalo una vez con:\n  npm i -g playwright\n  npx playwright install chromium");
  process.exit(3);
}
async function lanzar(pw) {
  try { return await pw.chromium.launch(); }
  catch (e) { console.error("No arrancó Chromium: " + String(e.message).split("\n")[0] + "\nProbá: npx playwright install chromium"); process.exit(3); }
}

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Captura cada referencia de lamina.json ("referencias": [{ nombre, url, selector?, cuantas?, buscar?, ancho?, alto? }]):
// con "selector", los primeros elementos que se ven (el componente, no la página); con "buscar" (expresión regular),
// lleva a la vista el primer botón o link cuyo nombre coincide (p. ej. "next|siguiente"); si no, la pantalla.
async function investigar(l, solo) {
  const refs = (l.referencias || []).filter(r => !solo.length || solo.includes(r.nombre));
  if (!refs.length) { console.error('No hay "referencias" en lamina.json (o ninguna con ese nombre). Formato: [{ "nombre": "swiper-flechas", "url": "https://…", "selector": ".swiper" }]'); process.exit(1); }
  const dir = path.join(dirDe(l.nombre), "referencias");
  fs.mkdirSync(dir, { recursive: true });
  const b = await lanzar(cargarPlaywright());
  const resultados = [];
  for (const r of refs) {
    const nombre = slug(r.nombre || sitio(r.url)), res = { nombre, url: r.url, capturas: [] };
    const ctx = await b.newContext({ viewport: { width: r.ancho || 1440, height: r.alto || 900 }, locale: CONF.idioma || undefined, userAgent: UA });
    const pg = await ctx.newPage();
    try {
      const resp = await pg.goto(r.url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await pg.waitForTimeout(r.espera ?? 3500);
      res.titulo = (await pg.title()).slice(0, 120);
      if (resp && resp.status() >= 400) res.aviso = `respondió ${resp.status()}: puede ser un bloqueo, mirá la captura`;
      if (r.buscar) {
        res.hallado = await pg.evaluate(src => {
          const re = new RegExp(src, "i");
          for (const el of document.querySelectorAll("button, a, [role=button]")) {
            const t = [el.getAttribute("aria-label"), el.title, el.textContent, typeof el.className === "string" ? el.className : ""].join(" ").trim();
            const c = el.getBoundingClientRect();
            if (re.test(t) && c.width > 8 && c.height > 8) { el.scrollIntoView({ block: "center" }); return t.replace(/\s+/g, " ").slice(0, 80); }
          }
          return null;
        }, r.buscar);
        if (!res.hallado) res.aviso = `no encontré nada que coincida con «${r.buscar}»`;
        await pg.waitForTimeout(1500);
      }
      if (r.selector) {
        for (const el of await pg.locator(r.selector).all()) {
          if (res.capturas.length >= (r.cuantas || 1)) break;
          const c = await el.boundingBox().catch(() => null);
          if (!c || c.width < 200 || c.height < 80) continue;
          await el.scrollIntoViewIfNeeded().catch(() => {});
          await pg.waitForTimeout(500);
          const f = `${nombre}-${res.capturas.length + 1}.png`;
          try { await el.screenshot({ path: path.join(dir, f) }); res.capturas.push(f); } catch {}
        }
        if (!res.capturas.length) res.aviso = `ningún elemento visible con «${r.selector}»: va la pantalla`;
      }
      if (!res.capturas.length) { await pg.screenshot({ path: path.join(dir, `${nombre}.png`) }); res.capturas.push(`${nombre}.png`); }
    } catch (e) {
      res.error = "no cargó: " + String(e.message).split("\n")[0].slice(0, 160);
    }
    await ctx.close();
    resultados.push(res);
    console.log(`${nombre}: ${res.error || res.capturas.join(", ")}${res.aviso ? ` (${res.aviso})` : ""}`);
  }
  // Las anteriores que no se repitieron se conservan en resultado.json.
  const fRes = path.join(dir, "resultado.json");
  const previos = fs.existsSync(fRes) ? JSON.parse(fs.readFileSync(fRes, "utf8")).filter(x => !resultados.some(y => y.nombre === x.nombre)) : [];
  const todos = [...previos, ...resultados];
  fs.writeFileSync(fRes, JSON.stringify(todos, null, 2));
  // La hoja: todas las capturas juntas, con su nombre y su sitio, para mirarlas de una vez.
  const celdas = todos.flatMap(x => x.capturas.map(c => ({ c, x }))).filter(({ c }) => fs.existsSync(path.join(dir, c)));
  if (celdas.length) {
    const pg = await b.newPage({ viewport: { width: 1520, height: 900 } });
    await pg.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#fff;font:13px/1.3 system-ui,sans-serif;color:#222}
      .g{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}figure{margin:0;display:grid;gap:6px;align-content:start}
      img{width:100%;border:1px solid #ddd;border-radius:6px}b{font-weight:600}span{color:#666}</style><div class="g">${celdas.map(({ c, x }) =>
      `<figure><figcaption><b>${esc(c.replace(/\.png$/, ""))}</b> <span>${esc(sitio(x.url))}</span></figcaption><img src="data:image/png;base64,${fs.readFileSync(path.join(dir, c)).toString("base64")}"></figure>`).join("")}</div>`);
    await pg.screenshot({ path: path.join(dir, "hoja.png"), fullPage: true });
  }
  await b.close();
  console.log(path.join(dir, "hoja.png"));
  if (resultados.some(x => x.error || x.aviso)) console.log("Hay referencias que no se pudieron leer bien: avisale al usuario cuáles y por qué antes de seguir.");
}

try {
  if (cmd === "servir") servir();
  else if (cmd === "css") process.stdout.write(sistemaCss());
  else if (cmd === "abrir") {
    const n = libres[0], l = n ? exigir(n) : null;
    const faltan = l ? controlarFuentes(l) : [];
    if (faltan.length) { console.error("No se abre: la lámina no está investigada.\n- " + faltan.join("\n- ")); process.exit(4); }
    await asegurarServidor();
    const u = l ? `${BASE}/l/${encodeURIComponent(n)}` : BASE + "/";
    if (!args.includes("--sin-navegador")) {
      if (process.platform === "win32") spawn("cmd", ["/c", "start", "", u], { detached: true, stdio: "ignore", windowsHide: true }).unref();
      else spawn(process.platform === "darwin" ? "open" : "xdg-open", [u], { detached: true, stdio: "ignore" }).unref();
    }
    console.log(u);
  } else if (cmd === "leer") console.log(resumen(exigir(libres[0]).eleccion));
  else if (cmd === "esperar") {
    const n = libres[0]; exigir(n);
    const f = path.join(dirDe(n), "eleccion.json"), antes = fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0;
    const tope = Date.now() + 1000 * Number(opt("tope", 900));
    while (Date.now() < tope) {
      if (fs.existsSync(f) && fs.statSync(f).mtimeMs > antes) { await esperarMs(300); console.log(resumen(leerLamina(n).eleccion)); process.exit(0); }
      await esperarMs(1000);
    }
    console.log("Venció el tope sin elección."); process.exit(2);
  } else if (cmd === "parar") {
    const p = await buscarServidor();
    if (p < 0) console.log("No había servidor de este proyecto.");
    else { await fetch(`http://127.0.0.1:${p}/api/parar`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {}); console.log(`Apagado el de ${p}.`); }
  } else if (cmd === "investigar") {
    await investigar(exigir(libres[0]), libres.slice(1));
  } else if (cmd === "foto") {
    const l = exigir(libres[0]);
    await asegurarServidor();
    const b = await lanzar(cargarPlaywright());
    const op = opt("opcion");
    const o = op && l.opciones.find(x => x.id === op);
    if (op && !o) { console.error(`No existe la opción ${op}`); process.exit(1); }
    const pg = await b.newPage({ viewport: { width: o ? o.ancho : Number(opt("ancho", 1920)), height: 1080 } });
    await pg.goto(o ? `${BASE}/l/${encodeURIComponent(l.nombre)}/o/${encodeURIComponent(o.id)}` : `${BASE}/l/${encodeURIComponent(l.nombre)}?modo=comparar&foto=1`);
    await pg.evaluate(() => document.fonts.ready);
    if (!o) await pg.waitForFunction(() => [...document.querySelectorAll("iframe")].every(f => f.contentDocument?.readyState === "complete" && f.style.height), null, { timeout: 20000 });
    await pg.waitForTimeout(200);
    const salida = path.resolve(opt("salida", path.join(dirDe(l.nombre), `foto${o ? "-" + o.id : ""}.png`)));
    await pg.screenshot({ path: salida, fullPage: true });
    const docs = o ? [pg.mainFrame()] : pg.frames();
    const faltan = (await Promise.all(docs.map(fr => fr.evaluate(() => [...document.fonts].filter(f => f.status === "error").map(f => f.family + " " + f.weight)).catch(() => [])))).flat();
    await b.close();
    console.log(salida + (faltan.length ? `\nLetras que no cargaron: ${[...new Set(faltan)].join(", ")}` : ""));
  } else if (cmd === "nueva") {
    const [n, letra, cant] = libres;
    if (!n || !letra || !(+cant > 0)) { console.error("uso: nueva <nombre> <letra> <cantidad> [--ancho 960]"); process.exit(1); }
    const d = dirDe(n);
    if (fs.existsSync(path.join(d, "lamina.json"))) { console.error("Ya existe"); process.exit(1); }
    fs.mkdirSync(d, { recursive: true });
    const opciones = Array.from({ length: +cant }, (_, i) => ({ id: `${letra}${i + 1}`, rotulo: "Qué cambia y dónde, en lo que se ve", fuente: "" }));
    fs.writeFileSync(path.join(d, "lamina.json"), JSON.stringify({ titulo: `${letra} · `, pregunta: "", ancho: Number(opt("ancho", ANCHO)), referencias: [], opciones }, null, 2));
    for (const o of opciones) fs.writeFileSync(path.join(d, `${o.id}.html`), `<!-- ${o.id}: solo el cuerpo; sistema.css y estilo.css ya están cargados -->\n`);
    fs.writeFileSync(path.join(d, "estilo.css"), "/* Lo común a todas las opciones de esta lámina. Las variables y clases del proyecto vienen en sistema.css */\n");
    console.log(d);
  } else console.log(USO);
} catch (e) {
  console.error(String(e.message || e));
  process.exit(1);
}

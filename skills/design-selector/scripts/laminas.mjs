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
// La opción se ve entera, a su ancho. A la derecha, siempre, el panel con todo lo que sirve para decidir: la pregunta,
// lo que trae la opción (cada cambio con su casilla, para elegir partes de varias), sus fundamentos, de dónde sale,
// las demás opciones y, fijos al pie, los botones. Abajo, siempre, la barra para pasar de una a otra con un campo
// para escribir cambios. Comparar pone todas en una pantalla, cada una con sus cambios al lado para marcarlos ahí.
// Pantalla completa (botón arriba a la izquierda o F) esconde todo; Escape lo vuelve.
const SHELL_CSS = `
:root{color-scheme:light;--f:#e8e7e3;--s:#fff;--t:#1c1c1a;--t2:#4f4f4a;--t3:#5f5f59;--l:#d6d5cf;--l2:#ecebe6;--a:#3346c4;--sa:#fff;--ac:#e9ecfb;--at:#28379e;--ok:#1c6e43;--okc:#e1f2e8;--mi:#7a4b00;--mic:#fbeed6;--sombra:0 8px 28px rgb(0 0 0/.16),0 0 0 1px rgb(0 0 0/.06);--sale:cubic-bezier(.2,.8,.2,1);--panel:420px;--lc:#838380;--fondo:${FONDO}}
*,*::before,*::after{box-sizing:border-box}
html{overflow-x:clip}
body{margin:0;background:var(--f);color:var(--t);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh;-webkit-font-smoothing:antialiased;overflow-x:clip;accent-color:var(--a)}
button,input{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--a);outline-offset:2px}
h1,h2,h3,p,ul,dl,dd{margin:0}ul{padding:0;list-style:none}
.meta{font-size:13px;line-height:1.4}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* Escena: cada opción es una carta con su iframe a tamaño real; se mueve y se achica con transform */
#escena{position:relative;width:100%}
.carta{position:absolute;left:0;top:0;transform-origin:0 0;border-radius:10px;overflow:hidden;background:var(--fondo);box-shadow:0 0 0 1px var(--l);transition:transform .42s var(--sale),opacity .24s ease-out,box-shadow .2s}
.carta iframe{border:0;display:block;background:var(--fondo)}
/* Pasar con flechas o números es instantáneo; solo comparar se anima. Al cambiar el tamaño de la ventana, tampoco */
body.sin-anim .carta,body.sin-anim .etq{transition:none!important}
.carta.fuera{opacity:0;pointer-events:none}
body.comparar .carta{cursor:pointer}
body.comparar .carta iframe{pointer-events:none}
body.comparar .carta.actual{box-shadow:0 0 0 3px var(--a)}
/* Al lado (o debajo) de cada carta en comparar: su rótulo, sus pastillas y sus cambios para marcar */
.etq{position:absolute;left:0;top:0;opacity:0;visibility:hidden;transition:opacity .2s ease-out;display:grid;gap:8px;align-content:start}
body.comparar .etq{opacity:1;visibility:visible;transition-delay:.18s}
.etq .ecab{display:flex;gap:8px;align-items:baseline}.etq .ecab b{color:var(--at);flex:none}.etq .ecab span{font-weight:600;text-wrap:pretty}
/* Pastillas */
.pastillas{display:flex;flex-wrap:wrap;gap:6px}
.pastilla{display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;font-weight:600;font-size:12px;line-height:18px;background:var(--l2);color:var(--t2);white-space:nowrap}
.pastilla.estandar{background:var(--okc);color:var(--ok)}.pastilla.recomendada{background:var(--ac);color:var(--at)}.pastilla.tuya{background:var(--mic);color:var(--mi)}.pastilla.elegida{background:var(--t);color:var(--s)}
/* Cambios con casilla; al marcar aparece el campo para pedirle un cambio a ese punto */
.cambios{display:grid;gap:2px}
.cambio{border-radius:9px;transition:background-color .15s}
.cambio label{display:grid;grid-template-columns:18px 1fr;gap:10px;align-items:start;padding:7px 8px;border-radius:9px;cursor:pointer;text-wrap:pretty;transition:background-color .12s}
.cambio label:active{background:var(--l2)}
.cambio input[type=checkbox]{width:18px;height:18px;margin:1px 0 0}
.cambio input[type=checkbox]:focus-visible{outline:none}
.cambio:has(input[type=checkbox]:focus-visible){outline:2px solid var(--a);outline-offset:-2px}
.cambio .cnota{display:none;width:calc(100% - 46px);margin:0 8px 8px 38px;height:32px;padding:0 10px;border:1px solid var(--lc);border-radius:8px;background:var(--s);font-size:13px}
.cambio:has(input[type=checkbox]:checked){background:var(--ac)}
.cambio:has(input[type=checkbox]:checked) .cnota{display:block}
.cnota::placeholder,.campo input::placeholder{color:var(--t3)}
@media (hover:hover){.cambio:not(:has(input:checked)):hover{background:var(--l2)}}
/* Barra de abajo, siempre a la vista: pasar de una a otra, escribir cambios y comparar */
.barra{position:fixed;left:calc((100% - var(--panel)) / 2);bottom:16px;z-index:20;display:flex;align-items:center;gap:2px;padding:6px;width:min(760px,calc(100% - var(--panel) - 32px));background:var(--s);border-radius:14px;box-shadow:var(--sombra);transform:translateX(-50%)}
.cual{white-space:nowrap;padding:0 6px;color:var(--t2);font-variant-numeric:tabular-nums}.cual b{color:var(--t)}
.campo{flex:1;min-width:0;display:flex}
.campo input{width:100%;height:36px;padding:0 12px;border:1px solid var(--lc);border-radius:9px;background:var(--s)}
.barra .btn{height:36px;padding:0 14px;margin-left:6px}
.sep{width:1px;height:22px;background:var(--l);flex:none;margin:0 4px}
.ib{all:unset;flex:none;display:inline-grid;place-items:center;width:36px;height:36px;border-radius:9px;color:var(--t2);cursor:pointer;transition:background-color .15s,transform .12s ease-out}
.ib svg{width:20px;height:20px}
.ib[aria-pressed=true]{background:var(--ac);color:var(--at)}
@media (hover:hover){.ib:hover{background:var(--l2)}}
.ib:active,.btn:active{transform:scale(.97)}
.ib:focus-visible{outline:2px solid var(--a);outline-offset:1px}
.ya-elegida{flex:none;margin-right:4px}
/* Botón de pantalla completa: arriba a la izquierda */
.bpc{position:fixed;left:12px;top:10px;z-index:20;background:var(--s);box-shadow:var(--sombra)}
/* Panel de la derecha, siempre a la vista */
.panel{position:fixed;top:0;right:0;bottom:0;z-index:30;width:var(--panel);background:var(--s);box-shadow:-1px 0 0 var(--l);display:flex;flex-direction:column}
.panel .cab{display:flex;align-items:center;min-height:56px;padding:8px 24px;border-bottom:1px solid var(--l)}
.panel .cab h1{font-size:14px;font-weight:600;color:var(--t2);line-height:1.3}
.panel .cuerpo{flex:1;overflow:auto;overscroll-behavior:contain;padding:16px 24px 20px;display:grid;gap:20px;align-content:start}
.panel .cuerpo:focus-visible{outline-offset:-2px}
.panel section{border-top:1px solid var(--l);padding-top:16px;display:grid;gap:10px}
.panel h3{font-size:14px;font-weight:650;color:var(--t)}
.panel .cuenta{color:var(--t3);font-weight:500;margin-left:4px}
.preg{font-size:14px;color:var(--t2);text-wrap:pretty}
.tit{display:grid;gap:8px}
.tit .id{font-size:13px;font-weight:600;color:var(--at)}
.tit h2{font-size:18px;line-height:1.4;font-weight:600;text-wrap:pretty}
.props{display:grid;grid-template-columns:72px 1fr;row-gap:2px;align-items:center}
.props dt{color:var(--t3);min-height:30px;display:flex;align-items:center}
.panel .cambios{margin:0 -8px}
.texto{color:var(--t2);text-wrap:pretty}
.fund{display:grid;gap:2px}
.fund a{font-weight:600;color:var(--at);text-decoration:none;justify-self:start;display:inline-flex;align-items:center;min-height:24px}
@media (hover:hover){.fund a:hover,.fila a:hover{text-decoration:underline}}
.fund p{color:var(--t2);text-wrap:pretty}
.filas{display:grid;gap:4px;margin:0 -8px}
.fila{display:grid;grid-template-columns:88px 1fr;gap:12px;align-items:center;padding:6px 8px;border-radius:9px}
.fila .mini{display:block;width:88px;height:56px;border-radius:6px;overflow:hidden;box-shadow:0 0 0 1px var(--l);background:var(--l2)}
.fila img{width:100%;height:100%;object-fit:cover;object-position:top left;display:block}
.fila a.nom{display:block;min-height:24px;padding-top:2px;font-weight:600;color:var(--t);text-decoration:none;overflow-wrap:anywhere}
.fila .sitio{color:var(--t3)}
.op{all:unset;cursor:pointer;display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:8px;align-items:baseline;min-height:38px;padding:9px 8px;margin:0 -8px;border-radius:9px;color:var(--t2);transition:background-color .15s;text-wrap:pretty}
.op .pastillas{flex-wrap:nowrap}
.op b{color:var(--t)}
.op[aria-current=true]{background:var(--ac);color:var(--at)}.op[aria-current=true] b{color:var(--at)}
@media (hover:hover){.op:not([aria-current=true]):hover{background:var(--l2)}}
.op:focus-visible{outline:2px solid var(--a)}
.marcados{display:grid;gap:10px}
.marcados li{display:grid;gap:2px}.marcados .de{color:var(--at);font-weight:600}.marcados .su{color:var(--t3);font-size:13px}
.vacio{color:var(--t3);text-wrap:pretty}
.teclas{color:var(--t3);text-wrap:pretty}
.panel .pie{border-top:1px solid var(--l);padding:14px 24px 18px;display:grid;gap:10px}
.pie .resumen{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--t2)}
.botones{display:flex;gap:12px}
.general{display:grid;gap:6px}
.general span{font-size:13px;font-weight:600;color:var(--t2)}
.general textarea{width:100%;min-height:56px;max-height:96px;padding:8px 12px;border:1px solid var(--lc);border-radius:9px;background:var(--s);font:inherit;font-size:13px;line-height:1.4;resize:none;box-sizing:border-box}
.general textarea::placeholder{color:var(--t3)}
@media (hover:hover){.btn.lleno:not(.ya):hover{background:var(--at)}.btn.borde:hover{background:var(--l2)}}
.btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 16px;border-radius:10px;font-weight:600;white-space:nowrap;transition:transform .12s ease-out,background-color .2s,color .2s}
.btn.lleno{background:var(--a);color:var(--sa)}
.btn.lleno.ya{background:var(--okc);color:var(--ok)}
.btn.borde{box-shadow:inset 0 0 0 1px var(--l);color:var(--t)}
.btn.texto-btn{height:32px;padding:0 6px;color:var(--t2);font-weight:500;text-decoration:underline;text-underline-offset:3px}
.btn:focus-visible{outline:2px solid var(--a);outline-offset:2px}
.fin{min-height:100vh;display:grid;place-content:center;justify-items:center;gap:8px;padding:24px;text-align:center}
.fin h1{font-size:22px;font-weight:650;margin:0}.fin p{color:var(--t2)}
.aviso{position:fixed;left:calc((100% - var(--panel)) / 2);top:16px;z-index:40;transform:translate(-50%,-8px);background:var(--t);color:var(--f);padding:9px 14px;border-radius:10px;font-weight:600;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s var(--sale)}
.aviso.ver{opacity:1;transform:translate(-50%,0)}
body.pc,body.foto{--panel:0px}
body.pc .barra,body.pc .panel,body.pc .bpc,body.foto .barra,body.foto .panel,body.foto .bpc{display:none}
@media (max-width:899px){
  :root{--panel:0px}
  .panel{position:static;width:auto;box-shadow:none;border-top:1px solid var(--l);margin-bottom:96px}
  .panel .cuerpo{overflow:visible}
}
@media (max-width:700px){
  .barra{left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom));transform:none}
  .ib{width:44px;height:44px}
  .barra .sep{display:none}
  .cual{display:none}
  .campo{min-width:96px}
  .teclas{display:none}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important}}
`;

const ICONOS = {
  izq: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5l-5 5 5 5"/></svg>',
  der: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l5 5-5 5"/></svg>',
  grilla: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/></svg>',
  vista: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M7.5 8l-2 2 2 2M12.5 8l2 2-2 2"/></svg>',
  completa: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5v-4h4M16.5 7.5v-4h-4M3.5 12.5v4h4M16.5 12.5v4h-4"/></svg>',
};

// Las capturas de cada referencia que ya bajó `investigar` (referencias/<nombre>.png o <nombre>-1.png…)
function capturasDe(l) {
  const dir = path.join(dirDe(l.nombre), "referencias");
  const hay = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  return (l.referencias || []).map(r => ({ nombre: r.nombre, url: r.url, capturas: hay.filter(f => f === r.nombre + ".png" || (f.startsWith(r.nombre + "-") && /-\d+\.png$/.test(f))) }));
}

function docLamina(l) {
  const datos = JSON.stringify({ nombre: l.nombre, titulo: l.titulo, pregunta: l.pregunta || "", ajuste: l.ajuste || "", opciones: l.opciones.map(({ id, rotulo, ancho, fuente, estandar, recomendada, cambios, fundamentos, ajuste }) => ({ id, rotulo, ancho, fuente, estandar, recomendada, ajuste, cambios: cambios || [], fundamentos: fundamentos || [] })), refs: capturasDe(l), eleccion: l.eleccion, columnas: l.columnas || 0 }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(l.titulo)} · Láminas</title><style>${SHELL_CSS}</style></head><body>
<button class="ib bpc" data-accion="completa" aria-pressed="false" aria-label="Pantalla completa (F)" title="Pantalla completa (F). Escape vuelve">${ICONOS.completa}</button>
<main id="escena"></main>
<nav class="barra" aria-label="Opciones">
  <button class="ib" data-accion="anterior" aria-label="Anterior" title="Anterior (←)">${ICONOS.izq}</button>
  <span class="cual meta" id="cual"></span>
  <button class="ib" data-accion="siguiente" aria-label="Siguiente" title="Siguiente (→)">${ICONOS.der}</button>
  <span class="sep"></span>
  <label class="campo"><span class="vh" id="campo-et">Cambios para esta opción</span><input id="nota" type="text" maxlength="2000" autocomplete="off" aria-labelledby="campo-et"></label>
  <span id="elegir-barra"></span>
  <span class="sep"></span>
  <button class="ib" data-accion="vista" id="vista" aria-label="Vista: ajustada a la pantalla (V)" title="Vista: ajustada a la pantalla (V)">${ICONOS.vista}</button>
  <button class="ib" data-accion="comparar" aria-pressed="false" aria-label="Ver todas juntas (G)" title="Ver todas juntas (G)">${ICONOS.grilla}</button>
</nav>
<aside class="panel" id="panel" aria-label="Para decidir">
  <header class="cab"><h1>${esc(l.titulo)}</h1></header>
  <div class="cuerpo" id="cuerpo" tabindex="0"></div>
  <footer class="pie" id="pie"></footer>
</aside>
<div class="aviso" id="aviso" role="status"></div>
<script>
const D = ${datos};
const $ = id => document.getElementById(id);
const escena = $("escena"), nota = $("nota");
const mem = { get(k) { try { return localStorage.getItem(k + ":" + D.nombre); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k + ":" + D.nombre, v); } catch {} } };
const memJ = (k, d) => { try { return JSON.parse(mem.get(k)) || d; } catch { return d; } };
const q = new URLSearchParams(location.search), FOTO = q.has("foto"), N = D.opciones.length;
let comparar = (q.get("modo") || mem.get("modo")) === "comparar", actual = Math.min(+(mem.get("actual") || 0), N - 1);
// Lo que escribió y marcó el usuario: notas por opción y cambios marcados ("C1:<huella del texto>" → su nota).
// La huella es del texto: si Claude cambia ese renglón, la marca vieja se cae sola en vez de apuntar a otro.
const huella = s => { let h = 5381; for (const ch of String(s)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
const clave = (o, c) => o.id + ":" + huella(c);
const notas = memJ("notas", {}), marcas = memJ("marcas", {});
// «Cambios generales»: lo que va para todas las opciones, no para una (se muestra cuando hay algo marcado).
let general = String(mem.get("general") || "");
const validas = new Set(D.opciones.flatMap(o => o.cambios.map(c => clave(o, c))));
for (const k of Object.keys(marcas)) if (!validas.has(k)) delete marcas[k];
for (const k of Object.keys(notas)) if (!D.opciones.some(o => o.id === k)) delete notas[k];
const cambioDe = k => { const [id, h] = k.split(":"), o = D.opciones.find(x => x.id === id), i = o ? o.cambios.findIndex(c => huella(c) === h) : -1; return { o, i, c: i >= 0 ? o.cambios[i] : "" }; };
const guardar = () => { mem.set("notas", JSON.stringify(notas)); mem.set("marcas", JSON.stringify(marcas)); mem.set("general", general); };
const VISTAS = { auto: "ajustada a la pantalla", ancho: "ancho completo", entera: "entera" };
let vista = VISTAS[mem.get("vista")] ? mem.get("vista") : "auto";
if (FOTO) document.body.classList.add("foto");
const url = id => "/l/" + encodeURIComponent(D.nombre) + "/o/" + encodeURIComponent(id);
const activo = "/l/" + encodeURIComponent(D.nombre) + "/a/";
const escH = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const URLS = /(https?:\\/\\/[^\\s,;)]+)/g;
const sitio = u => { try { return new URL(u).hostname.replace(/^www\\./, ""); } catch { return u; } };
const nombreDe = n => (n.charAt(0).toUpperCase() + n.slice(1)).replace(/-/g, " ");
// La fuente sin direcciones: cada dirección pasa a su fila en «De dónde sale»
const prosa = f => { let t = String(f || "").replace(/\\s*\\(\\s*https?:\\/\\/[^\\s)]+\\s*\\)/g, "").replace(URLS, "").replace(/^propia:\\s*/i, "").replace(/^usuario:\\s*/i, "Lo que trajiste: ").replace(/\\s+([,.;])/g, "$1").replace(/\\(\\s*\\)/g, "").replace(/:\\s*(?=[,.;]|$)/g, "").trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const pastillas = o => { const p = []; if (o.recomendada) p.push(["recomendada", "Recomendada"]); if (/^usuario/i.test(o.fuente || "")) p.push(["tuya", "La tuya"]); else if (o.estandar) p.push(["estandar", "Estándar"]); else if (/^propia/i.test(o.fuente || "")) p.push(["", "Sin referencias"]); else if (o.fuente) p.push(["", "Con referencias"]); return p; };
const htmlPas = (o, extra = "") => '<span class="pastillas">' + pastillas(o).map(([c, t]) => '<span class="pastilla ' + c + '">' + t + "</span>").join("") + extra + "</span>";
// "entera" si eligió la opción, "partes" si eligió cambios sueltos de ella
const elegida = o => { const e = D.eleccion; return !e ? "" : e.opcion === o.id ? "entera" : (e.cambios || []).some(c => c.opcion === o.id) ? "partes" : ""; };
const marcaElegida = o => ({ entera: '<span class="pastilla elegida">Elegida</span>', partes: '<span class="pastilla elegida">Partes elegidas</span>' })[elegida(o)] || "";
const estadoDe = o => { const nM = o.cambios.filter(c => clave(o, c) in marcas).length; return { entera: "Elegida", partes: "Elegiste partes" }[elegida(o)] || (nM ? nM + (nM === 1 ? " cambio marcado" : " cambios marcados") : "Sin elegir"); };
const marcadas = () => Object.keys(marcas);
// Repintar con innerHTML no tiene que sacarle el foco a quien usa el teclado: vuelve al botón equivalente
function conFoco(fn) {
  const a = document.activeElement, d = a?.dataset || {};
  const sel = d.elegir !== undefined ? '[data-elegir="' + d.elegir + '"]' : d.accion ? '[data-accion="' + d.accion + '"]' : a?.classList?.contains("op") ? '.op[data-i="' + d.i + '"]' : null;
  const enPie = !!a?.closest?.("#pie");
  fn();
  if (sel && !a.isConnected) (document.querySelector(sel) || (enPie && $("pie").querySelector(".btn")))?.focus({ preventScroll: true });
}
function sinAnimar() { document.body.classList.add("sin-anim"); clearTimeout(sinAnimar.t); sinAnimar.t = setTimeout(() => document.body.classList.remove("sin-anim"), 160); }
function avisar(t) { const a = $("aviso"); a.textContent = t; a.classList.add("ver"); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove("ver"), 2400); }

// Los cambios de una opción, cada uno con su casilla y el campo para pedirle algo (aparece al marcar)
function htmlCambios(o) {
  if (!o.cambios.length) return '<p class="texto">' + escH(o.rotulo) + "</p>";
  return '<ul class="cambios">' + o.cambios.map(c => { const k = clave(o, c), si = k in marcas;
    return '<li class="cambio"><label><input type="checkbox" data-k="' + k + '"' + (si ? " checked" : "") + "><span>" + escH(c) + '</span></label><input class="cnota" type="text" data-kn="' + k + '" value="' + escH(marcas[k] || "") + '" placeholder="Qué le cambiarías (opcional)" aria-label="Cambio para ' + escH(o.id) + ": " + escH(c) + '"></li>'; }).join("") + "</ul>";
}

// Cartas: una por opción, todas cargadas desde el principio para pasar sin esperas
const cartas = D.opciones.map((o, i) => {
  const c = document.createElement("div"); c.className = "carta fuera"; c.dataset.i = i; c.style.width = o.ancho + "px";
  const f = document.createElement("iframe"); f.src = url(o.id); f.title = "Opción " + o.id; f.tabIndex = -1; f.style.width = o.ancho + "px"; f.style.height = "900px"; c.style.height = "900px";
  c.appendChild(f);
  const e = document.createElement("div"); e.className = "etq";
  escena.append(c, e);
  const medir = () => { const d = f.contentDocument; if (!d || !d.body) return; const h = Math.ceil(d.body.getBoundingClientRect().height); if (h && h !== o.alto) { o.alto = h; f.style.height = h + "px"; c.style.height = h + "px"; acomodar(); } };
  f.addEventListener("load", () => { medir(); new ResizeObserver(medir).observe(f.contentDocument.body); });
  return { c, e, o };
});
function pintarEtq() { cartas.forEach(({ e, o }) => { e.innerHTML = '<div class="ecab"><b>' + escH(o.id) + "</b><span>" + escH(o.rotulo || "") + "</span></div>" + htmlPas(o, marcaElegida(o)) + htmlCambios(o); }); }

function acomodar() {
  const B = document.body.classList, completa = B.contains("pc");
  const vw = document.documentElement.clientWidth - (FOTO || completa || innerWidth < 900 ? 0 : 420), vh = innerHeight;
  const m = 16, arriba = FOTO || completa ? 16 : 60, abajo = FOTO || completa ? 16 : 96, gap = 24;
  if (!comparar) {
    // Vista ajustada (la de siempre): entera y centrada si achicarla hasta un 40 % alcanza; si no, llena el ancho y se baja.
    // Una opción angosta (celular, video vertical) o con "ajuste": "alto" se ve siempre entera.
    // Con V se elige ancho completo o entera para todas.
    const { o } = cartas[actual], H = vh - arriba - abajo, kAncho = (vw - 2 * m) / o.ancho, kAlto = H / (o.alto || 900);
    const entera = vista === "entera" || (vista === "auto" && (o.ancho <= 600 || (o.ajuste || D.ajuste) === "alto" || kAlto >= 0.6 * kAncho));
    const k = vista === "ancho" || !entera ? kAncho : Math.min(kAncho, kAlto), alto = (o.alto || 900) * k;
    const y0 = arriba + Math.max(0, (H - alto) / 2);
    cartas.forEach(({ c, e }, i) => { const x = (vw - o.ancho * k) / 2; c.style.transform = "translate(" + x + "px," + y0 + "px) scale(" + k + ")"; c.classList.toggle("fuera", i !== actual); c.classList.toggle("actual", i === actual); e.style.transform = "translate(" + x + "px," + y0 + "px)"; });
    escena.style.height = Math.max(alto + arriba + abajo, y0 + alto + abajo) + "px";
    return;
  }
  // Todas en una pantalla. Cada carta lleva sus cambios al lado (columna de L px) o, si no entra, debajo.
  // Se prueba cada cantidad de columnas y cada forma, y gana la que deja las cartas más grandes.
  const W = vw - 2 * m, H = FOTO ? Infinity : vh - arriba - abajo, anchoMax = Math.max(...cartas.map(({ o }) => o.ancho)), L = 280;
  const altoDe = o => o.alto || 900;
  const medirEtq = w => { cartas.forEach(({ e }) => { e.style.width = w + "px"; }); return Math.max(...cartas.map(({ e }) => e.offsetHeight)); };
  const etqAlLado = medirEtq(L);
  let mejor = null, etqAbajo = 120;
  for (let pasada = 0; pasada < 2; pasada++) {
    mejor = null;
    for (let cols = 1; cols <= N; cols++) {
      const filas = Math.ceil(N / cols), cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (filas - 1)) / filas;
      const kAbajo = Math.min(...cartas.map(({ o }) => Math.min(cw / o.ancho, (ch - etqAbajo - 12) / altoDe(o))), 1);
      const kLado = cw - L - 20 > 160 && etqAlLado <= ch ? Math.min(...cartas.map(({ o }) => Math.min((cw - L - 20) / o.ancho, ch / altoDe(o))), 1) : 0;
      for (const [k, lado] of [[kAbajo, false], [kLado, true]]) if (k > 0 && (!mejor || k > mejor.k + 1e-4)) mejor = { cols, k, lado };
    }
    if (FOTO) { const cols = D.columnas || Math.min(N, 2); mejor = { cols, k: Math.min(1, ((W - gap * (cols - 1)) / cols) / anchoMax), lado: false }; }
    if (!mejor.lado) etqAbajo = medirEtq(anchoMax * mejor.k);
  }
  const { cols, k, lado } = mejor, celda = anchoMax * k + (lado ? L + 20 : 0), filas = [];
  if (lado) medirEtq(L); else medirEtq(anchoMax * k);
  for (let i = 0; i < N; i += cols) filas.push(cartas.slice(i, i + cols));
  const altosFila = filas.map(f => Math.max(...f.map(({ o, e }) => lado ? Math.max(altoDe(o) * k, e.offsetHeight) : altoDe(o) * k + 12 + e.offsetHeight)));
  const total = altosFila.reduce((a, h) => a + h, 0) + gap * (filas.length - 1);
  const x0 = m + (W - (cols * celda + gap * (cols - 1))) / 2;
  let y = arriba + (FOTO ? 0 : Math.max(0, (H - total) / 2));
  filas.forEach((f, r) => {
    f.forEach((t, col) => {
      const i = r * cols + col, xc = x0 + col * (celda + gap), x = lado ? xc + anchoMax * k - t.o.ancho * k : xc + (anchoMax * k - t.o.ancho * k) / 2;
      t.c.style.transform = "translate(" + x + "px," + y + "px) scale(" + k + ")"; t.c.classList.remove("fuera"); t.c.classList.toggle("actual", i === actual);
      t.e.style.transform = lado ? "translate(" + (xc + anchoMax * k + 20) + "px," + y + "px)" : "translate(" + xc + "px," + (y + altoDe(t.o) * k + 12) + "px)";
    });
    y += altosFila[r] + gap;
  });
  escena.style.height = (FOTO ? y : Math.max(y, vh - abajo)) + abajo + "px";
}

// Panel: con una opción, todo lo de esa opción; comparando, lo que marcaste y la lista
function pintarPanel() {
  const o = D.opciones[actual], cuerpo = $("cuerpo");
  const lista = '<section><h3>Opciones</h3><div>' + D.opciones.map((x, i) => '<button class="op" data-i="' + i + '" aria-current="' + (i === actual) + '"><b>' + escH(x.id) + "</b><span>" + escH(x.rotulo || "") + "</span>" + (x.recomendada ? '<span class="pastilla recomendada">Recomendada</span>' : "<span></span>") + "</button>").join("") + "</div></section>";
  const teclas = '<p class="teclas meta">Flechas o 1 a 9 cambian de opción, V cambia la vista, G las muestra juntas y F pone pantalla completa (Escape la saca).</p>';
  const preg = D.pregunta ? '<p class="preg">' + escH(D.pregunta) + "</p>" : "";
  if (comparar) {
    const ks = marcadas();
    const lo = ks.length ? '<ul class="marcados">' + ks.map(k => { const { o: x, c } = cambioDe(k); return x ? '<li data-km="' + escH(k) + '"><span><span class="de">' + escH(x.id) + "</span> " + escH(c) + '</span><span class="su">' + (marcas[k] ? "Cambio: " + escH(marcas[k]) : "") + "</span></li>" : ""; }).join("") + "</ul>"
      : '<p class="vacio">Marcá al lado de cada opción los cambios que querés. Podés juntar partes de varias. Tocá una opción para verla entera.</p>';
    const ns = Object.entries(notas).filter(([, v]) => v.trim());
    const lasNotas = ns.length ? '<section><h3>Tus notas</h3><ul class="marcados">' + ns.map(([id, v]) => '<li><span><span class="de">' + escH(id) + "</span> " + escH(v) + "</span></li>").join("") + "</ul></section>" : "";
    cuerpo.innerHTML = preg + '<section><h3>Lo que marcaste' + (ks.length ? '<span class="cuenta">' + ks.length + "</span>" : "") + "</h3>" + lo + "</section>" + lasNotas + lista + teclas;
  } else {
    const urls = (o.fuente || "").match(URLS) || [];
    const refs = D.refs.filter(r => urls.some(u => u.startsWith(r.url) || r.url.startsWith(u.replace(/[).,]+$/, ""))));
    const sueltas = urls.filter(u => !refs.some(r => u.startsWith(r.url) || r.url.startsWith(u.replace(/[).,]+$/, ""))));
    const fila = (n, u, cap) => '<div class="fila">' + (cap ? '<a class="mini" href="' + activo + "referencias/" + encodeURIComponent(cap) + '" target="_blank" rel="noopener" aria-label="Ver la captura de ' + escH(n) + '"><img src="' + activo + "referencias/" + encodeURIComponent(cap) + '" alt="" loading="lazy"></a>' : '<span class="mini"></span>') + '<span><a class="nom" href="' + escH(u) + '" target="_blank" rel="noopener">' + escH(n) + '</a><span class="sitio meta">' + escH(sitio(u)) + "</span></span></div>";
    const fuentes = refs.map(r => fila(nombreDe(r.nombre), r.url, r.capturas[0])).concat(sueltas.map(u => fila(sitio(u), u)));
    cuerpo.innerHTML = preg +
      '<div class="tit"><span class="id">' + escH(o.id) + "</span><h2>" + escH(o.rotulo || "") + "</h2></div>" +
      '<dl class="props"><dt>Tipo</dt><dd>' + htmlPas(o) + '</dd><dt>Estado</dt><dd id="estado">' + estadoDe(o) + "</dd></dl>" +
      "<section><h3>Qué trae</h3>" + htmlCambios(o) + "</section>" +
      (o.fundamentos.length ? "<section><h3>Por qué funciona</h3>" + o.fundamentos.map(f => '<div class="fund">' + (f.url ? '<a href="' + escH(f.url) + '" target="_blank" rel="noopener">' + escH(f.nombre) + "</a>" : "<b>" + escH(f.nombre) + "</b>") + '<p class="meta">' + escH(f.texto || "") + "</p></div>").join("") + "</section>" : "") +
      (o.fuente ? '<section><h3>De dónde sale' + (fuentes.length ? '<span class="cuenta">' + fuentes.length + "</span>" : "") + "</h3>" + (fuentes.length ? '<div class="filas">' + fuentes.join("") + "</div>" : "") + '<p class="texto">' + escH(prosa(o.fuente)) + "</p></section>" : "") +
      lista + teclas;
  }
  pintarPie();
}
function pintarPie() {
  const o = D.opciones[actual], ks = marcadas(), ya = elegida(o) === "entera";
  const de = [...new Set(ks.map(k => k.split(":")[0]))];
  const btn = ks.length ? '<button class="btn lleno" data-elegir="marcado">Elegir lo marcado</button>' : '<button class="btn lleno' + (ya ? " ya" : "") + '" data-elegir="' + escH(o.id) + '">' + (ya ? "Elegida" : "Elegir " + escH(o.id)) + "</button>";
  conFoco(() => { $("elegir-barra").innerHTML = btn; $("pie").innerHTML = (ks.length ? '<div class="resumen meta"><span>' + ks.length + (ks.length === 1 ? " cambio" : " cambios") + " de " + de.join(", ").replace(/, ([^,]*)$/, " y $1") + '</span><button class="btn texto-btn" data-accion="desmarcar">Desmarcar todo</button></div>' +
    '<label class="general"><span>Cambios generales</span><textarea id="general" rows="2" maxlength="2000" placeholder="Lo que va para todas, no para una opción">' + escH(general) + "</textarea></label>" : "") +
    '<div class="botones">' + (ks.length ? '<button class="btn lleno" data-elegir="marcado">Elegir lo marcado</button>' : '<button class="btn lleno' + (ya ? " ya" : "") + '" data-elegir="' + escH(o.id) + '">' + (ya ? "Elegida" : "Elegir " + escH(o.id)) + "</button>") +
    '<button class="btn borde" data-elegir="">Ninguna me sirve</button></div>'; });
}
function pintar() {
  const o = D.opciones[actual];
  document.body.classList.toggle("comparar", comparar);
  document.querySelector('[data-accion="comparar"]').setAttribute("aria-pressed", comparar);
  $("cual").innerHTML = "<b>" + escH(o.id) + "</b> de " + N + (marcaElegida(o) ? " " + marcaElegida(o).replace("pastilla elegida", "pastilla elegida ya-elegida") : "");
  nota.value = notas[o.id] || ""; nota.placeholder = "Cambios para " + o.id + " (opcional)"; $("campo-et").textContent = "Cambios para " + o.id;
  conFoco(pintarPanel); acomodar();
}
function cambiarVista() {
  const ks = Object.keys(VISTAS); vista = ks[(ks.indexOf(vista) + 1) % ks.length]; mem.set("vista", vista);
  const t = "Vista: " + VISTAS[vista] + " (V)"; $("vista").title = t; $("vista").setAttribute("aria-label", t);
  if (comparar) verComparar(false); else acomodar();
  avisar("Vista: " + VISTAS[vista]);
}
function ir(i) { actual = (i + N) % N; mem.set("actual", actual); sinAnimar(); pintar(); }
function verComparar(si) { comparar = si; mem.set("modo", si ? "comparar" : "una"); if (si) scrollTo({ top: 0 }); pintar(); }
// Pantalla completa: esconde todo; Escape (o salir de la pantalla completa del navegador) lo vuelve
function completa(si) {
  document.body.classList.toggle("pc", si);
  document.querySelector(".bpc").setAttribute("aria-pressed", si);
  if (si && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  if (!si && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  acomodar();
}
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && document.body.classList.contains("pc")) completa(false); });
// Marcar un cambio desde el panel o desde comparar: las dos casillas quedan iguales
function marcar(k, si) {
  if (si) marcas[k] = marcas[k] || ""; else delete marcas[k];
  guardar();
  document.querySelectorAll('[data-k="' + k + '"]').forEach(x => { x.checked = si; });
  if (comparar) conFoco(pintarPanel); else { pintarPie(); const dd = $("estado"); if (dd) dd.textContent = estadoDe(D.opciones[actual]); }
  acomodar();
}
// Elegido: la página se cierra para que una versión nueva de la lámina no se confunda con esta. Si el navegador no
// deja cerrar la pestaña, queda «Listo» en su lugar. Lo marcado y escrito ya está en la elección: se olvida acá.
function terminar(que) {
  cambiosSrv.close();
  for (const k of Object.keys(marcas)) delete marcas[k];
  for (const k of Object.keys(notas)) delete notas[k];
  general = "";
  guardar();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  window.close();
  setTimeout(() => { document.body.className = ""; document.body.innerHTML = '<main class="fin"><h1>Listo: ' + escH(que.charAt(0).toLowerCase() + que.slice(1)) + '</h1><p>Claude ya lo ve. Podés cerrar esta pestaña.</p></main>'; document.title = "Listo · " + D.titulo; }, 200);
}
async function elegir(cual) {
  const ks = cual === "marcado" ? marcadas() : [];
  const cambios = ks.map(k => { const { o, i } = cambioDe(k); return o && i >= 0 ? { opcion: o.id, i, nota: marcas[k] || "" } : null; }).filter(Boolean);
  const opcion = cual && cual !== "marcado" ? cual : null;
  const conNota = Object.fromEntries(Object.entries(notas).filter(([, v]) => v.trim()));
  try {
    const r = await fetch("/api/elegir", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lamina: D.nombre, opcion, cambios, notas: conNota, general: ks.length ? general.trim() : "", nota: opcion ? (notas[opcion] || "").trim() : "" }) });
    if (r.ok) { D.eleccion = await r.json(); terminar(opcion ? "Elegiste " + opcion : cambios.length ? "Elegiste " + cambios.length + (cambios.length === 1 ? " cambio" : " cambios") : "Marcaste que ninguna sirve"); }
    else avisar("No se pudo guardar: " + (await r.text()));
  } catch { avisar("No se pudo guardar: el servidor no responde."); }
}
document.addEventListener("click", ev => {
  if (ev.target.closest(".cambio, .etq input")) return;
  const carta = ev.target.closest(".carta"); if (carta && comparar) { actual = +carta.dataset.i; mem.set("actual", actual); return verComparar(false); }
  const op = ev.target.closest(".op"); if (op) { actual = +op.dataset.i; mem.set("actual", actual); return comparar ? verComparar(false) : ir(actual); }
  const el = ev.target.closest("[data-elegir]"); if (el) return elegir(el.dataset.elegir || null);
  const a = ev.target.closest("[data-accion]")?.dataset.accion; if (!a) return;
  if (a === "anterior") ir(actual - 1);
  else if (a === "siguiente") ir(actual + 1);
  else if (a === "comparar") verComparar(!comparar);
  else if (a === "vista") cambiarVista();
  else if (a === "completa") completa(true);
  else if (a === "desmarcar") { for (const k of marcadas()) delete marcas[k]; guardar(); pintarEtq(); pintar(); }
});
document.addEventListener("change", ev => { const k = ev.target.dataset?.k; if (k) marcar(k, ev.target.checked); });
document.addEventListener("input", ev => {
  const t = ev.target;
  if (t.id === "general") { general = t.value; guardar(); return; }
  if (t === nota) { notas[D.opciones[actual].id] = t.value; guardar(); return; }
  const k = t.dataset?.kn; if (!k) return;
  marcas[k] = t.value; guardar();
  document.querySelectorAll('[data-kn="' + k + '"]').forEach(x => { if (x !== t) x.value = t.value; });
  if (comparar) { const su = [...document.querySelectorAll(".marcados li")].find(li => li.dataset.km === k)?.querySelector(".su"); if (su) su.textContent = t.value ? "Cambio: " + t.value : ""; }
});
document.addEventListener("keydown", e => {
  // Escribir en un campo no dispara atajos; una casilla marcada con el teclado, sí deja usarlos
  const escribiendo = e.target.matches?.("input:not([type=checkbox]),textarea,select,[contenteditable]");
  // Enter en el campo de la barra (una sola línea) elige, igual que el botón de al lado, con lo escrito como nota
  if (e.target === nota && e.key === "Enter" && !e.isComposing) { e.preventDefault(); document.querySelector("#elegir-barra [data-elegir]")?.click(); return; }
  if (e.key === "Escape") { if (document.body.classList.contains("pc")) completa(false); else if (escribiendo) e.target.blur(); else if (comparar) verComparar(false); return; }
  if (escribiendo || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (e.repeat && !/^arrow/.test(k)) return;
  if (e.key === "ArrowRight") ir(actual + 1);
  else if (e.key === "ArrowLeft") ir(actual - 1);
  else if (/^[1-9]$/.test(e.key) && +e.key <= N) ir(+e.key - 1);
  else if (k === "g") verComparar(!comparar);
  else if (k === "v") cambiarVista();
  else if (k === "f") completa(!document.body.classList.contains("pc"));
  else return;
  e.preventDefault();
});
addEventListener("resize", () => { sinAnimar(); acomodar(); });
// Si Claude cambia un archivo de la lámina, se recarga sola (lo escrito y marcado ya está guardado).
const cambiosSrv = new EventSource("/api/cambios/" + encodeURIComponent(D.nombre));
cambiosSrv.onmessage = () => location.reload();
// Primera vez sin animar (que no se vea todo volando al cargar)
document.body.style.setProperty("--sale", "steps(1,start)");
document.querySelectorAll(".carta").forEach(c => c.style.transition = "none");
pintarEtq(); pintar(); { const t = "Vista: " + VISTAS[vista] + " (V)"; $("vista").title = t; $("vista").setAttribute("aria-label", t); }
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
        // Elegir partes: cada cambio marcado (de la opción que sea) con lo que el usuario le cambiaría
        const cambios = (Array.isArray(b.cambios) ? b.cambios : []).slice(0, 60).map(c => {
          const x = l.opciones.find(y => y.id === c?.opcion), t = x?.cambios?.[Number(c.i)];
          return t ? { opcion: x.id, cambio: t, nota: String(c.nota || "").trim().slice(0, 1000) } : null;
        }).filter(Boolean);
        // Lo que escribió en la barra para cada opción
        const notas = Object.fromEntries(Object.entries(b.notas && typeof b.notas === "object" ? b.notas : {})
          .filter(([id, v]) => l.opciones.some(x => x.id === id) && String(v).trim()).map(([id, v]) => [id, String(v).trim().slice(0, 2000)]));
        const e = { opcion: o?.id || null, rotulo: o?.rotulo || null, cambios, notas, nota: String(b.nota || "").slice(0, 2000), ...(String(b.general || "").trim() ? { general: String(b.general).trim().slice(0, 2000) } : {}), hora: new Date().toISOString() };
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
// «propia: <razón>» o «usuario: <qué trajo>». "estandar": true es opcional: solo cuando un estándar publicado lo
// fija (WAI-ARIA, Material, Apple HIG…), y entonces su fuente nombra al menos dos sitios distintos. Que varias páginas
// coincidan no lo vuelve estándar: eso es «Con referencias». Una lámina de confirmación (una sola opción con lo que
// el usuario ya eligió) lleva "confirmacion": true y no se controla.
const links = s => String(s || "").match(/https?:\/\/[^\s,;)]+/g) || [];
const sitio = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
function controlarFuentes(l) {
  if (l.confirmacion) return [];
  const faltan = [];
  if (l.opciones.length < 2) faltan.push("una lámina compara: hacen falta al menos dos opciones (o \"confirmacion\": true)");
  for (const o of l.opciones.filter(x => x.estandar)) {
    const sitios = new Set(links(o.fuente).map(sitio));
    if (sitios.size < 2) faltan.push(`${o.id}: "estandar" va solo con un estándar publicado (WAI-ARIA, Material, HIG…) y otro sitio que lo use; su "fuente" nombra ${sitios.size} sitio(s). Si no hay estándar de verdad, sacale "estandar"`);
  }
  for (const o of l.opciones) {
    const f = String(o.fuente || "").trim();
    if (!links(f).length && !/^(propia|usuario):\s*\S.{10,}/i.test(f)) faltan.push(`${o.id}: falta "fuente" con el link leído (o «propia: <razón>», «usuario: <qué trajo>»)`);
    const r = String(o.rotulo || "").trim();
    if (!r || /^(Qué cambia y dónde|Qué la distingue)/.test(r)) faltan.push(`${o.id}: falta el "rotulo" (qué la distingue de las otras, en pocas palabras)`);
    else if (r.length > MAX_ROTULO) faltan.push(`${o.id}: el "rotulo" tiene ${r.length} letras; hasta ${MAX_ROTULO} (el detalle va en "cambios")`);
    const c = Array.isArray(o.cambios) ? o.cambios.map(x => String(x).trim()).filter(Boolean) : [];
    if (c.length < 2 || c.length > 6 || c.some(x => /^…$|^Qué trae/.test(x))) faltan.push(`${o.id}: "cambios" lleva de 2 a 6 renglones con lo que trae esta opción que las otras no (cada uno se puede elegir suelto)`);
    for (const x of c) if (x.length > MAX_CAMBIO) faltan.push(`${o.id}: el cambio «${x.slice(0, 40)}…» tiene ${x.length} letras; hasta ${MAX_CAMBIO}`);
    const fu = Array.isArray(o.fundamentos) ? o.fundamentos.filter(f => f && String(f.nombre || "").trim() && String(f.texto || "").trim() && links(f.url).length) : [];
    if (!fu.length) faltan.push(`${o.id}: falta "fundamentos": al menos un principio de diseño probado que la sostenga, con su link leído ({ "nombre", "texto", "url" })`);
  }
  const rec = l.opciones.filter(o => o.recomendada).length;
  if (rec !== 1) faltan.push(`una opción (y una sola) lleva "recomendada": true, la que Claude elegiría; puede ser la estándar (hay ${rec})`);
  if (String(l.pregunta || "").length > MAX_PREGUNTA) faltan.push(`la "pregunta" tiene ${String(l.pregunta).length} letras; hasta ${MAX_PREGUNTA} (qué se decide y la pregunta; el resto va en cada opción)`);
  return faltan;
}
const MAX_ROTULO = 70, MAX_CAMBIO = 90, MAX_PREGUNTA = 220;
const resumen = e => {
  if (!e) return "sin elegir";
  const c = e.cambios || [];
  const que = e.opcion ? `eligió ${e.opcion}${e.rotulo ? ` («${e.rotulo}»)` : ""}`
    : c.length ? `eligió ${c.length} cambio(s) sueltos:${c.map(x => `\n- ${x.opcion}: ${x.cambio}${x.nota ? ` (cambio: ${x.nota})` : ""}`).join("")}` : "ninguna le sirve";
  const otras = Object.entries(e.notas || {}).filter(([id]) => id !== e.opcion).map(([id, v]) => `\nnota para ${id}: ${v}`).join("");
  return `${e.general ? `cambios generales: ${e.general}\n` : ""}${que}${e.nota ? `\nnota: ${e.nota}` : ""}${otras}\n(${e.hora})`;
};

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
    const opciones = Array.from({ length: +cant }, (_, i) => ({ id: `${letra}${i + 1}`, rotulo: "Qué la distingue, en pocas palabras", cambios: ["Qué trae que las otras no", "…"], fundamentos: [{ nombre: "", texto: "", url: "" }], fuente: "" }));
    fs.writeFileSync(path.join(d, "lamina.json"), JSON.stringify({ titulo: `${letra} · `, pregunta: "", ancho: Number(opt("ancho", ANCHO)), referencias: [], opciones }, null, 2));
    for (const o of opciones) fs.writeFileSync(path.join(d, `${o.id}.html`), `<!-- ${o.id}: solo el cuerpo; sistema.css y estilo.css ya están cargados -->\n`);
    fs.writeFileSync(path.join(d, "estilo.css"), "/* Lo común a todas las opciones de esta lámina. Las variables y clases del proyecto vienen en sistema.css */\n");
    console.log(d);
  } else console.log(USO);
} catch (e) {
  console.error(String(e.message || e));
  process.exit(1);
}

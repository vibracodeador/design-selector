// La configuración del proyecto (laminas.config.json en su raíz) y cómo se leen las láminas. Lo comparten el
// servidor, la página y los comandos.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sitio, textoDeCambio, marcaDeCambio } from "./control.mjs";
import { deDeCambio } from "./pares.mjs";

// La raíz del proyecto: la carpeta con laminas.config.json más cercana subiendo desde donde se corre, o esta misma.
function buscarRaiz() {
  if (process.env.LAMINAS_RAIZ) return path.resolve(process.env.LAMINAS_RAIZ);
  for (let d = process.cwd(); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, "laminas.config.json"))) return d;
    if (path.dirname(d) === d) return process.cwd();
  }
}
export const RAIZ = buscarRaiz();
const CONF_F = path.join(RAIZ, "laminas.config.json");
export const CONF = fs.existsSync(CONF_F) ? JSON.parse(fs.readFileSync(CONF_F, "utf8")) : {};
export const PUERTO = Number(process.env.LAMINAS_PUERTO || CONF.puerto || 4747);
export const CARPETA = path.resolve(RAIZ, CONF.carpeta || "laminas");
// "base": la carpeta del proyecto con lo común a todas sus láminas (estilo.css, iconos.json, fotos, archivos
// compartidos); por defecto <carpeta>/_base. `nueva` la crea y le copia lamina.mjs, el armador de la skill.
export const BASE = path.resolve(RAIZ, CONF.base || path.join(CONF.carpeta || "laminas", "_base"));
// Carpeta propia de la skill, una por máquina: Playwright (`preparar`) y el banco de referencias.
export const CACHE = process.env.DESIGN_SELECTOR_CACHE || path.join(os.homedir(), ".design-selector");
// El banco es común a todos los proyectos; con "banco": "<carpeta>" en la configuración, un proyecto tiene el suyo
// aparte. Sin red (las pruebas) queda en la carpeta de las láminas, para no mezclar lo inventado con lo de verdad.
export const DIR_BANCO = CONF.banco ? path.resolve(RAIZ, CONF.banco) : process.env.LAMINAS_SIN_RED ? path.join(CARPETA, "_banco") : path.join(CACHE, "banco");
export const LETRAS = CONF.letras ? path.resolve(RAIZ, CONF.letras) : null;
// "tokens": un archivo o una lista. .css se incluye tal cual (con sus url() relativas); .txt es lo que devuelve
// leer-figma.js (variables y estilos de texto de un archivo de Figma).
export const TOKENS = [].concat(CONF.tokens || []).map(t => path.resolve(RAIZ, t));
export const FONDO = CONF.fondo || "#ffffff";
export const ANCHO = CONF.anchoPorDefecto || 960;

export const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- láminas ----------
export const dirDe = n => { const d = path.join(CARPETA, String(n)); if (!d.startsWith(CARPETA + path.sep)) throw new Error("nombre inválido"); return d; };
export function leerLamina(n) {
  const d = dirDe(n), f = path.join(d, "lamina.json");
  if (!fs.existsSync(f)) return null;
  const l = JSON.parse(fs.readFileSync(f, "utf8"));
  l.nombre = n;
  l.ancho ||= ANCHO;
  // "cambios" acepta textos u objetos { texto, marca }: de acá para adelante "cambios" son los textos y "marcas" sus selectores;
  // "salen", las referencias de las que sale cada uno ("de")
  l.opciones = (l.opciones || []).map(o => ({ ...o, ...(Array.isArray(o.cambios) ? { cambios: o.cambios.map(textoDeCambio), marcas: o.cambios.map(marcaDeCambio), salen: o.cambios.map(deDeCambio) } : {}), archivo: o.archivo || `${o.id}.html`, ancho: o.ancho || l.ancho }));
  const e = path.join(d, "eleccion.json");
  l.eleccion = fs.existsSync(e) ? JSON.parse(fs.readFileSync(e, "utf8")) : null;
  return l;
}
export const listar = () => (fs.existsSync(CARPETA) ? fs.readdirSync(CARPETA) : []).map(n => { try { return leerLamina(n); } catch { return null; } }).filter(Boolean);

// ---------- sesiones ----------
// Una sesión junta varias láminas de UNA decisión cada una: el usuario elige en cada una (pestañas) y al final decide
// la sesión entera (confirmo lo elegido / iterar todo / nada me gustó). Es una carpeta con sesion.json:
// { titulo, laminas: [nombres], desde }. Solo cuentan las elecciones de cada lámina hechas desde "desde": las de
// una vuelta anterior no se confunden con las de esta.
export const esSesion = n => { try { return !!n && fs.existsSync(path.join(dirDe(n), "sesion.json")); } catch { return false; } };
export const eleccionEnSesion = (s, l) => (l?.eleccion && (!s.desde || String(l.eleccion.hora) >= s.desde) ? l.eleccion : null);
export function leerSesion(n) {
  if (!esSesion(n)) return null;
  const d = dirDe(n), s = JSON.parse(fs.readFileSync(path.join(d, "sesion.json"), "utf8"));
  s.nombre = n;
  s.laminas = (Array.isArray(s.laminas) ? s.laminas : []).map(String);
  s.items = s.laminas.map(x => { try { return leerLamina(x); } catch { return null; } });
  const e = path.join(d, "eleccion.json");
  s.eleccion = fs.existsSync(e) ? JSON.parse(fs.readFileSync(e, "utf8")) : null;
  return s;
}
export const listarSesiones = () => (fs.existsSync(CARPETA) ? fs.readdirSync(CARPETA) : []).map(n => { try { return leerSesion(n); } catch { return null; } }).filter(Boolean);

// Ancho y alto de un PNG, de su encabezado (null si no es un PNG)
export function medidasPng(f) {
  try {
    const b = Buffer.alloc(24), d = fs.openSync(f, "r");
    try { fs.readSync(d, b, 0, 24, 0); } finally { fs.closeSync(d); }
    return b.toString("latin1", 1, 4) === "PNG" ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
  } catch { return null; }
}

// Las capturas de cada referencia que ya bajó `investigar` (referencias/<nombre>.png o <nombre>-1.png…)
export function capturasDe(l) {
  const dir = path.join(dirDe(l.nombre), "referencias");
  const hay = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  // investigar guarda con el nombre pasado a slug: se busca igual
  // Una referencia en movimiento ("grabar" o "video") deja su video (<nombre>.webm, .mp4…) y una tira de cuadros (<nombre>-tira.png).
  return (l.referencias || []).map(r => {
    const s = slug(r.nombre || sitio(r.url));
    const capturas = hay.filter(f => f === s + ".png" || (f.startsWith(s + "-") && /^-\d+\.png$/.test(f.slice(s.length))) || f === `${s}-tira.png`);
    const video = hay.find(f => f.startsWith(s + ".") && /\.(webm|mp4|mov|gif)$/i.test(f));
    const medidas = capturas.length && !video ? medidasPng(path.join(dir, capturas[0])) : null;
    return { nombre: r.nombre, url: r.url, capturas, ...(medidas ? { medidas } : {}), ...(r.zona ? { zona: r.zona } : {}), ...(video ? { video } : {}), ...(r.tipo ? { tipo: String(r.tipo) } : {}), ...(r.autor ? { autor: String(r.autor) } : {}), ...(r.muestra ? { muestra: String(r.muestra) } : {}), ...(r.toma ? { toma: String(r.toma) } : {}), ...(r.sinCaptura ? { sinCaptura: String(r.sinCaptura) } : {}) };
  });
}


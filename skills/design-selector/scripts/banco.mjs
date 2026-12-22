// banco: las referencias ya capturadas del proyecto, guardadas con nombre y fuente para reusarlas en otras láminas
// sin volver a investigar. Vive en <carpeta de láminas>/_banco/ (banco.json + una carpeta por referencia con sus
// archivos). Una entrada guarda lo que `investigar` dejó (capturas, video, tira) y lo que se escribió al mirarla
// (tipo, autor, muestra, toma). Sin dependencias, para poder probarlo solo.
import fs from "node:fs";
import path from "node:path";
import { CARPETA, dirDe, leerLamina, capturasDe, slug } from "./config.mjs";
import { TIPOS, sitio } from "./control.mjs";

export const DIR_BANCO = path.join(CARPETA, "_banco");
const INDICE = path.join(DIR_BANCO, "banco.json");

export const leerBanco = () => (fs.existsSync(INDICE) ? JSON.parse(fs.readFileSync(INDICE, "utf8")) : []);
const escribir = b => { fs.mkdirSync(DIR_BANCO, { recursive: true }); fs.writeFileSync(INDICE, JSON.stringify(b, null, 2) + "\n"); };

// Los archivos de una referencia dentro de referencias/, con el mismo nombre que les pone `investigar` (`s` es el slug
// del nombre o, sin nombre, del sitio): s.png, s-2.png, s-tira.png, s-animaciones.json y el video. Con solo «empieza
// con s-», «Linear» se llevaba también linear-app.png, de otra referencia.
const archivosDe = (dir, s) => {
  const esDe = f => f.startsWith(s) && /^(\.png|-\d+\.png|-tira\.png|-animaciones\.json|\.(webm|mp4|mov|gif))$/i.test(f.slice(s.length));
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(esDe);
};

// guardar: pasa al banco las referencias de una lámina que están completas (captura + tipo + muestra). `piezas` son
// las piezas del diseño que muestra («filtros», «tabla», «hoja de abajo»…), para encontrarlas después.
export function guardar(nombre, { piezas = [] } = {}) {
  const l = leerLamina(nombre);
  if (!l) throw new Error(`No existe la lámina «${nombre}»`);
  const refs = capturasDe(l), banco = leerBanco(), guardadas = [], saltadas = [];
  (l.referencias || []).forEach((r, i) => {
    const n = r.nombre || r.url, c = refs[i] || {};
    const tipo = String(r.tipo || "").toLowerCase().replace("disenador", "diseñador").replace("guía", "guia");
    if (!(c.capturas?.length || c.video)) return saltadas.push(`${n}: sin captura`);
    if (!TIPOS.includes(tipo)) return saltadas.push(`${n}: sin "tipo"`);
    if (String(r.muestra || "").trim().length < 12) return saltadas.push(`${n}: sin "muestra" (mirá su captura y escribila antes de guardar)`);
    const destino = path.join(DIR_BANCO, slug(n));
    fs.mkdirSync(destino, { recursive: true });
    const origen = path.join(dirDe(nombre), "referencias"), archivos = archivosDe(origen, slug(r.nombre || sitio(r.url)));
    for (const f of archivos) fs.copyFileSync(path.join(origen, f), path.join(destino, f));
    const entrada = {
      nombre: n, url: r.url, tipo, ...(r.autor ? { autor: String(r.autor) } : {}), muestra: String(r.muestra), ...(r.toma ? { toma: String(r.toma) } : {}),
      piezas: [...new Set([...(piezas || []), ...(banco.find(b => b.nombre === n)?.piezas || [])])],
      // Lo que hace falta para volver a capturarla igual (selector, clic…): se guarda tal cual estaba en la lámina.
      captura: Object.fromEntries(Object.entries(r).filter(([k]) => ["selector", "buscar", "clic", "capturar", "ancho", "alto", "cuantas", "grabar", "video", "desde", "carteles"].includes(k))),
      archivos, fecha: new Date().toISOString().slice(0, 10), deLamina: nombre,
    };
    const j = banco.findIndex(b => b.nombre === n);
    if (j >= 0) banco[j] = entrada; else banco.push(entrada);
    guardadas.push(n);
  });
  if (guardadas.length) escribir(banco);
  return { guardadas, saltadas };
}

// buscar: las entradas cuyo nombre, link, muestra, autor o piezas contienen TODAS las palabras (sin tildes ni mayúsculas).
const plano = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function buscar(palabras = []) {
  const ps = palabras.map(plano).filter(Boolean);
  return leerBanco().filter(b => { const t = plano([b.nombre, b.url, b.muestra, b.autor, b.tipo, ...(b.piezas || [])].join(" ")); return ps.every(p => t.includes(p)); });
}

// usar: copia entradas del banco a una lámina (sus archivos a referencias/ y la referencia a lamina.json), sin capturar.
// La "toma" va vacía si no la hay: cada lámina dice qué copia de ahí (abrir la exige).
export function usar(nombre, nombres) {
  const l = leerLamina(nombre);
  if (!l) throw new Error(`No existe la lámina «${nombre}»`);
  const banco = leerBanco(), f = path.join(dirDe(nombre), "lamina.json");
  const json = JSON.parse(fs.readFileSync(f, "utf8")), dest = path.join(dirDe(nombre), "referencias");
  json.referencias ||= [];
  const puestas = [], faltan = [];
  for (const n of nombres) {
    const b = banco.find(x => slug(x.nombre) === slug(n));
    if (!b) { faltan.push(n); continue; }
    fs.mkdirSync(dest, { recursive: true });
    for (const a of b.archivos || []) fs.copyFileSync(path.join(DIR_BANCO, slug(b.nombre), a), path.join(dest, a));
    const ref = { nombre: b.nombre, url: b.url, tipo: b.tipo, ...(b.autor ? { autor: b.autor } : {}), muestra: b.muestra, toma: b.toma || "", ...(b.captura || {}), banco: true };
    const j = json.referencias.findIndex(r => slug(r.nombre || "") === slug(b.nombre));
    if (j >= 0) json.referencias[j] = { ...json.referencias[j], ...ref, toma: json.referencias[j].toma || ref.toma }; else json.referencias.push(ref);
    puestas.push(b.nombre);
  }
  if (puestas.length) fs.writeFileSync(f, JSON.stringify(json, null, 2) + "\n");
  return { puestas, faltan };
}

export const lineaDe = b => `${b.nombre} [${b.tipo}${b.autor ? ", " + b.autor : ""}] ${b.url}\n    muestra: ${b.muestra}${b.piezas?.length ? `\n    piezas: ${b.piezas.join(", ")}` : ""}`;

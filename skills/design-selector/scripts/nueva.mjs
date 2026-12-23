// `nueva`: deja lista la estructura de una lámina. Lo genérico viene de la skill (base/); lo del proyecto, de su
// carpeta base (laminas.config.json → "base", por defecto <carpeta>/_base). El chat escribe solo los datos y lo
// distinto de cada opción en armar.mjs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE, dirDe, ANCHO } from "./config.mjs";

const SKILL_BASE = fileURLToPath(new URL("../base/", import.meta.url));
const leer = f => fs.readFileSync(path.join(SKILL_BASE, f), "utf8");
const rel = (desde, a) => path.relative(desde, a).split(path.sep).join("/") || ".";

export function nuevaLamina(n, letra, cant, { ancho = ANCHO, idioma, animada, directo } = {}) {
  if (directo) cant = 1; // la propuesta del modo directo es una sola opción
  const d = dirDe(n);
  if (fs.existsSync(path.join(d, "lamina.json"))) throw new Error("Ya existe");
  fs.mkdirSync(d, { recursive: true });

  // La base del proyecto: lamina.mjs se pisa siempre (es de la skill); estilo.css e iconos.json son del proyecto y solo
  // se crean si faltan.
  fs.mkdirSync(BASE, { recursive: true });
  fs.writeFileSync(path.join(BASE, "lamina.mjs"), leer("lamina.mjs"));
  fs.writeFileSync(path.join(BASE, "demo.js"), leer("demo.js")); // el reproductor de demos: también es de la skill
  const estiloBase = path.join(BASE, "estilo.css");
  if (!fs.existsSync(estiloBase)) fs.writeFileSync(estiloBase, "/* Lo común a TODAS las láminas de este proyecto (piezas que se repiten: filas, pastillas, íconos…). Se copia al principio del estilo.css de cada lámina nueva. */\n");
  const iconos = path.join(BASE, "iconos.json");
  if (!fs.existsSync(iconos)) fs.writeFileSync(iconos, "{}\n");

  const opciones = Array.from({ length: +cant }, (_, i) => ({ id: `${letra}${i + 1}`, rotulo: directo ? "La propuesta, en pocas palabras" : "Qué la distingue, en pocas palabras", cambios: [{ texto: directo ? "Una parte, en palabras del usuario, y de qué diseño sale" : "Qué trae que las otras no", marca: "" }], fundamentos: [{ nombre: "", texto: "", url: "" }], fuente: "" }));
  fs.writeFileSync(path.join(d, "lamina.json"), JSON.stringify({ titulo: `${letra} · `, pregunta: "", ...(idioma ? { idioma } : {}), ...(animada ? { animada: true } : {}), ...(directo ? { directo: true } : {}), ancho: Number(ancho), referencias: [], opciones }, null, 2));
  for (const o of opciones) fs.writeFileSync(path.join(d, `${o.id}.html`), `<!-- ${o.id}: lo escribe armar.mjs -->\n`);

  fs.writeFileSync(path.join(d, "estilo.css"),
    `${leer("estilo.css")}\n${fs.readFileSync(estiloBase, "utf8")}\n/* ===== Lo propio de esta lámina (sistema.css trae los tokens del proyecto) ===== */\n`);
  fs.writeFileSync(path.join(d, "armar.mjs"), leer(animada ? "armar.animada.plantilla.mjs" : "armar.plantilla.mjs")
    .replace("__NOMBRE__", n).replace("__BASE__", rel(d, BASE))
    .replace("__OPCIONES__", opciones.map(o => `  ${o.id}: {},`).join("\n")));
  return { dir: d, base: BASE };
}

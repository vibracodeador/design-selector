// Armador genérico de láminas (design-selector). Lo copia `nueva` a <base>/lamina.mjs del proyecto: no se edita ahí
// (se pisa en cada `nueva`); lo propio del proyecto va en otros archivos de <base>/. Cada lámina lo usa desde su armar.mjs:
//
//   import { lamina } from "../_base/lamina.mjs";
//   const L = lamina(import.meta.url);
//   L.armar(OPCIONES, (id, o) => `<main class="pagina">…</main>`);   // escribe A1.html, A2.html…
//
// Lo que hace por vos (y no hay que volver a escribir): escapar texto, íconos SVG desde <base>/iconos.json, copiar
// fotos y archivos compartidos de <base>/, escribir cada <id>.html con su encabezado y sus <script>, y fallar si una
// opción de lamina.json no tiene su cuerpo (o al revés). Para lo que se mueve: L.demo(fn) (demo en bucle).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// "$12.340" con puntos de miles, y porcentaje: lo que casi toda lámina con datos reales reescribe
export const plata = (n, simbolo = "$") => simbolo + Math.round(n).toLocaleString("es-AR");
export const pct = (a, b) => Math.round((a / b) * 100);

export function lamina(metaUrl) {
  const dir = path.dirname(fileURLToPath(metaUrl));
  const BASE = path.dirname(fileURLToPath(import.meta.url)); // este archivo vive en la base del proyecto

  // Íconos del proyecto: <base>/iconos.json = { "Nombre": "<path…/>" } (lo de adentro del <svg>, viewBox 24)
  let ICONOS = null;
  const ico = (nombre, clase = "ico") => {
    ICONOS ??= JSON.parse(fs.readFileSync(path.join(BASE, "iconos.json"), "utf8"));
    if (!ICONOS[nombre]) throw new Error(`No está el ícono «${nombre}» en ${path.join(BASE, "iconos.json")}: agregalo ahí (copiado del set del proyecto, nunca dibujado).`);
    return `<svg class="${clase}" viewBox="0 0 24 24" aria-hidden="true">${ICONOS[nombre]}</svg>`;
  };

  // Copia al lado de la lámina archivos de <base>/ (fotos, scripts o CSS compartidos: "fotos/a.jpg", "menus.js")
  const copiar = (...archivos) => {
    for (const a of archivos.flat()) {
      const origen = path.join(BASE, a);
      if (!fs.existsSync(origen)) throw new Error(`No existe ${origen}`);
      fs.copyFileSync(origen, path.join(dir, path.basename(a)));
    }
  };

  // Los datos reales de la lámina en un JSON, sin repetir la ruta (si son un .mjs, se importan normal)
  const datos = (archivo) => JSON.parse(fs.readFileSync(path.join(dir, archivo), "utf8"));

  const laLamina = () => {
    try { const l = JSON.parse(fs.readFileSync(path.join(dir, "lamina.json"), "utf8")); return { ids: l.opciones.map((o) => o.id), corrige: !!l.corrige }; } catch { return {}; }
  };

  // Escribe <id>.html: solo el cuerpo (sistema.css y estilo.css ya vienen cargados). `scripts`: archivos .js que
  // van al final, con ruta relativa a la carpeta de la lámina.
  const escribir = (id, cuerpo, { scripts = [] } = {}) => {
    // Una opción que llama a demo(...) trae sola el reproductor (demo.js, de la base) antes de sus otros scripts.
    if (cuerpo.includes("data-demo-opcion") && !scripts.includes("demo.js")) { copiar("demo.js"); scripts = ["demo.js", ...scripts]; }
    const js = scripts.map((s) => `<script src="${s}"></script>`).join("\n");
    fs.writeFileSync(path.join(dir, `${id}.html`), `<!-- ${id}: generado por armar.mjs (no se edita a mano) -->\n${cuerpo}\n${js}${js ? "\n" : ""}`);
  };

  // opciones = { A1: {…lo propio de A1…}, A2: {…} }; cuerpo(id, o) devuelve el HTML. Una opción por id de lamina.json.
  const armar = (opciones, cuerpo, { scripts = [] } = {}) => {
    const { ids: json, corrige } = laLamina();
    // Una corrección parte de algunas opciones de la anterior: las otras pueden quedar escritas en armar.mjs
    const ids = Object.keys(opciones).filter((i) => !corrige || json.includes(i));
    if (json) {
      const faltan = json.filter((i) => !ids.includes(i)), sobran = ids.filter((i) => !json.includes(i));
      if (faltan.length || sobran.length) throw new Error(`Las opciones de armar.mjs y las de lamina.json no coinciden (faltan: ${faltan.join(", ") || "-"}; sobran: ${sobran.join(", ") || "-"}).`);
    }
    for (const id of ids) escribir(id, cuerpo(id, opciones[id]), { scripts });
    console.log(`${ids.length} opciones escritas en ${dir}`);
  };

  // La demo de una opción que se mueve: `demo(async ({ prender, apagar, cursor, ir, pausa, apretar, soltar, clic, tecla, escribir }) => {…},
  // { espera, entre, reiniciar })` (pasos/armar.md). Devuelve el <script> que va dentro del cuerpo de la opción. La función
  // se copia a la página como texto: no puede usar variables de armar.mjs (los datos van escritos adentro).
  const fnTexto = (f) => String(f).replace(/<\/script/gi, "<\\/script");
  const demo = (fn, { reiniciar, ...resto } = {}) => {
    if (typeof fn !== "function") throw new Error("demo(fn, opciones): fn tiene que ser la función de la demo");
    const o = `{ ${Object.entries(resto).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).concat(reiniciar ? [`reiniciar: ${fnTexto(reiniciar)}`] : []).join(", ")} }`;
    return `<script data-demo-opcion>(window.__demos ||= []).push([${fnTexto(fn)}, ${o}]);</script>`;
  };

  return { dir, base: BASE, esc, ico, copiar, datos, escribir, armar, plata, pct, demo };
}

// sistema.css: lo que reciben todas las opciones (los tokens del proyecto, en CSS o leídos de Figma, y sus letras).
import fs from "node:fs";
import path from "node:path";
import { LETRAS, TOKENS, FONDO, slug } from "./config.mjs";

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

export function sistemaCss() {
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


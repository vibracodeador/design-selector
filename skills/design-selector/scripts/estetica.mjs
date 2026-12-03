// La estética del proyecto: la opción elegida en una lámina de estética pasa a ser la base de todas las láminas.
// Sus tokens (<id>.tokens.css) y lo que cargan con url() relativas (las letras) se copian a <carpeta>/_estetica/,
// y laminas.config.json la suma a "tokens", en lugar de la estética anterior y sin tocar los otros tokens.
import fs from "node:fs";
import path from "node:path";

export const DIR_ESTETICA = "_estetica";

// Las url() relativas de un CSS (no las de data:, http: ni las que empiezan con /).
export const urlsRelativas = css => [...new Set([...css.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)].map(m => m[2].trim())
  .filter(u => !/^(data:|[a-z]+:\/\/|\/|#)/i.test(u)))];

// raiz: la raíz del proyecto. carpeta: la de las láminas. dirLamina: la de la lámina de estética.
// opcion: el id elegido. conf: el laminas.config.json leído ({} si no hay). Devuelve lo que hizo.
export function guardarEstetica({ raiz, carpeta, dirLamina, opcion, conf = {}, origen = {} }) {
  // El id es un nombre de archivo de la lámina: sin barras ni puntos, así no se lee nada de afuera.
  if (!/^[\w-]+$/.test(String(opcion))) throw new Error(`«${opcion}» no es un id de opción válido (letras, números, - o _)`);
  const fTok = path.join(dirLamina, `${opcion}.tokens.css`);
  if (!fs.existsSync(fTok)) throw new Error(`La opción ${opcion} no tiene ${opcion}.tokens.css: la estética sale de ese archivo`);
  const dest = path.join(carpeta, DIR_ESTETICA);
  // Se reemplaza entera: lo de la estética anterior no queda mezclado.
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const css = fs.readFileSync(fTok, "utf8"), copiados = [], faltan = [];
  for (const u of urlsRelativas(css)) {
    const rel = u.split(/[?#]/)[0], de = path.resolve(dirLamina, rel), a = path.resolve(dest, rel);
    if (!de.startsWith(dirLamina + path.sep) || !a.startsWith(dest + path.sep)) { faltan.push(u); continue; }
    if (!fs.existsSync(de)) { faltan.push(u); continue; }
    fs.mkdirSync(path.dirname(a), { recursive: true });
    fs.copyFileSync(de, a);
    copiados.push(rel);
  }
  fs.writeFileSync(path.join(dest, "tokens.css"), `/* Estética del proyecto: ${origen.lamina || path.basename(dirLamina)} → ${opcion}${origen.rotulo ? ` («${origen.rotulo}»)` : ""}. ` +
    `La copió design-selector; para cambiarla, otra lámina de estética o editar este archivo. */\n${css}`);
  fs.writeFileSync(path.join(dest, "origen.json"), JSON.stringify({ lamina: origen.lamina || path.basename(dirLamina), opcion, ...origen, hora: new Date().toISOString() }, null, 2));
  // En la configuración: la estética va primero (los tokens del proyecto, si hay, le ganan) y la anterior sale.
  const rel = path.relative(raiz, path.join(dest, "tokens.css")).split(path.sep).join("/");
  const otros = [].concat(conf.tokens || []).filter(t => !path.resolve(raiz, t).startsWith(dest + path.sep));
  const nueva = { ...conf, tokens: [rel, ...otros] };
  fs.writeFileSync(path.join(raiz, "laminas.config.json"), JSON.stringify(nueva, null, 2) + "\n");
  return { tokens: rel, copiados, faltan, conf: nueva };
}

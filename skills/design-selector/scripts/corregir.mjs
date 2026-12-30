// `corregir`: otra vuelta de una lámina sin empezar de cero. Copia la carpeta anterior con solo las opciones de las que
// parte la corrección, y dice qué pidió el usuario y dónde vive cada opción, para que el agente vaya directo a esos renglones
// en vez de releer la lámina entera (medido: una vuelta costaba lo mismo que una lámina nueva, ~1.900k tokens y dos agentes).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE, dirDe } from "./config.mjs";
import { links, mismaPagina } from "./control.mjs";
import { paresDe } from "./pares.mjs";

// Una corrección de más opciones que esto es otra lámina: pasa por el revisor.
export const TOPE_CORRECCION = 3;

// La elección, la revisión y las capturas son de la vuelta anterior.
const DE_LA_ANTERIOR = /^(eleccion.*|historial\.jsonl|revision[-.].*|foto(-[\w-]+)?\.png|temporal)$/i;

// De qué opciones parte: las que se piden, o las que el usuario marcó, comentó o eligió.
export function opcionesDePartida(e, ids, pedidas = []) {
  const de = pedidas.length ? pedidas : !e ? [] : e.iterar && e.desde?.length ? e.desde
    : e.opcion ? [e.opcion] : [...new Set([...(e.cambios || []).map(c => c.opcion), ...Object.keys(e.notas || {})])];
  const no = pedidas.filter(id => !ids.includes(id));
  if (no.length) throw new Error(`No existe la opción ${no.join(", ")} (hay ${ids.join(", ")})`);
  const quedan = ids.filter(id => de.includes(id));
  return quedan.length ? quedan : ids;
}

export function corregirLamina(nueva, anterior, { eleccion, pedidas = [] } = {}) {
  const de = dirDe(anterior), a = dirDe(nueva);
  if (!fs.existsSync(path.join(de, "lamina.json"))) throw new Error(`No existe la lámina «${anterior}»`);
  if (fs.existsSync(a)) throw new Error(`Ya existe «${nueva}»`);
  const l = JSON.parse(fs.readFileSync(path.join(de, "lamina.json"), "utf8"));
  const ids = l.opciones.map(o => o.id), quedan = opcionesDePartida(eleccion, ids, pedidas);

  fs.cpSync(de, a, { recursive: true, filter: f => path.dirname(f) !== de || !DE_LA_ANTERIOR.test(path.basename(f)) });
  for (const o of l.opciones) if (!quedan.includes(o.id)) fs.rmSync(path.join(a, o.archivo || `${o.id}.html`), { force: true });
  l.opciones = l.opciones.filter(o => quedan.includes(o.id));
  l.corrige = anterior;
  // Las referencias de las opciones que salieron se van con ellas.
  const citas = paresDe(l), citada = r => l.opciones.some(o => links(o.fuente).some(u => mismaPagina(u, r.url)));
  const usadas = new Set(citas.map(p => l.referencias?.[p.n]).filter(Boolean));
  if (l.referencias) l.referencias = l.referencias.filter(r => usadas.has(r) || (citada(r) && ![...usadas].some(u => mismaPagina(u.url, r.url))));
  // Con una sola no se vuelve a controlar de dónde sale: ya pasó en la anterior (las citas sí: pares.mjs).
  if (l.opciones.length === 1) l.confirmacion = true;
  fs.writeFileSync(path.join(a, "lamina.json"), JSON.stringify(l, null, 2));
  // El armador de la base al día: el de una lámina vieja no sabe saltear las opciones que se fueron.
  if (fs.existsSync(path.join(BASE, "lamina.mjs"))) fs.copyFileSync(fileURLToPath(new URL("../base/lamina.mjs", import.meta.url)), path.join(BASE, "lamina.mjs"));

  const generados = new Set(ids.map(id => `${id}.html`));
  const archivos = fs.readdirSync(a).filter(f => /\.(mjs|js|css|json|html)$/i.test(f) && !generados.has(f)).map(f => {
    const renglones = fs.readFileSync(path.join(a, f), "utf8").split("\n");
    return { archivo: f, renglones: renglones.length, donde: quedan.flatMap(id => renglones.flatMap((r, i) => (new RegExp(`\\b${id}\\b`).test(r) ? [i + 1] : []))) };
  });
  return { dir: a, citas, quedan, salieron: ids.filter(id => !quedan.includes(id)), archivos };
}

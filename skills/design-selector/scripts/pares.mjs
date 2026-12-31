// Parejas: qué renglón de una opción sale de qué referencia ("de" en cada renglón de "cambios").
//
// "toma" dice qué hay en la captura, pero no si la opción que la cita hace eso: una referencia de «capas separadas hacia
// arriba» quedaba citada en una opción de «estudios en dos columnas» y nada lo frenaba. Con "de", cada cita apunta a un
// renglón, y el renglón a una parte de la muestra ("marca"): se pueden poner los dos recortes lado a lado y contestar si
// son lo mismo. `foto --pares` arma esa hoja y el revisor contesta en «## Referencias», un renglón por pareja.
import fs from "node:fs";
import path from "node:path";
import { links, sitio, mismaPagina, esReal, esDelUsuario, esDelProyecto, textoDeCambio, marcaDeCambio, renglon, MIN_REALES, MAX_TOMA } from "./control.mjs";

const clave = s => String(s ?? "").trim().toLowerCase();
// "de": el nombre de la referencia, { "nombre", "toma", "zona" } si esta opción toma de ella otra cosa que las demás, o una lista.
export const deDeCambio = c => (c && typeof c === "object" ? [c.de ?? []].flat() : [])
  .map(x => ({ nombre: String(x?.nombre ?? (typeof x === "object" ? "" : x)).trim(), ...(x?.toma ? { toma: String(x.toma).trim() } : {}), ...(x?.zona ? { zona: x.zona } : {}) })).filter(x => x.nombre);

// "zona": [x, y, ancho, alto] en píxeles de la captura, la parte que muestra lo que dice "toma". Va donde va la "toma".
// La página acerca la captura hasta ahí y la rodea. Estas dos funciones corren también en el navegador (pagina.mjs las
// copia con toString): no pueden usar nada de afuera.
export function vistaDe(zona, [W, H], { margen = 14, minimo = 360, chata = .2, alta = .62 } = {}) {
  const [x, y, w, h] = zona || [0, 0, W, H], m = zona ? Math.max(margen, w * .03) : 0;
  let vw = Math.max(w + 2 * m, zona ? Math.min(minimo, W) : 0), vh = h + 2 * m;
  if (vh / vw > alta) vw = vh / alta; else if (vh / vw < chata) vh = vw * chata;
  // Centrada en la zona, sin salirse de la captura; si la captura es más chica que la vista, va al medio
  const poner = (centro, v, total) => v >= total ? (total - v) / 2 : Math.min(Math.max(centro - v / 2, 0), total - v);
  return { x: poner(x + w / 2, vw, W), y: poner(y + h / 2, vh, H), w: vw, h: vh };
}
export function recorteDe(src, zona, medidas, alt = "", opciones) {
  const v = vistaDe(zona, medidas, opciones), p = (a, b) => (a / b * 100).toFixed(3) + "%";
  return '<span class="recorte" style="aspect-ratio:' + v.w.toFixed(1) + "/" + v.h.toFixed(1) + '"><img src="' + src + '" alt="' + alt + '" style="left:' + p(-v.x, v.w) + ";top:" + p(-v.y, v.h) + ";width:" + p(medidas[0], v.w) + '">' +
    (zona ? '<span class="zona" style="left:' + p(zona[0] - v.x, v.w) + ";top:" + p(zona[1] - v.y, v.h) + ";width:" + p(zona[2], v.w) + ";height:" + p(zona[3], v.h) + '"></span>' : "") + "</span>";
}
// Una captura más grande que esto, entera en el panel, no se lee: necesita su zona.
const MAX_ENTERA = 900, MIN_ZONA = 24;
const zonaMal = (z, m) => !Array.isArray(z) || z.length !== 4 || !z.every(Number.isFinite) ? 'son cuatro números: [x, y, ancho, alto], en píxeles de la captura'
  : z[2] < MIN_ZONA || z[3] < MIN_ZONA ? `mide ${z[2]}x${z[3]}: rodeá la pieza entera, con su texto`
  : z[0] < 0 || z[1] < 0 || (m && (z[0] + z[2] > m[0] || z[1] + z[3] > m[1])) ? `se sale de la captura${m ? ` (${m[0]}x${m[1]})` : ""}` : "";

// Sirve con la lámina ya leída (cambios como texto, "marcas" y "salen" aparte) o como está en lamina.json.
export function paresDe(l) {
  return (l.opciones || []).flatMap(o => (Array.isArray(o.cambios) ? o.cambios : []).flatMap((c, i) =>
    (o.salen?.[i] || deDeCambio(c)).map(({ nombre, toma, zona }) => {
      const n = (l.referencias || []).findIndex(r => clave(r.nombre) === clave(nombre));
      // La zona de la referencia es la de su propia "toma": si esta opción toma otra cosa, no sirve.
      return { id: o.id, i, texto: textoDeCambio(c).trim(), marca: o.marcas?.[i] || marcaDeCambio(c), nombre, toma, zona: zona || (toma ? undefined : l.referencias?.[n]?.zona), n };
    })));
}

// refs: lo de capturasDe, en el mismo orden que l.referencias. Una confirmación armada a mano no se controla; una
// corrección sí, aunque quede en una sola opción: es donde las citas de la vuelta anterior dejan de valer.
export function controlarPares(l, refs = []) {
  if (l.confirmacion && !l.corrige) return [];
  const faltan = [], decl = l.referencias || [], ops = l.opciones || [], pares = paresDe(l);
  const capturada = n => !!(refs[n]?.capturas?.length || refs[n]?.video);
  for (const p of pares) {
    const r = decl[p.n], donde = renglon(p.id, p.i, p.texto);
    if (p.toma?.length > MAX_TOMA) faltan.push(`${donde}: la "toma" de «${p.nombre}» tiene ${p.toma.length} letras; hasta ${MAX_TOMA}`);
    if (!r) faltan.push(`${donde}: dice que sale de «${p.nombre}» y esa referencia no está en "referencias"`);
    else if (!links(ops.find(o => o.id === p.id).fuente).some(u => mismaPagina(u, r.url))) faltan.push(`${donde}: sale de «${p.nombre}» y la "fuente" de ${p.id} no cita su link`);
  }
  const validos = pares.filter(p => p.n >= 0);
  // Una corrección trae las citas de la anterior, que puede ser de antes de que hubiera zonas: ahí va la captura entera.
  for (const p of validos) {
    const { medidas: m, video } = refs[p.n] || {}, donde = p.toma ? `${p.id}, lo que toma de «${p.nombre}»` : `la referencia «${p.nombre}»`;
    if (video) continue;
    const mal = p.zona && zonaMal(p.zona, m);
    if (mal) faltan.push(`${donde}: la "zona" ${mal}`);
    else if (!p.zona && m && Math.max(...m) > MAX_ENTERA && !l.corrige) faltan.push(`${donde}: falta la "zona" (la captura mide ${m[0]}x${m[1]} y entera no se lee): al lado de "toma", "zona": [x, y, ancho, alto] en píxeles de la captura, la parte que muestra lo que se toma`);
  }
  for (const o of ops) for (const u of links(o.fuente)) {
    const suyas = decl.filter(r => mismaPagina(u, r.url));
    if (suyas.length && !validos.some(p => p.id === o.id && mismaPagina(u, decl[p.n].url)))
      faltan.push(`${o.id}: cita «${suyas.map(r => r.nombre).join("» o «")}» y ningún renglón de "cambios" sale de ahí: poné "de": "${suyas[0].nombre}" en el renglón que copia lo que se ve en esa captura, o sacá el link de la "fuente"`);
  }
  // Dos capturas de la misma página: el link está citado, pero esta captura no la usa ningún renglón.
  decl.forEach((r, n) => {
    if (!validos.some(p => p.n === n) && validos.some(p => mismaPagina(decl[p.n].url, r.url))) faltan.push(`la referencia «${r.nombre}» no la nombra ningún renglón ("de"): sacala`);
  });
  if (ops.length > 1) decl.forEach((r, n) => {
    if (ops.every(o => validos.some(p => p.id === o.id && p.n === n))) faltan.push(`la referencia «${r.nombre}» la citan todas las opciones: lo que comparten no distingue a ninguna. Sacala`);
  });
  if (l.confirmacion || l.directo) return [...new Set(faltan)];
  // El primer renglón es el que distingue a la opción. Una de afuera sale de un diseño real justo en eso, no en un detalle.
  const primeros = validos.filter(p => p.i === 0 && esReal(decl[p.n]) && capturada(p.n));
  const deAfuera = ops.filter(o => !esDelUsuario(o) && !esDelProyecto(o) && links(o.fuente).length);
  for (const o of deAfuera) if (!primeros.some(p => p.id === o.id))
    faltan.push(`${o.id}: su primer renglón (el que la distingue) no sale de ningún diseño real capturado: si la referencia solo aporta un detalle, buscá otra que muestre la idea o decí que sale del proyecto`);
  const sitios = new Set(primeros.map(p => sitio(decl[p.n].url) + "|" + String(decl[p.n].autor || ""))), min = Math.min(MIN_REALES, deAfuera.length);
  if (sitios.size < min) faltan.push(`hay ${sitios.size} diseño(s) real(es) que muestren lo que distingue a su opción; hacen falta ${min}. Buscá otros: no se completa con una cita que no corresponde`);
  return [...new Set(faltan)];
}

// Lo que el revisor contestó de cada pareja: en «## Referencias», «- F3 ← hdm-isometrica: sí» o «: no, <qué se ve>».
// Vale solo el sí. previas: las parejas de la lámina de la que parte una corrección; la que sigue igual ya está vista.
export function paresSinVer(l, texto, previas = []) {
  const seccion = String(texto || "").split(/^#{2,3}\s*Referencias\b.*$/im)[1]?.split(/^#{2,3}\s/m)[0] || "";
  const renglones = seccion.split(/\r?\n/);
  const veredicto = p => {
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = renglones.map(r => r.match(new RegExp(`^\\W*${esc(p.id)}(?![\\w-])[^\\w]*${esc(p.nombre)}(?![\\w-])[^\\w:]*:\\W*(.*)$`, "i"))).filter(Boolean).pop();
    return m && m[1].trim();
  };
  const vistas = new Set(), faltan = [];
  for (const p of paresDe(l)) {
    if (p.n < 0 || vistas.has(p.id + "|" + p.n)) continue;
    vistas.add(p.id + "|" + p.n);
    if (previas.some(q => clave(q.nombre) === clave(p.nombre) && (q.texto === p.texto || (q.marca && q.marca === p.marca)))) continue;
    const v = veredicto(p);
    if (!v) faltan.push(`falta comparar ${p.id} con «${p.nombre}» (foto <nombre> --pares): en «## Referencias», «- ${p.id} ← ${p.nombre}: sí» o «: no, <qué se ve>»`);
    else if (!/^s[ií](?![\wáéíóúñ])/i.test(v)) faltan.push(`${p.id} no hace lo que se ve en «${p.nombre}» («${v.slice(0, 80)}»): sacá la cita ("de", el link de la "fuente" y la referencia) o cambiala por otra`);
  }
  return faltan;
}

const alta = datos => { const b = Buffer.from(datos.slice(0, 64), "base64"); return b.readUInt32BE(20) > b.readUInt32BE(16) * 2.5; };
// Las hojas para comparar: a la izquierda la captura con su zona rodeada (con más alrededor que en el panel, para ver si
// la zona está bien puesta), a la derecha la opción con su parte rodeada.
const POR_HOJA = 3;
export async function hojasDePares(b, l, refs, dir, urlDe) {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  for (const f of fs.readdirSync(dir)) if (/^revision-pares-\d+\.png$/.test(f)) fs.rmSync(path.join(dir, f));
  const pares = paresDe(l).filter(p => p.n >= 0), filas = [];
  const fotos = await Promise.all([...new Set(pares.map(p => p.id))].map(async id => {
    const o = l.opciones.find(x => x.id === id), pg = await b.newPage({ viewport: { width: o.ancho, height: 900 } }), suyas = [];
    await pg.goto(urlDe(o));
    await pg.evaluate(() => document.fonts.ready);
    for (const p of pares.filter(x => x.id === id)) {
      const hay = p.marca && await pg.evaluate(sel => {
        document.querySelectorAll("[data-pareja]").forEach(e => e.remove());
        let els; try { els = [...document.querySelectorAll(sel)]; } catch { return false; }
        els = els.filter(e => e.getBoundingClientRect().width && e.getBoundingClientRect().height);
        els[0]?.scrollIntoView({ block: "center", behavior: "instant" });
        for (const e of els) {
          const r = e.getBoundingClientRect(), c = document.createElement("div");
          c.dataset.pareja = "";
          c.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;box-sizing:border-box;border:3px solid #e0007a;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
          document.documentElement.append(c);
        }
        return els.length > 0;
      }, p.marca);
      suyas.push([p, hay ? (await pg.screenshot()).toString("base64") : null]);
    }
    await pg.close();
    return suyas;
  }));
  const deOpcion = new Map(fotos.flat());
  for (const p of pares) {
    const r = l.referencias[p.n], cap = refs[p.n]?.capturas?.[0];
    // Una captura mucho más alta que ancha, entera, no se lee: va lo de arriba.
    const img = (datos, no) => (datos ? `<img${alta(datos) ? ' class="alta"' : ""} src="data:image/png;base64,${datos}">` : `<p>${no}</p>`);
    const datos = cap && fs.readFileSync(path.join(dir, "referencias", cap)).toString("base64"), m = refs[p.n]?.medidas;
    const izquierda = datos && m && p.zona && !zonaMal(p.zona, m) ? recorteDe("data:image/png;base64," + datos, p.zona, m, "", { margen: 160, minimo: 700, chata: .3, alta: .67 }) : img(datos, "Sin captura");
    filas.push(`<h2>${esc(p.id)} ← ${esc(r.nombre)}</h2><div><figure><figcaption><b>Se toma:</b> ${esc(p.toma || r.toma)}</figcaption>${izquierda}</figure>
      <figure><figcaption><b>En ${esc(p.id)}:</b> ${esc(p.texto)}</figcaption>${img(deOpcion.get(p), "La marca no encuentra nada")}</figure></div>`);
  }
  const salidas = [];
  for (let i = 0; i < filas.length; i += POR_HOJA) {
    const pg = await b.newPage({ viewport: { width: 1400, height: 900 } }), f = path.join(dir, `revision-pares-${salidas.length + 1}.png`);
    await pg.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#fff;color:#222;font:17px/1.35 system-ui,sans-serif}h2{font-size:20px;margin:18px 0 6px}h2:first-child{margin-top:0}
      div{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0;display:grid;gap:6px;align-content:start;justify-items:start}img{max-width:100%;max-height:460px;border:1px solid #ccc}.alta{width:100%;height:460px;object-fit:cover;object-position:top}p{color:#666}.recorte{position:relative;display:block;width:100%;overflow:hidden;background:#eee;outline:1px solid #ccc}.recorte img{position:absolute;max-width:none;max-height:none;border:0}.zona{position:absolute;box-sizing:border-box;border:3px solid #e0007a}</style>${filas.slice(i, i + POR_HOJA).join("")}`);
    await pg.screenshot({ path: f, fullPage: true });
    await pg.close();
    salidas.push(f);
  }
  return { hojas: salidas, pares: pares.length };
}

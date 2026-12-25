// banco: las referencias ya capturadas, guardadas con nombre y fuente para reusarlas sin volver a salir a la web. Es uno
// solo por máquina (DIR_BANCO, ver config.mjs) y sirve para todos los proyectos. Se llena solo: `abrir` guarda las
// referencias de cada lámina revisada, e `investigar` mira acá antes de prender un navegador.
// Una carpeta por referencia, con sus archivos y su ficha.json; sin un índice común, para que varias láminas que
// terminan a la vez no se pisen. Una ficha guarda lo que dejó `investigar` (capturas, video, tira), cómo se capturó
// (selector, clic…) y lo que se escribió al mirarla (tipo, autor, muestra, toma, piezas).
import fs from "node:fs";
import path from "node:path";
import { CARPETA, DIR_BANCO, RAIZ, dirDe, leerLamina, capturasDe, listar, slug } from "./config.mjs";
import { TIPOS, sitio } from "./control.mjs";

// Pasados estos días, `investigar` vuelve a capturar la página en vez de usar la guardada (los sitios cambian).
export const VENCE_DIAS = 120;
const FICHA = "ficha.json";
const COMO = ["selector", "buscar", "clic", "capturar", "ancho", "alto", "cuantas", "grabar", "video", "desde", "espera", "carteles"];

export function leerBanco() {
  if (!fs.existsSync(DIR_BANCO)) return [];
  return fs.readdirSync(DIR_BANCO).map(d => {
    try { return { ...JSON.parse(fs.readFileSync(path.join(DIR_BANCO, d, FICHA), "utf8")), carpeta: d }; } catch { return null; }
  }).filter(Boolean);
}
// Con un archivo aparte y un cambio de nombre: el que lee nunca encuentra una ficha a medio escribir.
function escribirFicha({ carpeta, ...ficha }) {
  const f = path.join(DIR_BANCO, carpeta, FICHA), tmp = `${f}.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(ficha, null, 2) + "\n");
  fs.renameSync(tmp, f);
}

// Dos referencias son la misma si son la misma página capturada de la misma forma: «linear» de un proyecto y «linear»
// de otro pueden mostrar cosas distintas.
const comoSeCaptura = r => Object.fromEntries(COMO.filter(k => r[k] !== undefined).map(k => [k, r[k]]));
const claveDe = (url, como) => `${String(url || "").replace(/\/$/, "")} ${JSON.stringify(COMO.map(k => como?.[k] ?? null))}`;
// Lo que se sirve en la propia máquina o la red local (la app del usuario) no es una referencia de afuera.
const deAca = u => { try { const { protocol, hostname: h } = new URL(u); return !/^https?:$/.test(protocol) || !h.includes(".") || /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(h); } catch { return true; } };
const unicos = a => [...new Set(a.map(x => String(x || "").trim()).filter(Boolean))];

// Los archivos de una referencia dentro de referencias/, con el mismo nombre que les pone `investigar` (`s` es el slug
// del nombre o, sin nombre, del sitio): s.png, s-2.png, s-tira.png, s-animaciones.json y el video. Con solo «empieza
// con s-», «Linear» se llevaba también linear-app.png, de otra referencia.
const archivosDe = (dir, s) => {
  const esDe = f => f.startsWith(s) && /^(\.png|-\d+\.png|-tira\.png|-animaciones\.json|\.(webm|mp4|mov|gif))$/i.test(f.slice(s.length));
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(esDe);
};

// Deja una referencia en el banco: `ficha` con sus datos y `archivos` en `origen`, que se llaman `prefijo` + algo.
// Si ya estaba, suma sus piezas y temas, y pisa los archivos solo si son otros y más nuevos.
function poner(banco, ficha, origen, archivos, prefijo) {
  const clave = claveDe(ficha.url, ficha.captura), previa = banco.find(b => claveDe(b.url, b.captura) === clave);
  const pesa = f => fs.statSync(f).size;
  if (previa) {
    const donde = path.join(DIR_BANCO, previa.carpeta), nuevos = archivos.map(a => previa.carpeta + a.slice(prefijo.length));
    const iguales = nuevos.length === previa.archivos.length && nuevos.every((a, i) => fs.existsSync(path.join(donde, a)) && pesa(path.join(donde, a)) === pesa(path.join(origen, archivos[i])));
    const junta = { piezas: unicos([...(previa.piezas || []), ...ficha.piezas]), temas: unicos([...(previa.temas || []), ...ficha.temas]) };
    if (iguales || ficha.fecha < previa.fecha) Object.assign(previa, junta);
    else {
      archivos.forEach((a, i) => fs.copyFileSync(path.join(origen, a), path.join(donde, nuevos[i])));
      for (const a of previa.archivos) if (!nuevos.includes(a)) fs.rmSync(path.join(donde, a), { force: true });
      Object.assign(previa, ficha, junta, { nombre: previa.nombre, archivos: nuevos });
    }
    escribirFicha(previa);
    return previa;
  }
  // Un nombre que ya usa otra referencia lleva un número. Crear la carpeta es lo que lo reserva.
  fs.mkdirSync(DIR_BANCO, { recursive: true });
  let nombre = ficha.nombre, carpeta;
  for (let i = 2; ; i++) {
    carpeta = slug(nombre);
    try { fs.mkdirSync(path.join(DIR_BANCO, carpeta)); break; } catch (e) { if (e.code !== "EEXIST") throw e; nombre = `${ficha.nombre} v${i}`; }
  }
  const nuevos = archivos.map(a => carpeta + a.slice(prefijo.length));
  archivos.forEach((a, i) => fs.copyFileSync(path.join(origen, a), path.join(DIR_BANCO, carpeta, nuevos[i])));
  const nueva = { ...ficha, nombre, archivos: nuevos, carpeta };
  escribirFicha(nueva);
  banco.push(nueva);
  return nueva;
}

// De qué era la lámina, sin su letra («T · La tabla de ventas» → «La tabla de ventas»): sirve para encontrar la
// referencia aunque nadie haya anotado sus piezas.
const temaDe = l => String(l.titulo || "").replace(/^[^·]{1,8}·\s*/, "").trim();
const dia = ms => new Date(ms).toISOString().slice(0, 10);

// guardar: pasa al banco las referencias de una lámina que están completas (captura + tipo + muestra). `piezas` son
// las piezas del diseño que muestran («filtros», «tabla», «hoja de abajo»…); cada referencia puede traer las suyas.
export function guardar(nombre, { piezas = [], banco = leerBanco() } = {}) {
  const l = leerLamina(nombre);
  if (!l) throw new Error(`No existe la lámina «${nombre}»`);
  const refs = capturasDe(l), guardadas = [], saltadas = [], origen = path.join(dirDe(nombre), "referencias");
  (l.referencias || []).forEach((r, i) => {
    const n = r.nombre || sitio(r.url), c = refs[i] || {};
    const tipo = String(r.tipo || "").toLowerCase().replace("disenador", "diseñador").replace("guía", "guia");
    if (deAca(r.url)) return saltadas.push(`${n}: no es una página de afuera`);
    if (!(c.capturas?.length || c.video)) return saltadas.push(`${n}: sin captura`);
    if (!TIPOS.includes(tipo)) return saltadas.push(`${n}: sin "tipo"`);
    if (String(r.muestra || "").trim().length < 12) return saltadas.push(`${n}: sin "muestra" (mirá su captura y escribila antes de guardar)`);
    const prefijo = slug(n), archivos = archivosDe(origen, prefijo);
    const puesta = poner(banco, {
      nombre: n, url: r.url, tipo, ...(r.autor ? { autor: String(r.autor) } : {}), muestra: String(r.muestra), ...(r.toma ? { toma: String(r.toma) } : {}),
      piezas: unicos([...piezas, ...[].concat(r.piezas || [])]), temas: unicos([temaDe(l)]), captura: comoSeCaptura(r),
      fecha: dia(Math.min(...archivos.map(a => fs.statSync(path.join(origen, a)).mtimeMs))), de: `${path.basename(RAIZ)}/${nombre}`,
    }, origen, archivos, prefijo);
    guardadas.push(puesta.nombre);
  });
  return { guardadas, saltadas };
}

// importar: las referencias completas de todas las láminas del proyecto, de la más vieja a la más nueva.
export function importar() {
  const banco = leerBanco(), habia = banco.length, saltadas = [];
  const hora = n => fs.statSync(path.join(dirDe(n), "lamina.json")).mtimeMs;
  const ls = listar().map(l => l.nombre).sort((a, b) => hora(a) - hora(b));
  for (const n of ls) saltadas.push(...guardar(n, { banco }).saltadas);
  return { laminas: ls.length, nuevas: banco.length - habia, total: banco.length, saltadas };
}

// Hasta la 0.23 había un banco por proyecto (<carpeta de láminas>/_banco/banco.json). Lo que tenga pasa al común una
// sola vez; el viejo queda donde está.
export function pasarElViejo() {
  const dir = path.join(CARPETA, "_banco"), indice = path.join(dir, "banco.json"), marca = path.join(dir, "pasado-al-comun.txt");
  if (!fs.existsSync(indice) || fs.existsSync(marca)) return 0;
  const banco = leerBanco(), habia = banco.length;
  for (const { archivos = [], deLamina, ...b } of JSON.parse(fs.readFileSync(indice, "utf8"))) {
    const origen = path.join(dir, slug(b.nombre)), nombre = /^https?:/.test(b.nombre) ? sitio(b.nombre) : b.nombre;
    const hay = archivos.filter(a => a.startsWith(slug(nombre)) && fs.existsSync(path.join(origen, a)));
    if (!hay.length || deAca(b.url)) continue;
    poner(banco, { ...b, nombre, piezas: unicos(b.piezas || []), temas: [], captura: b.captura || {}, de: `${path.basename(RAIZ)}/${deLamina}` }, origen, hay, slug(nombre));
  }
  fs.writeFileSync(marca, `Estas referencias ya están en ${DIR_BANCO}\n`);
  return banco.length - habia;
}

// buscar: por palabras, sin tildes, mayúsculas ni plurales. `exactas` tienen todas; `parecidas`, al menos la mitad.
const plano = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const VACIAS = new Set("de del la las el los en con sin para por que una uno unos unas como al the and for with".split(" "));
const raizDe = p => (p.length > 5 ? p.replace(/(es|s)$/, "") : p.length > 3 ? p.replace(/s$/, "") : p);
export function buscar(palabras = []) {
  const ps = unicos(plano(palabras.join(" ")).split(/[^a-z0-9.]+/).filter(p => p.length > 1 && !VACIAS.has(p) && !/^\d+$/.test(p)).map(raizDe));
  if (!ps.length) return { exactas: [], parecidas: [] };
  const con = leerBanco().map(b => {
    // Lo que muestra y sus piezas pesan más que el tema de la lámina donde se usó.
    const fuerte = plano([b.nombre, b.url, b.muestra, b.autor, b.tipo, ...(b.piezas || [])].join(" ")), debil = plano([b.toma, ...(b.temas || [])].join(" "));
    const en = ps.map(p => (fuerte.includes(p) ? 2 : debil.includes(p) ? 1 : 0));
    return { b, tiene: en.filter(Boolean).length, peso: en.reduce((x, y) => x + y, 0) };
  }).filter(x => x.tiene && x.tiene * 2 >= ps.length).sort((x, y) => y.tiene - x.tiene || y.peso - x.peso || String(y.b.fecha).localeCompare(String(x.b.fecha)));
  return { exactas: con.filter(x => x.tiene === ps.length).map(x => x.b), parecidas: con.filter(x => x.tiene < ps.length).map(x => x.b) };
}
// Cuántas hay y de qué, para saber qué buscar sin imprimir el banco entero.
export function resumenBanco() {
  const banco = leerBanco(), cuenta = {};
  for (const b of banco) for (const p of b.piezas || []) cuenta[p] = (cuenta[p] || 0) + 1;
  return { total: banco.length, piezas: Object.entries(cuenta).sort((a, b) => b[1] - a[1]) };
}

// Los archivos de una ficha, copiados a la lámina con el nombre que ahí lleva la referencia (`s`).
const copiarA = (b, dest, s) => {
  fs.mkdirSync(dest, { recursive: true });
  return b.archivos.map(a => { const n = s + a.slice(b.carpeta.length); fs.copyFileSync(path.join(DIR_BANCO, b.carpeta, a), path.join(dest, n)); return n; });
};
const datosDe = b => ({ tipo: b.tipo, ...(b.autor ? { autor: b.autor } : {}), muestra: b.muestra });

// usar: copia entradas del banco a una lámina (sus archivos a referencias/ y la referencia a lamina.json), sin capturar.
// La "toma" va vacía: cada lámina dice qué copia de ahí (abrir la exige).
export function usar(nombre, nombres) {
  if (!leerLamina(nombre)) throw new Error(`No existe la lámina «${nombre}»`);
  const banco = leerBanco(), f = path.join(dirDe(nombre), "lamina.json");
  const json = JSON.parse(fs.readFileSync(f, "utf8")), dest = path.join(dirDe(nombre), "referencias");
  json.referencias ||= [];
  const puestas = [], faltan = [];
  for (const n of nombres) {
    const b = banco.find(x => x.carpeta === slug(n));
    if (!b) { faltan.push(n); continue; }
    copiarA(b, dest, b.carpeta);
    const ref = { nombre: b.nombre, url: b.url, ...datosDe(b), toma: "", ...(b.captura || {}) };
    const j = json.referencias.findIndex(r => slug(r.nombre || "") === b.carpeta);
    if (j >= 0) json.referencias[j] = { ...json.referencias[j], ...ref, toma: json.referencias[j].toma || "" }; else json.referencias.push(ref);
    puestas.push(b.nombre);
  }
  if (puestas.length) fs.writeFileSync(f, JSON.stringify(json, null, 2) + "\n");
  return { puestas, faltan };
}

// Para `investigar`: de las referencias pedidas, las que ya están en el banco (misma página y misma forma de
// capturarla, sin vencer) se copian a la lámina y no se capturan; en lamina.json completa lo que les falte de tipo,
// autor y muestra. Devuelve las traídas (como las deja la captura), las que faltan y qué más hay de esos sitios.
export function traer(l, refs, ahora = Date.now()) {
  const banco = leerBanco(), dir = path.join(dirDe(l.nombre), "referencias"), traidas = [], faltan = [], delSitio = {}, completar = new Map();
  for (const r of refs) {
    const clave = claveDe(r.url, comoSeCaptura(r)), b = banco.find(x => claveDe(x.url, x.captura) === clave);
    if (b?.archivos?.length && ahora - Date.parse(b.fecha) < VENCE_DIAS * 864e5) {
      const s = slug(r.nombre || sitio(r.url)), hechos = copiarA(b, dir, s), video = hechos.find(a => /\.(webm|mp4|mov|gif)$/i.test(a)), tira = hechos.find(a => a.endsWith("-tira.png"));
      traidas.push({ nombre: s, url: r.url, capturas: hechos.filter(a => a.endsWith(".png")), ...(video ? { video } : {}), ...(tira ? { tira } : {}), banco: b.fecha, muestra: b.muestra });
      completar.set(s, datosDe(b));
      continue;
    }
    faltan.push(r);
    const otras = banco.filter(x => sitio(x.url) === sitio(r.url)).map(x => x.nombre);
    if (otras.length) delSitio[sitio(r.url)] = otras;
  }
  if (completar.size) {
    const f = path.join(dirDe(l.nombre), "lamina.json"), json = JSON.parse(fs.readFileSync(f, "utf8"));
    for (const r of json.referencias) for (const [k, v] of Object.entries(completar.get(slug(r.nombre || sitio(r.url))) || {})) r[k] ||= v;
    fs.writeFileSync(f, JSON.stringify(json, null, 2) + "\n");
  }
  return { traidas, faltan, delSitio };
}

export const lineaDe = b => `${b.nombre} [${b.tipo}${b.autor ? ", " + b.autor : ""}] ${b.url} (${b.fecha})\n    muestra: ${b.muestra}${b.piezas?.length ? `\n    piezas: ${b.piezas.join(", ")}` : ""}`;

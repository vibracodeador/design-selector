// fotos: busca fotos de licencia libre en Wikimedia Commons y las baja a la carpeta de la lámina, con autor y licencia
// en fotos/creditos.json. Así las opciones muestran fotos reales del rubro sin que Claude arme la búsqueda a mano.
// Al final arma fotos/hoja.png con todas las de la carpeta, para descartar las que no son del tema mirando una sola imagen.
import fs from "node:fs";
import path from "node:path";
import { slug } from "./config.mjs";
import { cargarPlaywright, lanzar, armarHoja } from "./investigar.mjs";

const API = "https://commons.wikimedia.org/w/api.php";
// Wikimedia pide un User-Agent que diga qué programa es y dónde verlo.
const UA = "design-selector/1.0 (https://github.com/vibracodeador/design-selector)";
// Licencias que dejan usar la foto en una maqueta nombrando al autor (o sin nombrarlo).
const LIBRE = /^(cc0|public domain|pd|cc by(-sa)? \d)/i;

const limpiar = s => String(s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// De la respuesta de la API, las que sirven: licencia libre, foto (no dibujo ni ícono), de 600 px o más de lado corto y no
// demasiado alargadas. `forma`: "horizontal", "vertical" o cualquiera.
export function elegirFotos(json, { cantidad = 4, forma } = {}) {
  const paginas = Object.values(json?.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const salida = [];
  for (const p of paginas) {
    const i = p.imageinfo?.[0];
    if (!i || !/^image\/(jpeg|webp)$/.test(i.mime || "")) continue;
    const m = i.extmetadata || {}, licencia = limpiar(m.LicenseShortName?.value);
    if (!LIBRE.test(licencia)) continue;
    const r = i.width / i.height;
    if (Math.min(i.width, i.height) < 600 || r > 2.2 || r < 0.45) continue;
    if (forma === "horizontal" && r < 1.1) continue;
    if (forma === "vertical" && r > 0.9) continue;
    salida.push({ titulo: p.title.replace(/^File:/, ""), autor: limpiar(m.Artist?.value).slice(0, 80) || "sin autor", licencia,
      pagina: i.descriptionurl, url: i.thumburl || i.url });
    if (salida.length >= cantidad) break;
  }
  return salida;
}

export async function fotos(dirLamina, consulta, { cantidad = 4, forma, ancho = 960 } = {}) {
  const q = new URLSearchParams({ action: "query", format: "json", generator: "search", gsrnamespace: "6",
    gsrsearch: `${consulta} filetype:bitmap`, gsrlimit: "40", prop: "imageinfo", iiprop: "url|size|mime|extmetadata",
    iiurlwidth: String(ancho), iiextmetadatafilter: "LicenseShortName|Artist" });
  const res = await fetch(`${API}?${q}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Wikimedia respondió ${res.status}`);
  const elegidas = elegirFotos(await res.json(), { cantidad, forma });
  if (!elegidas.length) return { dir: null, fotos: [] };
  const dir = path.join(dirLamina, "fotos");
  fs.mkdirSync(dir, { recursive: true });
  const fCred = path.join(dir, "creditos.json");
  const creditos = fs.existsSync(fCred) ? JSON.parse(fs.readFileSync(fCred, "utf8")) : [];
  const base = slug(consulta).slice(0, 30) || "foto";
  const bajadas = [];
  for (const [k, f] of elegidas.entries()) {
    const r = await fetch(f.url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (!r?.ok) continue;
    let n = k + 1, archivo;
    do archivo = `${base}-${n++}.jpg`; while (fs.existsSync(path.join(dir, archivo)));
    fs.writeFileSync(path.join(dir, archivo), Buffer.from(await r.arrayBuffer()));
    const c = { archivo, titulo: f.titulo, autor: f.autor, licencia: f.licencia, pagina: f.pagina };
    creditos.push(c); bajadas.push(c);
  }
  fs.writeFileSync(fCred, JSON.stringify(creditos, null, 2));
  return { dir, fotos: bajadas, hoja: await hojaDeFotos(dir, creditos) };
}

// La hoja es una ayuda: si no hay Playwright o falla al armarla, las fotos igual quedan bajadas y el comando no se corta.
export async function hojaDeFotos(dir, creditos) {
  const pw = cargarPlaywright(true, { callado: true });
  const b = pw && await lanzar(pw, true);
  if (!b) return null;
  try {
    const celdas = creditos.filter(c => c?.archivo).map(c => ({ archivo: path.join(dir, c.archivo), titulo: c.archivo,
      detalle: String(c.titulo || "").replace(/\.\w+$/, "").slice(0, 70) }));
    return await armarHoja(b, path.join(dir, "hoja.png"), celdas) ? path.join(dir, "hoja.png") : null;
  } catch { return null; }
  finally { await b.close(); }
}

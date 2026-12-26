// variantes: la pieza real con cada cambio aplicado, numeradas en una sola imagen. Para lo chico (un color, un tamaño, un
// espacio, un texto), donde una lámina con sus agentes cuesta media hora y la respuesta es un número.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { cargarPlaywright, lanzar } from "./investigar.mjs";

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ANCHO_HOJA = 2000, AIRE = 24;

// Lo que le falta al pedido, en palabras (vacío = se puede sacar).
export function controlarPedido(p) {
  const f = [];
  if (!p?.pagina) f.push('falta "pagina": la dirección de la app andando, o un .html');
  if (!p?.parte) f.push('falta "parte": el selector de la pieza que cambia');
  const v = Array.isArray(p?.variantes) ? p.variantes : [];
  if (v.length < 2) f.push('"variantes" lleva al menos dos: { "nombre", "css" } (o "html" para cambiar lo de adentro; sin ninguno de los dos, cómo está hoy)');
  v.forEach((x, i) => { if (!String(x?.nombre || "").trim()) f.push(`la variante ${i + 1} no tiene "nombre" (qué cambia, en pocas palabras)`); });
  return f;
}

export async function variantes(p, { base = process.cwd(), salida }) {
  const b = await lanzar(cargarPlaywright());
  try {
    const url = /^https?:/i.test(p.pagina) ? p.pagina : pathToFileURL(path.resolve(base, p.pagina)).href;
    const ctx = await b.newContext({ viewport: { width: p.ancho || 1440, height: p.alto || 900 }, reducedMotion: "reduce", ...(p.sesion ? { storageState: path.resolve(base, p.sesion) } : {}) });
    const pg = await ctx.newPage();
    pg.setDefaultTimeout(15000);
    await pg.goto(url, { timeout: 60000 });
    for (const s of p.antes || []) {
      if (!s.startsWith("tecla:")) { await pg.locator(s).first().click(); continue; }
      // Un atajo del teclado: recién cuando la página ya escucha
      await pg.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await pg.keyboard.press(s.slice(6));
    }
    const parte = pg.locator(p.parte).first();
    await parte.waitFor();
    await pg.evaluate(() => document.fonts.ready);
    await pg.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}" });
    // Con el mouse encima, la pieza saldría con su hover
    await pg.mouse.move(0, 0);
    await pg.waitForTimeout(p.espera ?? 300);
    const hoy = await parte.innerHTML(), fotos = [];
    for (const v of p.variantes) {
      const estilo = v.css ? await pg.addStyleTag({ content: v.css }) : null;
      if (v.html != null) await parte.evaluate((e, h) => { e.innerHTML = h; }, v.html);
      await pg.waitForTimeout(80);
      const png = await parte.screenshot();
      fotos.push({ nombre: v.nombre, png, ancho: png.readUInt32BE(16) });
      if (estilo) await estilo.evaluate(e => e.remove());
      if (v.html != null) await parte.evaluate((e, h) => { e.innerHTML = h; }, hoy);
    }
    const iguales = fotos.flatMap((f, i) => fotos.slice(0, i).flatMap((g, j) => (g.png.equals(f.png) ? [[j + 1, i + 1]] : [])));
    // A tamaño real: achicada no se puede juzgar un tamaño ni un borde fino
    const ancho = Math.max(220, ...fotos.map(f => f.ancho)), columnas = Math.max(1, Math.min(fotos.length, Math.floor((ANCHO_HOJA - AIRE) / (ancho + AIRE))));
    const hoja = await b.newPage({ viewport: { width: columnas * (ancho + AIRE) + AIRE, height: 100 } });
    await hoja.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:${AIRE}px;background:${esc(p.fondo || "#e4e4e0")};font:500 17px/24px system-ui,sans-serif;color:#1c1c1a}
      .g{display:grid;grid-template-columns:repeat(${columnas},${ancho}px);gap:${AIRE}px}figure{margin:0}figcaption{padding-bottom:8px}b{font-size:22px;margin-right:8px}img{display:block}</style><div class="g">${fotos.map((f, i) =>
      `<figure><figcaption><b>${i + 1}</b>${esc(f.nombre)}</figcaption><img src="data:image/png;base64,${f.png.toString("base64")}"></figure>`).join("")}</div>`);
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    await hoja.screenshot({ path: salida, fullPage: true });
    return { cuantas: fotos.length, iguales };
  } finally { await b.close(); }
}

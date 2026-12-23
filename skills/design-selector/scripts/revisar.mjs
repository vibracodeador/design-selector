// Revisión automática de cada opción, la parte que se mide sin mirar: lo que se sale o se corta, el contraste del
// texto (WCAG 1.4.3), las áreas de toque (WCAG 2.5.8 y Apple HIG en celular), las imágenes y las letras que no
// cargan. `foto` la corre en cada opción e imprime lo que encuentra; lo que necesita ojo (jerarquía, relleno, foco)
// va en la lista de pasos/revisar.md.

// Corre dentro de la página de una opción (Playwright la serializa: no puede usar nada de afuera).
export function revisarPagina() {
  const W = document.body.getBoundingClientRect().width;
  const out = [];
  const nombre = el => {
    const t = (el.innerText || el.getAttribute("aria-label") || el.alt || "").trim().replace(/\s+/g, " ");
    const c = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : "";
    return `${el.tagName.toLowerCase()}${c}${t ? ` «${t.length > 28 ? t.slice(0, 27) + "…" : t}»` : ""}`;
  };
  const visible = el => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && +s.opacity > 0;
  };
  const enSvg = el => !!el.closest("svg");
  const corta = s => /hidden|clip|auto|scroll/.test(s.overflowX + s.overflowY);

  // Cualquier color que dé el navegador (rgb, oklch, color-mix…) pasado a [r, g, b, a] con un canvas de 1 punto.
  const cv = document.createElement("canvas"); cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  const rgba = c => {
    if (!c || c === "transparent") return [0, 0, 0, 0];
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = "#000"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const sobre = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const razon = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const hex = c => "#" + c.slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, "0")).join("");
  // El fondo de verdad detrás de un elemento: los colores de él hacia arriba, mezclados. null si hay una imagen o un
  // degradé en el camino, o si el texto se monta sobre una foto (una <img> con position) que está entre él y el
  // primer fondo lleno: ahí el contraste no se puede medir con un número.
  // Lo que se ve de cada una: su caja recortada por los contenedores que esconden lo que sobra.
  const recorte = m => {
    const q = m.getBoundingClientRect(), r = { left: q.left, right: q.right, top: q.top, bottom: q.bottom };
    for (let p = m.parentElement; p && p !== document.body; p = p.parentElement) {
      if (!corta(getComputedStyle(p))) continue;
      const c = p.getBoundingClientRect();
      r.left = Math.max(r.left, c.left); r.right = Math.min(r.right, c.right); r.top = Math.max(r.top, c.top); r.bottom = Math.min(r.bottom, c.bottom);
    }
    return r;
  };
  const medios = [...document.body.querySelectorAll("img,video,canvas,picture,iframe,svg")].filter(m => !m.parentElement?.closest("svg") && visible(m)).map(m => [m, recorte(m)]);
  const fondo = el => {
    const capas = [], r = el.getBoundingClientRect();
    let e = el;
    for (; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== "none") return null;
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) capas.push(c);
      if (c[3] >= 1) break;
    }
    const tapa = medios.some(([m, q]) => !el.contains(m) && (!e || e.contains(m)) && q.left < r.right - 2 && q.right > r.left + 2 && q.top < r.bottom - 2 && q.bottom > r.top + 2);
    return tapa ? null : capas.reverse().reduce((b, c) => sobre(c, b), [255, 255, 255, 1]);
  };

  const todos = [...document.body.querySelectorAll("*")].filter(el => !enSvg(el) && !/^(script|style|link|meta|br|wbr|template)$/i.test(el.tagName));

  // 1. Se sale del ancho de la opción (y ningún contenedor lo recorta a propósito, como un carrusel).
  const salidos = new Set();
  for (const el of todos) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right <= W + 1 && r.left >= -1) continue;
    let recortado = false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (corta(getComputedStyle(p))) { recortado = true; break; }
    if (recortado || salidos.has(el.parentElement)) { salidos.add(el); continue; }
    salidos.add(el);
    out.push({ tipo: "desborde", texto: `${nombre(el)} se sale del ancho (${Math.round(r.left)} a ${Math.round(r.right)} de ${Math.round(W)} px)` });
  }

  // 2. Texto cortado: un renglón que el borde de un contenedor que esconde lo que sobra parte al medio. Lo que queda
  //    entero afuera (la nota siguiente de un carrusel) no cuenta.
  const rango = document.createRange();
  for (const el of todos) {
    const s = getComputedStyle(el);
    if (!corta(s) || /auto|scroll/.test(s.overflowX + s.overflowY) || !visible(el)) continue; // con scroll no se pierde
    if (el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1) continue;
    const caja = el.getBoundingClientRect(), tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let partido = null;
    for (let n = tw.nextNode(), i = 0; n && !partido && i < 200; n = tw.nextNode(), i++) {
      if (!n.textContent.trim()) continue;
      rango.selectNodeContents(n);
      for (const q of rango.getClientRects()) {
        const afuera = q.right > caja.right + 1 || q.left < caja.left - 1 || q.bottom > caja.bottom + 1 || q.top < caja.top - 1;
        const adentro = q.right > caja.left && q.left < caja.right && q.bottom > caja.top && q.top < caja.bottom;
        if (afuera && adentro) { partido = n; break; }
      }
    }
    if (partido) out.push({ tipo: "cortado", texto: `${nombre(el)}: el texto no entra y queda cortado («${partido.textContent.trim().slice(0, 24)}»)${s.textOverflow === "ellipsis" || s.webkitLineClamp !== "none" ? ", con «…»: ¿a propósito?" : ""}` });
  }

  // 3. Contraste del texto: 4,5:1, o 3:1 si es grande (24 px, o 18,66 px en negrita). WCAG 1.4.3.
  const vistos = new Set();
  const sinMedir = [];
  for (const el of todos) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !visible(el)) continue;
    if (el.closest("[aria-hidden=true], :disabled, [aria-disabled=true]")) continue;
    const s = getComputedStyle(el), b = fondo(el);
    if (!b) { sinMedir.push(nombre(el)); continue; }
    const c = sobre(rgba(s.color), b), px = parseFloat(s.fontSize), grande = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    const r = razon(c, b), pide = grande ? 3 : 4.5;
    const clave = hex(c) + hex(b) + grande;
    if (r < pide && !vistos.has(clave)) {
      vistos.add(clave);
      out.push({ tipo: "contraste", texto: `${nombre(el)}: ${hex(c)} sobre ${hex(b)} da ${r.toFixed(1)}:1 (pide ${pide}:1${grande ? ", texto grande" : ""})` });
    }
  }
  if (sinMedir.length) out.push({ tipo: "contraste", aviso: true, texto: `${sinMedir.length} texto(s) sobre una foto o un degradé, el contraste no se mide solo (miralo en la captura): ${sinMedir.slice(0, 3).join(", ")}${sinMedir.length > 3 ? "…" : ""}` });

  // 4. Áreas de toque: 24×24 como mínimo (WCAG 2.5.8), salvo un link dentro de una frase o uno sin vecinos a menos
  //    de 24 px. En una opción de celular (hasta 600 px), además, lo que mide menos de 44 (Apple HIG).
  const toques = todos.filter(el => el.matches("a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=menuitem]") && visible(el) && !el.matches(":disabled"));
  const centro = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const celular = W <= 600;
  const chicos = [];
  for (const el of toques) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (s.display === "inline" && (el.parentElement?.innerText || "").trim().length > (el.innerText || "").trim().length + 10) continue; // en una frase
    if (r.width >= 24 && r.height >= 24) { if (celular && (r.width < 44 || r.height < 44)) chicos.push(el); continue; }
    // Más chico que 24: pasa solo si no tiene otro a menos de 24 px (la excepción de espacio de WCAG).
    const [x, y] = centro(el);
    const vecino = toques.some(o => o !== el && !o.contains(el) && !el.contains(o) && Math.hypot(centro(o)[0] - x, centro(o)[1] - y) < 24);
    if (vecino) out.push({ tipo: "toque", texto: `${nombre(el)} mide ${Math.round(r.width)}×${Math.round(r.height)} px y tiene otro a menos de 24 px: el mínimo es 24×24` });
    else if (celular) chicos.push(el);
  }
  if (chicos.length) out.push({ tipo: "toque", aviso: true, texto: `En celular, ${chicos.length} botón(es) de menos de 44×44 (Apple pide 44): ${chicos.slice(0, 3).map(el => { const r = el.getBoundingClientRect(); return `${nombre(el)} ${Math.round(r.width)}×${Math.round(r.height)}`; }).join(", ")}${chicos.length > 3 ? "…" : ""}` });

  // 4b. Un botón o link que es solo un ícono necesita un nombre (aria-label, title, alt o <title>): si no, un lector
  //     de pantalla no sabe qué hace. WCAG 4.1.2.
  for (const el of toques) {
    if (!el.matches("a[href],button,[role=button],[role=link]") || (el.innerText || "").trim()) continue;
    const ref = el.getAttribute("aria-labelledby");
    const nom = el.getAttribute("aria-label") || el.title || (ref && ref.split(/\s+/).map(id => document.getElementById(id)?.textContent || "").join("")) ||
      [...el.querySelectorAll("img[alt], svg title, [aria-label]")].map(x => x.alt || x.getAttribute("aria-label") || x.textContent).join("");
    if (!nom.trim()) out.push({ tipo: "nombre", texto: `${nombre(el)} es solo un ícono y no tiene nombre: sumale aria-label con lo que hace` });
  }

  // 5. Imágenes que no cargaron.
  for (const img of document.images) if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) out.push({ tipo: "imagen", texto: `no cargó la imagen ${img.getAttribute("src")}` });

  // 6. Letras: las que fallaron, las que se piden y la página no trae (se ven con la de la compu) y las negritas
  //    que el navegador inventa porque falta ese peso.
  const caras = [...document.fonts];
  for (const f of caras) if (f.status === "error") out.push({ tipo: "letra", texto: `no cargó la letra ${f.family.replace(/"/g, "")} ${f.weight}` });
  const DEL_SISTEMA = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|-apple-system|blinkmacsystemfont|segoe ui|roboto|helvetica( neue)?|arial|georgia|times( new roman)?|courier( new)?|verdana|tahoma|menlo|consolas|sf pro.*|inherit|initial)$/i;
  const pesos = new Map();
  for (const f of caras) if (f.status === "loaded") {
    const k = f.family.replace(/["']/g, "").toLowerCase(), [a, b = a] = String(f.weight).split(/\s+/).map(Number);
    if (!pesos.has(k)) pesos.set(k, []);
    pesos.get(k).push([a || 400, b || a || 400]);
  }
  const avisadas = new Set();
  for (const el of todos) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !visible(el)) continue;
    const s = getComputedStyle(el), fam = s.fontFamily.split(",")[0].trim().replace(/["']/g, ""), k = fam.toLowerCase();
    if (DEL_SISTEMA.test(fam) || avisadas.has(k + s.fontWeight)) continue;
    const r = pesos.get(k), w = +s.fontWeight;
    if (!r && !caras.some(f => f.family.replace(/["']/g, "").toLowerCase() === k)) { avisadas.add(k + s.fontWeight); out.push({ tipo: "letra", texto: `se pide la letra ${fam} y la página no la trae: se ve con otra (${nombre(el)})` }); }
    else if (r && !r.some(([a, b]) => w >= a - 100 && w <= b + 100) && w > Math.max(...r.map(x => x[1]))) { avisadas.add(k + s.fontWeight); out.push({ tipo: "letra", aviso: true, texto: `${fam} se usa en ${w} y solo está cargada en ${r.map(([a, b]) => a === b ? a : a + "–" + b).join(", ")}: el navegador inventa la negrita (${nombre(el)})` }); }
  }
  return out;
}

// Corre dentro de la página de una opción: de los selectores de "marca" (null = renglón sin marca), cuáles no señalan
// nada que se vea en la muestra quieta.
export function marcasSinElemento(marcas) {
  const W = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  const aLaVista = e => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.right + scrollX > 0 && r.bottom + scrollY > 0 && r.left + scrollX < W &&
      e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  };
  return marcas.flatMap((sel, i) => {
    if (!sel) return [];
    let els;
    try { els = [...document.querySelectorAll(sel)]; } catch { return [{ i, motivo: "no es un selector CSS válido" }]; }
    if (!els.length) return [{ i, motivo: "no encuentra ningún elemento en la muestra" }];
    return els.some(aLaVista) ? [] : [{ i, motivo: "solo encuentra elementos que no se ven en la muestra quieta" }];
  });
}

// Corre la revisión en cada documento y la arma en texto. `docs`: [{ id, frame }].
export async function revisar(docs) {
  const res = [];
  for (const { id, frame } of docs) {
    const p = await frame.evaluate(revisarPagina).catch(e => [{ tipo: "error", texto: "no se pudo revisar: " + String(e.message || e).split("\n")[0] }]);
    if (p.length) res.push({ id, problemas: p });
  }
  return res;
}

// Los ids de opción como los diría una persona: «Y1–Y5» si son una tanda seguida de la misma letra (3 o más), si no
// «Y1, Y2, Y4».
function listaDeIds(ids) {
  const num = id => id.match(/^(\D*)(\d+)$/);
  const sal = [];
  for (let i = 0; i < ids.length;) {
    const m = num(ids[i]);
    let j = i;
    while (m && j + 1 < ids.length) {
      const n = num(ids[j + 1]);
      if (!n || n[1] !== m[1] || +n[2] !== +num(ids[j])[2] + 1) break;
      j++;
    }
    if (j - i >= 2) { sal.push(`${ids[i]}–${ids[j]}`); i = j + 1; }
    else { sal.push(ids[i]); i++; }
  }
  return sal.join(", ");
}

// Un problema que sale igual (mismo texto) en varias opciones se imprime una vez con la lista de opciones; lo propio
// de cada una, aparte. Primero los problemas y después los avisos, y como mucho `tope` renglones («… y N más»).
export function textoRevision(res, tope = 8) {
  if (!res.length) return "Revisión automática: nada que arreglar (desbordes, texto cortado, contraste, áreas de toque, botones sin nombre, imágenes, letras).";
  const grupos = new Map();
  for (const { id, problemas } of res) for (const p of problemas) {
    const k = (p.aviso ? "1" : "0") + p.texto;
    if (!grupos.has(k)) grupos.set(k, { aviso: !!p.aviso, texto: p.texto, ids: [] });
    const g = grupos.get(k);
    if (!g.ids.includes(id)) g.ids.push(id);
  }
  const todos = [...grupos.values()].sort((a, b) => a.aviso - b.aviso || b.ids.length - a.ids.length);
  const malos = todos.filter(g => !g.aviso).length;
  const lineas = [`Revisión automática (arreglar antes de mostrar; un «aviso» es para mirarlo en la captura): ${malos} problema(s)${todos.length > malos ? `, ${todos.length - malos} aviso(s)` : ""}`];
  for (const g of todos.slice(0, tope)) lineas.push(`  - ${listaDeIds(g.ids)}: ${g.aviso ? "aviso: " : ""}${g.texto}`);
  if (todos.length > tope) lineas.push(`  - … y ${todos.length - tope} más`);
  return lineas.join("\n");
}

// Guardia de `abrir`: no se muestra una lámina sin investigar. Sin dependencias, para poder probarla sola.
//
// Cada opción lleva "fuente" con el origen de cada parte: los links de los diseños reales de los que sale (https://…),
// «usuario: <qué trajo>» y «proyecto: <qué pieza del producto actual usa>». Una opción armada solo con lo del usuario y
// lo del proyecto no inventa nada y no necesita referencia externa; lo que viene de afuera sí. Cada referencia dice en
// "toma" qué se copió de ahí (lo que distingue a la opción, no un detalle suelto). Nada inventado: «propia» ya no va. Cada opción sale de al menos un diseño real capturado, de tipo "producto" (una
// página o app conocida, en uso) o "diseñador" (la pieza de un diseñador o estudio con nombre, con su "autor"). Los
// sistemas de diseño, las librerías y las guías ("sistema", "guia") sostienen el comportamiento, pero no son de dónde
// sale una opción.
// "estandar": true es opcional: solo cuando un estándar publicado lo fija (WAI-ARIA, Material, Apple HIG…), y entonces
// su fuente nombra al menos dos sitios distintos. Que varias páginas coincidan no lo vuelve estándar: eso es «Con
// referencias». Una lámina de confirmación (una sola opción con lo que el usuario ya eligió) lleva
// "confirmacion": true y no se controla. La propuesta del modo directo ("directo": true) también es una sola opción,
// pero se controla igual que las demás: sale de diseños reales capturados, con fuente y fundamentos.

export const MAX_ROTULO = 70, MAX_CAMBIO = 90, MAX_CAMBIOS = 6, MAX_PREGUNTA = 220;
// Lo mínimo de investigación: referencias capturadas que muestran el patrón y, de ellas, al menos MIN_REALES diseños
// reales (producto o diseñador). Si no alcanzan para todas las opciones, van menos opciones: nunca se inventa.
export const MIN_CAPTURADAS = 2, MIN_REALES = 3, MAX_MUESTRA = 140, MIN_TOMA = 8, MAX_TOMA = 60;
export const TIPOS = ["producto", "diseñador", "sistema", "guia"], TIPOS_REALES = ["producto", "diseñador"];
const tipoDe = r => String(r?.tipo || "").trim().toLowerCase().replace("disenador", "diseñador").replace("guía", "guia");
export const esReal = r => TIPOS_REALES.includes(tipoDe(r));

export const links = s => String(s || "").match(/https?:\/\/[^\s,;)]+/g) || [];
export const sitio = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
export const esPropia = o => /^propia:/i.test(String(o.fuente || "").trim());
export const esDelUsuario = o => /\busuario:/i.test(String(o.fuente || ""));
export const deAfuera = ops => ops.filter(o => !esDelUsuario(o) && !esDelProyecto(o)).length;
export const esDelProyecto = o => /\bproyecto:/i.test(String(o.fuente || ""));

// Todos los links que la lámina cita: los de cada fuente y los de cada fundamento.
export const enlacesDe = l => [...new Set((l.opciones || []).flatMap(o => [...links(o.fuente), ...(o.fundamentos || []).flatMap(f => links(f?.url))]))];

// l: la lámina. capturadas: cuántas referencias tienen al menos una captura en referencias/.
// enlaces: { url: { estado: "ok" | "muerto" | "dudoso", detalle } } de comprobarEnlaces (los que no están, no se juzgan).
// Un renglón de "cambios" es un texto o { "texto": "…", "marca": "<selector CSS>" }; "marca" dice qué parte de la muestra
// se resalta al pasar el mouse por el renglón. Todo lo demás (largos, elección) trabaja con el texto.
export const textoDeCambio = c => String(c && typeof c === "object" ? c.texto ?? "" : c ?? "");
export const marcaDeCambio = c => (c && typeof c === "object" && typeof c.marca === "string" && c.marca.trim() ? c.marca.trim() : null);

// Cada renglón de "cambios" tiene que poder señalarse en la muestra: sin "marca" no se sabe a qué parte se refiere.
// Sirve con la lámina ya leída (cambios como texto y "marcas" aparte) o como está en lamina.json. Vale también para
// confirmaciones y propuestas. Que el selector encuentre algo a la vista se comprueba con la página abierta (revisar.mjs).
export const renglon = (id, i, c) => `${id}, renglón ${i + 1} («${c.length > 40 ? c.slice(0, 39) + "…" : c}»)`;
export function controlarMarcas(l) {
  const faltan = [];
  for (const o of l.opciones || []) (Array.isArray(o.cambios) ? o.cambios : []).forEach((c, i) => {
    if (!(o.marcas?.[i] || marcaDeCambio(c))) faltan.push(`${renglon(o.id, i, textoDeCambio(c).trim())}: no tiene "marca" (un selector CSS de la parte de la muestra que cambia: { "texto": "…", "marca": ".clase" }; si no se ve, como una duración, el del elemento que se mueve)`);
  });
  return faltan;
}

// Revisión de diseño por agente (pasos/revisar.md): `abrir` no muestra una lámina sin ella. La deja un revisor aparte
// en revision.md, con una sección por opción («## A1», «## A2»…) «## Distintas» (si las opciones son distintas entre sí y ninguna genérica o inventada) y al final «## Aplicado»: lo que se arregló y lo que
// quedó, con su razón. texto: el contenido de revision.md (null si no está). Devuelve lo que falta (vacío = está).
export const ARCHIVO_REVISION = "revision.md";
export function controlarRevision(l, texto) {
  if (texto == null) return [`falta ${ARCHIVO_REVISION}: la revisión de diseño por agente (pasos/revisar.md) antes de mostrar`];
  const seccion = id => new RegExp(`^#{2,3}\\s*${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "m").test(texto);
  const faltan = (l.opciones || []).map(o => o.id).filter(id => !seccion(id));
  const r = [];
  if (faltan.length) r.push(`${ARCHIVO_REVISION} no revisa ${faltan.join(", ")} (una sección «## ${faltan[0]}» por opción)`);
  if ((l.referencias || []).length && !l.confirmacion && !/^#{2,3}\s*Referencias\b/im.test(texto)) r.push(`${ARCHIVO_REVISION} no dice si cada captura muestra lo que su referencia dice (sección «## Referencias»)`);
  // Varias opciones: el revisor dice si de verdad son distintas entre sí y ninguna genérica o inventada.
  if ((l.opciones || []).length > 1 && !l.confirmacion && !/^#{2,3}\s*Distintas\b/im.test(texto)) r.push(`${ARCHIVO_REVISION} no dice si las opciones son distintas entre sí y ninguna genérica o inventada (sección «## Distintas»)`);
  if (!/^#{2,3}\s*Aplicado\b/im.test(texto)) r.push(`${ARCHIVO_REVISION} no dice qué se aplicó (sección «## Aplicado»: lo arreglado y lo que quedó, con su razón)`);
  return r;
}

// Dos links de la misma página: sin www, sin # ni barra final, y uno puede ser el principio del otro.
const pelado = u => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/#.*$/, "").replace(/[/.]+$/, "");
export const mismaPagina = (a, b) => { const x = pelado(a), y = pelado(b); return !!x && !!y && (x === y || x.startsWith(y) || y.startsWith(x)); };

// De dónde sale cada opción, a la vista: cada link de una "fuente" tiene su referencia, cada referencia tiene su captura y
// dice en "muestra" qué se ve en ella, y alguna opción la usa. Lo que la página no deja capturar lleva "sinCaptura": "<motivo>"
// y así se muestra. refs: lo de capturasDe (cada referencia con sus `capturas` y `video`).
export function controlarReferencias(l, refs = []) {
  if (l.confirmacion) return [];
  const faltan = [], declaradas = l.referencias || [], ops = l.opciones || [];
  declaradas.forEach((r, i) => {
    const n = r.nombre || r.url, c = refs[i] || {}, hay = !!(c.capturas?.length || c.video), motivo = String(r.sinCaptura || "").trim();
    const muestra = String(r.muestra || "").trim(), toma = String(r.toma || "").trim();
    if (!hay && motivo.length < 8) faltan.push(`la referencia «${n}» no tiene captura: corré investigar, cambiala por otra o poné "sinCaptura": "<por qué no se pudo>"`);
    if (hay && muestra.length < 12) faltan.push(`la referencia «${n}» no dice qué muestra: mirá su captura y poné "muestra": "<lo que se ve ahí del patrón>"; si no se ve, no es referencia`);
    if (muestra.length > MAX_MUESTRA) faltan.push(`la "muestra" de «${n}» tiene ${muestra.length} letras; hasta ${MAX_MUESTRA}`);
    if (toma.length < MIN_TOMA) faltan.push(`la referencia «${n}» no dice qué se toma de ahí: "toma": "<lo que se copió, hasta ${MAX_TOMA} letras>" (lo que distingue a la opción; si solo coincide un detalle suelto, no se cita: la fuente pasa a «usuario:» o «proyecto:»)`);
    if (toma.length > MAX_TOMA) faltan.push(`la "toma" de «${n}» tiene ${toma.length} letras; hasta ${MAX_TOMA}`);
    if (!ops.some(o => links(o.fuente).some(u => mismaPagina(u, r.url)))) faltan.push(`la referencia «${n}» no la usa ninguna opción: nombrá su link en la "fuente" de la que sale de ahí, o sacala`);
    if (!TIPOS.includes(tipoDe(r))) faltan.push(`la referencia «${n}» no dice qué es: "tipo": "producto" (página o app conocida, en uso), "diseñador" (pieza de un diseñador o estudio, con "autor"), "sistema" (sistema de diseño o librería) o "guia" (estándar, guía o estudio)`);
    if (tipoDe(r) === "diseñador" && String(r.autor || "").trim().length < 2) faltan.push(`la referencia «${n}» es de un diseñador y no dice quién: "autor": "<nombre o estudio>"`);
  });
  for (const o of ops) for (const u of links(o.fuente))
    if (!declaradas.some(r => mismaPagina(u, r.url))) faltan.push(`${o.id}: su "fuente" cita ${u} y no hay captura: agregalo a "referencias" y corré investigar, o sacalo de la "fuente"`);
  // De dónde sale cada opción: un diseño real capturado (producto o diseñador). Una librería o una guía no alcanza.
  const capturada = i => !!(refs[i]?.capturas?.length || refs[i]?.video);
  const reales = declaradas.map((r, i) => ({ r, i })).filter(({ r, i }) => esReal(r) && capturada(i));
  for (const o of ops) {
    if (esDelUsuario(o) || esDelProyecto(o)) continue;
    if (!links(o.fuente).some(u => reales.some(({ r }) => mismaPagina(u, r.url))))
      faltan.push(`${o.id}: no sale de ningún diseño real: su "fuente" tiene que citar al menos una referencia capturada de "tipo": "producto" o "diseñador" (sistemas, librerías y guías no cuentan). Si no hay, la opción no va`);
  }
  const sitiosReales = new Set(reales.map(({ r }) => sitio(r.url) + "|" + String(r.autor || "")));
  // El mínimo vale solo para lo que sale de afuera: sin opciones que citen un diseño real no se exige ninguno, y con pocas
  // opciones de afuera no se piden más diseños que opciones (sería relleno).
  const minReales = Math.min(MIN_REALES, deAfuera(ops));
  if (sitiosReales.size < minReales) faltan.push(`hay ${sitiosReales.size} diseño(s) real(es) capturado(s) distintos; hacen falta al menos ${minReales} de "tipo": "producto" o "diseñador" (fuentes.md: galerías de diseñadores y productos conocidos)`);
  return [...new Set(faltan)];
}

export function controlarFuentes(l, { capturadas = 0, enlaces = {} } = {}) {
  if (l.confirmacion) return [];
  const faltan = [], ops = l.opciones || [], n = ops.length;
  if (l.directo ? n !== 1 : n < 2) faltan.push(l.directo ? "la propuesta del modo directo es una sola opción" : "una lámina compara: hacen falta al menos dos opciones (o \"confirmacion\": true)");
  const minCapt = Math.min(MIN_CAPTURADAS, deAfuera(ops));
  if (capturadas < minCapt) faltan.push(`hay ${capturadas} referencia(s) capturada(s); hacen falta al menos ${minCapt} que muestren el patrón: anotalas en "referencias" y corré investigar`);
  for (const o of ops.filter(esPropia)) faltan.push(`${o.id}: «propia» ya no va: cada opción sale de un diseño real (una página o app conocida, o la pieza de un diseñador) y su "fuente" lo cita con el link. Si no hay uno, la opción no va`);
  for (const o of ops.filter(x => x.estandar)) {
    const sitios = new Set(links(o.fuente).map(sitio));
    if (sitios.size < 2) faltan.push(`${o.id}: "estandar" va solo con un estándar publicado (WAI-ARIA, Material, HIG…) y otro sitio que lo use; su "fuente" nombra ${sitios.size} sitio(s). Si no hay estándar de verdad, sacale "estandar"`);
  }
  for (const o of ops) {
    const f = String(o.fuente || "").trim();
    if (!esPropia(o) && !links(f).length && !/\b(usuario|proyecto):\s*\S.{10,}/i.test(f)) faltan.push(`${o.id}: falta "fuente": el link del diseño real del que sale, «usuario: <qué trajo>» o «proyecto: <qué pieza del producto actual usa>» (si mezcla orígenes, cada parte dice el suyo)`);
    const r = String(o.rotulo || "").trim();
    if (!r || /^(Qué cambia y dónde|Qué la distingue)/.test(r)) faltan.push(`${o.id}: falta el "rotulo" (qué la distingue de las otras, en pocas palabras)`);
    else if (r.length > MAX_ROTULO) faltan.push(`${o.id}: el "rotulo" tiene ${r.length} letras; hasta ${MAX_ROTULO} (el detalle va en "cambios")`);
    const c = Array.isArray(o.cambios) ? o.cambios.map(x => textoDeCambio(x).trim()).filter(Boolean) : [];
    if (!c.length || c.length > MAX_CAMBIOS || c.some(x => /^…$|^Qué trae|^Una parte, en palabras/.test(x))) faltan.push(`${o.id}: "cambios" lleva los renglones útiles con lo que trae esta opción que las otras no (lo normal 3, hasta ${MAX_CAMBIOS}; ninguno para completar); cada uno se puede elegir suelto`);
    for (const x of c) if (x.length > MAX_CAMBIO) faltan.push(`${o.id}: el cambio «${x.slice(0, 40)}…» tiene ${x.length} letras; hasta ${MAX_CAMBIO}`);
    const fu = Array.isArray(o.fundamentos) ? o.fundamentos.filter(f => f && String(f.nombre || "").trim() && String(f.texto || "").trim() && links(f.url).length) : [];
    if (!fu.length) faltan.push(`${o.id}: falta "fundamentos": al menos un principio de diseño probado que la sostenga, con su link leído ({ "nombre", "texto", "url" })`);
    for (const u of [...links(o.fuente), ...(o.fundamentos || []).flatMap(x => links(x?.url))])
      if (enlaces[u]?.estado === "muerto") faltan.push(`${o.id}: el link ${u} no existe (${enlaces[u].detalle}): cambialo por uno que cargue`);
  }
  const rec = ops.filter(o => o.recomendada).length;
  if (!l.directo && rec !== 1) faltan.push(`una opción (y una sola) lleva "recomendada": true, la que Claude elegiría; puede ser la estándar (hay ${rec})`);
  if (String(l.pregunta || "").length > MAX_PREGUNTA) faltan.push(`la "pregunta" tiene ${String(l.pregunta).length} letras; hasta ${MAX_PREGUNTA} (qué se decide y la pregunta; el resto va en cada opción)`);
  return [...new Set(faltan)];
}

// Qué dice una respuesta (o un error) de un link: "ok", "muerto" (no existe) o "dudoso" (no se pudo comprobar:
// bloqueo de bots, login, servidor caído). Lo dudoso no frena: se le avisa al usuario.
export function juzgar(status, error) {
  if (error) {
    const code = error?.cause?.code || error?.code || "";
    if (/ENOTFOUND|EAI_AGAIN|ERR_INVALID_URL|ECONNREFUSED/.test(code) || error instanceof TypeError && /invalid url/i.test(error.message)) return { estado: "muerto", detalle: code || "dirección inválida" };
    return { estado: "dudoso", detalle: error.name === "TimeoutError" ? "no respondió a tiempo" : (code || String(error.message || error)).slice(0, 80) };
  }
  if (status === 404 || status === 410) return { estado: "muerto", detalle: `respondió ${status}` };
  if (status >= 400) return { estado: "dudoso", detalle: `respondió ${status}: puede ser un bloqueo` };
  return { estado: "ok", detalle: String(status) };
}

// Comprueba los links que no estén ya en `cache` (o que estén ahí hace más de `vence` ms). Devuelve la cache al día.
export async function comprobarEnlaces(urls, { cache = {}, buscar = fetch, vence = 7 * 864e5, ua, tope = 10000 } = {}) {
  const ahora = Date.now(), out = { ...cache };
  const pendientes = urls.filter(u => !out[u] || ahora - (out[u].hora || 0) > vence);
  await Promise.all(pendientes.map(async u => {
    let r;
    try {
      const res = await buscar(u, { redirect: "follow", signal: AbortSignal.timeout(tope), headers: ua ? { "user-agent": ua } : {} });
      try { await res.body?.cancel(); } catch {}
      r = juzgar(res.status);
    } catch (e) { r = juzgar(0, e); }
    out[u] = { ...r, hora: ahora };
  }));
  return out;
}

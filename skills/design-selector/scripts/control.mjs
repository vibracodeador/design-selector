// Guardia de `abrir`: no se muestra una lámina sin investigar. Sin dependencias, para poder probarla sola.
//
// Cada opción lleva "fuente": los links leídos (https://…), «propia: <razón>» o «usuario: <qué trajo>».
// "estandar": true es opcional: solo cuando un estándar publicado lo fija (WAI-ARIA, Material, Apple HIG…), y entonces
// su fuente nombra al menos dos sitios distintos. Que varias páginas coincidan no lo vuelve estándar: eso es «Con
// referencias». Una lámina de confirmación (una sola opción con lo que el usuario ya eligió) lleva
// "confirmacion": true y no se controla.

export const MAX_ROTULO = 70, MAX_CAMBIO = 90, MAX_PREGUNTA = 220;
// Lo mínimo de investigación: referencias capturadas que muestran el patrón, pocas opciones propias y la mayoría con
// links leídos. Si para llegar a eso hay que inventar, van menos opciones.
export const MIN_CAPTURADAS = 2, MAX_PROPIAS = 2, MAX_MUESTRA = 140;

export const links = s => String(s || "").match(/https?:\/\/[^\s,;)]+/g) || [];
export const sitio = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
export const esPropia = o => /^propia:/i.test(String(o.fuente || "").trim());
export const esDelUsuario = o => /^usuario:/i.test(String(o.fuente || "").trim());
export const conReferencias = o => !esPropia(o) && links(o.fuente).length > 0;

// Todos los links que la lámina cita: los de cada fuente y los de cada fundamento.
export const enlacesDe = l => [...new Set((l.opciones || []).flatMap(o => [...links(o.fuente), ...(o.fundamentos || []).flatMap(f => links(f?.url))]))];

// l: la lámina. capturadas: cuántas referencias tienen al menos una captura en referencias/.
// enlaces: { url: { estado: "ok" | "muerto" | "dudoso", detalle } } de comprobarEnlaces (los que no están, no se juzgan).
// Un renglón de "cambios" es un texto o { "texto": "…", "marca": "<selector CSS>" }; "marca" dice qué parte de la muestra
// se resalta al pasar el mouse por el renglón. Todo lo demás (largos, elección) trabaja con el texto.
export const textoDeCambio = c => String(c && typeof c === "object" ? c.texto ?? "" : c ?? "");
export const marcaDeCambio = c => (c && typeof c === "object" && typeof c.marca === "string" && c.marca.trim() ? c.marca.trim() : null);

// Revisión de diseño por agente (pasos/revisar.md): `abrir` no muestra una lámina sin ella. La deja un revisor aparte
// en revision.md, con una sección por opción («## A1», «## A2»…) y al final «## Aplicado»: lo que se arregló y lo que
// quedó, con su razón. texto: el contenido de revision.md (null si no está). Devuelve lo que falta (vacío = está).
export const ARCHIVO_REVISION = "revision.md";
export function controlarRevision(l, texto) {
  if (texto == null) return [`falta ${ARCHIVO_REVISION}: la revisión de diseño por agente (pasos/revisar.md) antes de mostrar`];
  const seccion = id => new RegExp(`^#{2,3}\\s*${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "m").test(texto);
  const faltan = (l.opciones || []).map(o => o.id).filter(id => !seccion(id));
  const r = [];
  if (faltan.length) r.push(`${ARCHIVO_REVISION} no revisa ${faltan.join(", ")} (una sección «## ${faltan[0]}» por opción)`);
  if ((l.referencias || []).length && !l.confirmacion && !/^#{2,3}\s*Referencias\b/im.test(texto)) r.push(`${ARCHIVO_REVISION} no dice si cada captura muestra lo que su referencia dice (sección «## Referencias»)`);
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
    const muestra = String(r.muestra || "").trim();
    if (!hay && motivo.length < 8) faltan.push(`la referencia «${n}» no tiene captura: corré investigar, cambiala por otra o poné "sinCaptura": "<por qué no se pudo>"`);
    if (hay && muestra.length < 12) faltan.push(`la referencia «${n}» no dice qué muestra: mirá su captura y poné "muestra": "<lo que se ve ahí del patrón>"; si no se ve, no es referencia`);
    if (muestra.length > MAX_MUESTRA) faltan.push(`la "muestra" de «${n}» tiene ${muestra.length} letras; hasta ${MAX_MUESTRA}`);
    if (!ops.some(o => links(o.fuente).some(u => mismaPagina(u, r.url)))) faltan.push(`la referencia «${n}» no la usa ninguna opción: nombrá su link en la "fuente" de la que sale de ahí, o sacala`);
  });
  for (const o of ops) for (const u of links(o.fuente))
    if (!declaradas.some(r => mismaPagina(u, r.url))) faltan.push(`${o.id}: su "fuente" cita ${u} y no hay captura: agregalo a "referencias" y corré investigar, o sacalo de la "fuente"`);
  return [...new Set(faltan)];
}

export function controlarFuentes(l, { capturadas = 0, enlaces = {} } = {}) {
  if (l.confirmacion) return [];
  const faltan = [], ops = l.opciones || [], n = ops.length;
  if (n < 2) faltan.push("una lámina compara: hacen falta al menos dos opciones (o \"confirmacion\": true)");
  if (capturadas < MIN_CAPTURADAS) faltan.push(`hay ${capturadas} referencia(s) capturada(s); hacen falta al menos ${MIN_CAPTURADAS} que muestren el patrón: anotalas en "referencias" y corré investigar`);
  const propias = ops.filter(esPropia).length;
  if (propias > MAX_PROPIAS) faltan.push(`hay ${propias} opciones «propia»; van como mucho ${MAX_PROPIAS}: las demás salen de lo investigado (o van menos opciones)`);
  const conRef = ops.filter(o => conReferencias(o) || o.estandar).length, minRef = Math.ceil(n / 2);
  if (n >= 2 && conRef < minRef) faltan.push(`solo ${conRef} de ${n} opciones tienen links leídos en su "fuente"; hacen falta al menos ${minRef}`);
  for (const o of ops.filter(x => x.estandar)) {
    const sitios = new Set(links(o.fuente).map(sitio));
    if (sitios.size < 2) faltan.push(`${o.id}: "estandar" va solo con un estándar publicado (WAI-ARIA, Material, HIG…) y otro sitio que lo use; su "fuente" nombra ${sitios.size} sitio(s). Si no hay estándar de verdad, sacale "estandar"`);
  }
  for (const o of ops) {
    const f = String(o.fuente || "").trim();
    if (!links(f).length && !/^(propia|usuario):\s*\S.{10,}/i.test(f)) faltan.push(`${o.id}: falta "fuente" con el link leído (o «propia: <razón>», «usuario: <qué trajo>»)`);
    const r = String(o.rotulo || "").trim();
    if (!r || /^(Qué cambia y dónde|Qué la distingue)/.test(r)) faltan.push(`${o.id}: falta el "rotulo" (qué la distingue de las otras, en pocas palabras)`);
    else if (r.length > MAX_ROTULO) faltan.push(`${o.id}: el "rotulo" tiene ${r.length} letras; hasta ${MAX_ROTULO} (el detalle va en "cambios")`);
    const c = Array.isArray(o.cambios) ? o.cambios.map(x => textoDeCambio(x).trim()).filter(Boolean) : [];
    if (c.length < 2 || c.length > 6 || c.some(x => /^…$|^Qué trae/.test(x))) faltan.push(`${o.id}: "cambios" lleva de 2 a 6 renglones con lo que trae esta opción que las otras no (cada uno se puede elegir suelto)`);
    for (const x of c) if (x.length > MAX_CAMBIO) faltan.push(`${o.id}: el cambio «${x.slice(0, 40)}…» tiene ${x.length} letras; hasta ${MAX_CAMBIO}`);
    const fu = Array.isArray(o.fundamentos) ? o.fundamentos.filter(f => f && String(f.nombre || "").trim() && String(f.texto || "").trim() && links(f.url).length) : [];
    if (!fu.length) faltan.push(`${o.id}: falta "fundamentos": al menos un principio de diseño probado que la sostenga, con su link leído ({ "nombre", "texto", "url" })`);
    for (const u of [...links(o.fuente), ...(o.fundamentos || []).flatMap(x => links(x?.url))])
      if (enlaces[u]?.estado === "muerto") faltan.push(`${o.id}: el link ${u} no existe (${enlaces[u].detalle}): cambialo por uno que cargue`);
  }
  const rec = ops.filter(o => o.recomendada).length;
  if (rec !== 1) faltan.push(`una opción (y una sola) lleva "recomendada": true, la que Claude elegiría; puede ser la estándar (hay ${rec})`);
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

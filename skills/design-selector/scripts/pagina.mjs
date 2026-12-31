// Las páginas que sirve el servidor: la de elegir (con su propio estilo, que no depende de los tokens del proyecto),
// cada opción suelta y el índice de láminas.
import fs from "node:fs";
import path from "node:path";
import { CONF, FONDO, esc, dirDe, listar, capturasDe, listarSesiones, eleccionEnSesion } from "./config.mjs";
import { textosDe } from "./textos.mjs";
import { vistaDe, recorteDe } from "./pares.mjs";

// Los avisos de «esto cambió» van por una conexión que queda abierta, y el navegador deja 6 por servidor entre TODAS las
// pestañas: con 6 láminas o sesiones abiertas, elegir quedaba trabado sin decir nada. Por eso solo escucha la pestaña que
// se ve: al esconderla suelta la conexión y al volver compara la versión, por si algo cambió mientras tanto.
// Escondida avisa igual cada 5 minutos que sigue abierta (/api/vivo): el servidor se apaga solo si nadie lo usa.
const ESCUCHAR = `
function escuchar(nombre, alCambiar) {
  let es = null, visto = null, fin = false;
  const cortar = () => { es?.close(); es = null; };
  const abrir = () => {
    if (es || fin) return;
    es = new EventSource("/api/cambios/" + encodeURIComponent(nombre));
    es.onmessage = alCambiar;
    es.addEventListener("ahora", ev => { visto = ev.data; });
    es.addEventListener("version", ev => {
      const cambio = visto !== null && visto !== ev.data; visto = ev.data;
      if (document.hidden) cortar();
      if (cambio) alCambiar({ data: "cambio" });
    });
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) cortar(); else abrir(); });
  abrir();
  setInterval(() => { fetch("/api/vivo").catch(() => {}); }, 300000);
  return { close() { fin = true; cortar(); } };
}`;

export function docOpcion(l, o) {
  const d = dirDe(l.nombre);
  const cuerpo = fs.readFileSync(path.join(d, o.archivo), "utf8");
  // <id>.tokens.css: los tokens propios de esa opción (en la lámina de estética, cada opción es un estilo entero).
  // Van después de sistema.css, para pisar sus variables, y antes de estilo.css, que las usa.
  const css = f => fs.existsSync(path.join(d, f)) ? `<link rel="stylesheet" href="/l/${encodeURIComponent(l.nombre)}/a/${encodeURIComponent(f)}">` : "";
  const estilo = css(`${o.id}.tokens.css`) + css("estilo.css");
  return `<!doctype html><html lang="${esc(l.idioma || CONF.idioma || "es")}"><head><meta charset="utf-8"><title>${esc(o.id)} · ${esc(l.titulo)}</title>
<link rel="stylesheet" href="/sistema.css">${estilo}<base href="/l/${encodeURIComponent(l.nombre)}/a/">
<style>body{width:${o.ancho}px}</style></head>
<body class="lamina-opcion" data-opcion="${esc(o.id)}">${cuerpo}</body></html>`;
}

// La página de elegir tiene su propio estilo: no depende de los tokens del proyecto.
// La opción se ve entera, a su ancho. A la derecha, siempre, el panel con todo lo que sirve para decidir: la pregunta,
// lo que trae la opción (cada cambio con su casilla, para elegir partes de varias), sus fundamentos, de dónde sale,
// las demás opciones y, fijos al pie, los botones. Abajo, siempre, la barra para pasar de una a otra con un campo
// para escribir cambios. Comparar pone todas en una pantalla, cada una con sus cambios al lado para marcarlos ahí.
// Pantalla completa (botón arriba a la izquierda o F) esconde todo; Escape lo vuelve.
const SHELL_CSS = `
:root{color-scheme:light;--f:#e8e7e3;--s:#fff;--t:#1c1c1a;--t2:#4f4f4a;--t3:#5f5f59;--l:#d6d5cf;--l2:#ecebe6;--a:#3346c4;--sa:#fff;--ac:#e9ecfb;--at:#28379e;--ok:#1c6e43;--okc:#e1f2e8;--mi:#7a4b00;--mic:#fbeed6;--sombra:0 8px 28px rgb(0 0 0/.16),0 0 0 1px rgb(0 0 0/.06);--sale:cubic-bezier(.2,.8,.2,1);--panel:420px;--lc:#838380;--fondo:${FONDO}}
*,*::before,*::after{box-sizing:border-box}
html{overflow-x:clip}
body{margin:0;background:var(--f);color:var(--t);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh;-webkit-font-smoothing:antialiased;overflow-x:clip;accent-color:var(--a)}
button,input{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--a);outline-offset:2px}
h1,h2,h3,p,ul,dl,dd{margin:0}ul{padding:0;list-style:none}
.meta{font-size:13px;line-height:1.4}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* Zona donde se ven los diseños: se agranda y se achica sin tocar el panel, y se desplaza en las dos direcciones.
   En pantalla ancha es una caja fija a la izquierda del panel (con sus propias barras); en celular, la página baja
   como siempre y solo de costado se mueve la zona. Con la foto, todo corre libre como antes. */
:root{--pie:72px}
body.pc{--pie:0px}
#zona{position:relative;overflow-x:auto;overflow-y:hidden;overscroll-behavior:contain;touch-action:pan-x pan-y;outline:none}
@media (min-width:900px){body:not(.foto) #zona{position:fixed;left:0;top:0;right:var(--panel);bottom:var(--pie);overflow:auto;scrollbar-gutter:stable}}
body.foto #zona{overflow:visible}
body.mueve{cursor:grab;user-select:none}
body.mueve.agarrado{cursor:grabbing}
body.mueve .carta iframe,body.agarrado .carta iframe{pointer-events:none}
.zoom{position:fixed;top:10px;right:calc(var(--panel) + 28px);z-index:20;display:flex;align-items:center;gap:2px;padding:2px;background:var(--s);border-radius:11px;box-shadow:var(--sombra)}
.zoom .pct{width:auto;min-width:56px;padding:0 6px;font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--t2)}
.zoom .ib[disabled]{opacity:.35;cursor:default}
body.foto .zoom{display:none}
/* Escena: cada opción es una carta con su iframe a tamaño real; se mueve y se achica con transform */
#escena{position:relative;width:100%;min-width:100%}
.carta{position:absolute;left:0;top:0;transform-origin:0 0;border-radius:10px;overflow:hidden;background:var(--fondo);box-shadow:0 0 0 1px var(--l);transition:transform .42s var(--sale),opacity .24s ease-out,box-shadow .2s}
.carta iframe{border:0;display:block;background:var(--fondo)}
/* Pasar con flechas o números es instantáneo; solo comparar se anima. Al cambiar el tamaño de la ventana, tampoco */
body.sin-anim .carta,body.sin-anim .etq{transition:none!important}
.carta.fuera{opacity:0;pointer-events:none}
body.comparar .carta{cursor:pointer}
body.comparar .carta iframe{pointer-events:none}
body.comparar .carta.actual{box-shadow:0 0 0 3px var(--a)}
/* Al lado (o debajo) de cada carta en comparar: su rótulo, sus pastillas y sus cambios para marcar */
.etq{position:absolute;left:0;top:0;opacity:0;visibility:hidden;transition:opacity .2s ease-out;display:grid;gap:8px;align-content:start}
body.comparar .etq{opacity:1;visibility:visible;transition-delay:.18s}
.etq .ecab{display:flex;gap:8px;align-items:baseline}.etq .ecab b{color:var(--at);flex:none}.etq .ecab span{font-weight:600;text-wrap:pretty}
/* Pastillas */
.pastillas{display:flex;flex-wrap:wrap;gap:6px}
.pastilla{display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;font-weight:600;font-size:12px;line-height:18px;background:var(--l2);color:var(--t2);white-space:nowrap}
.pastilla.estandar{background:var(--okc);color:var(--ok)}.pastilla.recomendada{background:var(--ac);color:var(--at)}.pastilla.tuya{background:var(--mic);color:var(--mi)}.pastilla.elegida{background:var(--t);color:var(--s)}
/* Cambios con casilla; al marcar aparece el campo para pedirle un cambio a ese punto */
.cambios{display:grid;gap:2px}
.cambio{border-radius:9px;transition:background-color .15s}
.cambio label{display:grid;grid-template-columns:18px 1fr;gap:10px;align-items:start;padding:7px 8px;border-radius:9px;cursor:pointer;text-wrap:pretty;transition:background-color .12s}
.cambio label:active{background:var(--l2)}
.cambio input[type=checkbox]{width:18px;height:18px;margin:1px 0 0}
.cambio input[type=checkbox]:focus-visible{outline:none}
.cambio:has(input[type=checkbox]:focus-visible){outline:2px solid var(--a);outline-offset:-2px}
.cambio .cnota{display:none;width:calc(100% - 46px);margin:0 8px 8px 38px;height:32px;padding:0 10px;border:1px solid var(--lc);border-radius:8px;background:var(--s);font-size:13px}
.cambio:has(input[type=checkbox]:checked){background:var(--ac)}
.cambio:has(input[type=checkbox]:checked) .cnota{display:block}
.cnota::placeholder,.campo input::placeholder{color:var(--t3)}
@media (hover:hover){.cambio:not(:has(input:checked)):hover{background:var(--l2)}}
/* El renglón que dejó resaltada su parte de la muestra */
.cambio.fijo label{box-shadow:inset 0 0 0 2px var(--a)}
/* Descartar: lo que no le gusta queda tachado y no se puede marcar; Claude no lo vuelve a usar en las láminas siguientes */
.cambio{position:relative}
.cambio label{padding-right:40px}
.desc{all:unset;position:absolute;right:4px;top:4px;display:grid;place-items:center;width:28px;height:28px;border-radius:7px;color:var(--t3);cursor:pointer;transition:background-color .15s,color .15s}
.desc svg{width:16px;height:16px}
@media (hover:hover){.desc:hover{background:var(--l2);color:var(--t)}}
.desc:focus-visible{outline:2px solid var(--a)}
.etq .ecab .desc{position:static;flex:none;margin-left:auto;align-self:center}
.cambio.descartado label{cursor:default;color:var(--t3)}
.cambio.descartado label span{text-decoration:line-through}
.cambio.descartado input[type=checkbox]{opacity:.4}
.tit .fila-id{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:32px}
.pastilla.descartada{background:var(--l2);color:var(--t3)}
.carta.descartada{opacity:.35}
.btn[disabled]{opacity:.45;cursor:default;pointer-events:none}
/* Barra de abajo, siempre a la vista: pasar de una a otra, escribir cambios y comparar */
.barra{position:fixed;left:calc((100% - var(--panel)) / 2);bottom:16px;z-index:20;display:flex;align-items:center;gap:2px;padding:6px;width:min(760px,calc(100% - var(--panel) - 32px));background:var(--s);border-radius:14px;box-shadow:var(--sombra);transform:translateX(-50%)}
.cual{white-space:nowrap;padding:0 6px;color:var(--t2);font-variant-numeric:tabular-nums}.cual b{color:var(--t)}
.campo{flex:1;min-width:0;display:flex}
.campo input{width:100%;height:36px;padding:0 12px;border:1px solid var(--lc);border-radius:9px;background:var(--s)}
.barra .btn{height:36px;padding:0 14px;margin-left:6px}
.sep{width:1px;height:22px;background:var(--l);flex:none;margin:0 4px}
.ib{all:unset;flex:none;display:inline-grid;place-items:center;width:36px;height:36px;border-radius:9px;color:var(--t2);cursor:pointer;transition:background-color .15s,transform .12s ease-out}
.ib svg{width:20px;height:20px}
.ib[aria-pressed=true]{background:var(--ac);color:var(--at)}
@media (hover:hover){.ib:hover{background:var(--l2)}}
.ib:active,.btn:active{transform:scale(.97)}
.ib:focus-visible{outline:2px solid var(--a);outline-offset:1px}
.ya-elegida{flex:none;margin-right:4px}
/* Botón de pantalla completa: arriba a la izquierda */
.bpc{position:fixed;left:12px;top:10px;z-index:20;background:var(--s);box-shadow:var(--sombra)}
/* Panel de la derecha, siempre a la vista */
.panel{position:fixed;top:0;right:0;bottom:0;z-index:30;width:var(--panel);background:var(--s);box-shadow:-1px 0 0 var(--l);display:flex;flex-direction:column}
.panel .cab{display:flex;align-items:center;min-height:56px;padding:8px 24px;border-bottom:1px solid var(--l)}
.panel .cab h1{font-size:14px;font-weight:600;color:var(--t2);line-height:1.3}
.revisando{margin-left:auto;flex:none;background:var(--mic);color:var(--mi)}
.pastilla[hidden]{display:none}
.panel .cuerpo{flex:1;overflow:auto;overscroll-behavior:contain;padding:16px 24px 20px;display:grid;gap:20px;align-content:start}
.panel .cuerpo:focus-visible{outline-offset:-2px}
.panel section{border-top:1px solid var(--l);padding-top:16px;display:grid;gap:10px}
.panel h3{font-size:14px;font-weight:650;color:var(--t)}
.panel .cuenta{color:var(--t3);font-weight:500;margin-left:4px}
.preg{font-size:14px;color:var(--t2);text-wrap:pretty}
.tit{display:grid;gap:8px}
.tit .id{font-size:13px;font-weight:600;color:var(--at)}
.tit h2{font-size:18px;line-height:1.4;font-weight:600;text-wrap:pretty}
.props{display:grid;grid-template-columns:72px 1fr;row-gap:2px;align-items:center}
.props dt{color:var(--t3);min-height:30px;display:flex;align-items:center}
.panel .cambios{margin:0 -8px}
.texto{color:var(--t2);text-wrap:pretty}
.fund{display:grid;gap:2px}
.fund a{font-weight:600;color:var(--at);text-decoration:none;justify-self:start;display:inline-flex;align-items:center;min-height:24px}
@media (hover:hover){.fund a:hover,.fila a:hover{text-decoration:underline}}
.fund p{color:var(--t2);text-wrap:pretty}
.filas{display:grid;gap:4px;margin:0 -8px}
/* De dónde sale: cada captura al ancho del panel, acercada a lo que se toma, con el número que sale sobre la opción */
.fila{display:grid;grid-template-columns:26px minmax(0,1fr);gap:6px 10px;align-items:start;padding:6px 8px;border-radius:9px}
.fila.fijo{box-shadow:inset 0 0 0 2px var(--a)}
.fila .num{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--a);color:var(--sa);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}
.fila .tx,.fila .mini{grid-column:1/-1}.fila .num+.tx{grid-column:2}
.fila .mini{display:block;border-radius:6px;overflow:hidden;box-shadow:0 0 0 1px var(--l);background:var(--l2)}
.fila .mini:focus-visible{outline:2px solid var(--a);outline-offset:2px}
.fila .mini>img,.fila video{width:100%;max-height:230px;object-fit:contain;display:block}.fila video{aspect-ratio:16/10}
.recorte{position:relative;display:block;overflow:hidden}.recorte img{position:absolute;max-width:none;display:block}
.recorte .zona{position:absolute;border-radius:6px;outline:2px solid #4f6bff;box-shadow:0 0 0 3px #fff}
.fila .mini.no{padding:10px 12px;color:var(--t2);font-size:13px;line-height:1.4}
.fila .toma{display:block;color:var(--t);font-size:13px;line-height:1.4}.fila .toma b{font-weight:600}
.fila a.nom{display:inline-flex;align-items:center;min-height:24px;font-weight:600;color:var(--t);text-decoration:none;overflow-wrap:anywhere}
.fila .sitio{color:var(--t3)}
.op{all:unset;cursor:pointer;display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:8px;align-items:baseline;min-height:38px;padding:9px 8px;margin:0 -8px;border-radius:9px;color:var(--t2);transition:background-color .15s;text-wrap:pretty}
.op .pastillas{flex-wrap:nowrap}
.op b{color:var(--t)}
.op[aria-current=true]{background:var(--ac);color:var(--at)}.op[aria-current=true] b{color:var(--at)}
@media (hover:hover){.op:not([aria-current=true]):hover{background:var(--l2)}}
.op:focus-visible{outline:2px solid var(--a)}
.marcados{display:grid;gap:10px}
.marcados li{display:grid;gap:2px}.marcados .de{color:var(--at);font-weight:600}.marcados .su{color:var(--t3);font-size:13px}
.vacio{color:var(--t3);text-wrap:pretty}
.teclas{color:var(--t3);text-wrap:pretty}
.panel .pie{border-top:1px solid var(--l);padding:14px 24px 18px;display:grid;gap:10px}
.pie .resumen{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--t2)}
.botones{display:flex;flex-wrap:wrap;gap:12px}
.btn .corto{display:none}
.general{display:grid;gap:6px}
.general span{font-size:13px;font-weight:600;color:var(--t2)}
.general textarea{width:100%;min-height:56px;max-height:96px;padding:8px 12px;border:1px solid var(--lc);border-radius:9px;background:var(--s);font:inherit;font-size:13px;line-height:1.4;resize:none;box-sizing:border-box}
.general textarea::placeholder{color:var(--t3)}
@media (hover:hover){.btn.lleno:not(.ya):hover{background:var(--at)}.btn.borde:hover{background:var(--l2)}}
.btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 16px;border-radius:10px;font-weight:600;white-space:nowrap;transition:transform .12s ease-out,background-color .2s,color .2s}
.btn.lleno{background:var(--a);color:var(--sa)}
.btn.lleno.ya{background:var(--okc);color:var(--ok)}
.btn.borde{box-shadow:inset 0 0 0 1px var(--l);color:var(--t)}
.btn.texto-btn{height:32px;padding:0 6px;color:var(--t2);font-weight:500;text-decoration:underline;text-underline-offset:3px}
.btn:focus-visible{outline:2px solid var(--a);outline-offset:2px}
.fin{min-height:100vh;display:grid;place-content:center;justify-items:center;gap:8px;padding:24px;text-align:center}
.fin h1{font-size:22px;font-weight:650;margin:0}.fin p{color:var(--t2)}
.aviso{position:fixed;left:calc((100% - var(--panel)) / 2);top:16px;z-index:40;transform:translate(-50%,-8px);background:var(--t);color:var(--f);padding:9px 14px;border-radius:10px;font-weight:600;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s var(--sale)}
.aviso.ver{opacity:1;transform:translate(-50%,0)}
body.pc,body.foto{--panel:0px}
body.pc .barra,body.pc .panel,body.pc .bpc,body.foto .barra,body.foto .panel,body.foto .bpc{display:none}
@media (max-width:899px){
  :root{--panel:0px}
  .panel{position:static;width:auto;box-shadow:none;border-top:1px solid var(--l);margin-bottom:96px}
  .panel .cuerpo{overflow:visible}
  /* Sin panel fijo, los botones quedarían al final de la página: con algo marcado, el pie queda fijo sobre la barra (botones arriba) */
  .panel .pie:has(.general){position:fixed;left:0;right:0;bottom:calc(72px + env(safe-area-inset-bottom));z-index:25;max-height:45vh;overflow:auto;background:var(--s);box-shadow:0 -1px 0 var(--l),0 -8px 24px rgb(0 0 0/.08)}
  .panel .pie:has(.general) .botones{order:-1}
  /* Lo que se trae a la vista (foco, tab, scrollIntoView) queda entre el zoom fijo de arriba y la barra y el pie fijos de abajo, no debajo de ellos */
  html{scroll-padding:60px 0 calc(80px + env(safe-area-inset-bottom))}
  html:has(.panel .pie .general){scroll-padding-bottom:calc(45vh + 80px + env(safe-area-inset-bottom))}
}
@media (max-width:700px){
  .barra{left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom));transform:none}
  .ib{width:44px;height:44px}
  .barra .sep{display:none}
  .btn .largo{display:none}
  .btn .corto{display:inline}
  .cual{display:none}
  .campo{min-width:56px}
  .barra .btn{padding:0 10px;margin-left:2px}
  .teclas{display:none}
  .desc{width:40px;height:40px;top:0;right:0}
  .cambio label{padding-right:48px}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important}}
`;

const ICONOS = {
  x: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9"/></svg>',
  volver: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 5L4 8.5 7.5 12"/><path d="M4 8.5h7.5a4.5 4.5 0 010 9H9"/></svg>',
  izq: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5l-5 5 5 5"/></svg>',
  der: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5l5 5-5 5"/></svg>',
  grilla: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/></svg>',
  vista: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M7.5 8l-2 2 2 2M12.5 8l2 2-2 2"/></svg>',
  menos: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4.5 10h11"/></svg>',
  mas: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4.5 10h11M10 4.5v11"/></svg>',
  ajustar: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5.5" width="13" height="9" rx="1.5"/><path d="M1.5 3.5v13M18.5 3.5v13"/></svg>',
  completa: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5v-4h4M16.5 7.5v-4h-4M3.5 12.5v4h4M16.5 12.5v4h-4"/></svg>',
};

export function docLamina(l, { revisando = false } = {}) {
  const t0 = textosDe(l.idioma, CONF.idioma), t = l.directo ? { ...t0, ...t0.directo } : t0;
  const datos = JSON.stringify({ nombre: l.nombre, directo: !!l.directo, titulo: l.titulo, pregunta: l.pregunta || "", ajuste: l.ajuste || "", opciones: l.opciones.map(({ id, rotulo, ancho, fuente, estandar, recomendada, cambios, marcas, salen, fundamentos, ajuste }) => ({ id, rotulo, ancho, fuente, estandar, recomendada, ajuste, cambios: cambios || [], marcas: marcas || [], salen: salen || [], fundamentos: fundamentos || [] })), refs: capturasDe(l), eleccion: l.eleccion, revisando, columnas: l.columnas || 0, T: t, IC: { x: ICONOS.x, volver: ICONOS.volver } }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="${esc(l.idioma || CONF.idioma || "es")}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(l.titulo)} · ${esc(t.laminas)}</title><style>${SHELL_CSS}</style></head><body>
<button class="ib bpc" data-accion="completa" aria-pressed="false" aria-label="${esc(t.completa)}" title="${esc(t.completaTitulo)}">${ICONOS.completa}</button>
<div id="zona"><main id="escena"></main></div>
<div class="zoom" role="group" aria-label="${esc(t.zoom)}">
  <button class="ib" data-accion="menos" id="zmenos" aria-label="${esc(t.zoomMenos)}" title="${esc(t.zoomMenos)}">${ICONOS.menos}</button>
  <button class="ib pct" data-accion="cien" id="zpct" aria-label="${esc(t.zoomReal)}" title="${esc(t.zoomReal)}">100 %</button>
  <button class="ib" data-accion="mas" id="zmas" aria-label="${esc(t.zoomMas)}" title="${esc(t.zoomMas)}">${ICONOS.mas}</button>
  <button class="ib" data-accion="ajustar" aria-label="${esc(t.zoomAjustar)}" title="${esc(t.zoomAjustar)}">${ICONOS.ajustar}</button>
</div>
<nav class="barra" aria-label="${esc(t.opciones)}">
  <button class="ib" data-accion="anterior" aria-label="${esc(t.anterior)}" title="${esc(t.anterior)} (←)">${ICONOS.izq}</button>
  <span class="cual meta" id="cual"></span>
  <button class="ib" data-accion="siguiente" aria-label="${esc(t.siguiente)}" title="${esc(t.siguiente)} (→)">${ICONOS.der}</button>
  <span class="sep"></span>
  <label class="campo"><span class="vh" id="campo-et">${esc(t.cambiosEsta)}</span><input id="nota" type="text" maxlength="2000" autocomplete="off" aria-labelledby="campo-et"></label>
  <span id="elegir-barra"></span>
  <span class="sep"></span>
  <button class="ib" data-accion="vista" id="vista" aria-label="${esc(t.vista + ": " + t.vistas.auto)} (V)" title="${esc(t.vista + ": " + t.vistas.auto)} (V)">${ICONOS.vista}</button>
  <button class="ib" data-accion="comparar" aria-pressed="false" aria-label="${esc(t.verJuntas)}" title="${esc(t.verJuntas)}">${ICONOS.grilla}</button>
</nav>
<aside class="panel" id="panel" aria-label="${esc(t.paraDecidir)}">
  <header class="cab"><h1>${esc(l.titulo)}</h1><span class="pastilla revisando" id="revisando" role="status"${revisando ? "" : " hidden"}>${esc(t.revisando)}</span></header>
  <div class="cuerpo" id="cuerpo" tabindex="0"></div>
  <footer class="pie" id="pie"></footer>
</aside>
<div class="aviso" id="aviso" role="status"></div>
<script>
const D = ${datos}, T = D.T;
const $ = id => document.getElementById(id);
const escena = $("escena"), zona = $("zona"), nota = $("nota");
// Zoom propio del diseño: un múltiplo de la vista ajustada (1 = entera). kAct es la escala real de lo que se ve.
let zm = 1, kAct = 1;
const ZMIN = 0.25, ZMAX = 8;
// Pantalla ancha: la zona es una caja fija con sus barras; en celular y en la foto, la página (solo de costado se mueve la zona)
const fija = () => !FOTO && innerWidth >= 900;
const mem = { get(k) { try { return localStorage.getItem(k + ":" + D.nombre); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k + ":" + D.nombre, v); } catch {} } };
const memJ = (k, d) => { try { return JSON.parse(mem.get(k)) || d; } catch { return d; } };
// La escala real que eligió el usuario con una opción a la vista, por ancho de diseño y para todas las láminas: al pasar
// a otra opción (con otro alto) o a otra lámina del mismo ancho se ve igual de grande. Sin guardar = ajustada.
const escalaFija = { get(ancho) { try { return +localStorage.getItem("escala:" + ancho) || 0; } catch { return 0; } }, set(ancho, k) { try { k ? localStorage.setItem("escala:" + ancho, k) : localStorage.removeItem("escala:" + ancho); } catch {} } };
const q = new URLSearchParams(location.search), FOTO = q.has("foto"), N = D.opciones.length, SESION = q.get("sesion");
let comparar = (q.get("modo") || mem.get("modo")) === "comparar", actual = Math.min(+(mem.get("actual") || 0), N - 1);
// Lo que escribió y marcó el usuario: notas por opción y cambios marcados ("C1:<huella del texto>" → su nota).
// La huella es del texto: si Claude cambia ese renglón, la marca vieja se cae sola en vez de apuntar a otro.
const huella = s => { let h = 5381; for (const ch of String(s)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
const clave = (o, c) => o.id + ":" + huella(c);
const notas = memJ("notas", {}), marcas = memJ("marcas", {});
// «Cambios generales»: lo que va para todas las opciones, no para una (se muestra cuando hay algo marcado).
let general = String(mem.get("general") || "");
const validas = new Set(D.opciones.flatMap(o => o.cambios.map(c => clave(o, c))));
// La lámina puede cambiar con la página abierta (correcciones de la revisión): lo marcado o descartado en un renglón
// que ya no está igual pasa a la nota de su opción, con el texto que tenía, para que no se pierda.
const textos = memJ("textos", {});
let movido = false;
const aLaNota = (k, que, extra) => { const id = k.split(":")[0]; if (!textos[k] || !D.opciones.some(o => o.id === id)) return; notas[id] = [notas[id], que + " «" + textos[k] + "»" + (extra ? ": " + extra : "")].filter(Boolean).join(" · "); movido = true; };
for (const k of Object.keys(marcas)) if (!validas.has(k)) { aLaNota(k, T.marcadoAntes, marcas[k]); delete marcas[k]; }
for (const k of Object.keys(notas)) if (!D.opciones.some(o => o.id === k)) delete notas[k];
const cambioDe = k => { const [id, h] = k.split(":"), o = D.opciones.find(x => x.id === id), i = o ? o.cambios.findIndex(c => huella(c) === h) : -1; return { o, i, c: i >= 0 ? o.cambios[i] : "" }; };
// Lo descartado: "op:C1" (la opción entera) o la clave de un cambio. Va con la elección y Claude no lo reusa.
const descartes = memJ("descartes", {});
for (const k of Object.keys(descartes)) if (!validas.has(k) && !D.opciones.some(o => "op:" + o.id === k)) { if (!k.startsWith("op:")) aLaNota(k, T.descartadoAntes); delete descartes[k]; }
const opFuera = o => ("op:" + o.id) in descartes;
const cFuera = (o, c) => opFuera(o) || clave(o, c) in descartes;
for (const k of Object.keys(marcas)) { const { o, c } = cambioDe(k); if (o && cFuera(o, c)) delete marcas[k]; }
const guardar = () => {
  for (const k of [...Object.keys(marcas), ...Object.keys(descartes)]) { const { c } = k.startsWith("op:") ? {} : cambioDe(k); if (c) textos[k] = c; }
  mem.set("notas", JSON.stringify(notas)); mem.set("marcas", JSON.stringify(marcas)); mem.set("general", general); mem.set("descartes", JSON.stringify(descartes)); mem.set("textos", JSON.stringify(textos));
};
// Los «Cambios generales» solo se ven (y viajan) con algo marcado: si el cambio se llevó la última marca, pasan a la nota
if (movido) { if (general.trim() && !Object.keys(marcas).length) { const id = D.opciones[actual].id; notas[id] = [notas[id], T.generales + ": " + general.trim()].filter(Boolean).join(" · "); general = ""; } guardar(); }
const VISTAS = T.vistas;
let vista = VISTAS[mem.get("vista")] ? mem.get("vista") : "auto";
if (FOTO) document.body.classList.add("foto");
// Con la foto (comparar para capturar) las demos de las opciones quedan en el cuadro quieto (?quieto=1).
const url = id => "/l/" + encodeURIComponent(D.nombre) + "/o/" + encodeURIComponent(id) + (FOTO ? "?quieto=1" : "");
const activo = "/l/" + encodeURIComponent(D.nombre) + "/a/";
const escH = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const URLS = /(https?:\\/\\/[^\\s,;)]+)/g;
const sitio = u => { try { return new URL(u).hostname.replace(/^www\\./, ""); } catch { return u; } };
const nombreDe = n => (n.charAt(0).toUpperCase() + n.slice(1)).replace(/-/g, " ");
// La fuente sin direcciones: cada dirección pasa a su fila en «De dónde sale»
const prosa = (f, nombrar) => { let t = String(f || "").replace(/\\s*\\(\\s*https?:\\/\\/[^\\s)]+\\s*\\)/g, "").replace(URLS, nombrar).replace(/^propia:\\s*/i, "").replace(/\\busuario:\\s*/gi, T.loQueTrajiste).replace(/\\bproyecto:\\s*/gi, T.delSistema).replace(/\\s+([,.;])/g, "$1").replace(/\\(\\s*\\)/g, "").replace(/:\\s*(?=[,.;]|$)/g, "").trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const pastillas = o => { const p = [], f = o.fuente || ""; if (o.recomendada) p.push(["recomendada", T.recomendada]); if (/\\busuario:/i.test(f)) p.push(["tuya", T.tuya]); if (/\\bproyecto:/i.test(f)) p.push(["", T.delProyecto]); const sitios = [...new Set((f.match(URLS) || []).map(sitio))]; if (sitios.length) p.push(["", T.deSitio + " " + sitios.slice(0, 2).join(", ") + (sitios.length > 2 ? " +" + (sitios.length - 2) : "")]); if (o.estandar) p.push(["estandar", T.estandar]); return p; };
const htmlPas = (o, extra = "") => '<span class="pastillas">' + pastillas(o).map(([c, t]) => '<span class="pastilla ' + c + '">' + t + "</span>").join("") + extra + "</span>";
// "entera" si eligió la opción, "partes" si eligió cambios sueltos de ella
const elegida = o => { const e = D.eleccion; return !e ? "" : e.opcion === o.id ? "entera" : (e.cambios || []).some(c => c.opcion === o.id) ? "partes" : ""; };
const marcaElegida = o => ({ entera: '<span class="pastilla elegida">' + T.elegida + '</span>', partes: '<span class="pastilla elegida">' + T.partesElegidas + '</span>' })[elegida(o)] || "";
const estadoDe = o => { if (opFuera(o)) return T.descartada; const nM = o.cambios.filter(c => clave(o, c) in marcas).length; return { entera: T.elegida, partes: T.elegisteParte }[elegida(o)] || (nM ? nM + " " + (nM === 1 ? T.cambioMarcado : T.cambiosMarcados) : T.sinElegir); };
const marcadas = () => Object.keys(marcas);
// Repintar con innerHTML no tiene que sacarle el foco a quien usa el teclado: vuelve al botón equivalente
function conFoco(fn) {
  const a = document.activeElement, d = a?.dataset || {};
  const sel = d.elegir !== undefined ? '[data-elegir="' + d.elegir + '"]' : d.iterar !== undefined ? "[data-iterar]" : d.desc ? '[data-desc="' + d.desc + '"]' : d.descOp ? '[data-desc-op="' + d.descOp + '"]' : d.accion ? '[data-accion="' + d.accion + '"]' : a?.classList?.contains("op") ? '.op[data-i="' + d.i + '"]' : null;
  const enPie = !!a?.closest?.("#pie");
  fn();
  if (sel && !a.isConnected) (document.querySelector(sel) || (enPie ? $("pie").querySelector(".btn") : null))?.focus({ preventScroll: true });
}
function sinAnimar() { document.body.classList.add("sin-anim"); clearTimeout(sinAnimar.t); sinAnimar.t = setTimeout(() => document.body.classList.remove("sin-anim"), 160); }
function avisar(t) { const a = $("aviso"); a.textContent = t; a.classList.add("ver"); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove("ver"), 2400); }

${vistaDe}
${recorteDe}
const mismoLink = (u, r) => u.startsWith(r.url) || r.url.startsWith(u.replace(/[).,]+$/, ""));
// De dónde sale una opción: una tarjeta por referencia (dos si toma de ella cosas distintas), en el orden de sus
// renglones. "is" son los renglones que salen de ahí y se pueden señalar; con alguno, lleva número.
function citasDe(o) {
  if (o.citas) return o.citas;
  const urls = (o.fuente || "").match(URLS) || [], lista = [], igual = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  o.salen.forEach((ds, i) => ds.forEach(d => {
    const r = D.refs.find(x => igual(x.nombre, d.nombre)); if (!r) return;
    const toma = d.toma || r.toma, zona = d.zona || (d.toma ? null : r.zona) || null;
    let c = lista.find(x => x.r === r && x.toma === toma && String(x.zona) === String(zona));
    if (!c) lista.push(c = { r, toma, zona, is: [] });
    if (o.marcas[i] && !c.is.includes(i)) c.is.push(i);
  }));
  // Una lámina de antes de "de": las que cita la fuente, sin número
  if (!lista.length) for (const r of D.refs) if (urls.some(u => mismoLink(u, r))) lista.push({ r, toma: r.toma, zona: r.zona || null, is: [] });
  for (const u of new Set(urls)) if (!lista.some(c => mismoLink(u, c.r))) lista.push({ r: { nombre: sitio(u), url: u, capturas: [], suelta: true }, is: [] });
  lista.sort((a, b) => !a.is.length - !b.is.length);
  lista.forEach((c, i) => { c.n = c.is.length ? i + 1 : 0; });
  return o.citas = lista;
}
function htmlCita(o, c) {
  const r = c.r, n = r.suelta ? r.nombre : nombreDe(r.nombre), dir = activo + "referencias/", cap = r.capturas[0];
  const abre = (f, t) => '<a class="mini" href="' + dir + encodeURIComponent(f) + '" target="_blank" rel="noopener" aria-label="' + escH(t + " " + n) + '">';
  const foto = r.video ? abre(r.video, T.verVideo) + '<video data-src="' + dir + encodeURIComponent(r.video) + '" muted loop playsinline disablepictureinpicture preload="none" tabindex="-1" aria-hidden="true"></video></a>'
    : cap ? abre(cap, T.verCaptura) + (r.medidas ? recorteDe(dir + encodeURIComponent(cap), c.zona, r.medidas, escH(r.muestra || "")) : '<img src="' + dir + encodeURIComponent(cap) + '" alt="' + escH(r.muestra || "") + '">') + "</a>"
    : '<span class="mini no">' + T.sinCaptura + (r.sinCaptura ? ": " + escH(r.sinCaptura) : "") + "</span>";
  return '<div class="fila"' + (c.n ? ' data-cm="' + escH(o.id) + "|" + c.is.join(",") + "|" + c.n + '"' : "") + ">" + (c.n ? '<span class="num">' + c.n + "</span>" : "") +
    '<span class="tx"><a class="nom" href="' + escH(r.url) + '" target="_blank" rel="noopener">' + escH(n) + "</a>" + (r.autor ? '<span class="sitio meta"> · ' + escH(r.autor) + "</span>" : "") +
    (c.toma ? '<span class="toma"><b>' + escH(T.toma) + "</b>" + escH(c.toma) + "</span>" : r.muestra ? '<span class="toma">' + escH(r.muestra) + "</span>" : "") + "</span>" + foto + "</div>";
}
function htmlDeDonde(o) {
  if (!o.fuente) return "";
  const cs = citasDe(o), nombrar = u => { const c = cs.find(x => mismoLink(u, x.r)); return c && !c.r.suelta ? nombreDe(c.r.nombre) : sitio(u); };
  // Lo que ya dicen las tarjetas no se repite: debajo queda lo que sale del proyecto o de lo que trajo el usuario
  const dicho = p => cs.length && cs.every(c => c.toma) && !/\\b(usuario|proyecto|propia):/i.test(p);
  const texto = o.fuente.split(/;\\s+/).filter(p => !dicho(p)).join("; ");
  return "<section><h3>" + T.deDonde + (cs.length ? '<span class="cuenta">' + cs.length + "</span>" : "") + "</h3>" + (cs.length ? '<div class="filas">' + cs.map(c => htmlCita(o, c)).join("") + "</div>" : "") + (texto ? '<p class="texto">' + escH(prosa(texto, nombrar)) + "</p>" : "") + "</section>";
}

// Los cambios de una opción, cada uno con su casilla y el campo para pedirle algo (aparece al marcar)
function htmlCambios(o) {
  if (!o.cambios.length) return '<p class="texto">' + escH(o.rotulo) + "</p>";
  return '<ul class="cambios">' + o.cambios.map((c, i) => { const k = clave(o, c), fuera = cFuera(o, c), si = !fuera && k in marcas;
    // Con la opción entera descartada, sus cambios van tachados sin botón propio (se recupera la opción)
    const bDesc = opFuera(o) ? "" : '<button class="desc" data-desc="' + k + '" aria-label="' + escH((fuera ? T.recuperar : T.descartar) + ": " + c) + '" title="' + escH(fuera ? T.recuperarTitulo : T.descartarTitulo) + '">' + (fuera ? D.IC.volver : D.IC.x) + "</button>";
    return '<li class="cambio' + (fuera ? " descartado" : "") + '"' + (o.marcas?.[i] ? ' data-cm="' + escH(o.id) + "|" + i + '"' : "") + '><label><input type="checkbox" data-k="' + k + '"' + (si ? " checked" : "") + (fuera ? " disabled" : "") + "><span>" + escH(c) + "</span></label>" + bDesc + '<input class="cnota" type="text" data-kn="' + k + '" value="' + escH(marcas[k] || "") + '" placeholder="' + escH(T.queCambiarias) + '" aria-label="' + escH(T.cambioPara) + ' ' + escH(o.id) + ": " + escH(c) + '"></li>'; }).join("") + "</ul>";
}

// Cartas: una por opción, todas cargadas desde el principio para pasar sin esperas
const cartas = D.opciones.map((o, i) => {
  const c = document.createElement("div"); c.className = "carta fuera"; c.dataset.i = i; c.style.width = o.ancho + "px";
  const f = document.createElement("iframe"); f.src = url(o.id); f.title = T.opcion + " " + o.id; f.tabIndex = -1; f.style.width = o.ancho + "px"; f.style.height = "900px"; c.style.height = "900px";
  c.appendChild(f);
  const e = document.createElement("div"); e.className = "etq";
  escena.append(c, e);
  const medir = () => { const d = f.contentDocument; if (!d || !d.body) return; const h = Math.ceil(d.body.getBoundingClientRect().height); if (h && h !== o.alto) { o.alto = h; f.style.height = h + "px"; c.style.height = h + "px"; acomodar(); } };
  f.addEventListener("load", () => { medir(); new ResizeObserver(medir).observe(f.contentDocument.body); entradas(f.contentDocument, f); rehacerMarca(f); });
  return { c, e, o };
});
// Descartar o recuperar la opción entera: en el panel un botón de texto, en comparar el ícono al lado del rótulo
const bDescOp = (o, chico) => { const fuera = opFuera(o), t = fuera ? T.recuperar : T.descartarOpcion;
  return '<button class="' + (chico ? "desc" : "btn texto-btn") + '" data-desc-op="' + escH(o.id) + '" title="' + escH(fuera ? T.recuperarTitulo : T.descartarTitulo) + '"' + (chico ? ' aria-label="' + escH(t + " " + o.id) + '">' + (fuera ? D.IC.volver : D.IC.x) : ">" + escH(t)) + "</button>"; };
const pasDesc = o => opFuera(o) ? '<span class="pastilla descartada">' + T.descartada + "</span>" : "";
function pintarEtq() { cartas.forEach(({ e, o }) => { e.innerHTML = '<div class="ecab"><b>' + escH(o.id) + "</b><span>" + escH(o.rotulo || "") + "</span>" + bDescOp(o, true) + "</div>" + htmlPas(o, marcaElegida(o) + pasDesc(o)) + htmlCambios(o); }); }

function acomodar() {
  const B = document.body.classList, completa = B.contains("pc");
  // La zona de los diseños es una caja con sus barras (pantalla ancha) o la página entera (celular y foto)
  const vw = fija() ? zona.clientWidth : document.documentElement.clientWidth, vh = fija() ? zona.clientHeight : innerHeight;
  const m = 16, arriba = FOTO || completa ? 16 : 60, abajo = FOTO || completa ? 16 : fija() ? 16 : 96, gap = 24;
  if (!comparar) {
    // Vista ajustada (la de siempre): entera y centrada si achicarla hasta un 40 % alcanza; si no, llena el ancho y se baja.
    // Una opción angosta (celular, video vertical) o con "ajuste": "alto" se ve siempre entera.
    // Con V se elige ancho completo o entera para todas.
    // (con el navegador muy agrandado la ventana queda chica: un alto mínimo, para que la escala nunca dé negativa)
    const { o } = cartas[actual], H = Math.max(vh - arriba - abajo, 160), kAncho = (vw - 2 * m) / o.ancho, kAlto = H / (o.alto || 900);
    const entera = vista === "entera" || (vista === "auto" && (o.ancho <= 600 || (o.ajuste || D.ajuste) === "alto" || kAlto >= 0.6 * kAncho));
    const kBase = vista === "ancho" || !entera ? kAncho : Math.min(kAncho, kAlto), kf = FOTO ? 0 : escalaFija.get(o.ancho);
    if (kf) zm = Math.min(ZMAX, Math.max(ZMIN, kf / kBase));
    const k = kBase * zm, alto = (o.alto || 900) * k;
    const y0 = arriba + Math.max(0, (H - alto) / 2), Wz = anchoDe(vw, o.ancho * k + 2 * m);
    kAct = k; escena.style.width = Wz + "px";
    cartas.forEach(({ c, e }, i) => { const x = (Wz - o.ancho * k) / 2; c.style.transform = "translate(" + x + "px," + y0 + "px) scale(" + k + ")"; c.classList.toggle("fuera", i !== actual); c.classList.toggle("actual", i === actual); e.style.transform = "translate(" + x + "px," + y0 + "px)"; });
    escena.style.height = Math.max(alto + arriba + abajo, y0 + alto + abajo) + "px";
    pintarZoom();
    return;
  }
  // Todas en una pantalla. Cada carta lleva sus cambios al lado (columna de L px) o, si no entra, debajo.
  // Se prueba cada cantidad de columnas y cada forma, y gana la que deja las cartas más grandes.
  const W = vw - 2 * m, H = FOTO ? Infinity : Math.max(vh - arriba - abajo, 160), anchoMax = Math.max(...cartas.map(({ o }) => o.ancho)), L = 280;
  const altoDe = o => o.alto || 900;
  const medirEtq = w => { cartas.forEach(({ e }) => { e.style.width = w + "px"; }); return Math.max(...cartas.map(({ e }) => e.offsetHeight)); };
  const etqAlLado = medirEtq(L);
  let mejor = null, etqAbajo = 120;
  for (let pasada = 0; pasada < 2; pasada++) {
    mejor = null;
    for (let cols = 1; cols <= N; cols++) {
      const filas = Math.ceil(N / cols), cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (filas - 1)) / filas;
      const kAbajo = Math.min(...cartas.map(({ o }) => Math.min(cw / o.ancho, (ch - etqAbajo - 12) / altoDe(o))), 1);
      const kLado = cw - L - 20 > 160 && etqAlLado <= ch ? Math.min(...cartas.map(({ o }) => Math.min((cw - L - 20) / o.ancho, ch / altoDe(o))), 1) : 0;
      for (const [k, lado] of [[kAbajo, false], [kLado, true]]) if (k > 0 && (!mejor || k > mejor.k + 1e-4)) mejor = { cols, k, lado };
    }
    if (FOTO) { const cols = D.columnas || Math.min(N, 2); mejor = { cols, k: Math.min(1, ((W - gap * (cols - 1)) / cols) / anchoMax), lado: false }; }
    if (mejor && !mejor.lado) etqAbajo = medirEtq(anchoMax * mejor.k);
  }
  // Si para entrar todas en una pantalla quedan más angostas que MIN_CELDA, ya no se distinguen: van menos columnas
  // (las que entren de ese ancho, con los cambios debajo) y la página se baja.
  const MIN_CELDA = 360;
  if (!FOTO && (!mejor || anchoMax * mejor.k < Math.min(MIN_CELDA, anchoMax))) {
    const cols = Math.max(1, Math.min(N, Math.floor((W + gap) / (MIN_CELDA + gap))));
    mejor = { cols, k: Math.min(1, ((W - gap * (cols - 1)) / cols) / anchoMax), lado: false };
  }
  const { cols, lado } = mejor, k = mejor.k * zm, celda = anchoMax * k + (lado ? L + 20 : 0), filas = [];
  if (lado) medirEtq(L); else medirEtq(anchoMax * k);
  for (let i = 0; i < N; i += cols) filas.push(cartas.slice(i, i + cols));
  const altosFila = filas.map(f => Math.max(...f.map(({ o, e }) => lado ? Math.max(altoDe(o) * k, e.offsetHeight) : altoDe(o) * k + 12 + e.offsetHeight)));
  const total = altosFila.reduce((a, h) => a + h, 0) + gap * (filas.length - 1);
  const anchoTotal = cols * celda + gap * (cols - 1), Wz = anchoDe(vw, anchoTotal + 2 * m), x0 = (Wz - anchoTotal) / 2;
  kAct = k; escena.style.width = Wz + "px";
  let y = arriba + (FOTO ? 0 : Math.max(0, (H - total) / 2));
  filas.forEach((f, r) => {
    f.forEach((t, col) => {
      const i = r * cols + col, xc = x0 + col * (celda + gap), x = lado ? xc + anchoMax * k - t.o.ancho * k : xc + (anchoMax * k - t.o.ancho * k) / 2;
      t.c.style.transform = "translate(" + x + "px," + y + "px) scale(" + k + ")"; t.c.classList.remove("fuera"); t.c.classList.toggle("actual", i === actual);
      t.e.style.transform = lado ? "translate(" + (xc + anchoMax * k + 20) + "px," + y + "px)" : "translate(" + xc + "px," + (y + altoDe(t.o) * k + 12) + "px)";
    });
    y += altosFila[r] + gap;
  });
  escena.style.height = (FOTO ? y : Math.max(y, vh - abajo)) + abajo + "px";
  pintarZoom();
}
// Ancho de la escena: el de la zona, o más si el diseño ya no entra (un píxel de tolerancia, para que no aparezca una barra por redondeo)
const anchoDe = (vw, necesario) => necesario > vw + 1 ? Math.ceil(necesario) : vw;
function pintarZoom() {
  $("zpct").textContent = Math.round(kAct * 100) + " %";
  $("zmenos").disabled = zm <= ZMIN + 1e-6; $("zmas").disabled = zm >= ZMAX - 1e-6;
}
// El que mueve la página de arriba abajo: la zona (pantalla ancha) o la ventana (celular)
const vertical = () => fija() ? zona : document.scrollingElement;
// Cambia el zoom por un factor, manteniendo quieto el punto (cx, cy) de la ventana (por defecto el centro de la zona)
function zoomar(factor, cx, cy) {
  const nuevo = Math.min(ZMAX, Math.max(ZMIN, zm * factor));
  if (Math.abs(nuevo - zm) < 1e-9) return;
  const r = zona.getBoundingClientRect(), V = vertical();
  if (cx == null) cx = r.left + Math.min(r.width, document.documentElement.clientWidth - r.left) / 2;
  if (cy == null) cy = fija() ? r.top + r.height / 2 : innerHeight / 2;
  const px = cx - r.left, fx = (zona.scrollLeft + px) / (escena.offsetWidth || 1);
  const py = fija() ? cy - r.top : cy, fy = (V.scrollTop + py) / (escena.offsetHeight || 1);
  if (!comparar) escalaFija.set(cartas[actual].o.ancho, Math.abs(nuevo - 1) < 1e-6 ? 0 : kAct / zm * nuevo);
  zm = nuevo; sinAnimar(); acomodar();
  zona.scrollLeft = fx * escena.offsetWidth - px; V.scrollTop = fy * escena.offsetHeight - py;
}
function ajustar() { zm = 1; if (!comparar) escalaFija.set(cartas[actual].o.ancho, 0); sinAnimar(); acomodar(); zona.scrollLeft = 0; vertical().scrollTop = 0; }
function tamanoReal() { zoomar(1 / kAct); }

// Panel: con una opción, todo lo de esa opción; comparando, lo que marcaste y la lista
function pintarPanel() {
  const o = D.opciones[actual], cuerpo = $("cuerpo");
  const lista = '<section><h3>' + T.opciones + '</h3><div>' + D.opciones.map((x, i) => '<button class="op" data-i="' + i + '" aria-current="' + (i === actual) + '"><b>' + escH(x.id) + "</b><span>" + escH(x.rotulo || "") + "</span>" + (opFuera(x) ? pasDesc(x) : x.recomendada ? '<span class="pastilla recomendada">' + T.recomendada + '</span>' : "<span></span>") + "</button>").join("") + "</div></section>";
  const teclas = '<p class="teclas meta">' + T.teclas + '</p>';
  const preg = D.pregunta ? '<p class="preg">' + escH(D.pregunta) + "</p>" : "";
  if (comparar) {
    const ks = marcadas();
    const lo = ks.length ? '<ul class="marcados">' + ks.map(k => { const { o: x, c } = cambioDe(k); return x ? '<li data-km="' + escH(k) + '"><span><span class="de">' + escH(x.id) + "</span> " + escH(c) + '</span><span class="su">' + (marcas[k] ? T.cambio + ": " + escH(marcas[k]) : "") + "</span></li>" : ""; }).join("") + "</ul>"
      : '<p class="vacio">' + T.vacio + '</p>';
    const ns = Object.entries(notas).filter(([, v]) => v.trim());
    const lasNotas = ns.length ? '<section><h3>' + T.tusNotas + '</h3><ul class="marcados">' + ns.map(([id, v]) => '<li><span><span class="de">' + escH(id) + "</span> " + escH(v) + "</span></li>").join("") + "</ul></section>" : "";
    cuerpo.innerHTML = preg + '<section><h3>' + T.loQueMarcaste + (ks.length ? '<span class="cuenta">' + ks.length + "</span>" : "") + "</h3>" + lo + "</section>" + lasNotas + lista + teclas;
  } else {
    cuerpo.innerHTML = preg +
      '<div class="tit"><div class="fila-id"><span class="id">' + escH(o.id) + "</span>" + bDescOp(o) + "</div><h2>" + escH(o.rotulo || "") + "</h2></div>" +
      '<dl class="props"><dt>' + T.tipo + '</dt><dd>' + htmlPas(o) + '</dd><dt>' + T.estado + '</dt><dd id="estado">' + estadoDe(o) + "</dd></dl>" + htmlDeDonde(o) +
      "<section><h3>" + T.queTrae + "</h3>" + htmlCambios(o) + "</section>" +
      (o.fundamentos.length ? "<section><h3>" + T.porQue + "</h3>" + o.fundamentos.map(f => '<div class="fund">' + (f.url ? '<a href="' + escH(f.url) + '" target="_blank" rel="noopener">' + escH(f.nombre) + "</a>" : "<b>" + escH(f.nombre) + "</b>") + '<p class="meta">' + escH(f.texto || "") + "</p></div>").join("") + "</section>" : "") +
      lista + teclas;
    videosDeLasReferencias(cuerpo);
  }
  pintarPie();
}
// Las referencias en video se ven como un loop chico, sin sonido: cada una se carga y arranca cuando entra en pantalla
// (no antes) y se frena al salir. Con movimiento reducido quedan en el primer cuadro.
function videosDeLasReferencias(raiz) {
  const vs = [...raiz.querySelectorAll("video[data-src]")];
  if (!vs.length) return;
  const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = new IntersectionObserver(es => { for (const e of es) {
    const v = e.target;
    if (e.isIntersecting) { if (!v.src) { v.src = v.dataset.src; v.preload = reducido ? "metadata" : "auto"; } if (!reducido) v.play().catch(() => {}); }
    else v.pause();
  } });
  vs.forEach(v => io.observe(v));
}
const hayNotas = () => Object.values(notas).some(v => String(v).trim());
function pintarPie() {
  const o = D.opciones[actual], ks = marcadas(), ya = elegida(o) === "entera";
  // Una opción descartada no se elige ni se itera (se recupera primero)
  const off = opFuera(o) ? " disabled" : "";
  const de = [...new Set(ks.map(k => k.split(":")[0]))];
  // La barra itera sobre la opción que se ve (con lo escrito en su campo); el panel, solo con algo marcado, sobre todo lo marcado
  const itBarra = '<button class="btn borde" data-iterar="' + escH(o.id) + '"' + off + ' title="' + escH(T.iterarTitulo) + '" aria-label="' + escH(T.iterar + " " + o.id) + '"><span class="largo">' + T.iterar + " " + escH(o.id) + '</span><span class="corto">' + T.iterarCorto + "</span></button>";
  const itPanel = ks.length ? '<button class="btn ' + (D.directo ? "lleno" : "borde") + '" data-iterar="marcado" title="' + escH(T.iterarMarcadoTitulo) + '">' + T.iterarMarcado + "</button>" : "";
  // Una nota escrita sin elegir no es una elección: tiene su propio botón («Mandar solo la nota»)
  const soloN = !ks.length && hayNotas() ? '<button class="btn borde" data-elegir="notas" title="' + escH(T.soloNotasTitulo) + '">' + T.soloNotas + '</button>' : "";
  const btn = (ks.length ? (D.directo ? '<button class="btn lleno" data-iterar="marcado" title="' + escH(T.iterarMarcadoTitulo) + '">' + T.iterarMarcado + '</button>' : '<button class="btn lleno" data-elegir="marcado">' + T.elegirMarcado + '</button>') : '<button class="btn lleno' + (ya ? " ya" : "") + '" data-elegir="' + escH(o.id) + '"' + off + '>' + (ya ? T.elegida : T.elegir + (D.directo ? "" : " " + escH(o.id))) + "</button>") + itBarra + soloN;
  conFoco(() => { $("elegir-barra").innerHTML = btn; $("pie").innerHTML = (ks.length ? '<div class="resumen meta"><span>' + ks.length + " " + (ks.length === 1 ? T.unCambio : T.variosCambios) + " " + T.de + " " + de.join(", ").replace(/, ([^,]*)$/, " " + T.y + " $1") + '</span><button class="btn texto-btn" data-accion="desmarcar">' + T.desmarcar + '</button></div>' +
    '<label class="general"><span>' + T.generales + '</span><textarea id="general" rows="2" maxlength="2000" placeholder="' + escH(T.generalesPh) + '">' + escH(general) + "</textarea></label>" : "") +
    '<div class="botones">' + (ks.length ? (D.directo ? '' : '<button class="btn lleno" data-elegir="marcado">' + T.elegirMarcado + '</button>') : '<button class="btn lleno' + (ya ? " ya" : "") + '" data-elegir="' + escH(o.id) + '"' + off + '>' + (ya ? T.elegida : T.elegir + (D.directo ? "" : " " + escH(o.id))) + "</button>") + itPanel + soloN +
    '<button class="btn borde" data-elegir="">' + T.ningunaSirve + '</button></div>'; });
}
function pintar() {
  const o = D.opciones[actual];
  document.body.classList.toggle("comparar", comparar);
  document.querySelector('[data-accion="comparar"]').setAttribute("aria-pressed", comparar);
  $("cual").innerHTML = "<b>" + escH(o.id) + "</b> / " + N + (marcaElegida(o) ? " " + marcaElegida(o).replace("pastilla elegida", "pastilla elegida ya-elegida") : "") + (opFuera(o) ? " " + pasDesc(o) : "");
  cartas.forEach(({ c, o: x }) => c.classList.toggle("descartada", opFuera(x)));
  nota.value = notas[o.id] || ""; nota.placeholder = T.cambiosPara + " " + o.id + " " + T.opcional; $("campo-et").textContent = T.cambiosPara + " " + o.id;
  conFoco(pintarPanel); pintarFijo(); acomodar();
}
function cambiarVista() {
  const ks = Object.keys(VISTAS); vista = ks[(ks.indexOf(vista) + 1) % ks.length]; mem.set("vista", vista);
  const t = T.vista + ": " + VISTAS[vista] + " (V)"; $("vista").title = t; $("vista").setAttribute("aria-label", t);
  zm = 1; escalaFija.set(cartas[actual].o.ancho, 0); if (comparar) verComparar(false); else acomodar();
  avisar(T.vista + ": " + VISTAS[vista]);
}
function ir(i) { actual = (i + N) % N; mem.set("actual", actual); olvidarMarca(); sinAnimar(); pintar(); }
function verComparar(si) { olvidarMarca(); comparar = si; zm = 1; zona.scrollLeft = 0; mem.set("modo", si ? "comparar" : "una"); if (si) { scrollTo({ top: 0 }); zona.scrollTop = 0; } pintar(); }
// Pantalla completa: esconde todo; Escape (o salir de la pantalla completa del navegador) lo vuelve
function completa(si) {
  document.body.classList.toggle("pc", si);
  document.querySelector(".bpc").setAttribute("aria-pressed", si);
  if (si && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  if (!si && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  acomodar();
}
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && document.body.classList.contains("pc")) completa(false); });
// Marcar un cambio desde el panel o desde comparar: las dos casillas quedan iguales
function marcar(k, si) {
  if (si) marcas[k] = marcas[k] || ""; else delete marcas[k];
  guardar();
  document.querySelectorAll('[data-k="' + k + '"]').forEach(x => { x.checked = si; });
  if (comparar) conFoco(pintarPanel); else { pintarPie(); const dd = $("estado"); if (dd) dd.textContent = estadoDe(D.opciones[actual]); }
  acomodar();
}
// Elegido: la página se cierra para que una versión nueva de la lámina no se confunda con esta. Si el navegador no
// deja cerrar la pestaña, queda «Listo» en su lugar. Lo marcado y escrito ya está en la elección: se olvida acá.
function terminar(que) {
  for (const k of Object.keys(marcas)) delete marcas[k];
  for (const k of Object.keys(notas)) delete notas[k];
  for (const k of Object.keys(descartes)) delete descartes[k];
  general = "";
  guardar();
  // Dentro de una sesión la lámina no se cierra: avisa a la sesión, que pasa a la lámina siguiente. Se puede volver
  // y elegir de nuevo hasta decidir la sesión.
  if (SESION && parent !== window) { parent.postMessage({ ds: "eleccion", lamina: D.nombre, eleccion: D.eleccion }, location.origin); avisar(T.listo + ": " + que); pintar(); return; }
  // cambiosSrv es de la página de la sesión: acá no existe (llamarlo tiraba error después de guardar, el catch de
  // elegir decía «el servidor no responde» con las notas ya borradas y el segundo clic guardaba sin ellas)
  cambiosLamina?.close();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  window.close();
  setTimeout(() => { document.body.className = ""; document.body.innerHTML = '<main class="fin"><h1>' + T.listo + ': ' + escH(que.charAt(0).toLowerCase() + que.slice(1)) + '</h1><p>' + T.claudeLoVe + '</p></main>'; document.title = T.listo + " · " + D.titulo; }, 200);
}
async function elegir(cual, iterar = false) {
  const ks = cual === "marcado" ? marcadas() : [];
  const cambios = ks.map(k => { const { o, i } = cambioDe(k); return o && i >= 0 ? { opcion: o.id, i, nota: marcas[k] || "" } : null; }).filter(Boolean);
  const soloNotas = cual === "notas" && !iterar;
  const opcion = cual && cual !== "marcado" && cual !== "notas" && !iterar ? cual : null;
  const desde = iterar && cual !== "marcado" ? cual : null;
  const conNota = Object.fromEntries(Object.entries(notas).filter(([, v]) => v.trim()));
  // «Ninguna me sirve» no manda lo marcado (sería elegirlo), pero sí lo escrito ahí: la nota de cada cambio va con las de su opción
  const ninguna = !cual && !iterar, sueltas = ninguna ? marcadas() : [];
  for (const k of sueltas) { const { o, i } = cambioDe(k), n = (marcas[k] || "").trim(); if (o && i >= 0 && n) conNota[o.id] = [conNota[o.id], o.cambios[i] + ": " + n].filter(Boolean).join("\\n"); }
  const ds = Object.keys(descartes), dsOp = ds.filter(k => k.startsWith("op:")).map(k => k.slice(3));
  const dsCambios = ds.filter(k => !k.startsWith("op:")).map(k => { const { o, i } = cambioDe(k); return o && i >= 0 ? { opcion: o.id, i } : null; }).filter(Boolean);
  let r;
  try {
    r = await fetch("/api/elegir", { method: "POST", signal: AbortSignal.timeout(10000), headers: { "content-type": "application/json" }, body: JSON.stringify({ lamina: D.nombre, opcion, iterar, desde, cambios, notas: conNota, soloNotas, descartes: { opciones: dsOp, cambios: dsCambios }, general: ks.length || sueltas.length ? general.trim() : "", nota: opcion ? (notas[opcion] || "").trim() : "" }) });
  } catch { return avisar(T.noGuardo + ": " + T.sinServidor); }
  if (!r.ok) return avisar(T.noGuardo + ": " + (await r.text()));
  // Guardado: lo que venga después ya no es «el servidor no responde» (un error acá no puede hacer que se vuelva a elegir sin las notas)
  D.eleccion = await r.json().catch(() => D.eleccion);
  terminar(iterar ? T.pediste + " " + (desde || [...new Set(cambios.map(c => c.opcion))].join(", ")) : opcion ? T.elegiste + " " + opcion : soloNotas ? T.soloNotasHecho : cambios.length ? T.elegiste + " " + cambios.length + " " + (cambios.length === 1 ? T.unCambio : T.variosCambios) : T.ningunaSirvio);
}
// Descartar (o recuperar) una opción entera ("op:C1") o un cambio: lo descartado no queda marcado
function descartar(k) {
  const fuera = !(k in descartes);
  if (fuera) descartes[k] = 1; else delete descartes[k];
  if (fuera) { const id = k.startsWith("op:") ? k.slice(3) : null; for (const m of Object.keys(marcas)) if (m === k || (id && m.split(":")[0] === id)) delete marcas[m]; }
  guardar();
  avisar(fuera ? T.descartadoAviso : T.recuperadoAviso);
  conFoco(() => { pintarEtq(); pintar(); });
}
document.addEventListener("click", ev => {
  const ds = ev.target.closest("[data-desc]"); if (ds) { ev.preventDefault(); return descartar(ds.dataset.desc); }
  const dOp = ev.target.closest("[data-desc-op]"); if (dOp) { ev.preventDefault(); return descartar("op:" + dOp.dataset.descOp); }
  if (ev.target.closest(".cambio, .etq input")) return;
  const carta = ev.target.closest(".carta"); if (carta && comparar) { actual = +carta.dataset.i; mem.set("actual", actual); return verComparar(false); }
  const op = ev.target.closest(".op"); if (op) { actual = +op.dataset.i; mem.set("actual", actual); return comparar ? verComparar(false) : ir(actual); }
  const el = ev.target.closest("[data-elegir]"); if (el) return elegir(el.dataset.elegir || null);
  const it = ev.target.closest("[data-iterar]"); if (it) return elegir(it.dataset.iterar, true);
  const a = ev.target.closest("[data-accion]")?.dataset.accion; if (!a) return;
  if (a === "anterior") ir(actual - 1);
  else if (a === "siguiente") ir(actual + 1);
  else if (a === "comparar") verComparar(!comparar);
  else if (a === "vista") cambiarVista();
  else if (a === "completa") completa(true);
  else if (a === "mas") zoomar(1.25);
  else if (a === "menos") zoomar(1 / 1.25);
  else if (a === "cien") tamanoReal();
  else if (a === "ajustar") ajustar();
  else if (a === "desmarcar") { for (const k of marcadas()) delete marcas[k]; guardar(); pintarEtq(); pintar(); }
});
document.addEventListener("change", ev => { const k = ev.target.dataset?.k; if (k) marcar(k, ev.target.checked); });
document.addEventListener("input", ev => {
  const t = ev.target;
  if (t.id === "general") { general = t.value; guardar(); return; }
  if (t === nota) { const antes = hayNotas(); notas[D.opciones[actual].id] = t.value; guardar(); if (antes !== hayNotas()) pintarPie(); return; }
  const k = t.dataset?.kn; if (!k) return;
  marcas[k] = t.value; guardar();
  document.querySelectorAll('[data-kn="' + k + '"]').forEach(x => { if (x !== t) x.value = t.value; });
  if (comparar) { const su = [...document.querySelectorAll(".marcados li")].find(li => li.dataset.km === k)?.querySelector(".su"); if (su) su.textContent = t.value ? T.cambio + ": " + t.value : ""; }
});
const tecla = e => {
  // Escribir en un campo no dispara atajos; una casilla marcada con el teclado, sí deja usarlos
  const escribiendo = e.target.matches?.("input:not([type=checkbox]),textarea,select,[contenteditable]");
  // Enter en el campo de la barra solo guarda la nota: escribir no elige (el 08 y el 17/12 una nota sola quedó como elección)
  if (e.target === nota && e.key === "Enter" && !e.isComposing) { e.preventDefault(); guardar(); return; }
  if (e.key === "Escape") { if (document.body.classList.contains("pc")) completa(false); else if (escribiendo) e.target.blur(); else if (comparar) verComparar(false); return; }
  if (escribiendo || e.ctrlKey || e.metaKey || e.altKey) return;
  // Barra espaciada apretada: arrastrar mueve el diseño (no sobre un botón o un enlace, donde la barra es un clic)
  if (e.key === " " && !e.target.matches?.("button,a,input,summary,[role=button]")) { document.body.classList.add("mueve"); e.preventDefault(); return; }
  const k = e.key.toLowerCase();
  if (e.repeat && !/^(arrow|[-+=_])/.test(k)) return;
  if (e.key === "ArrowRight") ir(actual + 1);
  else if (e.key === "ArrowLeft") ir(actual - 1);
  else if (/^[1-9]$/.test(e.key) && +e.key <= N) ir(+e.key - 1);
  else if (k === "g") verComparar(!comparar);
  else if (k === "v") cambiarVista();
  else if (k === "f") completa(!document.body.classList.contains("pc"));
  else if (e.key === "+" || e.key === "=") zoomar(1.25);
  else if (e.key === "-" || e.key === "_") zoomar(1 / 1.25);
  else if (e.key === "0") ajustar();
  else return;
  e.preventDefault();
};
document.addEventListener("keydown", tecla);
document.addEventListener("keyup", e => { if (e.key === " ") document.body.classList.remove("mueve"); });
addEventListener("blur", () => document.body.classList.remove("mueve", "agarrado"));

// Moverse y agrandar: Ctrl o ⌘ con la rueda (o pellizcar en el trackpad), pellizco con dos dedos, y arrastrar con la
// barra espaciadora apretada o con el botón del medio. La rueda común y las barras mueven la zona solas. Los mismos
// oyentes van en cada opción (un iframe se come los eventos que no se le reenvían), con las coordenadas pasadas a la ventana.
const toqueDist = ts => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
let arr = null, noClic = false, pellizco = null;
function entradas(d, f, parte) {
  const pt = e => { if (!f) return { x: e.clientX, y: e.clientY }; const r = f.getBoundingClientRect(), z = r.width / (f.offsetWidth || 1); return { x: r.left + e.clientX * z, y: r.top + e.clientY * z }; };
  const mover = e => {
    if (!arr) return;
    const p = pt(e), dx = p.x - arr.x, dy = p.y - arr.y;
    if (!arr.movido && Math.hypot(dx, dy) > 3) arr.movido = true;
    zona.scrollLeft -= dx; vertical().scrollTop -= dy; arr.x = p.x; arr.y = p.y;
  };
  const suelta = () => {
    if (!arr) return;
    if (arr.movido || document.body.classList.contains("mueve")) { noClic = true; setTimeout(() => { noClic = false; }, 80); }
    arr = null; document.body.classList.remove("agarrado");
  };
  if (parte !== "todo") { d.addEventListener("pointermove", mover); d.addEventListener("pointerup", suelta); d.addEventListener("pointercancel", suelta); }
  if (parte === "mover") return;
  d.addEventListener("wheel", e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); const p = pt(e);
    zoomar(Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 50 ? 0.01 : 0.0015)), p.x, p.y);
  }, { passive: false });
  d.addEventListener("mousedown", e => { if (e.button === 1) e.preventDefault(); });
  d.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch") return;
    if (e.button === 1 || (e.button === 0 && document.body.classList.contains("mueve"))) { e.preventDefault(); arr = { ...pt(e), movido: false }; document.body.classList.add("agarrado"); }
  });
  d.addEventListener("touchstart", e => { if (e.touches.length === 2) pellizco = { d: toqueDist(e.touches) || 1, z0: zm }; }, { passive: true });
  d.addEventListener("touchmove", e => {
    if (!pellizco || e.touches.length !== 2) return;
    e.preventDefault();
    const a = pt(e.touches[0]), b = pt(e.touches[1]), ds = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    zoomar(pellizco.z0 * ds / pellizco.d / zm, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }, { passive: false });
  d.addEventListener("touchend", e => { if (e.touches.length < 2) pellizco = null; }, { passive: true });
  if (f) { d.addEventListener("keydown", tecla); d.addEventListener("keyup", e => { if (e.key === " ") document.body.classList.remove("mueve"); }); }
}
entradas(zona, null, "todo"); entradas(document, null, "mover");
// Después de arrastrar (o con la barra apretada) no cuenta como clic: en comparar, un clic elige la carta
zona.addEventListener("click", ev => { if (noClic) { ev.stopPropagation(); ev.preventDefault(); } }, true);
addEventListener("resize", () => { sinAnimar(); acomodar(); });
// Si Claude cambia un archivo de la lámina, se recarga sola (lo escrito y marcado ya está guardado). Espera a que deje
// de escribir y a que la página nueva responda (un archivo a medio guardar la dejaría en un error sin vuelta), y deja
// el cursor y el desplazamiento donde estaban.
// Dentro de una sesión no abre su conexión: la abre la sesión por todas (el navegador deja 6 por servidor) y le avisa.
let tecleado = 0;
document.addEventListener("keydown", () => { tecleado = Date.now(); }, true);
document.addEventListener("input", () => { tecleado = Date.now(); }, true);
const K_LUGAR = "lugar:" + D.nombre;
function recargar() {
  clearTimeout(recargar.t);
  if (Date.now() - tecleado < 1500) { recargar.t = setTimeout(recargar, 500); return; }
  fetch(location.href, { cache: "no-store" }).then(r => {
    if (!r.ok) throw 0;
    const a = document.activeElement, campo = a?.matches?.("#nota,#general,.cnota") ? (a.id ? "#" + a.id : (a.closest(".etq") ? ".etq " : "#cuerpo ") + '[data-kn="' + a.dataset.kn + '"]') : null;
    try { sessionStorage.setItem(K_LUGAR, JSON.stringify({ campo, desde: campo && a.selectionStart, hasta: campo && a.selectionEnd, panel: $("cuerpo").scrollTop, x: zona.scrollLeft, y: vertical().scrollTop })); } catch {}
    location.reload();
  }).catch(() => { recargar.t = setTimeout(recargar, 1000); });
}
function volverAlLugar() {
  let l; try { l = JSON.parse(sessionStorage.getItem(K_LUGAR)); sessionStorage.removeItem(K_LUGAR); } catch {}
  if (!l) return;
  $("cuerpo").scrollTop = l.panel; zona.scrollLeft = l.x; vertical().scrollTop = l.y;
  const c = l.campo && document.querySelector(l.campo);
  if (c) { c.focus({ preventScroll: true }); c.setSelectionRange(l.desde, l.hasta); }
}
${ESCUCHAR}
const cambiosLamina = SESION ? null : escuchar(D.nombre, recargar);
if (SESION) addEventListener("message", ev => { if (ev.origin === location.origin && ev.data?.ds === "recargar") recargar(); });
// Abierta sin revisar: el aviso se va solo cuando el revisor termina y lo suyo quedó aplicado
if (D.revisando && !FOTO) { const mirar = setInterval(() => fetch("/api/revision/" + encodeURIComponent(D.nombre)).then(r => r.json()).then(r => { if (!r.pendiente) { clearInterval(mirar); $("revisando").hidden = true; } }).catch(() => {}), 3000); }
// Resaltar en la muestra lo que corresponde a un renglón de «cambios» (su "marca": un selector CSS). Se ve mientras el
// mouse está encima o el renglón tiene foco, y queda fijo al hacer clic o tocar, hasta elegir otro o tocarlo de nuevo.
// Las tarjetas de «De dónde sale» hacen lo mismo con la parte que sale de esa captura, y ahí aparece su número.
// La clave es <opción>|<renglón>; la de una tarjeta, <opción>|<renglones>|<número>.
// Se dibuja dentro del documento de la opción: un velo que oscurece el resto y un contorno azul, blanco y oscuro (se ve
// sobre cualquier fondo) que sigue a cada elemento aunque se mueva.
const REDUCIDO = matchMedia("(prefers-reduced-motion: reduce)");
const resalte = { hover: null, foco: null, fijo: null, mostrado: null, fila: null };
const MARCA_CSS = "#__ds-marca{position:absolute;left:0;top:0;pointer-events:none;z-index:2147483647;animation:__ds-ent .16s ease-out}" +
  "#__ds-marca .velo{position:absolute;left:0;top:0;background:rgba(14,16,40,.45)}" +
  "#__ds-marca .aro{position:absolute;border-radius:8px;outline:3px solid #4f6bff;box-shadow:0 0 0 5px #fff,0 0 0 7px #10122b,0 0 26px 8px rgba(91,115,255,.6);animation:__ds-pulso 1.1s ease-in-out infinite}" +
  "#__ds-marca .num{position:absolute;display:grid;place-items:center;box-sizing:border-box;border-radius:50%;border-style:solid;border-color:#fff;background:#3346c4;color:#fff;font-family:system-ui,sans-serif;font-weight:700;line-height:1;letter-spacing:0}" +
  "@keyframes __ds-ent{from{opacity:0}to{opacity:1}}" +
  "@keyframes __ds-pulso{50%{box-shadow:0 0 0 5px #fff,0 0 0 7px #10122b,0 0 36px 14px rgba(91,115,255,.85)}}" +
  "@media (prefers-reduced-motion:reduce){#__ds-marca,#__ds-marca .aro{animation:none}}";
const marcados = (d, sel) => { try { return [...d.querySelectorAll(sel)].filter(e => e.getClientRects().length && (!e.checkVisibility || e.checkVisibility({ visibilityProperty: true }))); } catch { return []; } };
function quitarMarca() {
  const m = resalte.mostrado; resalte.mostrado = null;
  if (m) try { m.d.getElementById("__ds-marca")?.remove(); } catch {}
}
// Pone el velo y los contornos donde están ahora los elementos (una demo los mueve y la opción se puede redibujar)
function dibujarMarca(m) {
  const d = m.d, de = d.documentElement, w = d.defaultView;
  if (!w || !d.body) return;
  const W = Math.max(d.body.scrollWidth, de.clientWidth), H = Math.max(d.body.scrollHeight, de.clientHeight);
  // Con 8 px de margen al borde, para que el contorno de algo pegado al costado no quede afuera
  const cajas = marcados(d, m.sel).map(e => { const r = e.getBoundingClientRect(), x = Math.max(r.left + w.scrollX - 5, 8), y = Math.max(r.top + w.scrollY - 5, 8);
    return { x, y, w: Math.max(Math.min(r.right + w.scrollX + 5, W - 8) - x, 8), h: Math.max(Math.min(r.bottom + w.scrollY + 5, H - 8) - y, 8) }; });
  // Los números miden siempre lo mismo en pantalla, con cualquier zoom del diseño
  const z = Math.max(m.f.getBoundingClientRect().width / (m.f.offsetWidth || 1), .1), firma = JSON.stringify([W, H, cajas, m.nums, z.toFixed(3)]);
  if (firma === m.firma) return;
  m.firma = firma;
  let raiz = d.getElementById("__ds-marca");
  if (!raiz) { raiz = d.createElement("div"); raiz.id = "__ds-marca"; raiz.innerHTML = "<style>" + MARCA_CSS + '</style><div class="velo"></div>'; de.appendChild(raiz); }
  raiz.style.display = cajas.length ? "" : "none";
  raiz.style.width = W + "px"; raiz.style.height = H + "px";
  // El velo cubre todo menos las cajas (agujeros en sentido contrario, así los que se superponen no se vuelven a oscurecer)
  const velo = raiz.querySelector(".velo"), hoyos = cajas.map(b => "M" + b.x + " " + b.y + "V" + (b.y + b.h) + "H" + (b.x + b.w) + "V" + b.y + "Z").join("");
  velo.style.width = W + "px"; velo.style.height = H + "px";
  velo.style.clipPath = "path(nonzero,'M0 0H" + W + "V" + H + "H0Z" + hoyos + "')";
  const aros = [...raiz.querySelectorAll(".aro")];
  cajas.forEach((b, i) => { const a = aros[i] || raiz.appendChild(Object.assign(d.createElement("div"), { className: "aro" }));
    Object.assign(a.style, { left: b.x + "px", top: b.y + "px", width: b.w + "px", height: b.h + "px" }); });
  aros.slice(cajas.length).forEach(a => a.remove());
  raiz.querySelectorAll(".num").forEach(n => n.remove());
  const lado = 26 / z;
  if (cajas.length) m.nums.forEach((n, i) => { const e = raiz.appendChild(Object.assign(d.createElement("div"), { className: "num", textContent: n }));
    Object.assign(e.style, { width: lado + "px", height: lado + "px", fontSize: 13 / z + "px", borderWidth: 2 / z + "px", left: Math.max(Math.min(cajas[0].x - lado / 2 + i * lado * 1.08, W - lado - 2), 2) + "px", top: Math.max(cajas[0].y - lado / 2, 2) + "px" }); });
}
function ponerMarca(k, adrede) {
  quitarMarca();
  const [id, is, num] = k.split("|"), n = D.opciones.findIndex(x => x.id === id), o = D.opciones[n], sel = is.split(",").map(i => o?.marcas?.[+i]).filter(Boolean).join(",");
  // Comparando, las capturas no están a la vista: un número no señalaría nada
  const nums = comparar || !o ? [] : num ? [+num] : citasDe(o).filter(c => c.is.includes(+is)).map(c => c.n);
  const f = cartas[n]?.c.querySelector("iframe"), d = f?.contentDocument;
  if (!sel || !d || !d.body || !marcados(d, sel).length) return;
  const m = resalte.mostrado = { k, d, f, sel, nums };
  dibujarMarca(m);
  const seguir = () => { if (resalte.mostrado !== m) return; dibujarMarca(m); requestAnimationFrame(seguir); };
  requestAnimationFrame(seguir);
  traer(adrede);
}
// Si lo marcado no está a la vista, la página se mueve hasta el primero
function traer(adrede) {
  const m = resalte.mostrado, el = m && marcados(m.d, m.sel)[0];
  if (!el) return;
  const f = m.f, fr = f.getBoundingClientRect(), z = fr.width / (f.offsetWidth || 1), r0 = el.getBoundingClientRect();
  const pc = document.body.classList.contains("pc"), zr = zona.getBoundingClientRect(), comp = fija();
  const arriba = fr.top + r0.top * z, abajo = fr.top + r0.bottom * z, izq = fr.left + r0.left * z, der = fr.left + r0.right * z;
  const libre0 = pc ? 0 : 60, libre1 = comp ? zr.bottom - 8 : innerHeight - (pc ? 0 : 96), libreI = comp ? zr.left : 0, libreD = comp ? zr.right : document.documentElement.clientWidth;
  const behavior = REDUCIDO.matches ? "auto" : "smooth";
  let dy = arriba < libre0 || abajo > libre1 ? (arriba + abajo) / 2 - (libre0 + libre1) / 2 : 0;
  let dx = izq < libreI || der > libreD ? (izq + der) / 2 - (libreI + libreD) / 2 : 0;
  // En comparar (y en el celular, donde se mueve la página entera) el renglón que se está usando se mueve junto con el
  // diseño. Ahí pasar el mouse no mueve nada: debajo del mouse quedaría otro renglón, que movería todo otra vez, y no
  // se podría marcar el siguiente. Con un clic, un toque o el teclado se mueve, sin sacar ese renglón de la vista.
  const fila = resalte.fila?.isConnected && resalte.fila.getClientRects().length ? resalte.fila : null;
  const tope = (d, a, b, lo, hi) => { if (!adrede) return 0; const min = b - hi, max = a - lo; return min > max ? 0 : Math.min(Math.max(d, min), max); };
  if (fila) {
    const rf = fila.getBoundingClientRect(), pie = $("pie");
    const pieArriba = getComputedStyle(pie).position === "fixed" ? pie.getBoundingClientRect().top - 8 : Infinity;
    if (dy && (!comp || zona.contains(fila))) dy = tope(dy, rf.top, rf.bottom, libre0, Math.min(libre1, pieArriba));
    if (dx && zona.contains(fila)) dx = tope(dx, rf.left, rf.right, libreI, libreD);
  }
  if (dx || (dy && comp)) zona.scrollBy({ left: dx, top: comp ? dy : 0, behavior });
  if (dy && !comp) scrollBy({ top: dy, behavior });
}
const pintarFijo = () => document.querySelectorAll("[data-cm]").forEach(li => li.classList.toggle("fijo", li.dataset.cm === resalte.fijo));
// El mouse encima gana, después el foco y, si no, lo que quedó fijo con un clic o un toque
function evaluar() {
  pintarFijo();
  const k = resalte.hover || resalte.foco || resalte.fijo;
  if (k === (resalte.mostrado?.k || null)) return;
  if (k) ponerMarca(k, k !== resalte.hover); else quitarMarca();
}
// Al pasar a otra opción o vista no queda nada resaltado; si la muestra se recargó, se vuelve a dibujar
function olvidarMarca() { resalte.hover = resalte.foco = resalte.fijo = null; evaluar(); }
function rehacerMarca(f) { if (resalte.mostrado?.f === f && resalte.mostrado.d !== f.contentDocument) { resalte.mostrado = null; evaluar(); } }
// El renglón que se está usando (no se saca de la vista al mostrar lo marcado)
const cmDe = ev => { const li = ev.target.closest?.("[data-cm]"); if (li) resalte.fila = li; return li?.dataset.cm || null; };
document.addEventListener("mouseover", ev => { const k = cmDe(ev); if (k !== resalte.hover) { resalte.hover = k; evaluar(); } });
document.documentElement.addEventListener("mouseleave", () => { resalte.hover = null; evaluar(); });
// Clic o toque en el renglón (su casilla recibe también los del texto): lo deja fijo, o lo suelta si ya lo estaba.
// Escribir su nota lo deja fijo.
document.addEventListener("click", ev => {
  const k = cmDe(ev), t = ev.target;
  if (!k || !(t.matches('input[type="checkbox"], .cnota') || t.closest("label")?.querySelector("input:disabled") || (t.closest(".fila") && !t.closest("a")))) return;
  if (k === resalte.fijo && !t.matches(".cnota")) return olvidarMarca();
  resalte.fijo = k; evaluar(); traer(true);
  // Marcar la casilla puede reacomodar las cartas: se vuelve a mirar cuando terminan de moverse
  setTimeout(() => { if (resalte.mostrado?.k === resalte.fijo) traer(true); }, 450);
});
document.addEventListener("focusin", ev => { const t = ev.target, k = cmDe(ev); if (k && (t.matches(":focus-visible") || t.classList.contains("cnota"))) { resalte.foco = k; evaluar(); } });
document.addEventListener("focusout", () => { resalte.foco = null; setTimeout(evaluar, 0); });
// Primera vez sin animar (que no se vea todo volando al cargar)
document.body.style.setProperty("--sale", "steps(1,start)");
document.querySelectorAll(".carta").forEach(c => c.style.transition = "none");
pintarEtq(); pintar(); { const t = T.vista + ": " + VISTAS[vista] + " (V)"; $("vista").title = t; $("vista").setAttribute("aria-label", t); }
requestAnimationFrame(() => requestAnimationFrame(() => { document.body.style.removeProperty("--sale"); document.querySelectorAll(".carta").forEach(c => c.style.transition = ""); volverAlLugar(); if (movido) avisar(T.quedoEnNota); }));
</script></body></html>`;
}

export function docIndice() {
  const t = textosDe(CONF.idioma);
  const ls = listar().sort((a, b) => (a.eleccion ? 1 : 0) - (b.eleccion ? 1 : 0) || a.nombre.localeCompare(b.nombre));
  const filas = ls.map(l => `<li><a class="fuerte" href="/l/${encodeURIComponent(l.nombre)}">${esc(l.titulo)}</a> <span class="meta" style="color:var(--t3)">${l.opciones.length} ${t.opcionesN}${l.eleccion?.soloNotas ? ` · ${t.soloNotasTab.toLowerCase()}` : l.eleccion ? ` · ${t.elegidaN} ${esc(l.eleccion.iterar ? t.iterando : l.eleccion.opcion || t.ninguna)}` : ` · ${t.sinElegir.toLowerCase()}`}</span></li>`).join("");
  const ses = listarSesiones().map(s => `<li><a class="fuerte" href="/s/${encodeURIComponent(s.nombre)}">${esc(s.titulo || s.nombre)}</a> <span class="meta" style="color:var(--t3)">${s.laminas.length} ${t.laminasN}${s.eleccion ? ` · ${esc({ confirmo: t.confirmaste, iterar: t.pedisteIterarTodo, nada: t.nadaTeGusto }[s.eleccion.que] || "")}` : ""}</span></li>`).join("");
  return `<!doctype html><html lang="${esc(CONF.idioma || "es")}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t.laminas)}</title>
<style>${SHELL_CSS}body{padding:32px}h1{margin:0 0 16px;font-size:22px}ul{list-style:none;padding:0;display:grid;gap:12px;margin-bottom:32px}a{color:var(--at)}</style></head>
<body>${ses ? `<h1>${esc(t.sesiones)}</h1><ul>${ses}</ul>` : ""}<h1>${esc(t.laminas)}</h1><ul>${filas || `<li>${esc(t.sinLaminas)}</li>`}</ul></body></html>`;
}

// La sesión: una pestaña por lámina (cada una con su página de elegir adentro, en su iframe) y una última, «Decidir»,
// con lo elegido en cada una, un comentario general y la decisión de toda la sesión. Claude espera esa decisión.
export function docSesion(s) {
  const t = textosDe(s.idioma, CONF.idioma);
  const items = s.laminas.map((n, i) => { const l = s.items[i]; return { nombre: n, titulo: l?.titulo || n, opciones: l ? l.opciones.map(o => ({ id: o.id, rotulo: o.rotulo || "" })) : [], eleccion: l ? eleccionEnSesion(s, l) : null }; });
  const datos = JSON.stringify({ nombre: s.nombre, titulo: s.titulo || s.nombre, items, T: t }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="${esc(s.idioma || CONF.idioma || "es")}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(s.titulo || s.nombre)} · ${esc(t.sesiones)}</title><style>${SHELL_CSS}
:root{--ses:52px}
body{overflow:hidden}
.ses{position:fixed;top:0;left:0;right:0;height:var(--ses);z-index:5;display:flex;align-items:center;gap:12px;padding:0 12px;background:var(--s);box-shadow:0 1px 0 var(--l)}
.ses h1{font-size:14px;font-weight:600;color:var(--t2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px;flex-shrink:0}
.tabs{display:flex;align-items:center;gap:4px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}
.tab{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 12px;border-radius:9px;white-space:nowrap;color:var(--t2);flex-shrink:0;transition:background-color .2s,color .2s}
.tab:focus-visible{outline:2px solid var(--a);outline-offset:-2px}
.tab[aria-selected=true]{background:var(--l2);color:var(--t)}
@media (hover:hover){.tab:hover{color:var(--t)}}
.tab .n{font-weight:600;font-variant-numeric:tabular-nums}
.tab .e{font-size:12px;font-weight:600;line-height:18px;padding:1px 7px;border-radius:6px;background:var(--l2);color:var(--t3)}
.tab[aria-selected=true] .e{background:var(--s)}
.tab .e.ok{background:var(--okc);color:var(--ok)}.tab .e.it{background:var(--ac);color:var(--at)}
.tab.decidir{margin-left:auto;font-weight:600;color:var(--t)}
.lam{position:fixed;top:var(--ses);left:0;width:100%;height:calc(100% - var(--ses));border:0;background:var(--f)}
.lam[hidden],#dec[hidden]{display:none}
#dec{position:fixed;top:var(--ses);left:0;right:0;bottom:0;overflow:auto;padding:48px 24px}
#dec .caja{max-width:640px;margin:0 auto;display:grid;gap:28px}
#dec h2{font-size:22px;line-height:1.25}
#dec h3{font-size:13px;font-weight:600;color:var(--t2);margin-bottom:4px}
.filas-dec li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:baseline;padding:12px 0;box-shadow:0 1px 0 var(--l)}
.filas-dec button{all:unset;cursor:pointer;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.filas-dec button:focus-visible{outline:2px solid var(--a);outline-offset:2px}
.filas-dec .det{color:var(--t2);text-align:right}
.filas-dec .det.no{color:var(--mi)}
#dec .botones{display:flex;flex-wrap:wrap;gap:8px}
#dec .falta{color:var(--mi)}
/* El aviso va abajo, sobre la barra de la lámina: arriba taparía su zoom */
.aviso{top:auto;bottom:96px;transform:translate(-50%,8px)}
body.en-dec .aviso{left:50%}
@media (max-width:900px){.aviso{left:50%}}
@media (max-width:700px){.ses h1{display:none}}
.fin{max-width:560px;margin:20vh auto;padding:0 24px;display:grid;gap:8px}
</style></head><body>
<header class="ses"><h1>${esc(s.titulo || s.nombre)}</h1><div class="tabs" id="tabs" role="tablist" aria-label="${esc(t.laminas)}"></div></header>
<div id="lams"></div>
<section id="dec" role="tabpanel" aria-label="${esc(t.decisiones)}" hidden></section>
<div class="aviso" id="aviso" role="status"></div>
<script>
const D = ${datos}, T = D.T, N = D.items.length;
const $ = id => document.getElementById(id);
const escH = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mem = { get(k) { try { return localStorage.getItem("sesion:" + D.nombre + ":" + k); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem("sesion:" + D.nombre + ":" + k) : localStorage.setItem("sesion:" + D.nombre + ":" + k, v); } catch {} } };
let actual = Math.min(+(mem.get("actual") || 0), N), comentario = mem.get("comentario") || "";
function avisar(t) { const a = $("aviso"); a.textContent = t; a.classList.add("ver"); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove("ver"), 2400); }
// Lo que muestra cada pestaña: la opción elegida, cuántos cambios, iterar o ninguna sirve
const corto = e => !e ? ["", T.sinElegirTab] : e.iterar ? ["it", T.iterarTab] : e.opcion ? ["ok", e.opcion] : e.soloNotas ? ["", T.soloNotasTab] : (e.cambios || []).length ? ["ok", e.cambios.length + " " + (e.cambios.length === 1 ? T.unCambio : T.variosCambios)] : ["", T.ningunaTab];
const largo = x => { const e = x.eleccion; if (!e) return T.sinElegirTab; if (e.iterar) return T.iterar + " " + (e.desde || []).join(", "); if (e.opcion) { const o = x.opciones.find(y => y.id === e.opcion); return T.elegiste + " " + e.opcion + (o?.rotulo ? " · " + o.rotulo : ""); } if (e.soloNotas) return T.soloNotasLargo; const c = e.cambios || []; return c.length ? T.elegiste + " " + c.length + " " + (c.length === 1 ? T.unCambio : T.variosCambios) + " " + T.de + " " + [...new Set(c.map(y => y.opcion))].join(", ") : T.ningunaSirvio; };
function pintarTabs() {
  $("tabs").innerHTML = D.items.map((x, i) => { const [c, txt] = corto(x.eleccion); return '<button class="tab" role="tab" id="tab' + i + '" data-i="' + i + '" aria-selected="' + (i === actual) + '" tabindex="' + (i === actual ? 0 : -1) + '"><span class="n">' + (i + 1) + '</span><span class="t">' + escH(x.titulo) + '</span><span class="e ' + c + '">' + escH(txt) + "</span></button>"; }).join("") +
    '<button class="tab decidir" role="tab" id="tab' + N + '" data-i="' + N + '" aria-selected="' + (actual === N) + '" tabindex="' + (actual === N ? 0 : -1) + '">' + T.decidir + "</button>";
}
function pintarDec() {
  const faltan = D.items.filter(x => !x.eleccion);
  $("dec").innerHTML = '<div class="caja"><header><h2>' + escH(D.titulo) + '</h2><p class="meta" style="color:var(--t2);margin-top:4px">' + T.eligeEnCada + "</p></header>" +
    "<section><h3>" + T.tuEleccion + '</h3><ul class="filas-dec">' + D.items.map((x, i) => '<li><button data-ir="' + i + '">' + (i + 1) + ". " + escH(x.titulo) + '</button><span class="det' + (x.eleccion ? "" : " no") + '">' + escH(largo(x)) + "</span></li>").join("") + "</ul></section>" +
    '<label class="general"><span>' + T.comentario + '</span><textarea id="comentario" rows="3" maxlength="2000" placeholder="' + escH(T.comentarioPh) + '">' + escH(comentario) + "</textarea></label>" +
    '<div class="botones"><button class="btn lleno" data-que="confirmo" title="' + escH(T.confirmoTitulo) + '"' + (faltan.length ? " disabled" : "") + ">" + T.confirmo + '</button><button class="btn borde" data-que="iterar" title="' + escH(T.iterarTodoTitulo) + '">' + T.iterarTodo + '</button><button class="btn borde" data-que="nada" title="' + escH(T.nadaGustoTitulo) + '">' + T.nadaGusto + "</button></div>" +
    (faltan.length ? '<p class="falta meta">' + T.faltaElegir + ": " + faltan.map(x => escH(x.titulo)).join(", ") + "</p>" : "") + "</div>";
}
// Cada lámina en su iframe, creado la primera vez que se abre su pestaña: al volver queda como estaba
function marco(i) {
  let f = document.querySelector('.lam[data-i="' + i + '"]');
  if (!f) {
    f = document.createElement("iframe");
    f.className = "lam"; f.dataset.i = i; f.title = D.items[i].titulo; f.allow = "fullscreen";
    f.setAttribute("role", "tabpanel"); f.setAttribute("aria-labelledby", "tab" + i);
    f.src = "/l/" + encodeURIComponent(D.items[i].nombre) + "?sesion=" + encodeURIComponent(D.nombre);
    $("lams").appendChild(f);
  }
  return f;
}
function ir(i, foco) {
  actual = Math.max(0, Math.min(i, N)); mem.set("actual", actual);
  pintarTabs();
  document.querySelectorAll(".lam").forEach(f => { f.hidden = +f.dataset.i !== actual; });
  $("dec").hidden = actual !== N;
  document.body.classList.toggle("en-dec", actual === N);
  if (actual < N) marco(actual).hidden = false; else pintarDec();
  if (foco) $("tab" + actual).focus();
  $("tab" + actual).scrollIntoView({ block: "nearest", inline: "nearest" });
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.i !== undefined) ir(+b.dataset.i);
  else if (b.dataset.ir !== undefined) ir(+b.dataset.ir);
  else if (b.dataset.que) decidir(b.dataset.que);
});
$("tabs").addEventListener("keydown", ev => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
  if (d) { ev.preventDefault(); ir((actual + d + N + 1) % (N + 1), true); }
  else if (ev.key === "Home" || ev.key === "End") { ev.preventDefault(); ir(ev.key === "Home" ? 0 : N, true); }
});
document.addEventListener("input", ev => { if (ev.target.id === "comentario") { comentario = ev.target.value; mem.set("comentario", comentario); } });
// Eligió en una lámina: se anota en su pestaña y se pasa a la siguiente sin responder (o a «Decidir» si ya están todas)
addEventListener("message", ev => {
  if (ev.origin !== location.origin || ev.data?.ds !== "eleccion") return;
  const i = D.items.findIndex(x => x.nombre === ev.data.lamina);
  if (i < 0) return;
  D.items[i].eleccion = ev.data.eleccion;
  pintarTabs();
  const sig = Array.from({ length: N }, (_, k) => (i + 1 + k) % N).find(k => !D.items[k].eleccion);
  setTimeout(() => { ir(sig ?? N); avisar(sig === undefined ? T.todasElegidas : T.siguienteLamina + D.items[sig].titulo); }, 700);
});
async function decidir(que) {
  try {
    const r = await fetch("/api/sesion", { method: "POST", signal: AbortSignal.timeout(10000), headers: { "content-type": "application/json" }, body: JSON.stringify({ sesion: D.nombre, que, nota: comentario.trim() }) });
    if (!r.ok) return avisar(T.noGuardo + ": " + (await r.text()));
    mem.set("comentario", null); mem.set("actual", null);
    cambiosSrv.close();
    window.close();
    setTimeout(() => { document.body.innerHTML = '<main class="fin"><h1>' + T.listo + ": " + escH({ confirmo: T.confirmaste, iterar: T.pedisteIterarTodo, nada: T.nadaTeGusto }[que].toLowerCase()) + '</h1><p>' + T.claudeLoVe + "</p></main>"; document.body.style.overflow = "auto"; }, 200);
  } catch { avisar(T.noGuardo + ": " + T.sinServidor); }
}
// Si Claude rearma la sesión (otra vuelta), la página se recarga sola
${ESCUCHAR}
// Una lámina que cambió se recarga sola en su pestaña (si ya se abrió); si cambió la sesión, la página entera
const cambiosSrv = escuchar(D.nombre, ev => {
  if (!ev.data.startsWith("lamina:")) return location.reload();
  document.querySelector('.lam[src*="/l/' + encodeURIComponent(ev.data.slice(7)) + '?"]')?.contentWindow.postMessage({ ds: "recargar" }, location.origin);
});
ir(actual);
</script></body></html>`;
}


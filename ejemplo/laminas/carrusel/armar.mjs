// Arma F1…F6.html: la misma cabeza de grupo y las mismas notas; cambia solo cómo se mueve. node armar.mjs
import fs from "node:fs";
const ATRAS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4l-4 4 4 4"/></svg>';
const ADELANTE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4l4 4-4 4"/></svg>';
const PLEGAR = '<svg class="flecha" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';
const flechas = clase => `<button class="ir ${clase}" data-ir="-1" aria-label="Anteriores">${ATRAS}</button><button class="ir ${clase}" data-ir="1" aria-label="Siguientes">${ADELANTE}</button>`;
const cabeza = (der = "") => `<div class="cabeza">${PLEGAR}<h2 class="grande-titulo-de-seccion">Para tu bolsillo</h2><span class="cuenta texto-meta-fuerte">12</span>${der ? `<div class="der">${der}</div>` : ""}</div>`;
const grupo = (cuerpo, extra = "") => `<link rel="stylesheet" href="carrusel.css">\n<section class="grupo" data-carrusel${extra}>\n${cuerpo}\n</section>\n<script src="carrusel.js"></script>\n`;

const OPCIONES = {
  F1: grupo(`${cabeza()}<div class="pista"></div>
<div class="abajo">${flechas("icono")}<div class="marca puntos" data-puntos></div></div>`),
  F2: grupo(`${cabeza()}<div class="pista"></div>
<div class="abajo">${flechas("icono")}<span class="marca texto-meta cuenta-abajo" data-cuenta></span></div>`),
  F3: grupo(`${cabeza()}<div class="sobre"><div class="pista"></div>${flechas("")}</div>
<div class="al-centro"><div class="puntos" data-puntos></div></div>`),
  F4: grupo(`${cabeza(`<span class="texto-meta" data-cuenta></span>${flechas("icono")}`)}<div class="pista"></div>`),
  F5: grupo(`${cabeza()}<div class="pista asoma"></div>
<div class="abajo">${flechas("icono")}<div class="barra" data-barra><span></span></div></div>`),
  F6: grupo(`${cabeza()}<div class="tiras"><div class="pista"></div><button class="ir tira" data-ir="-1" aria-label="Anteriores">${ATRAS}</button><button class="ir tira" data-ir="1" aria-label="Siguientes">${ADELANTE}</button></div>`, " data-numerada"),
};
for (const [id, html] of Object.entries(OPCIONES)) fs.writeFileSync(new URL(`./${id}.html`, import.meta.url), html);
console.log("listas:", Object.keys(OPCIONES).join(" "));

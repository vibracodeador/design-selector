// Arma P1…P6.html: los mismos planes de Turnero, con los mismos textos; cambia solo cómo se presentan. node armar.mjs
import fs from "node:fs";

const PLANES = [
  { id: "gratis", nombre: "Gratis", mes: 0, para: "Para empezar a tomar turnos por internet", cta: "Empezar gratis",
    trae: ["1 profesional", "Hasta 50 turnos por mes", "Tu página para reservar", "La agenda en el celular"] },
  { id: "pro", nombre: "Pro", mes: 12, para: "Para que los clientes no se olviden del turno", cta: "Probar 14 días",
    trae: ["1 profesional", "Turnos sin límite", "Recordatorio automático un día antes", "Seña al reservar", "Ficha de cada cliente con su fórmula de color"] },
  { id: "equipo", nombre: "Equipo", mes: 29, para: "Para el salón con varias sillas", cta: "Probar 14 días",
    trae: ["Hasta 6 profesionales", "Todo lo de Pro", "Una agenda por profesional", "Comisiones de cada profesional", "Caja del día"] },
];
// Lo que trae cada plan, para las tablas: 1 = sí, 0 = no, o el texto
const FILAS = [
  ["Agenda", [["Profesionales", "1", "1", "Hasta 6"], ["Turnos por mes", "50", "Sin límite", "Sin límite"], ["Tu página para reservar", 1, 1, 1], ["Una agenda por profesional", 0, 0, 1]]],
  ["Clientes", [["Recordatorio automático un día antes", 0, 1, 1], ["Seña al reservar", 0, 1, 1], ["Ficha con la fórmula de color", 0, 1, 1]]],
  ["El negocio", [["Caja del día", 0, 0, 1], ["Comisiones de cada profesional", 0, 0, 1], ["Resumen del mes", "Básico", "Completo", "Por profesional"]]],
];

const num = n => (n % 1 ? n.toFixed(2).replace(".", ",") : String(n));
const anual = p => num(Math.round(p.mes * 0.8 * 100) / 100), alAnio = p => num(Math.round(p.mes * 0.8 * 12 * 100) / 100);
const ICONO = {
  si: '<svg class="ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  baja: '<svg class="ic baja" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const precio = (p, clase = "") => p.mes === 0
  ? `<div class="precio ${clase}"><span class="moneda">USD</span><span class="texto-precio">0</span><span class="texto-meta cada">para siempre</span></div>`
  : `<div class="precio ${clase}"><span class="moneda">USD</span><span class="texto-precio" data-mes="${num(p.mes)}" data-anual="${anual(p)}">${num(p.mes)}</span><span class="texto-meta cada" data-mes="por mes" data-anual="por mes · USD ${alAnio(p)} al año">por mes</span></div>`;
const boton = (p, lleno) => `<a class="boton texto-accion ${lleno ? "lleno" : "borde"}" href="#" style="--plan:var(--${p.id})">${p.cta}</a>`;
const lista = (items, p) => `<ul class="trae">${items.map(t => `<li class="texto-base">${ICONO.si.replace('class="ic"', `class="ic" style="color:var(--${p.id})"`)}<span>${t}</span></li>`).join("")}</ul>`;
const nombre = p => `<h2 class="nombre texto-titulo-plan"><span class="tinte" style="--plan:var(--${p.id})" aria-hidden="true"></span>${p.nombre}</h2>`;
const periodo = (clase = "") => `<div class="periodo ${clase}" role="group" aria-label="Forma de pago"><button type="button" class="texto-meta-fuerte" aria-pressed="true" data-periodo="mes">Por mes</button><button type="button" class="texto-meta-fuerte" aria-pressed="false" data-periodo="anual">Por año <span class="ahorro">20 % menos</span></button></div>`;
const cabecera = `<header class="cabecera"><span class="marca">turnero<span class="punto" aria-hidden="true"></span></span><nav class="texto-meta-fuerte"><a href="#">Funciones</a><a href="#" aria-current="page">Precios</a><a href="#">Entrar</a></nav></header>`;
const entrada = (extra = "") => `<div class="entrada"><div><h1 class="texto-titulo">Empezá gratis. Pagá cuando pases los 50 turnos por mes.</h1><p class="texto-entrada">Pro y Equipo tienen 14 días de prueba, sin tarjeta.</p></div>${extra}</div>`;
const celda = (v, p) => v === 1 ? `<span class="si" style="color:var(--${p.id})">${ICONO.si}<span class="vh">Sí</span></span>` : v === 0 ? `<span class="no" aria-label="No">—</span>` : `<span class="texto-base">${v}</span>`;
const pagina = (cuerpo, clase) => `<div class="pagina ${clase}">\n${cabecera}\n${cuerpo}\n</div>\n<script src="planes.js"></script>\n<script src="turnero.js"></script>\n`;

// Tabla de lo que trae cada plan; cabeza: "corta" (nombre y precio) o "completa" (con botón)
const tabla = cabeza => `<div class="marco"><table class="tabla">
<thead><tr><th scope="col" class="vacia"><span class="vh">Qué trae</span></th>${PLANES.map(p => `<th scope="col" class="col-${p.id}">${nombre(p)}${cabeza === "completa" ? `<p class="texto-meta para">${p.para}</p>${precio(p, "chico")}${boton(p, p.id === "pro")}` : `<span class="texto-meta precio-corto">${p.mes ? `USD <b data-mes="${num(p.mes)}" data-anual="${anual(p)}">${num(p.mes)}</b> por mes` : "USD 0"}</span>`}</th>`).join("")}</tr></thead>
${FILAS.map(([g, filas]) => `<tbody><tr class="grupo"><th scope="rowgroup" colspan="4" class="texto-meta-fuerte">${g}</th></tr>${filas.map(([n, ...v]) => `<tr><th scope="row" class="texto-base">${n}</th>${v.map((x, i) => `<td class="col-${PLANES[i].id}">${celda(x, PLANES[i])}</td>`).join("")}</tr>`).join("")}</tbody>`).join("\n")}
</table></div>`;

const OPCIONES = {
  // Tres columnas en una misma hoja, Pro en el medio y resaltado
  P1: pagina(`${entrada(periodo())}
<div class="tres">${PLANES.map(p => `<section class="plan plan-${p.id}${p.id === "pro" ? " destacado" : ""}">${p.id === "pro" ? '<span class="sello texto-meta-fuerte">Recomendado</span>' : ""}${nombre(p)}<p class="texto-base para">${p.para}</p>${precio(p)}${boton(p, p.id === "pro")}${lista(p.trae, p)}</section>`).join("")}</div>`, "op-tres"),

  // Tarjetas cortas y, debajo, la tabla agrupada con todo
  P2: pagina(`${entrada(periodo())}
<div class="tres cortas">${PLANES.map(p => `<section class="plan plan-${p.id}${p.id === "pro" ? " destacado" : ""}">${p.id === "pro" ? '<span class="sello texto-meta-fuerte">Recomendado</span>' : ""}${nombre(p)}<p class="texto-base para">${p.para}</p>${precio(p)}${boton(p, p.id === "pro")}</section>`).join("")}</div>
<h2 class="texto-titulo-plan subtitulo">Todo lo que trae cada plan</h2>
${tabla("corta")}`, "op-tabla-abajo"),

  // Una sola tabla: los planes en columnas, con precio y botón arriba
  P3: pagina(`${entrada(periodo())}
${tabla("completa")}`, "op-solo-tabla"),

  // Primero la pregunta por el tamaño del salón; el plan que corresponde va grande
  P4: pagina(`${entrada(periodo())}
<div class="asistente" data-asistente>
  <div class="pregunta"><p class="texto-titulo-plan" id="cuantas">¿Cuántas personas atienden en tu salón?</p>
  <div class="tamanos" role="radiogroup" aria-labelledby="cuantas">${[["uno", "Solo yo"], ["equipo", "De 2 a 6"], ["mas", "Más de 6"]].map(([v, t], i) => `<button type="button" role="radio" class="texto-accion" aria-checked="${i === 0}" data-tamano="${v}">${t}</button>`).join("")}</div></div>
  <div class="respuesta" data-respuesta="uno">
    <section class="plan plan-pro grande">${nombre(PLANES[1])}<p class="texto-entrada para">${PLANES[1].para}</p>${precio(PLANES[1])}${boton(PLANES[1], true)}${lista(PLANES[1].trae, PLANES[1])}</section>
    <aside class="otra"><p class="texto-meta-fuerte">Si recién empezás</p>${nombre(PLANES[0])}${precio(PLANES[0], "chico")}<p class="texto-base">${PLANES[0].trae.slice(0, 2).join(" · ")}</p>${boton(PLANES[0], false)}</aside>
  </div>
  <div class="respuesta" data-respuesta="equipo" hidden>
    <section class="plan plan-equipo grande">${nombre(PLANES[2])}<p class="texto-entrada para">${PLANES[2].para}</p>${precio(PLANES[2])}${boton(PLANES[2], true)}${lista(PLANES[2].trae, PLANES[2])}</section>
    <aside class="otra"><p class="texto-meta-fuerte">Si cada uno lleva su propia cuenta</p>${nombre(PLANES[1])}${precio(PLANES[1], "chico")}<p class="texto-base">Un Pro por profesional</p>${boton(PLANES[1], false)}</aside>
  </div>
  <div class="respuesta" data-respuesta="mas" hidden>
    <section class="plan grande charla"><p class="texto-titulo-plan">Para más de 6 profesionales armamos el plan con vos</p><p class="texto-entrada para">Contanos cuántas sillas y sucursales tenés.</p><a class="boton texto-accion lleno" href="#" style="--plan:var(--tinta)">Escribinos</a></section>
  </div>
  <details class="todos"><summary class="texto-accion">Ver los tres planes juntos ${ICONO.baja}</summary><ul>${PLANES.map(p => `<li>${nombre(p)}<span class="texto-base">${p.para}</span><span class="texto-base-fuerte">${p.mes ? `USD ${num(p.mes)} por mes` : "USD 0"}</span></li>`).join("")}</ul></details>
</div>`, "op-asistente"),

  // La agenda del salón muestra qué cambia con cada plan
  P5: pagina(`${entrada()}
<div class="muestra" data-muestra>
  <div class="elegir">
    ${periodo()}
    <div class="planes-lista" role="radiogroup" aria-label="Plan">${PLANES.map(p => `<button type="button" role="radio" aria-checked="${p.id === "pro"}" data-plan="${p.id}" class="fila-plan" style="--plan:var(--${p.id});--plan-claro:var(--${p.id}-claro)"><span class="nombre texto-titulo-plan"><span class="tinte" aria-hidden="true"></span>${p.nombre}</span>${precio(p, "chico")}<span class="texto-meta para">${p.para}</span></button>`).join("")}</div>
    ${PLANES.map(p => `<div class="cta" data-cta="${p.id}"${p.id === "pro" ? "" : " hidden"}>${boton(p, true)}</div>`).join("")}
  </div>
  <figure class="agenda" aria-label="Así se ve tu agenda con el plan elegido"><figcaption class="texto-meta-fuerte"><span>Sábado 14</span><span class="aviso-plan" data-aviso></span></figcaption><div class="dia" data-dia></div><div class="pie-agenda texto-meta" data-pie></div></figure>
</div>`, "op-agenda"),

  // En el celular: Pro abierto, los otros plegados; el botón queda abajo, a mano
  P6: pagina(`<div class="entrada"><h1 class="texto-titulo">Empezá gratis. Pagá cuando pases los 50 turnos por mes.</h1><p class="texto-base">Pro y Equipo: 14 días de prueba, sin tarjeta.</p>${periodo()}</div>
<div class="acordeon">${PLANES.map(p => `<details name="planes" class="plan-${p.id}" style="--plan:var(--${p.id})"${p.id === "pro" ? " open" : ""}><summary>${nombre(p)}${precio(p, "chico")}${ICONO.baja}</summary><p class="texto-base para">${p.para}</p>${lista(p.trae, p)}</details>`).join("")}</div>
<div class="barra-fija"><span class="texto-meta"><b class="texto-base-fuerte" data-elegido>Pro</b><span data-elegido-precio>USD 12 por mes</span></span><a class="boton texto-accion lleno" href="#" style="--plan:var(--pro)" data-elegido-boton>Probar 14 días</a></div>`, "op-celular"),
};

const aqui = new URL(".", import.meta.url);
for (const [id, html] of Object.entries(OPCIONES)) fs.writeFileSync(new URL(`${id}.html`, aqui), html);
// Los datos que usa turnero.js (agenda de P5 y barra de P6), para que no se desparejen con los de acá
fs.writeFileSync(new URL("planes.js", aqui), `// Generado por armar.mjs\nwindow.PLANES = ${JSON.stringify(PLANES.map(p => ({ id: p.id, nombre: p.nombre, mes: p.mes, anual: anual(p), cta: p.cta })))};\n`);
console.log("listas:", Object.keys(OPCIONES).join(" "));

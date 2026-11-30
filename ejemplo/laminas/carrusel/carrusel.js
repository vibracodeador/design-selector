// Lo común a las 6 opciones: las notas de un grupo (de la más importante a la menos) y cómo se mueven.
// Las tarjetas son iguales en todas; cambia solo cómo se pasa de unas a otras. Flechas, puntos, cuenta, barra y
// números se actualizan con el desplazamiento de la pista (sirve también el panel táctil).
// Diarios, notas y cifras son inventados para el ejemplo.
const NOTAS = [
  { d: "Diario del Valle", l: "País", f: "Mié 25", t: "La carne subió 4 % en el mes y el lomo fue el corte con más aumento" },
  { d: "La Gaceta Andina", l: "Ciudad", f: "Vie 27", t: "La bolsa de papa de 25 kg ya cuesta el doble que en marzo en el mercado central" },
  { d: "Cocina Abierta", l: "Consejo", f: "Sáb 28", t: "Cómo bajar el costo de un plato sin cambiar la receta: cinco ideas que funcionan", img: "img/mercado.svg", g: 1 },
  { d: "El Observador Sur", l: "País", f: "Jue 26", t: "El aceite de girasol aumentó 8 % y los mayoristas avisan otra suba" },
  { d: "Radio Cumbre", l: "País", f: "Dom 29", t: "Los locales chicos de comida cierran el año con más deudas que el anterior" },
  { d: "Cámara de Comercio", l: "País", f: "Lun 23", t: "Charla gratis por videollamada sobre costos y precios de la carta", img: "img/charla.svg", g: 1 },
  { d: "La Gaceta Andina", l: "Provincia", f: "Sáb 28", t: "Los comercios piden bajar las tasas municipales antes de la temporada de verano" },
  { d: "Diario del Valle", l: "Provincia", f: "Mar 24", t: "La luz para comercios sube 6 % en diciembre en toda la provincia" },
  { d: "El Observador Sur", l: "Provincia", f: "Jue 26", t: "Cambia el calendario de vencimientos de impuestos para los locales de comida" },
  { d: "La Gaceta Andina", l: "Ciudad", f: "Lun 23", t: "El gas envasado subió 5 % y la garrafa de 10 kg ya es la más cara del año" },
  { d: "Radio Cumbre", l: "País", f: "Dom 22", t: "Las apps de envíos suben la comisión a los locales chicos desde enero" },
  { d: "Diario del Valle", l: "Provincia", f: "Sáb 21", t: "El pan y la harina vuelven a subir: 7 % en un mes" },
];
const GUARDADA = '<span class="guardada" aria-label="Guardada"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M4 2.5h8v11l-4-3-4 3z"/></svg></span>';
const SUAVE = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

function tarjeta(n, i, numerada) {
  const chapa = `<span class="chapa${n.l === "Ciudad" ? " sr" : ""} texto-meta-fuerte">${n.l}</span>`;
  const cuerpo = n.img
    ? `<img class="foto" src="${n.img}" alt=""><div class="cuerpo"><div class="meta texto-meta">${chapa}<span class="diario texto-meta-fuerte">${n.d}</span><span class="sep"></span><span>${n.f}</span>${n.g ? GUARDADA : ""}</div><h3 class="titular texto-base-fuerte">${n.t}</h3></div>`
    : `<div class="cuerpo"><span class="fuente-grande grande-titulo-de-seccion">${n.d}</span><div class="meta texto-meta">${chapa}<span>${n.f}</span></div><h3 class="titular texto-base-fuerte">${n.t}</h3></div>`;
  const nota = `<article class="nota${n.img ? "" : " suelta"}">${cuerpo}</article>`;
  const etiqueta = `role="group" aria-roledescription="nota" aria-label="${i + 1} de ${NOTAS.length}"`;
  return numerada
    ? `<div class="item con-numero" ${etiqueta}><span class="orden texto-accion" aria-hidden="true">${i + 1}</span>${nota}</div>`
    : `<div class="item" ${etiqueta}>${nota}</div>`;
}

for (const g of document.querySelectorAll("[data-carrusel]")) {
  const pista = g.querySelector(".pista");
  const numerada = "numerada" in g.dataset;
  // Entre 10 y 20 notas por grupo (menos si no hay tantas)
  let hasta = Math.min(NOTAS.length, 20);
  g.setAttribute("role", "region");
  g.setAttribute("aria-roledescription", "carrusel");
  g.setAttribute("aria-label", g.querySelector("h2").textContent);
  pista.tabIndex = 0;
  pista.setAttribute("aria-label", "Notas, de la más importante a la menos");
  // Anuncia la tanda al terminar de moverse (WAI-ARIA APG: carrusel sin auto-avance)
  const aviso = document.createElement("p");
  aviso.setAttribute("role", "status");
  aviso.className = "solo-lector";
  g.append(aviso);
  let anunciado = "", espera;
  let items = [];
  const pintar = () => {
    pista.innerHTML = NOTAS.slice(0, hasta).map((n, i) => tarjeta(n, i, numerada)).join("") +
      (hasta < NOTAS.length ? `<div class="item"><button class="nota resto"><span class="grande-numero-que-pide-atencion">${NOTAS.length - hasta} más</span><span class="texto-base">las menos importantes</span><span class="texto-accion ver">Ver todas</span></button></div>` : "");
    items = [...pista.children];
  };
  pintar();
  const paso = () => items[1].offsetLeft - items[0].offsetLeft;
  const porVista = () => Math.max(1, Math.floor((pista.clientWidth + 16) / paso()));
  const primero = () => Math.round(pista.scrollLeft / paso());
  const ir = (idx, suave = true) => {
    idx = Math.max(0, Math.min(idx, items.length - 1));
    pista.scrollTo({ left: items[idx].offsetLeft - items[0].offsetLeft, behavior: suave ? SUAVE() : "auto" });
  };
  const actualizar = () => {
    const max = pista.scrollWidth - pista.clientWidth, pv = porVista(), p = primero();
    const alPrincipio = pista.scrollLeft <= 2, alFinal = pista.scrollLeft >= max - 2;
    g.querySelectorAll("[data-ir='-1']").forEach(b => b.setAttribute("aria-disabled", alPrincipio));
    g.querySelectorAll("[data-ir='1']").forEach(b => b.setAttribute("aria-disabled", alFinal));
    // Cuenta en notas (la tarjeta «3 más» no cuenta): «1 a 3 de 9»
    const desde = Math.min(p + 1, hasta), ultimo = Math.min(p + pv, hasta);
    const texto = `${desde} a ${ultimo} de ${NOTAS.length}`;
    g.querySelectorAll("[data-cuenta]").forEach(c => (c.textContent = texto));
    clearTimeout(espera);
    espera = setTimeout(() => { if (texto !== anunciado) { aviso.textContent = anunciado ? `Notas ${texto}` : ""; anunciado = texto; } }, 300);
    const puntos = g.querySelector("[data-puntos]");
    if (puntos) {
      // Una por tanda de notas; la tarjeta «3 más» no suma una tanda (se llega con la última)
      const tandas = Math.ceil(hasta / pv);
      const act = alFinal ? tandas - 1 : Math.min(tandas - 1, Math.floor(p / pv));
      puntos.setAttribute("role", "group");
      puntos.setAttribute("aria-label", "Tandas de notas");
      if (puntos.children.length !== tandas) puntos.innerHTML = Array.from({ length: tandas }, (_, i) => `<button aria-label="Tanda ${i + 1} de ${tandas}" data-tanda="${i}"></button>`).join("");
      [...puntos.children].forEach((r, i) => r.setAttribute("aria-current", i === act));
    }
    const barra = g.querySelector("[data-barra] span");
    if (barra) barra.style.transform = `scaleX(${max ? (pista.scrollLeft + pista.clientWidth) / pista.scrollWidth : 1})`;
  };
  g.addEventListener("click", e => {
    const b = e.target.closest("[data-ir]");
    if (b && b.getAttribute("aria-disabled") !== "true") ir(primero() + +b.dataset.ir * porVista());
    const r = e.target.closest("[data-tanda]");
    if (r) ir(+r.dataset.tanda * porVista());
    if (e.target.closest(".resto")) { const desde = hasta; hasta = NOTAS.length; pintar(); actualizar(); ir(desde); items[desde].tabIndex = -1; items[desde].focus({ preventScroll: true }); }
  });
  pista.addEventListener("keydown", e => {
    if (e.target === pista && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); ir(primero() + (e.key === "ArrowRight" ? 1 : -1) * porVista(), false); }
  });
  pista.addEventListener("scroll", actualizar, { passive: true });
  addEventListener("resize", actualizar);
  actualizar();
}

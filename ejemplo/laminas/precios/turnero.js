// Lo que se mueve en las opciones: por mes / por año, el tamaño del salón (P4), la agenda por plan (P5) y la barra
// del celular (P6). Los planes salen de planes.js, que arma armar.mjs.
(() => {
  const PLANES = window.PLANES || [];
  const plan = id => PLANES.find(p => p.id === id);
  let periodo = "mes";

  // Por mes / por año: todos los precios de la página cambian juntos
  const pintarPrecios = () => {
    document.querySelectorAll("[data-mes][data-anual]").forEach(el => { el.textContent = el.dataset[periodo === "mes" ? "mes" : "anual"]; });
    document.querySelectorAll("[data-periodo]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.periodo === periodo)));
    pintarBarra();
  };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-periodo]");
    if (b) { periodo = b.dataset.periodo; pintarPrecios(); }
  });

  // Un grupo de radios hecho con botones: clic y flechas
  const radios = (sel, al) => {
    const bs = [...document.querySelectorAll(sel)];
    const elegir = b => { bs.forEach(x => { x.setAttribute("aria-checked", String(x === b)); x.tabIndex = x === b ? 0 : -1; }); al(b); };
    bs.forEach((b, i) => {
      b.tabIndex = b.getAttribute("aria-checked") === "true" ? 0 : -1;
      b.addEventListener("click", () => elegir(b));
      b.addEventListener("keydown", e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        e.preventDefault(); const n = bs[(i + d + bs.length) % bs.length]; n.focus(); elegir(n);
      });
    });
  };

  // P4: según cuántas personas atienden, se ve un plan grande
  radios("[data-tamano]", b => document.querySelectorAll("[data-respuesta]").forEach(r => { r.hidden = r.dataset.respuesta !== b.dataset.tamano; }));

  // P5: la agenda del sábado con el plan elegido
  const dia = document.querySelector("[data-dia]");
  const SOLO = [["Vos", [[0, 2, "Romina", "Color y corte"], [3, 1, "Jorge", "Corte"], [4, 3, "Sofi", "Mechas"], [8, 1, "Brenda", "Brushing"]]]];
  const SALON = [
    ["Caro", [[0, 2, "Romina", "Color y corte"], [4, 3, "Sofi", "Mechas"]]],
    ["Lu", [[1, 1, "Jorge", "Corte"], [2, 3, "Nati", "Alisado"], [8, 1, "Brenda", "Brushing"]]],
    ["Mati", [[2, 1, "Tomás", "Corte y barba"], [5, 2, "Gaby", "Color"]]],
  ];
  const AVISO = { gratis: "Te quedan 12 de 50 turnos este mes", pro: "4 recordatorios enviados ayer", equipo: "3 profesionales, una agenda cada uno" };
  const PIE = {
    gratis: "Con Pro, cada turno sale con recordatorio el día antes y seña al reservar.",
    pro: "<b>Ficha de Romina:</b> rubio ceniza 9.1 con matizador violeta, 35 minutos de pose.",
    equipo: "<b>Caja del día:</b> USD 312 · comisiones: Caro USD 48, Lu USD 41, Mati USD 35.",
  };
  const pintarAgenda = id => {
    if (!dia) return;
    const muestra = dia.closest("[data-muestra]");
    muestra.className = muestra.className.replace(/\s*plan-\w+/g, "") + " plan-" + id;
    const cols = id === "equipo" ? SALON : SOLO, conMarcas = id !== "gratis";
    dia.style.setProperty("--cols", cols.length);
    let h = "";
    for (let i = 0; i < 5; i++) h += `<span class="linea" style="grid-row:${2 + i * 2}"></span><span class="hora" style="grid-row:${2 + i * 2}">${9 + i}:00</span>`;
    cols.forEach(([quien, turnos], c) => {
      h += `<span class="prof" style="grid-column:${c + 2};grid-row:1">${quien}</span>`;
      for (const [desde, largo, cliente, que] of turnos)
        h += `<div class="turno${largo === 1 ? " corto" : ""}" style="grid-column:${c + 2};grid-row:${desde + 2} / span ${largo}"><b>${cliente}</b><span>${que}</span>${conMarcas && largo > 1 ? `<span class="marcas"><span class="marca-t">Confirmó</span><span class="marca-t sena">Seña USD 5</span></span>` : ""}</div>`;
    });
    dia.innerHTML = h;
    document.querySelector("[data-aviso]").textContent = AVISO[id];
    document.querySelector("[data-pie]").innerHTML = PIE[id];
    document.querySelectorAll("[data-cta]").forEach(x => { x.hidden = x.dataset.cta !== id; });
  };
  radios("[data-plan]", b => pintarAgenda(b.dataset.plan));
  if (dia) pintarAgenda(document.querySelector('[data-plan][aria-checked="true"]')?.dataset.plan || "pro");

  // P6: la barra de abajo dice qué plan está abierto
  function pintarBarra() {
    const abierto = document.querySelector(".acordeon details[open]");
    const nombre = document.querySelector("[data-elegido]");
    if (!abierto || !nombre) return;
    const p = plan(abierto.className.replace(/.*plan-(\w+).*/, "$1"));
    if (!p) return;
    nombre.textContent = p.nombre;
    document.querySelector("[data-elegido-precio]").textContent = p.mes ? `USD ${periodo === "mes" ? p.mes : p.anual} por mes` : "USD 0, para siempre";
    const b = document.querySelector("[data-elegido-boton]");
    b.textContent = p.cta; b.style.setProperty("--plan", `var(--${p.id})`);
  }
  document.querySelectorAll(".acordeon details").forEach(d => d.addEventListener("toggle", pintarBarra));
  pintarPrecios();
})();

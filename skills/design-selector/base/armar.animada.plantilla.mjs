// Arma las opciones de «__NOMBRE__» (lámina de algo que se MUEVE). Igual en todas: DATOS y cuerpo(). Cambia SOLO lo de OPCIONES.
// Los helpers (esc, ico, copiar, plata, pct, datos, demo) vienen de la base del proyecto: no se reescriben acá.
// Cada opción trae su demo(), en bucle y con el mismo código de la opción. Hovers y estados: prender() y apagar(), sin
// cursor. El cursor dibujado (cursor, ir, apretar, soltar) es solo para arrastrar.
// La demo se copia a la página como texto: no puede usar variables de este archivo (los selectores van escritos adentro).
import { lamina } from "__BASE__/lamina.mjs";

const L = lamina(import.meta.url);
const { esc } = L;

// El contenido real (textos, datos, estados), igual en todas las opciones.
const DATOS = {
  // titulo: "…",
};

// Lo que distingue a cada opción: un objeto por id de lamina.json. `demo`: lo que se ve moverse en esa opción.
const OPCIONES = {
__OPCIONES__
};

// Ejemplo de demo (arrastrar una tarjeta a otra columna). Se escribe una por opción, en OPCIONES, como `demo: async (…) => {…}`.
const DEMO_EJEMPLO = async ({ cursor, ir, pausa, apretar, soltar }) => {
  cursor({ x: 40, y: 40 });
  await ir(".tarjeta", 600);   // selector, elemento o { x, y } de pantalla
  await apretar();
  await ir(".columna-2", 900); // pointermove reales en el camino
  await pausa(250);
  await soltar();
  await pausa(900);
};

const cuerpo = (id, o) => `<main class="pagina">
  <h1>${esc(DATOS.titulo ?? id)}</h1>
  ${L.demo(o.demo ?? DEMO_EJEMPLO, { reiniciar: o.reiniciar })}
</main>`;

L.armar(OPCIONES, cuerpo);

// Arma las opciones de «__NOMBRE__». Igual en todas: DATOS y cuerpo(). Cambia SOLO lo de OPCIONES. node armar.mjs
// Los helpers (esc, ico, copiar, plata, pct, datos) vienen de la base del proyecto: no se reescriben acá.
import { lamina } from "__BASE__/lamina.mjs";

const L = lamina(import.meta.url);
const { esc } = L;

// El contenido real (textos, datos, estados), igual en todas las opciones.
const DATOS = {
  // titulo: "…",
};

// Lo que distingue a cada opción: un objeto por id de lamina.json.
const OPCIONES = {
__OPCIONES__
};

const cuerpo = (id, o) => `<main class="pagina">
  <h1>${esc(DATOS.titulo ?? id)}</h1>
</main>`;

L.armar(OPCIONES, cuerpo);

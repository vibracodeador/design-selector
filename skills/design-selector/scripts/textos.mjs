// Los textos fijos de la página de elegir, en castellano y en inglés. El idioma sale de "idioma" en lamina.json o en
// laminas.config.json ("es", "es-AR", "en", "en-US"…): lo que empieza con "es" va en castellano y el resto, en inglés.
export const TEXTOS = {
  es: {
    laminas: "Láminas", sinLaminas: "Todavía no hay láminas.", opcionesN: "opciones", elegidaN: "elegida", ninguna: "ninguna", sinElegir: "Sin elegir",
    zoomMas: "Agrandar (+)", zoomMenos: "Achicar (−)", zoomReal: "Tamaño real, 100 %", zoomAjustar: "Ajustar: ver entera (0)", zoom: "Zoom del diseño",
    completa: "Pantalla completa (F)", completaTitulo: "Pantalla completa (F). Escape vuelve",
    opciones: "Opciones", anterior: "Anterior", siguiente: "Siguiente", cambiosEsta: "Cambios para esta opción",
    verJuntas: "Ver todas juntas (G)", paraDecidir: "Para decidir",
    vista: "Vista", vistas: { auto: "ajustada a la pantalla", ancho: "ancho completo", entera: "entera" },
    loQueTrajiste: "Lo que trajiste: ",
    recomendada: "Recomendada", tuya: "La tuya", estandar: "Estándar", sinRef: "Sin referencias", conRef: "Con referencias",
    elegida: "Elegida", partesElegidas: "Partes elegidas", elegisteParte: "Elegiste partes",
    cambioMarcado: "cambio marcado", cambiosMarcados: "cambios marcados",
    queCambiarias: "Qué le cambiarías (opcional)", cambioPara: "Cambio para", opcion: "Opción",
    teclas: "Flechas o 1 a 9 cambian de opción, V cambia la vista, G las muestra juntas y F pone pantalla completa (Escape la saca). + y − agrandan o achican el diseño (también Ctrl o ⌘ con la rueda, o pellizcando), 0 lo ajusta; para moverte, la rueda, o arrastrá con la barra espaciadora o el botón del medio.",
    cambio: "Cambio", vacio: "Marcá al lado de cada opción los cambios que querés. Podés juntar partes de varias. Tocá una opción para verla entera.",
    tusNotas: "Tus notas", loQueMarcaste: "Lo que marcaste", verCaptura: "Ver la captura de",
    tipo: "Tipo", estado: "Estado", queTrae: "Características", porQue: "Por qué funciona", deDonde: "De dónde sale",
    elegirMarcado: "Elegir lo marcado", elegir: "Elegir", unCambio: "cambio", variosCambios: "cambios", de: "de", y: "y",
    desmarcar: "Desmarcar todo", generales: "Cambios generales", generalesPh: "Lo que va para todas, no para una opción",
    iterar: "Iterar sobre", iterarCorto: "Iterar", iterarMarcado: "Iterar sobre lo marcado", iterarTitulo: "No elige: Claude arma otra lámina partiendo de esto, con tus notas", iterarMarcadoTitulo: "No elige: Claude arma otra lámina partiendo de lo marcado, con tus notas y los cambios generales", pediste: "Pediste otra vuelta sobre", iterando: "otra vuelta",
    ningunaSirve: "Ninguna me sirve", cambiosPara: "Cambios para", opcional: "(opcional)",
    listo: "Listo", claudeLoVe: "Claude ya lo ve. Podés cerrar esta pestaña.",
    elegiste: "Elegiste", ningunaSirvio: "Marcaste que ninguna sirve", noGuardo: "No se pudo guardar", sinServidor: "el servidor no responde.",
    descartar: "Descartar", descartarOpcion: "Descartar la opción", recuperar: "Recuperar", descartada: "Descartada",
    descartarTitulo: "No me gusta: Claude no lo vuelve a usar en las láminas siguientes", recuperarTitulo: "Volver a tenerlo en cuenta",
    descartadoAviso: "Descartado: Claude no lo vuelve a usar", recuperadoAviso: "Vuelve a contar",
  },
  en: {
    laminas: "Option boards", sinLaminas: "No boards yet.", opcionesN: "options", elegidaN: "chosen", ninguna: "none", sinElegir: "Not chosen",
    zoomMas: "Zoom in (+)", zoomMenos: "Zoom out (−)", zoomReal: "Actual size, 100 %", zoomAjustar: "Fit: see it whole (0)", zoom: "Design zoom",
    completa: "Full screen (F)", completaTitulo: "Full screen (F). Escape goes back",
    opciones: "Options", anterior: "Previous", siguiente: "Next", cambiosEsta: "Changes for this option",
    verJuntas: "See them all (G)", paraDecidir: "To decide",
    vista: "View", vistas: { auto: "fit to screen", ancho: "full width", entera: "whole" },
    loQueTrajiste: "What you brought: ",
    recomendada: "Recommended", tuya: "Yours", estandar: "Standard", sinRef: "No references", conRef: "With references",
    elegida: "Chosen", partesElegidas: "Parts chosen", elegisteParte: "You chose parts",
    cambioMarcado: "change marked", cambiosMarcados: "changes marked",
    queCambiarias: "What would you change (optional)", cambioPara: "Change for", opcion: "Option",
    teclas: "Arrows or 1 to 9 switch options, V changes the view, G shows them all and F goes full screen (Escape exits). + and − zoom the design (also Ctrl or ⌘ with the wheel, or pinching), 0 fits it; to move around use the wheel, or drag with the space bar or the middle button.",
    cambio: "Change", vacio: "Next to each option, tick the changes you want. You can mix parts of several. Click an option to see it whole.",
    tusNotas: "Your notes", loQueMarcaste: "What you ticked", verCaptura: "See the screenshot of",
    tipo: "Type", estado: "Status", queTrae: "Features", porQue: "Why it works", deDonde: "Where it comes from",
    elegirMarcado: "Choose what's ticked", elegir: "Choose", unCambio: "change", variosCambios: "changes", de: "from", y: "and",
    desmarcar: "Untick all", generales: "General changes", generalesPh: "What applies to all of them, not to one option",
    iterar: "Iterate on", iterarCorto: "Iterate", iterarMarcado: "Iterate on what's ticked", iterarTitulo: "Doesn't choose: Claude builds another board starting from this, with your notes", iterarMarcadoTitulo: "Doesn't choose: Claude builds another board starting from what's ticked, with your notes and the general changes", pediste: "You asked for another round on", iterando: "another round",
    ningunaSirve: "None of these work", cambiosPara: "Changes for", opcional: "(optional)",
    listo: "Done", claudeLoVe: "Claude can see it now. You can close this tab.",
    elegiste: "You chose", ningunaSirvio: "You marked that none of them work", noGuardo: "Couldn't save", sinServidor: "the server isn't responding.",
    descartar: "Discard", descartarOpcion: "Discard the option", recuperar: "Bring back", descartada: "Discarded",
    descartarTitulo: "I don't like it: Claude won't use it again in the next boards", recuperarTitulo: "Take it into account again",
    descartadoAviso: "Discarded: Claude won't use it again", recuperadoAviso: "It counts again",
  },
};

export const idiomaDe = (...preferidos) => {
  const i = String(preferidos.find(Boolean) || "es").toLowerCase();
  return i.startsWith("es") ? "es" : "en";
};
export const textosDe = (...preferidos) => TEXTOS[idiomaDe(...preferidos)];

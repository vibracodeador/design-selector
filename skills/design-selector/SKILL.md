---
name: design-selector
description: Arma las opciones de una decisión de diseño (un componente, un patrón, una pantalla, un texto) como láminas en HTML que el usuario mira en su navegador y elige con «Elijo esta»; Claude lee la elección y solo la elegida pasa a Figma o al código. Obliga a investigar antes de dibujar (cada opción con su fuente leída, el estándar sacado de contar referencias capturadas con Playwright). Usar cuando hay que decidir entre variantes de diseño y la decisión es del usuario ("mostrame opciones", "dame alternativas", "¿cómo podría ser…?", "comparemos", "armá variantes"), antes de dibujar opciones en Figma, y cuando el usuario pide elegir algo visual.
---

# design-selector: láminas de opciones en HTML

Una **lámina** es una página local con las opciones de **una** decisión de diseño, lado a lado o de a una a tamaño
real. El usuario toca «Elijo esta» (con una nota opcional) o «Ninguna me sirve», y la elección queda en un archivo
que Claude lee. Dibujar las opciones en HTML es mucho más barato que en Figma, y a Figma o al código pasa solo la
elegida.

## Comandos

`S` = `<carpeta de esta skill>/scripts/laminas.mjs` (la carpeta es la que Claude Code muestra como «Base directory»
al cargar la skill). Siempre se corre **desde la raíz del proyecto del usuario**, porque las láminas viven ahí.

```
node S nueva <nombre> <letra> <cantidad> [--ancho 960]   # carpeta laminas/<nombre>/ con lamina.json, A1.html… y estilo.css
node S investigar <nombre> [ref…]                       # captura las "referencias" de lamina.json → referencias/hoja.png
node S foto <nombre> [--opcion A1] [--ancho 1920]        # captura de la lámina (o de una opción) para revisarla
node S abrir <nombre>                                    # levanta el servidor y la abre en el navegador; imprime el link
node S esperar <nombre> --tope 900                       # termina cuando el usuario elige (código 2 si vence el tope)
node S leer <nombre>                                     # la elección guardada
node S parar                                             # apaga el servidor (después de cambiar laminas.config.json)
```

- Requisitos: Node 18 o más nuevo. `foto` e `investigar` usan Playwright (del proyecto o global); si falta, el script
  dice cómo instalarlo (`npm i -g playwright` y `npx playwright install chromium`). Avisale al usuario antes de instalar.
- Cada proyecto tiene su servidor en `127.0.0.1` desde el puerto 4747; si está ocupado usa el siguiente. La lista de
  láminas está en la raíz del servidor (`abrir` sin nombre).
- Si el usuario cambia un archivo de la lámina, la página se recarga sola, sin perder la nota que estaba escribiendo.

## Configuración del proyecto (opcional): `laminas.config.json` en la raíz

```json
{ "carpeta": "laminas", "tokens": "src/styles/tokens.css", "letras": "src/fonts", "fondo": "#ffffff", "idioma": "es-AR", "puerto": 4747, "anchoPorDefecto": 960 }
```

- `tokens`: uno o varios archivos, que cada opción recibe en `sistema.css`. Puede ser un **`.css`** del proyecto (sus
  variables y clases; se incluye tal cual, y sus `url()` relativas siguen andando) o un **`.txt` de Figma**: se pega
  `scripts/leer-figma.js` en `use_figma` (solo lectura) sobre el archivo del sistema de diseño y se guarda lo que
  devuelve. De ahí salen las variables con su nombre de código y una clase por estilo de texto
  (`Texto/Meta fuerte` → `.texto-meta-fuerte`).
- `letras`: la carpeta con los woff2 del proyecto, para que la letra se vea real también en la captura.
- Sin configuración, todo anda igual pero sin los tokens del proyecto: en ese caso, copiá en el `estilo.css` de la
  lámina los valores reales del proyecto (colores, medidas y letra). Nunca uses colores inventados.

## Camino de una decisión

1. **¿Hace falta una lámina?** Si una regla del proyecto, una guía de diseño o algo ya decidido resuelve la duda,
   no se pregunta. **Una lámina = una pregunta**: si hay tres dudas, son tres láminas (tres carpetas).
2. **Investigar antes de dibujar.** Nunca se inventan opciones sin mirar cómo se resuelve hoy:
   - Leer (WebFetch o WebSearch) las **librerías más usadas** del componente (3 o más), las guías que apliquen
     (WAI-ARIA APG, Material, Apple HIG) y **sitios reales conocidos** que lo usen (2 o más).
   - Anotarlas en `"referencias"` de `lamina.json` y correr `investigar`. Mirar `referencias/hoja.png` (una sola
     imagen con todas las capturas). Con `"selector"` se captura el componente; con `"buscar"`, una expresión regular
     que lleva a la vista el primer botón o link que coincide (si agarra otra cosa, afinala).
   - Si una página no se puede leer (bloqueo, login, 403, captura vacía), **decírselo al usuario** con el motivo y
     proponer otra fuente. No seguir como si nada.
3. **El estándar se decide contando.** La opción que más se repite entre las fuentes capturadas es la `"estandar": true`,
   y su `fuente` nombra todas esas fuentes (al menos dos sitios distintos). Nunca se decide por lo que trajo el usuario
   ni por una sola fuente. Lo que trajo el usuario va como **su propia opción** (`fuente: "usuario: …"`).
4. **Las opciones** (de 3 a 6):
   - El mismo contenido real en todas. Cambia solo lo que se está decidiendo.
   - Cada `rotulo` dice **qué cambia y dónde, en lo que se ve** («flechas abajo a la izquierda, puntos a la derecha»),
     sin nombres internos ni de librerías. Si se aparta de algo ya decidido en el proyecto, lo dice.
   - Una o dos opciones que no salen de copiar (si está instalada, con la skill `antialgorithm`), con
     `fuente: "propia: <la razón del proyecto>"`.
   - `nueva` arma la carpeta; cada `A1.html` lleva **solo el cuerpo** (`sistema.css` y `estilo.css` ya están cargados;
     imágenes y scripts, al lado, con rutas relativas). Si las opciones comparten mucho, un script que las genere
     (como `armar.mjs` del ejemplo) evita que se desparejen.
5. **Revisar antes de mostrar.** `foto` (y `foto --opcion A1` a tamaño real). Mirar la captura: textos que se cortan,
   contraste, foco visible, áreas de toque, que solo cambie lo que se decide. Si están instaladas, pasarla por las
   skills de diseño del usuario (por ejemplo `impeccable`, `hallmark`, `emil-design-eng`, `modern-web-guidance`).
   Si `foto` avisa «Letras que no cargaron», arreglar eso antes de seguir.
6. **Mostrar y esperar.** `abrir <nombre>`. `abrir` **se niega (código 4)** si falta el estándar, una fuente o un
   rótulo: completar y volver a abrir. Después, `esperar <nombre> --tope 900` en segundo plano (Bash con
   `run_in_background`). En el chat van el link y una línea de qué se decide. Cuando el usuario elige, el aviso llega
   solo, con la opción y la nota: aplicar la nota.
7. **Solo la elegida sigue**: a Figma (si el usuario trabaja ahí) o al código, con los componentes y estilos reales
   del proyecto. La lámina queda como registro (`eleccion.json` y `historial.jsonl`).

## `lamina.json`

```json
{
  "titulo": "F · Moverse entre las notas de un grupo",
  "pregunta": "Qué se decide, con qué contenido y qué probar. Termina en la pregunta.",
  "ancho": 840,
  "columnas": 2,
  "referencias": [
    { "nombre": "swiper-flechas", "url": "https://swiperjs.com/demos/020-navigation/core.html", "ancho": 1100, "alto": 560 },
    { "nombre": "splide", "url": "https://splidejs.com/", "selector": ".splide", "cuantas": 2 },
    { "nombre": "apple-store", "url": "https://www.apple.com/store", "buscar": "next|siguiente" }
  ],
  "opciones": [
    { "id": "F1", "rotulo": "Qué cambia y dónde", "fuente": "usuario: la página que trajo, https://…" },
    { "id": "F2", "rotulo": "…", "fuente": "https://… y https://… (lo que más se repite)", "estandar": true },
    { "id": "F3", "rotulo": "…", "fuente": "propia: la razón del proyecto", "ancho": 390 }
  ]
}
```

- `ancho`: el ancho real de la muestra en píxeles (una opción puede tener el suyo, por ejemplo un celular a 390).
  La página muestra una opción por vez, entera y estirada al ancho de la pantalla. Abajo va una
  barra flotante para pasar de una a otra (‹ C1 de 4 ›) con la descripción corta; al tocarla sale un panel del costado
  con la pregunta, pastillas, fuentes con la captura de cada referencia, la nota y «Elijo». La barra arranca plegada en una lengüeta y el panel cerrado.
  Comparar pone todas en una sola pantalla. Teclas: flechas o 1 a 9, G compara, I abre el panel, B pliega la barra, H esconde todo.
- `columnas`: cuántas opciones por fila en el modo comparar (por defecto, hasta 4 en una fila).
- `"confirmacion": true`: una lámina con una sola opción para confirmar lo que el usuario ya eligió. No se controla.
- La elección queda en `eleccion.json`: `{ opcion, rotulo, nota, hora }` (`opcion: null` = «ninguna me sirve»).

El repo trae un ejemplo completo en `ejemplo/` (seis formas de moverse en un carrusel de notas). Para verlo:
`cd ejemplo` y `node ../skills/design-selector/scripts/laminas.mjs abrir carrusel`.

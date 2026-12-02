# design-selector

Skill para [Claude Code](https://claude.com/claude-code): cuando hay que decidir algo de diseño, Claude arma las
opciones como **láminas en HTML**, vos las mirás en tu navegador y elegís una entera o **marcás cambios sueltos de
varias**, cada uno con lo que le cambiarías. Claude lee tu elección y sigue solo con eso, en Figma o en el código.

![Lámina de ejemplo: seis formas de moverse entre las notas de un carrusel, con el panel de la derecha: qué trae cada opción con su casilla, por qué funciona y de dónde sale](docs/lamina.png)

## Por qué

- **Más barato que Figma.** Dibujar 4 o 6 variantes en Figma para tirar casi todas cuesta mucho. En HTML salen
  rápido, se pueden tocar (flechas, teclado, panel táctil) y a Figma pasa una sola.
- **Investiga antes de dibujar.** Cada opción dice de dónde sale (los links leídos, «propia: la razón» o «usuario: lo
  que trajiste»), y las referencias se capturan con Playwright mostrando el patrón de verdad. Una es la
  **recomendada**. «Estándar» aparece solo cuando un estándar publicado lo fija (WAI-ARIA, Material, Apple HIG); si no,
  la opción dice si tiene referencias o no. Si falta algo de eso, la lámina no se abre.
- **Con fundamentos.** Cada opción trae al menos un principio de diseño probado que la sostiene (leyes de UX,
  heurísticas de Nielsen, WCAG, Material, Apple HIG), con su link.
- **Una lámina, una pregunta.** Cada lámina compara una sola cosa. El rótulo dice en pocas palabras qué distingue a
  cada opción y debajo va la lista de lo que trae, para marcar lo que querés de cada una sin abrirlas. Con algo marcado,
  el panel suma un campo «Cambios generales» para lo que va para todas las opciones y no para una.
- **Con tus tokens.** Las opciones usan los colores, medidas y letras de tu proyecto: un CSS que ya tengas o las
  variables y estilos de texto de tu archivo de Figma.

## Instalar

En Claude Code:

```
/plugin marketplace add vibracodeador/design-selector
/plugin install design-selector@vibracodeador
```

O a mano: copiá la carpeta `skills/design-selector` en `~/.claude/skills/` (para todos tus proyectos) o en
`.claude/skills/` de un proyecto.

Hace falta Node 18 o más nuevo. Para las capturas (`foto` e `investigar`), Playwright:

```
npm i -g playwright
npx playwright install chromium
```

## Usar

No hace falta aprender comandos: pedile a Claude algo como «mostrame opciones para la paginación», «¿cómo podría ser
el encabezado?» o «armá variantes del botón». La skill le marca el camino:

1. Decide si hace falta preguntar (si una regla ya lo resuelve, no).
2. Lee y captura referencias: librerías, guías y sitios reales.
3. Arma de 3 a 6 opciones con el mismo contenido, cada una con su rótulo y su fuente.
4. Saca una captura y la revisa antes de mostrártela.
5. Te pasa el link y espera tu elección.
6. Sigue solo con la elegida.

Los comandos, por si querés usarlos vos (desde la raíz de tu proyecto):

```
node <skill>/scripts/laminas.mjs nueva paginacion A 4      # laminas/paginacion/ con lamina.json, A1.html…A4.html
node <skill>/scripts/laminas.mjs investigar paginacion     # capturas de las referencias → referencias/hoja.png
node <skill>/scripts/laminas.mjs foto paginacion           # captura de la lámina
node <skill>/scripts/laminas.mjs abrir paginacion          # la abre en el navegador
node <skill>/scripts/laminas.mjs leer paginacion           # qué elegiste
```

### Configuración (opcional)

`laminas.config.json` en la raíz de tu proyecto:

```json
{
  "carpeta": "laminas",
  "tokens": "src/styles/tokens.css",
  "letras": "src/fonts",
  "idioma": "es-AR"
}
```

`tokens` puede ser un CSS de tu proyecto o el `.txt` que devuelve `scripts/leer-figma.js` pegado en el MCP de Figma
(`use_figma`): las variables salen con su nombre de código y cada estilo de texto pasa a ser una clase. Detalle en
[`SKILL.md`](skills/design-selector/SKILL.md).

## Ejemplo

`ejemplo/` es un proyecto chico con una lámina: seis formas de moverse entre las notas de un carrusel. Diarios y
notas son inventados; las imágenes son dibujos.

```
npm install            # solo para el ejemplo: trae Playwright
cd ejemplo
node ../skills/design-selector/scripts/laminas.mjs abrir carrusel
```

## Para videos: reel-selector

El mismo marketplace trae [reel-selector](https://github.com/vibracodeador/reel-selector): la ficha de un video corto
antes de crearlo, con las voces y la música sonando en un celular.

```
/plugin install reel-selector@vibracodeador
```

## Privacidad

Todo corre en tu máquina. El servidor escucha solo en `127.0.0.1` y no responde a pedidos de otras páginas. Lo único
que sale a internet son las páginas de referencia que `investigar` abre con Playwright.

## In English

A Claude Code skill: design options are built as HTML boards that you compare in your browser. You pick one, or tick
single changes from several options and note what you'd change in each. Claude reads your choice and only that moves
on to Figma or code. Every option must cite the sources it was researched from and at least one proven design
principle with its link, and one is recommended. An option is marked as the standard only when a published standard
or platform guideline (WAI-ARIA, Material, Apple HIG) sets it. The skill and its messages are in Spanish.

## Licencia

[MIT](LICENSE) © vibracodeador

# Catálogo de estilos

Estéticas para la lámina de estética (SKILL.md, «Estética»): cada estilo tiene una **ficha** (`<estilo>.md`: cómo se
siente, para qué sirve y para qué no, letras, color, forma, composición, qué evitar y sitios reales que lo usan) y una
**plantilla** (`<estilo>.tokens.css`: las variables de abajo con valores que pasan WCAG AA).

**De dónde salen las reglas.** De una fuente leída cuando existe (NN/g, Wikipedia; el link está en la ficha) y de
**medir los sitios de referencia**: cada uno se capturó con Playwright (sin carteles de cookies ni de país) y se le
midieron letra, peso, mayúsculas, espaciado, colores y botón. Lo medido está en cada ficha. Las letras de esos sitios
casi siempre son pagas: la plantilla usa una libre de Google Fonts parecida y la ficha dice cuál reemplaza.

| Estilo | Se siente | Lo usan (referencias) | No va para |
|---|---|---|---|
| [suizo](suizo.md) | ordenado, claro, serio | muebles, editoriales, estudios, afiches | algo tierno o de chicos |
| [minimal](minimal.md) | limpio, moderno, confiable | software, apps, servicios digitales | un negocio que vende calidez o barrio |
| [oscuro](oscuro.md) | técnico, premium, nocturno | herramientas de software, IA | público general (claro por defecto) |
| [editorial](editorial.md) | culto, pausado, con historia | revistas, cultura, gastronomía de autor | ventas rápidas, urgencias |
| [neobrutalismo](neobrutalismo.md) | directo, joven, sin vueltas | creadores, marcas jóvenes, productos digitales | salud, bancos, lujo |
| [taller-clasico](taller-clasico.md) | de oficio, duro, de toda la vida | ropa de trabajo, talleres, ferreterías | tecnología, belleza |
| [industrial](industrial.md) | potente, técnico, profesional | herramientas, construcción, repuestos | gastronomía, cuidado personal |
| [calido](calido.md) | cercano, artesanal, de barrio | panaderías, cafés, restaurantes | software, finanzas |
| [jugueton](jugueton.md) | amable, alegre, fácil | educación, bienestar, apps de consumo | lujo, servicios serios |
| [elegante](elegante.md) | caro, calmo, cuidado | hoteles, perfumes, cosmética, autos de alta gama | precios bajos, urgencias |
| [pop](pop.md) | ruidoso, con humor, de marca | bebidas, cosmética joven, consumo masivo | instituciones, salud |

## Las variables (el contrato)

Todas las plantillas definen las mismas, así el mismo HTML se ve en cualquier estilo. `base.css` las usa para el
texto, los botones, las tarjetas y las etiquetas; copiala al `estilo.css` de la lámina y sumale el armado de la pantalla.

| Variable | Qué es |
|---|---|
| `--bg`, `--surface` | fondo de la página y de tarjetas o bandas |
| `--text`, `--muted` | texto y texto secundario (los dos ≥ 4,5:1 sobre el fondo y la superficie) |
| `--accent`, `--on-accent` | color de acción y el texto que va encima (≥ 4,5:1) |
| `--line` | bordes y filetes |
| `--font-display`, `--font-body` | letra de títulos y de texto |
| `--display-weight`, `--display-case`, `--display-tracking` | peso, mayúsculas y espaciado de los títulos |
| `--radius`, `--border`, `--shadow` | forma de tarjetas (y de botones si no hay `--button-*`) |
| `--space` | la unidad de espacio |

Optativas (si faltan, `base.css` usa un valor razonable): `--display-stretch`, `--display-leading`, `--button-radius`,
`--button-border`, `--button-border-sec`, `--button-case`, `--button-tracking`, `--accent-2` (segundo color, para
franjas o detalles; nunca para texto chico), `--rule` (filete de separación).

## Cómo se usa en la lámina de estética

1. Con las respuestas del usuario (qué es y cómo se tiene que sentir), elegir de la tabla **3 estilos (hasta 6) que sirvan**
   para ese rubro y esa sensación. Nunca uno de la columna «No va para».
2. Cada opción: copiar `<estilo>.tokens.css` como `<id>.tokens.css` y **adaptarlo al proyecto**: el acento con el color
   de la marca si tiene uno, y la composición de la ficha. El contenido (textos, fotos, datos) es el real y es el mismo
   en todas; cambia solo la estética.
3. `referencias` de `lamina.json`: los sitios de la ficha de cada estilo (con `investigar` se capturan sin carteles).
   La `fuente` de cada opción nombra la ficha y esos links; sus `fundamentos`, los de la ficha.
4. Las plantillas cargan las letras de Google Fonts con `@import`: alcanza para la lámina. En el proyecto de verdad,
   conviene servirlas desde el propio sitio (más rápido y sin pedirle nada a Google).

## Íconos

Cada ficha dice cuántos íconos usan sus sitios y de qué tipo (medidos el 3/12/2026 en las dos primeras pantallas, a
1280 px, contando los SVG y las letras de íconos). En la mayoría casi no hay: el texto hace el trabajo. Si la lámina
necesita íconos, salen de **un solo juego libre**, con el peso que pide la ficha:

| Juego | Licencia | Para qué estilo |
|---|---|---|
| [Phosphor](https://phosphoricons.com/) | MIT | el que más sirve: 6 pesos (Thin, Light, Regular, Bold, Fill, Duotone) para igualar el peso de la letra |
| [Lucide](https://lucide.dev/icons/) | ISC | trazo parejo y regulable; minimal, oscuro, suizo, taller |
| [Tabler](https://tabler.io/icons) | MIT | trazo de 2 y formas cuadradas; industrial, taller |
| [Material Symbols](https://fonts.google.com/icons) | Apache-2.0 | si el proyecto ya usa Material; relleno 0 o 1 para marcar estado ([guía](https://developers.google.com/fonts/docs/material_symbols)) |

Los íconos van en SVG dentro del HTML de la opción (copiados del sitio del juego), con `stroke="currentColor"` o
`fill="currentColor"` para que tomen el color del texto. Las reglas de cuándo usarlos están en SKILL.md (paso 4).

## Que el catálogo no sea el nuevo «por defecto»

- Adaptar siempre: el mismo estilo en una gomería y en una librería no tiene el mismo acento ni la misma foto.
- Si el proyecto pide algo que no está acá, se suma un estilo nuevo con el mismo método: 3 sitios reales que lo usen,
  capturados y medidos, una fuente leída si existe, ficha y plantilla con contraste comprobado.
- Una o dos opciones pueden salir de afuera del catálogo si salen de un sitio o una pieza real capturada (`"tipo":
  "producto"` o `"diseñador"`), como en cualquier lámina; nunca inventadas.

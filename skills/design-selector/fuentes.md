# Dónde investigar, según lo que se decide

Puntos de partida comprobados (las galerías, el 15/12/2026; lo demás, el 03/12/2026). No reemplazan la investigación: sirven
para empezar por buenos lugares. Se linkean y se capturan para mirar en local; **ninguna galería da permiso para
copiar sus capturas**, así que no se suben a ningún repo (`referencias/` va en `.gitignore`).

Las marcadas con **JS** se arman con JavaScript: con WebFetch se ve poco y hay que mirarlas con `investigar`
(Playwright). Las marcadas con **cuenta** muestran una parte sin cuenta y el resto con login o pago: usar solo lo
que se ve sin cuenta y no pedirle al usuario que se registre.

## De dónde salen las opciones: diseños reales con nombre

**Toda la idea de la skill es esta:** cada opción sale de un diseño real que alguien con reputación ya hizo y que se
capturó. Hay dos clases, y solo estas cuentan como origen de una opción (`abrir` lo controla):

- **`"tipo": "producto"`**: la página o la app en uso de una marca conocida por su diseño (Linear, Stripe, Vercel,
  Airbnb, Apple, Notion, Figma, Arc, Things, Spotify, Duolingo…) o la de los mejores del rubro. Se captura la página
  de verdad, no una nota sobre ella.
- **`"tipo": "diseñador"`**: la pieza de un diseñador o estudio con nombre, elegida por una galería con curaduría o
  publicada en su portfolio. Lleva `"autor"` (quién la hizo). Se prefiere lo premiado o destacado por la galería
  (popular, del día, destacado) a lo que aparece primero en una búsqueda.

Los sistemas de diseño y las librerías (`"tipo": "sistema"`: Carbon, Polaris, shadcn, Radix…) y las guías y estudios
(`"tipo": "guia"`: APG, Material, HIG, Baymard, NN/g) sirven para el comportamiento, la accesibilidad y los
`fundamentos`, pero **una opción no sale de ellos**: su documentación muestra el componente pelado, y una lámina hecha
de eso se ve genérica. Cada lámina junta al menos **3 diseños reales distintos** (producto o diseñador).

### Galerías de diseñadores y de sitios reales

Comprobadas con Playwright el 15/12/2026 (cargan con sus imágenes, sin cuenta salvo donde dice). Desde la galería se
entra a la pieza o al sitio y se captura **eso**, no la grilla de la galería.

| Galería | Qué trae | Nota |
|---|---|---|
| [Dribbble](https://dribbble.com/shots/popular) · [búsqueda](https://dribbble.com/search/dashboard) | Shots de diseñadores con nombre: apps, dashboards, componentes | Responde 202 pero carga. Muchos shots son conceptos que nunca salieron: preferir los de estudios o los que muestran un producto real |
| [Behance](https://www.behance.net/galleries/ui-ux) · [búsqueda](https://www.behance.net/search/projects/dashboard) | Proyectos enteros de estudios y diseñadores | Responde 403 y carga igual: `investigar` avisa, mirá la captura |
| [Mobbin](https://mobbin.com/explore/web/screens) | Pantallas reales de apps y sitios en uso (web e iOS/Android) | Una parte sin cuenta; lo de adentro, con cuenta: no pedirla |
| [Godly](https://godly.website/) | Sitios elegidos por su diseño, con video | |
| [Siteinspire](https://www.siteinspire.com/websites) | Sitios de estudios y marcas, por estilo y rubro | |
| [Land-book](https://land-book.com/websites) · [Lapa Ninja](https://www.lapa.ninja/) · [Saaspo](https://saaspo.com/) | Landings y sitios SaaS reales | |
| [One Page Love](https://onepagelove.com/) · [Httpster](https://httpster.net/) · [Minimal Gallery](https://minimal.gallery/) · [Curated](https://www.curated.design/) | Sitios reales elegidos a mano | |
| [Dark Mode Design](https://www.darkmodedesign.com/) | Sitios oscuros | |
| [Cosmos](https://www.cosmos.so/discover) | Tableros de imágenes curadas (gráfica, moda, objetos) | Para estética y estilo, no para componentes |

**Bloquean a Playwright:** [Awwwards](https://www.awwwards.com/) (403 sin contenido): se usa para encontrar el sitio
premiado y se captura el sitio, no Awwwards. [Refero](https://refero.design/) carga sin imágenes.

### Por tipo de decisión

| Qué se decide | Diseños reales (de acá salen las opciones) | Para el comportamiento y los fundamentos |
|---|---|---|
| Un componente (botón, tarjeta, pestañas, tabla, paginación, estado vacío…) | Productos que lo resuelven bien, buscados en Mobbin o Dribbble por el componente | [component.gallery](https://component.gallery/components/), sistemas de diseño de abajo |
| Accesibilidad y teclado | — | [WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/patterns/) (sirve para `"estandar": true`) · [Open UI](https://open-ui.org) |
| Formularios, checkout, búsqueda, listados | Tiendas y productos conocidos por su checkout (Shopify, Stripe Checkout, Apple Store) · Mobbin | [Baymard](https://baymard.com/) · [checklist.design](https://www.checklist.design/) (JS) |
| Dashboards y gráficos | Linear, Vercel, Stripe Dashboard, Mercury · Dribbble y Behance («dashboard») | [shadcn charts](https://ui.shadcn.com/charts) · [Tremor](https://www.tremor.so/) |
| Pantallas de app móvil, onboarding, ajustes, precios | Mobbin · apps conocidas por su diseño (Things, Airbnb, Duolingo, Revolut, Headspace) | Apple HIG, Material 3 |
| Landing pages, heros, secciones de marketing | Godly · Siteinspire · Land-book · Lapa · One Page Love · sitios premiados en Awwwards (capturando el sitio) | — |
| Estética de toda una pantalla | Siteinspire o Godly por estilo · Behance · Cosmos | Los `estilos/` de la skill |

Sistemas de diseño (`"tipo": "sistema"`), para ver el comportamiento de un componente:
[Carbon](https://carbondesignsystem.com/components/overview/), [Polaris](https://polaris.shopify.com/components),
[Primer](https://primer.style), [Atlassian](https://atlassian.design/components),
[Ant Design](https://ant.design/components/overview), y el directorio [designsystems.surf](https://designsystems.surf/).
Primitivas accesibles sin estilo: [Radix](https://www.radix-ui.com/), [Base UI](https://base-ui.com). Guías de
plataforma (`"tipo": "guia"`; sirven para `"estandar": true` si fijan el patrón): [Material 3](https://m3.material.io/components) (JS),
[Apple HIG](https://developer.apple.com/design/human-interface-guidelines/) (JS).

Para los `fundamentos`: [Laws of UX](https://lawsofux.com), [NN/g](https://www.nngroup.com/articles/), WCAG,
Material, Apple HIG, Baymard.

### Fundamentos frecuentes, ya leídos

Para no leer de nuevo los de siempre (links comprobados el 3/12/2026). Cada uno, con lo que dice:

| Fundamento | Qué dice | Link |
|---|---|---|
| Ley de Fitts | Un blanco grande y cerca se toca más rápido que uno chico y lejos. | https://lawsofux.com/fittss-law/ |
| Ley de Hick | Cuantas más opciones y más complejas, más se tarda en decidir. | https://lawsofux.com/hicks-law/ |
| Ley de Jakob | La gente pasa la mayor parte del tiempo en otros sitios: espera que el tuyo funcione igual. | https://lawsofux.com/jakobs-law/ |
| Ley de proximidad | Lo que está cerca se lee como un grupo. | https://lawsofux.com/law-of-proximity/ |
| Ley de semejanza | Lo que se parece (color, forma, tamaño) se lee como un grupo. | https://lawsofux.com/law-of-similarity/ |
| Región común | Lo que comparte un área con borde o fondo se lee como un grupo. | https://lawsofux.com/law-of-common-region/ |
| Efecto estética-usabilidad | Lo que se ve lindo se percibe como más fácil de usar. | https://lawsofux.com/aesthetic-usability-effect/ |
| Efecto Von Restorff | Entre cosas parecidas, la que se distingue es la que se recuerda. | https://lawsofux.com/von-restorff-effect/ |
| Efecto de posición serial | Se recuerdan mejor lo primero y lo último de una lista. | https://lawsofux.com/serial-position-effect/ |
| Jerarquía visual | El tamaño, el color, el contraste y la posición dicen qué mirar primero. | https://www.nngroup.com/articles/visual-hierarchy-ux-definition/ |
| Diseño estético y minimalista (heurística 8) | Cada cosa de más compite con lo que importa y lo esconde. | https://www.nngroup.com/articles/aesthetic-minimalist-design/ |
| Coincidir con el mundo real (heurística 2) | Las palabras y el orden del usuario, no los del sistema. | https://www.nngroup.com/articles/match-system-real-world/ |
| Íconos con rótulo | Pocos íconos se entienden solos: con su texto al lado se reconocen. | https://www.nngroup.com/articles/icon-usability/ |
| Lectura en F | En pantalla se lee de arriba a la izquierda y se escanea: lo importante va en las primeras palabras. | https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/ |
| Divulgación progresiva | Lo principal a la vista y lo avanzado un paso más allá. | https://www.nngroup.com/articles/progressive-disclosure/ |

Más los de WCAG del paso 5 de SKILL.md (contraste, área de toque, foco, color, reflujo).

**No sirven para `investigar`:** awwwards.com (403), refero.design (sin imágenes). Tailwind Plus es pago.

## Skills de diseño que suman, si el usuario las tiene

La lámina no las necesita: la revisión de la skill (`foto` y la lista del paso 5 de SKILL.md) va siempre. Si están
instaladas, suman una segunda mirada donde dice; si no, no se le pide al usuario que las instale salvo que pregunte.

| Skill | Para qué en una lámina | Instalar |
|---|---|---|
| [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (MIT) | Trae una base en CSV de estilos, paletas, tipos de gráfico, tipografías y guías de UX: sirve para proponer opciones con fundamento (sobre todo en dashboards, colores y letras). Lo que se saque de ahí va como fuente con el link a su dato | `/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill` y `/plugin install ui-ux-pro-max@ui-ux-pro-max-skill` |
| [Emil Kowalski](https://github.com/emilkowalski/skills) (MIT) | Revisar el pulido y la animación de las opciones antes de mostrarlas | `/plugin marketplace add emilkowalski/skills` y `/plugin install emil@emilkowalski` |
| [impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0) | Criticar y auditar las opciones antes de mostrarlas | `npx impeccable install` |
| [taste-skill](https://github.com/Leonxlnx/taste-skill) (MIT) | Evitar que las opciones parezcan hechas por IA | `/plugin marketplace add Leonxlnx/taste-skill` y `/plugin install taste-skill@taste-skill` |
| [frontend-design](https://github.com/anthropics/skills) (Apache-2.0) | Dirección estética y tipografía | `/plugin marketplace add anthropics/skills` y `/plugin install example-skills@anthropic-agent-skills` |
| [antialgorithm](https://github.com/mankidev/antialgorithm) (MIT) | Elegir referencias que no sean las primeras que salen ni las de siempre | `/plugin marketplace add mankidev/antialgorithm` y `/plugin install antialgorithm@antialgorithm` |

# Dónde investigar, según lo que se decide

Puntos de partida comprobados (todas las páginas cargaron el 03/12/2026). No reemplazan la investigación: sirven
para empezar por buenos lugares. Se linkean y se capturan para mirar en local; **ninguna galería da permiso para
copiar sus capturas**, así que no se suben a ningún repo (`referencias/` va en `.gitignore`).

Las marcadas con **JS** se arman con JavaScript: con WebFetch se ve poco y hay que mirarlas con `investigar`
(Playwright). Las marcadas con **cuenta** muestran una parte sin cuenta y el resto con login o pago: usar solo lo
que se ve sin cuenta y no pedirle al usuario que se registre.

## Por tipo de decisión

| Qué se decide | Empezar por |
|---|---|
| Un componente cualquiera (botón, tarjeta, pestañas, carrusel, tabla, paginación, estado vacío…) | [component.gallery](https://component.gallery/components/): cada componente con decenas de ejemplos de sistemas de diseño reales. Después, los sistemas de diseño de abajo |
| Accesibilidad y teclado de un componente (diálogo, menú, pestañas, carrusel, tabla) | [WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/patterns/) (es estándar publicado: sirve para `"estandar": true`) · [Open UI](https://open-ui.org) |
| Formularios, campos, checkout, búsqueda, listados de productos | [Baymard](https://baymard.com/) (artículos abiertos; los informes completos son pagos) · [checklist.design](https://www.checklist.design/) (JS) |
| Dashboards y gráficos | [shadcn/ui blocks](https://ui.shadcn.com/blocks) y [charts](https://ui.shadcn.com/charts) · [Tremor](https://www.tremor.so/) (parte de los bloques es paga) · [Collect UI: Dashboard](https://collectui.com/) |
| Pantallas de app móvil, onboarding, ajustes, precios | [Mobbin](https://mobbin.com/) (cuenta) · [Nicely Done](https://nicelydone.club/) (SaaS web, cuenta) · [Page Flows](https://pageflows.com/) (flujos grabados, cuenta) · [Pttrns](https://www.pttrns.com/) (cuenta gratis) |
| Landing pages, heros, secciones de marketing | [Landingfolio](https://www.landingfolio.com/) · [Godly](https://godly.website/) (JS) · [Awwwards](https://www.awwwards.com/) · [Collect UI](https://collectui.com/) por categoría |
| Patrones de interfaz y de persuasión (con su explicación) | [UI Patterns](https://ui-patterns.com/) |
| Guías de plataforma (sirven para `"estandar": true` si fijan el patrón) | [Material 3](https://m3.material.io/components) (JS) · [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/) (JS) |

Sistemas de diseño con documentación de componentes, para ver cómo lo resuelve un equipo grande:
[Carbon](https://carbondesignsystem.com/components/overview/), [Polaris](https://polaris.shopify.com/components),
[Primer](https://primer.style), [Atlassian](https://atlassian.design/components),
[Ant Design](https://ant.design/components/overview), y el directorio [designsystems.surf](https://designsystems.surf/).
Primitivas accesibles sin estilo: [Radix](https://www.radix-ui.com/), [Base UI](https://base-ui.com).

Para los `fundamentos`: [Laws of UX](https://lawsofux.com), [NN/g](https://www.nngroup.com/articles/), WCAG,
Material, Apple HIG, Baymard.

**No sirven para `investigar`** (bloquean a los navegadores automáticos o no cargan): uiverse.io, land-book.com,
lapa.ninja, saaspo.com, behance.net, dribbble.com. Tailwind Plus es pago.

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
| [antialgorithm](https://github.com/mankidev/antialgorithm) (MIT) | Las opciones «propia»: que salgan de una idea y no de la primera respuesta promedio | `/plugin marketplace add mankidev/antialgorithm` y `/plugin install antialgorithm@antialgorithm` |

# Revisión de diseño (ejemplo del formato)

En una lámina real este archivo lo escribe el agente revisor de `pasos/revisar.md`, después de `foto`: una sección por
opción con lo que está mal (medida, selector o función a cambiar y el punto de la lista), y al final «Aplicado».
`abrir` no abre la lámina si falta, si una opción no tiene su sección o si falta «Aplicado».

## P1
Sin observaciones en este ejemplo.

## P2
Sin observaciones en este ejemplo.

## P3
Sin observaciones en este ejemplo.

## P4
Sin observaciones en este ejemplo.

## P5
Sin observaciones en este ejemplo.

## P6
Sin observaciones en este ejemplo.

## Referencias
- linear: sí
- calendly: sí
- github: sí
- vagaro: sí
- baymard-plan-matrix: sí (es un índice de 79 miniaturas con texto; las matrices de Slack, Norton y Adobe se ven chicas e ilegibles)
- fresha: sí
- notion: no — se ven dos paneles grandes, no tarjetas sobre un mismo fondo: Free y Plus en uno blanco, Business y Enterprise en uno gris. Business con «Recommended» y botón negro sí está; no se ve ninguna tabla de comparación en la captura
- github-tabla: sí
- linear-tabla: sí (en el medio quedó la barra de navegación de Linear pegada; los botones están al pie, no arriba)
- mangomint: sí
- mangomint-incluye: sí (el elegido se tiñe con texto en degradé, no con fondo; la captura muestra un solo estado, el cambio al elegir otro no se ve)
- headspace-celular: sí
- square-celular: sí
- Tipos: sin errores. Las 12 «producto» son páginas reales de marcas conocidas; baymard-plan-matrix es «guia» y está bien.
- P1: no — vagaro sí (Pro al medio con «Popular») y linear sí (columnas sin tarjetas); en calendly «Popular plan» está en la tercera de cuatro, no al medio
- P2: no — linear-tabla y github-tabla sí (tarjetas arriba y tabla por grupos); notion no: en su captura hay tarjetas pero ninguna comparación debajo
- P3: no — baymard-plan-matrix solo muestra miniaturas, no una tabla legible; linear-tabla no tiene precio ni botón en la cabeza (solo el nombre del plan; los botones están al pie) y la página tiene columnas arriba. Lo que describe P3 lo cumple github-tabla (precio y botón arriba de cada columna), que no está citada. La columna de Pro teñida de punta a punta no se ve en ninguna captura
- P4: sí en lo que toma (vagaro: selector «Just Me, 2… 7+»; mangomint: contador con precio al lado; fresha: cobro por miembro). Pero vagaro sigue mostrando los tres planes a la vez: lo de «un plan grande y otro al costado», «Más de 6 lleva a escribir» y los planes plegados abajo no está en ninguna captura
- P5: sí — mangomint-incluye: lista a la izquierda con el elegido teñido y a la derecha la agenda del salón
- P6: sí — headspace-celular (renglones, uno marcado con tilde y botón grande debajo) y square-celular («Details +» plegado)

## Aplicado
Lo que marcó «Referencias», arreglado en `lamina.json`:
- notion: la `muestra` dice lo que se ve (dos paneles, no tarjetas sobre un fondo).
- P1: de Calendly se toma solo la banda de color del plan marcado; el «Popular» al medio sale de Vagaro.
- P2: de Notion, solo las tarjetas; la tabla por grupos sale de Linear y GitHub.
- P3: sale de la tabla «Compare plans» de GitHub (precio y botón arriba, columna recomendada con fondo). Baymard deja de ser referencia: era un índice de miniaturas; sigue como fundamento.
- P4: cada parte con su captura: selector de Vagaro y contador de Mangomint, un solo precio como «Your price» de Mangomint, los salones grandes a hablar con alguien como Empresa en Fresha, lo demás plegado como «Details +» de Square.
Quedó: P5 muestra un solo estado de Mangomint (el cambio al elegir otro no se ve en la captura).

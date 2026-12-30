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
Cada captura al lado de la opción que la cita (`foto precios --pares`):
- P1 ← linear: sí, columnas sobre una misma hoja, sin tarjetas
- P1 ← vagaro: sí, el del medio, con borde y etiqueta
- P2 ← github-tabla: sí, la tabla con todo, una columna por plan
- P2 ← linear-tabla: sí, las filas por grupos
- P3 ← github-tabla: sí, precio y botón arriba de cada columna
- P3 ← github: sí, la columna recomendada con fondo propio
- P4 ← vagaro: sí, primero cuántos atienden, en una fila de botones
- P4 ← mangomint: sí, según cuántos son, un solo precio
- P4 ← fresha: sí, el plan grande lleva a hablar con alguien
- P5 ← mangomint-incluye: sí, la lista a la izquierda y la agenda a la derecha
- P6 ← headspace-celular: sí, los planes como renglones y el botón grande abajo
- P6 ← square-celular: sí, el detalle de cada plan plegado

## Distintas
- P1: los tres planes completos, lado a lado.
- P2: los planes en corto y una tabla abajo.
- P3: solo la tabla; los planes son sus columnas.
- P4: una pregunta primero y un solo plan grande.
- P5: una lista que cambia la agenda del costado.
- P6: para el celular, un plan abierto por vez.

## Aplicado
Lo que marcó «Referencias», arreglado en `lamina.json`:
- P1: sale Calendly. Su banda de color arriba del plan no está en P1, que lleva una etiqueta.
- P2: sale Notion. Sus tarjetas traen la lista de lo que incluyen; las de P2, no. Lo que la distingue es la tabla de abajo.
- P4: de Vagaro se toma el selector de cuántos atienden, no el «Popular» al medio (eso es de P1). Sale Square: pliega el
  detalle de cada plan, y P4 pliega los tres planes juntos.
Quedó: P5 muestra un solo estado de Mangomint (el cambio al elegir otro no se ve en la captura).

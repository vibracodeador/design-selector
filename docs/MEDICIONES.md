# Cuánto gasta una lámina

Medido el 3/12/2026 con la versión 0.5.0 y Claude Code 2.1.329, modelo Opus 5.5.

## Cómo se midió

Una sesión nueva de Claude Code por prueba (`claude -p "<pedido>" --output-format json`), en una carpeta con una
página inventada de una panadería (`index.html` y, salvo en la de estética, un `estilos.css` con sus colores y letras).
El pedido terminaba cuando la lámina quedaba abierta y revisada con `foto`, sin esperar la elección. Los números salen
del uso que devuelve `claude -p` y del registro de la sesión (`~/.claude/projects/…/<sesión>.jsonl`).

- **Contexto:** tokens que el chat tiene en cuenta en cada paso. El primero (63k) es el arranque de Claude Code con las
  herramientas y skills de esa instalación; con menos conectores y skills es más bajo. Lo que suma la lámina es la
  diferencia.
- **US$:** precio de lista de la API (`total_cost_usd`). Con un plan de suscripción no se paga aparte: cuenta para el
  límite del plan.

## Resultados

| Pedido | Opciones | Minutos | Pasos | Contexto | Suma la lámina | US$ |
|---|---|---|---|---|---|---|
| Tarjeta de producto | 6 | 7,2 | 33 | 63k → 148k | 85k | 2,30 |
| Cabecera que ande en el celular | 6 | 7,5 | 34 | 63k → 133k | 70k | 2,13 |
| Estética, proyecto sin estilo | 5 | 5,0 | 24 | 63k → 150k | 87k | 1,94 |

Ninguna usó agentes. Cerca de la mitad del costo es releer el contexto en cada paso (lectura de caché).

## En chats largos

En siete láminas armadas dentro de chats de un proyecto real que ya venían largos (de 80k a 175k de contexto al
pedirlas), el tramo del pedido a la lámina abierta gastó de 2 a 5 veces más que en un chat nuevo: cada paso relee todo
lo anterior y, en esos chats, se sumaron de 1 a 6 agentes por lámina. Eran versiones anteriores (0.1 a 0.4), así que la
comparación es aproximada. Conviene pedir las láminas al principio de un chat.

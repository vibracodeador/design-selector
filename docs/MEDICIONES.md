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

## La revisión dentro de `abrir` (0.5.1)

En la prueba de la tarjeta de arriba, cerca de la mitad de los pasos fueron sacar otra `foto` para confirmar cada
arreglo. En la 0.5.1, `abrir` corre la misma revisión automática y no abre si queda un problema, y SKILL.md pide una
sola `foto`. Para ver si eso ahorra, el 3/12/2026 se corrieron 4 sesiones con el mismo pedido (la tarjeta, en la misma
panadería): 2 con la versión de antes y 2 con la nueva, cada una con su copia de la skill (`--plugin-dir`).

| Versión | Minutos | Pasos | Contexto final | US$ | `foto` | Capturas leídas |
|---|---|---|---|---|---|---|
| Antes | 7,1 / 7,0 | 29 / 38 | 130k / 156k | 1,87 / 2,53 | 4 / 3 | 7 / 7 |
| 0.5.1 | 7,0 / 7,2 | 34 / 36 | 143k / 146k | 2,28 / 2,41 | 2 / 1 | 5 / 4 |

Bajan las `foto` y las capturas leídas, pero el gasto total no cambia de forma que se pueda medir: lo que más varía
entre corridas son las ediciones (de 1 a 11) y la investigación, y con dos corridas por lado esa diferencia se pierde.
El ciclo largo de revisión de la primera prueba no se repitió. El cambio queda por lo que asegura (nadie ve una lámina
con un problema medible), no como ahorro. Las 4 sesiones las hizo una instalación con otras skills y hooks de diseño,
que sumaron algunos pasos en todas por igual.

## Menos tropiezos (0.6.0)

Las 4 sesiones de arriba, desarmadas paso por paso, mostraron que cerca de 8 de cada 34 pasos no eran diseñar sino
tropiezos: buscar e instalar Playwright a mano (3 de 4 sesiones), volver a capturar referencias que no mostraban lo
buscado sin saber qué había en la página (las 4), buscar, bajar y recortar fotos libres a mano (3 de 4) y comprobar
links y el servidor con curl. El 70 % del tiempo es el modelo; el resto, sobre todo las capturas de `investigar`, que
iban de a una. La 0.6.0 suma `preparar` (Playwright una sola vez por máquina) y `fotos` (Wikimedia Commons), captura de
a 3 sitios a la vez, dice qué botones y clases hay cuando no encuentra lo pedido, y `abrir` confirma que la lámina
responde. El 3/12/2026 se corrieron 2 sesiones más con el mismo pedido y la misma panadería:

| Versión | Minutos | Pasos | Contexto final | US$ |
|---|---|---|---|---|
| 0.5.0 y 0.5.1 (las 4 de arriba) | 7,0 a 7,2 | 29 a 38 | 130k a 156k | 1,87 a 2,53 (promedio 2,27) |
| 0.6.0 | 4,0 / 6,0 | 24 / 23 | — | 1,60 / 1,78 |

Las dos usaron `fotos` y ninguna buscó Playwright ni hizo curl: un 30 % menos de tiempo y de pasos y un 25 % menos de
gasto. Ojo: para entonces la máquina ya tenía Playwright, que es como queda después del primer `preparar`; la primera
vez suma ese paso y la descarga.

## El tope, en pasos y no en minutos (0.25.0)

Medido en los registros de 185 agentes del plugin (103 armadores y 82 revisores) de dos días y varios proyectos. «Peso» = tokens
nuevos + caché escrita × 1,25 + caché leída × 0,1 + salida × 5: sirve para comparar, no es la cuenta del plan.

El pedido ya decía «tope: 5 minutos», pero un agente no ve el reloj y buena parte del tiempo es esperar al navegador: la
mediana real fue de 13 minutos para armar y 12 para revisar. Lo que sí puede contar son sus pasos, y es lo que cuesta:

| Pasos del armador | Agentes | Peso mediano | Parte del gasto de armar |
|---|---|---|---|
| hasta 10 | 11 | 260k | 5 % |
| 11 a 15 | 52 | 416k | 37 % |
| 16 a 20 | 17 | 569k | 15 % |
| 21 a 26 | 12 | 948k | 19 % |
| más de 26 | 11 | 1.374k | 24 % |

El revisor: mediana de 12 pasos y 371k. Las segundas vueltas (13) pesaron 1.122k de mediana contra 425k de las primeras
(55): rehacían todo en vez de partir de la lámina anterior.

Desde la 0.25.0 el tope del pedido va en pasos (14 y 10), los agentes traen `maxTurns` (26 y 20) como corte, `foto`
avisa los textos largos que antes frenaba `abrir` con la lámina ya revisada. La 0.26.0 separa por tamaño: un arreglo va
directo al código, y un valor o un detalle, a `variantes` (una imagen numerada, sin agentes).
Cuánto ahorra, todavía sin medir.

## Citas que no corresponden a su opción (30/12/2026, antes de la 0.28.0)

En las 20 láminas más nuevas con referencias de tres proyectos (80 citas), leyendo lo que toma cada referencia contra lo que
trae la opción que la cita: **8 no tienen nada que ver**, en 4 láminas; otras 2 son un detalle suelto. 5 de las 8 están en
dos correcciones, que se abrían con la revisión de la vuelta anterior. En las otras dos láminas el revisor había puesto
«sí» a casi todas: comparaba la captura con su `toma`, no con la opción. La cuenta es por texto, sin mirar cada captura, así que
puede haber más. Para medir después: la misma cuenta sobre 20 láminas hechas con la 0.28.0.

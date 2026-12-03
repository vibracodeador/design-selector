# Oscuro

**Se siente:** técnico, premium, nocturno. **Sirve para:** herramientas de software, IA, desarrolladores, música,
juegos. **No va para:** público general como única opción: para lectura y para la mayoría de la gente, claro por
defecto y oscuro como alternativa.

## Referencias (capturadas y medidas el 3/12/2026)
- [Linear](https://linear.app/): casi negro, título claro con espaciado cerrado, texto gris, captura del producto.
- [Raycast](https://www.raycast.com/): negro con un único golpe de color (rojo) en la imagen principal.
- [Framer](https://www.framer.com/): negro puro, botón blanco, captura del producto debajo del título.

## Reglas
- **Letra:** grotesca en 500–600 para títulos, espaciado negativo; texto en gris claro, no en blanco puro.
- **Color:** fondo casi negro (no #000 en grandes superficies), superficie un escalón más clara, texto #f7f8f8 y
  secundario gris medio. El acento suele ser el blanco (botón claro) más un color de marca en la imagen.
- **Forma:** radios medios (8–12 px), píldora en botones; bordes de 1 px apenas visibles; sin sombras (no se ven).
- **Composición e imágenes:** título centrado o a la izquierda, y debajo la captura del producto o un brillo de color.
- **Íconos:** muchos y chicos en menús y listas de funciones (Linear: 40 de 14 px), con trazo 1,5 en `--muted`: Lucide
  o Phosphor Regular. Los de 46 px de Raycast son íconos de aplicaciones, no de la interfaz.
- **Evitar:** texto gris oscuro sobre negro (no se lee), fotos de personas (se apagan), muchos colores.

## Medido
Linear: Inter 510 a 64 px, fondo #08090a, texto secundario #8a8f98, botón claro en píldora. Raycast: Inter 600 a
64 px, fondo #07080a, botón con 8 px de radio. Framer: fondo negro, botón blanco con 8 px de radio. La plantilla usa
**Inter Tight** (títulos) e **Inter** (texto).

## Fuente
https://www.nngroup.com/articles/dark-mode/ — para público general, el modo claro se lee mejor; el oscuro, como
opción. Plantilla: `oscuro.tokens.css`.

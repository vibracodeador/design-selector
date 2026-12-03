# Minimal

**Se siente:** limpio, moderno, confiable. **Sirve para:** software, apps, servicios digitales, productos que quieren
parecer simples. **No va para:** un negocio que vende calidez, tradición o barrio (se ve genérico).

## Referencias (capturadas y medidas el 3/12/2026)
- [Vercel](https://vercel.com/): gris casi blanco, título grande con espaciado muy cerrado, botón negro.
- [Notion](https://www.notion.com/): título centrado enorme, botón negro en píldora, mucho aire.
- [Stripe](https://stripe.com/): blanco, un solo acento violeta en el botón principal.

## Reglas
- **Letra:** una grotesca moderna para todo. Títulos en 500–600 con espaciado negativo marcado (-0,04 em o más
  cerrado en tamaños grandes); texto en 16–18 px.
- **Color:** blanco o casi blanco, texto casi negro, **un solo acento** y solo en lo que se toca (botón principal).
- **Forma:** radios chicos (6–10 px) o píldora en botones; bordes de 1 px muy claros; sombras casi invisibles.
- **Composición e imágenes:** mucho espacio negativo, una idea por pantalla, una captura del producto o una foto
  limpia. Plano, con apenas profundidad para que los botones parezcan botones.
- **Íconos:** chicos (12 a 18 px), al lado del texto en flechas, menús y listas (Stripe: 33, todos con rótulo; Notion
  y Warp, 12 y 13). Lucide o Phosphor Regular, en `--muted`.
- **Evitar:** quitar tanto que no se entiende qué hacer; botones fantasma (solo borde); grises de bajo contraste.

## Medido
Vercel: Geist 400 a 64 px con -3,84 px de espaciado, fondo #fafafa, texto #171717, botón con 6 px de radio.
Notion: Die Grotesk 500 a 80 px, botón negro en píldora. Stripe: Söhne 300 a 48 px, botón #533afd con 4 px de radio.
La plantilla usa **Geist** (libre, la misma de Vercel).

## Fuente
https://www.nngroup.com/articles/characteristics-minimalism/ (112 sitios): plano (96 %), paleta limitada con un
acento (95 %), mucho espacio negativo (84 %), tipografía dramática (75 %); «minimalism for minimalism's sake alone
doesn't help users». https://www.nngroup.com/articles/flat-design-best-practices/: los botones tienen que parecer
botones. Plantilla: `minimal.tokens.css`.

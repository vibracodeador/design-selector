# Paso 5: revisar antes de mostrar

**Leé:** este archivo y la salida de `foto <nombre>` (la revisión agrupada y UNA captura, la parte visible).
**No cargues:** capturas de página entera (`--entera` solo si el recorte no alcanza), `foto` repetido para confirmar arreglos (`abrir` ya revisa), `armar.md` y los demás pasos.

La skill trae su propia revisión; si el usuario ya tiene una de diseño, se usa también (último punto).

- **Una** `foto <nombre>`: saca la captura de todas las opciones juntas y **revisa sola cada una** a su ancho real: lo
  que se sale del ancho, el texto cortado, el contraste del texto, las áreas de toque, los botones de solo ícono sin
  nombre, las imágenes y las letras que no cargan. Cada problema se arregla antes de mostrar. Un «aviso» (texto sobre
  una foto, botón de menos de 44 en celular, una negrita que el navegador inventa porque falta ese peso de la letra)
  se arregla salvo que haya una razón; si se deja, se le dice al usuario por qué.
- **La captura es la parte visible** (ventana de 1440 × 900 por defecto; `--ancho` y `--alto` la cambian), no la página
  entera: una lámina de 6 opciones entera mide ~1440 × 4000 y cada lectura cuesta ~3k tokens. Se mira ese recorte.
  `--entera` saca la página entera, solo si el recorte no alcanza (y se mira por tramos, no de una vez). La revisión
  automática mide siempre todo, se vea o no en la captura.
- `foto --opcion A1` (a tamaño real de esa opción, también recortada a la ventana) solo para la opción que tiene un
  aviso o que en la captura de todas no se lee bien. No hace falta otra `foto` para confirmar los arreglos: `abrir`
  corre la misma revisión y no abre si queda un problema. Cada captura que se mira suma un paso entero al gasto de la
  lámina.
- **Cómo se lee la revisión:** un problema que sale igual en varias opciones (mismo elemento y mismo texto) se imprime
  **una vez** con la lista de opciones («Y1–Y5: …», «Y1, Y2, Y4: …»); lo propio de cada opción, aparte. Primero los
  problemas, después los avisos; tope de renglones por corrida, con «… y N más» al final. Arreglar el problema común
  en `estilo.css` (o en el script que genera las opciones), no opción por opción.
- **Mirar la captura** una vez con esta lista (lo que la revisión ya midió lleva «auto»):
  1. Contraste: texto 4,5:1, grande 3:1 ([WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), auto); bordes de campos, íconos y gráficos 3:1 ([1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)).
  2. Nada dicho solo con color: un estado o un error lleva también texto, ícono o forma ([1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)).
  3. Áreas de toque de 24 × 24 o más ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), auto); 44 × 44 en celular ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/accessibility), auto).
  4. Foco visible en lo que se toca con el teclado: no sacar el `outline` sin poner otro ([2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)).
  5. Nada se sale ni se corta al ancho de la opción ([1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), auto).
  6. Jerarquía: se entiende qué es lo primero que hay que mirar; una sola cosa manda por tamaño, peso o color ([NN/g](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)).
  7. Lo que va junto está junto, y lo que no, separado ([ley de proximidad](https://lawsofux.com/law-of-proximity/)).
  8. Nada de relleno: cada cosa en pantalla tiene un trabajo; si no, se saca (sombras, degradés, íconos o tarjetas de adorno) ([heurística 8](https://www.nngroup.com/articles/aesthetic-minimalist-design/)).
  9. Textos reales en las palabras del usuario, sin lorem ni jerga; cada botón dice lo que hace ([heurística 2](https://www.nngroup.com/articles/match-system-real-world/)).
  10. Entre opciones, solo cambia lo que se decide: el mismo contenido, las mismas fotos y la misma estética.
- **La revisión del usuario, si tiene una:** mirar en la lista de skills si hay una de revisión de diseño (dice
  «revisión de diseño», «design review» o parecido). Si la hay, se corre sobre la lámina después de `foto`; si su
  lista ya incluye estos 10 puntos, se mira la captura con la suya y no dos veces. `foto` y `abrir` revisan igual.
  Otras skills de diseño sueltas (`impeccable`, `hallmark`, `emil-design-eng`…) suman una segunda mirada, pero no
  reemplazan esta lista. Nunca se le pide que instale nada.

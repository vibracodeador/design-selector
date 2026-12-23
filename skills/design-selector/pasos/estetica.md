# Estética

**Leé:** este archivo, `estilos/README.md` (la tabla) y la ficha `.md` + `.tokens.css` de los estilos (3, hasta 6) que sirven para el rubro.
**No cargues:** las fichas de los demás estilos, láminas anteriores, el código del proyecto, otros pasos.

Se lee solo si el proyecto no tiene sistema de diseño (`nueva` lo avisa) o si el usuario quiere cambiar cómo se ve.

Sin una estética elegida, las láminas heredan la de cualquiera (la de la página que se copió, la de Claude) y no se
ven lindas, aunque la estructura esté bien. Por eso, la primera decisión de un proyecto sin sistema de diseño es cómo
se tiene que ver.

- **Cuándo:** el proyecto no tiene `tokens` ni un sistema de diseño en código o en Figma (`nueva` lo avisa), o el
  usuario quiere cambiar cómo se ve. Si ya tiene sistema de diseño, no va.
- **Preguntas (1 o 2, con AskUserQuestion):** qué es y para quién, solo si no sale del proyecto; y **cómo se tiene que
  sentir**, con 3 o 4 opciones sacadas de la tabla de [estilos/README.md](../estilos/README.md) para ese rubro, en
  palabras del usuario («de toda la vida», «moderno y prolijo»), no nombres de estilos. Nada más.
- **La lámina de estética:** 3 estilos (hasta 6 si los 6 sirven) del [catálogo](../estilos/README.md) que sirvan para ese rubro y esa
  sensación (nunca uno de su columna «No va para»), aplicados a **la primera pantalla real del proyecto**: su
  contenido, sus datos y sus fotos, iguales en todas; cambia solo la estética. Cada opción lleva:
  - `<id>.tokens.css`: la plantilla del estilo copiada y **adaptada al proyecto** (el acento con el color de la marca si
    tiene uno). Sus variables son las de `estilos/README.md`; el `estilo.css` de la lámina empieza con
    `estilos/base.css`, que las usa.
  - `<id>.html` con la composición de su ficha (dónde va la foto, cómo se arma el título): el mismo contenido puede
    acomodarse distinto, porque la composición es parte de la estética.
  - `fuente`: la ficha y los sitios que nombra; `referencias` de `lamina.json`, esos mismos sitios (con `investigar`), con `"tipo": "producto"` (o `"diseñador"` y su `"autor"`).
    `fundamentos`: el efecto estética-usabilidad (https://lawsofux.com/aesthetic-usability-effect/) y la fuente de la
    ficha.
  - Rótulo: cómo se siente y qué se ve («De toda la vida: crema, bordó y letra de cartel»).
- **Al elegir:** `node S estetica <nombre>` copia los tokens de la elegida (y sus letras) a `<carpeta>/_estetica/`, los
  pone en `tokens` de `laminas.config.json` en lugar de la estética anterior y apaga el servidor. Desde ahí, **todas
  las láminas** reciben esas variables en `sistema.css`: sus `estilo.css` se escriben con ellas (`var(--accent)`,
  `var(--font-display)`), nunca con colores sueltos. Si eligió partes de varias, armá `mezcla.tokens.css` en la lámina
  con lo elegido y corré `estetica <nombre> mezcla`.
- **Cambiarla:** otra lámina de estética (reemplaza a la anterior) o editar `_estetica/tokens.css`.

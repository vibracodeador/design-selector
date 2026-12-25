# Configuración del proyecto (opcional): `laminas.config.json` en la raíz

**Leé:** `laminas.config.json` del proyecto (si existe) y este archivo.
**No cargues:** `SKILL.md` otra vez, otros pasos, los scripts, láminas viejas.

Se lee al preparar la primera lámina de un proyecto o cuando `nueva` avisa que no hay tokens.

```json
{ "carpeta": "laminas", "tokens": "src/styles/tokens.css", "letras": "src/fonts", "fondo": "#ffffff", "idioma": "es-AR", "puerto": 4747, "anchoPorDefecto": 960, "base": "laminas/_base" }
```

- `base`: la carpeta del proyecto con **lo común a todas sus láminas** (por defecto `<carpeta>/_base`; sirve ponerla
  junto al sistema visual, por ejemplo `docs/laminas/base`). `nueva` la crea y deja: `lamina.mjs` (el armador de la
  skill, se pisa en cada `nueva`: no se edita), `estilo.css` (CSS de piezas del proyecto que se repiten; se copia al
  principio del `estilo.css` de cada lámina nueva), `iconos.json` (`{ "Nombre": "<paths del svg>" }`, para `ico()`) y
  lo que el proyecto sume (fotos, scripts compartidos, datos). Cuando algo se repite en dos láminas, se mueve ahí.
- `tokens`: uno o varios archivos, que cada opción recibe en `sistema.css`. Puede ser un **`.css`** del proyecto (sus
  variables y clases; se incluye tal cual, y sus `url()` relativas siguen andando) o un **`.txt` de Figma**: se pega
  `scripts/leer-figma.js` en `use_figma` (solo lectura) sobre el archivo del sistema de diseño y se guarda lo que
  devuelve. De ahí salen las variables con su nombre de código y una clase por estilo de texto
  (`Texto/Meta fuerte` → `.texto-meta-fuerte`).
- `letras`: la carpeta con los woff2 del proyecto, para que la letra se vea real también en la captura.
- `banco` (opcional): una carpeta propia para las referencias capturadas de este proyecto. Sin esto van a
  `~/.design-selector/banco`, común a todos los proyectos de la máquina.
- Sin `tokens`, las láminas no tienen de dónde sacar cómo se ven: si el proyecto tiene valores reales (colores,
  medidas, letra) en otro lado, copialos al `estilo.css`; si no tiene ninguno, antes de la primera lámina va la de
  estética (`estetica.md`). Nunca uses colores inventados.
- Después de cambiar `laminas.config.json`, `node S parar` (el servidor lo relee al volver a arrancar).
- **Idioma:** la página (botones, pastillas, panel) va en castellano o en inglés según `"idioma"` de `lamina.json` (o
  de `laminas.config.json`): lo que empieza con `es` va en castellano y el resto, en inglés. Poné el idioma en que
  escribe el usuario (`nueva … --idioma en`) y escribí la pregunta, los rótulos y los cambios en ese mismo idioma.
- Cada proyecto tiene su servidor en `127.0.0.1` desde el puerto 4747; si está ocupado usa el siguiente. La lista de
  láminas está en la raíz del servidor (`abrir` sin nombre).

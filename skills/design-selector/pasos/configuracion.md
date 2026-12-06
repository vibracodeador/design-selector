# Configuración del proyecto (opcional): `laminas.config.json` en la raíz

Se lee al preparar la primera lámina de un proyecto o cuando `nueva` avisa que no hay tokens.

```json
{ "carpeta": "laminas", "tokens": "src/styles/tokens.css", "letras": "src/fonts", "fondo": "#ffffff", "idioma": "es-AR", "puerto": 4747, "anchoPorDefecto": 960 }
```

- `tokens`: uno o varios archivos, que cada opción recibe en `sistema.css`. Puede ser un **`.css`** del proyecto (sus
  variables y clases; se incluye tal cual, y sus `url()` relativas siguen andando) o un **`.txt` de Figma**: se pega
  `scripts/leer-figma.js` en `use_figma` (solo lectura) sobre el archivo del sistema de diseño y se guarda lo que
  devuelve. De ahí salen las variables con su nombre de código y una clase por estilo de texto
  (`Texto/Meta fuerte` → `.texto-meta-fuerte`).
- `letras`: la carpeta con los woff2 del proyecto, para que la letra se vea real también en la captura.
- Sin `tokens`, las láminas no tienen de dónde sacar cómo se ven: si el proyecto tiene valores reales (colores,
  medidas, letra) en otro lado, copialos al `estilo.css`; si no tiene ninguno, antes de la primera lámina va la de
  estética (`estetica.md`). Nunca uses colores inventados.
- Después de cambiar `laminas.config.json`, `node S parar` (el servidor lo relee al volver a arrancar).
- **Idioma:** la página (botones, pastillas, panel) va en castellano o en inglés según `"idioma"` de `lamina.json` (o
  de `laminas.config.json`): lo que empieza con `es` va en castellano y el resto, en inglés. Poné el idioma en que
  escribe el usuario (`nueva … --idioma en`) y escribí la pregunta, los rótulos y los cambios en ese mismo idioma.
- Cada proyecto tiene su servidor en `127.0.0.1` desde el puerto 4747; si está ocupado usa el siguiente. La lista de
  láminas está en la raíz del servidor (`abrir` sin nombre).

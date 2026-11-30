// Se pega en use_figma (solo lectura, con la skill figma-use cargada) sobre el archivo del sistema de diseño.
// Devuelve las variables (V|colección|nombre|valor|=alias|sintaxis web) y los estilos de texto
// (T|nombre|familia|estilo|tamaño|alto de línea|espaciado|caja). Se guarda tal cual en un .txt del proyecto
// (por ejemplo laminas/figma.txt) y laminas.config.json → "tokens" apunta a ese archivo. Las líneas con # se ignoran.
// Releerlo cuando cambie una variable o un estilo en Figma.
const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('') +
  (c.a !== undefined && c.a < 1 ? Math.round(c.a * 255).toString(16).padStart(2, '0') : '');
const out = [];
for (const c of await figma.variables.getLocalVariableCollectionsAsync()) {
  const m = c.modes[0].modeId;
  for (const id of c.variableIds) {
    const v = await figma.variables.getVariableByIdAsync(id);
    let val = v.valuesByMode[m], alias = '', guard = 0;
    while (val && val.type === 'VARIABLE_ALIAS' && guard++ < 5) {
      const t = await figma.variables.getVariableByIdAsync(val.id);
      alias = alias || t.name;
      val = t.valuesByMode[Object.keys(t.valuesByMode)[0]];
    }
    out.push(['V', c.name, v.name, typeof val === 'object' ? hex(val) : val, ...(alias ? ['=' + alias] : []), v.codeSyntax?.WEB || ''].join('|'));
  }
}
const lh = l => l.unit === 'AUTO' ? 'auto' : l.unit === 'PERCENT' ? (l.value / 100).toFixed(3) : l.value + 'px';
for (const s of await figma.getLocalTextStylesAsync()) {
  const ls = s.letterSpacing.unit === 'PERCENT' ? s.letterSpacing.value + '%' : s.letterSpacing.value + 'px';
  out.push(['T', s.name, s.fontName.family, s.fontName.style, s.fontSize, lh(s.lineHeight), ls, s.textCase || 'ORIGINAL'].join('|'));
}
return out.join('\n');

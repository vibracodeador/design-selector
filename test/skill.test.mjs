// El encabezado de SKILL.md tiene que ser YAML válido: si no, Claude Code carga la skill sin nombre ni descripción y
// no la ofrece nunca (`claude plugin validate` lo marca). Lo que más lo rompe es un «: » en un valor sin comillas.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const f = new URL("../skills/design-selector/SKILL.md", import.meta.url);

test("el encabezado de SKILL.md es YAML que se puede leer", () => {
  const m = fs.readFileSync(f, "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  assert.ok(m, "falta el encabezado entre ---");
  const campos = Object.fromEntries(m[1].split(/\r?\n/).filter(Boolean).map(l => {
    const i = l.indexOf(": ");
    assert.ok(i > 0, `renglón sin «clave: valor»: ${l.slice(0, 40)}`);
    return [l.slice(0, i), l.slice(i + 2)];
  }));
  assert.ok(campos.name && campos.description, "faltan name o description");
  for (const [k, v] of Object.entries(campos)) {
    const conComillas = /^'[^']*(''[^']*)*'$/.test(v) || /^"([^"\\]|\\.)*"$/.test(v);
    if (!conComillas) assert.doesNotMatch(v, /: | #|^[\[{&*!|>%@`'"]/, `«${k}» sin comillas tiene algo que rompe el YAML: va entre comillas simples`);
  }
});

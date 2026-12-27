// Los agentes del plugin existen para arrancar livianos: sin `tools`, un agente hereda la lista de todos los conectores y
// skills del usuario (~30k tokens que paga en cada paso). Y la skill tiene que llamarlos por el nombre que tienen.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const leer = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const PESADAS = ["Skill", "ToolSearch", "Agent", "Task", "*"];

for (const nombre of ["armador", "revisor", "corrector"]) {
  test(`el agente ${nombre} trae su lista corta de herramientas y va en Opus`, () => {
    const m = leer(`agents/${nombre}.md`).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    assert.ok(m, "falta el encabezado entre ---");
    const campos = Object.fromEntries(m[1].split(/\r?\n/).map((l) => [l.slice(0, l.indexOf(": ")), l.slice(l.indexOf(": ") + 2)]));
    assert.equal(campos.name, nombre);
    assert.equal(campos.model, "opus");
    const tope = Number(campos.maxTurns), presupuesto = Number(leer(`agents/${nombre}.md`).match(/presupuesto son (\d+) pasos/)?.[1]);
    assert.ok(tope > presupuesto && tope <= 30, "sin maxTurns un agente sigue hasta llenar el contexto; el presupuesto que lee va antes del corte");
    assert.match(leer(`agents/${nombre}.md`), new RegExp(`paso ${tope} se te corta`), "el agente sabe cuándo se lo corta");
    assert.doesNotMatch(campos.description, /: | #/, "la descripción sin comillas rompe el YAML");
    const herramientas = (campos.tools ?? "").split(", ");
    assert.ok(herramientas.includes("Bash") && herramientas.includes("Read"));
    for (const h of herramientas) assert.ok(!PESADAS.includes(h) && !h.startsWith("mcp__"), `${h} trae de vuelta las listas largas`);
  });

  test(`la skill lanza al ${nombre} por su nombre`, () => {
    assert.match(leer("skills/design-selector/pasos/rapido.md"), new RegExp(`design-selector:${nombre}`));
  });
}

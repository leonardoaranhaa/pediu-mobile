#!/usr/bin/env node
// Lists the QA personas that check a support PR, from the files it changed.
// Usage: git diff --name-only origin/main... | node qa/suporte/personas-do-pr.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const map = JSON.parse(fs.readFileSync(path.join(here, "areas.json"), "utf8"));

export function personasFor(files, limit = 3) {
  const chosen = [];
  const areas = new Set();
  for (const file of files) {
    const area = map.areas.find((a) => a.padroes.some((p) => file.startsWith(p)));
    if (!area) continue;
    areas.add(area.area);
    for (const persona of area.personas) if (!chosen.includes(persona)) chosen.push(persona);
  }
  const personas = (chosen.length ? chosen : map.padrao_sem_area).slice(0, limit);
  return { areas: [...areas], personas };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const input = fs.readFileSync(0, "utf8").split("\n").map((l) => l.trim()).filter(Boolean);
  console.log(JSON.stringify(personasFor(input), null, 2));
}

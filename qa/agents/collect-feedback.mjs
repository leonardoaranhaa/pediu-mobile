// Collect the agents' live [[FEEDBACK]] lines into one feed.
//   node qa/agents/collect-feedback.mjs <run-folder> [text files...]   (or text on stdin)
// Input is any text holding [[FEEDBACK]] {...} lines (agent messages, script output).
// New entries are appended to <run-folder>/feedback.jsonl (duplicates skipped), and a
// per-persona tally is written to <run-folder>/FEEDBACK.md and printed.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const [dir, ...files] = process.argv.slice(2);
if (!dir) {
  console.error("usage: node qa/agents/collect-feedback.mjs <run-folder> [files...]");
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
const feedPath = path.join(dir, "feedback.jsonl");
const text = files.length ? files.map((f) => fs.readFileSync(f, "utf8")).join("\n") : fs.readFileSync(0, "utf8");

const KINDS = { "+": "positivo", "-": "negativo", "?": "duvida", positive: "positivo", negative: "negativo", doubt: "duvida" };
const existing = fs.existsSync(feedPath)
  ? fs.readFileSync(feedPath, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
  : [];
const keyOf = (e) => e.id || crypto.createHash("sha1").update(`${e.persona}|${e.screen}|${e.text}`).digest("hex").slice(0, 12);
const seen = new Set(existing.map(keyOf));

let added = 0;
for (const match of text.matchAll(/\[\[FEEDBACK\]\]\s*(\{.*\})/g)) {
  let entry;
  try {
    // Lines copied out of a JSON transcript come with escaped quotes.
    entry = JSON.parse(match[1].includes('\\"') ? match[1].replace(/\\"/g, '"') : match[1]);
  } catch {
    continue;
  }
  if (!entry.text || !entry.persona) continue;
  entry.kind = KINDS[entry.kind] ?? entry.kind ?? "duvida";
  entry.at ??= new Date().toISOString();
  entry.id = keyOf(entry);
  if (seen.has(entry.id)) continue;
  seen.add(entry.id);
  existing.push(entry);
  fs.appendFileSync(feedPath, JSON.stringify(entry) + "\n");
  added += 1;
}

const byPersona = new Map();
for (const e of existing) {
  const row = byPersona.get(e.persona) ?? { positivo: 0, negativo: 0, duvida: 0, last: null };
  row[e.kind] = (row[e.kind] ?? 0) + 1;
  if (!row.last || e.at > row.last.at) row.last = e;
  byPersona.set(e.persona, row);
}
const icon = { positivo: "👍", negativo: "👎", duvida: "🤔" };
const lines = [
  `# Feedback ao vivo — ${path.basename(dir)}`,
  "",
  `${existing.length} feedbacks (${added} novos nesta coleta) · atualizado ${new Date().toISOString()}`,
  "",
  "| Persona | 👍 | 👎 | 🤔 | Último |",
  "|---|---|---|---|---|",
  ...[...byPersona.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([p, r]) => `| ${p} | ${r.positivo} | ${r.negativo} | ${r.duvida} | ${icon[r.last.kind] ?? ""} ${r.last.screen ? `(${r.last.screen}) ` : ""}${r.last.text.replace(/\|/g, "/")} |`),
  "",
  "## Negativos mais recentes",
  "",
  ...existing
    .filter((e) => e.kind === "negativo")
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 15)
    .map((e) => `- ${e.severity ? `[${e.severity}] ` : ""}**${e.persona}** · ${e.screen ?? ""} — ${e.text}`),
];
fs.writeFileSync(path.join(dir, "FEEDBACK.md"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
console.log(`\nnew=${added}`);

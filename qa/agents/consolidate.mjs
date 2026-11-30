// Merge the agents' reports into one prioritized list.
//   node qa/agents/consolidate.mjs qa/reports/<run>
// Reads every <persona>.md in the folder (each ends with a ```json block),
// groups findings that look alike, and writes SUMMARY.md next to them.
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) {
  console.error("usage: node qa/agents/consolidate.mjs <reports-folder>");
  process.exit(1);
}

const ORDER = ["P0", "P1", "P2", "P3"];
const STOP = new Set(["de", "da", "do", "das", "dos", "no", "na", "em", "e", "o", "a", "os", "as", "com", "que", "não", "ao", "um", "uma", "para", "por"]);
const words = (s) =>
  new Set(
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
const similar = (a, b) => {
  const inter = [...a].filter((w) => b.has(w)).length;
  return inter / Math.max(1, Math.min(a.size, b.size)) >= 0.6;
};

const reports = [];
const missing = [];
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "SUMMARY.md").sort()) {
  const text = fs.readFileSync(path.join(dir, file), "utf8");
  const block = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].pop();
  try {
    const data = JSON.parse(block?.[1] ?? "");
    reports.push({ file, ...data });
  } catch {
    missing.push(file);
  }
}

const groups = [];
for (const report of reports) {
  for (const f of report.findings ?? []) {
    const key = words(`${f.title} ${f.screen ?? ""}`);
    const group = groups.find((g) => g.area === f.area && similar(g.key, key));
    if (group) {
      group.items.push({ ...f, persona: report.persona, file: report.file });
      if (ORDER.indexOf(f.severity) < ORDER.indexOf(group.severity)) group.severity = f.severity;
    } else {
      groups.push({ key, area: f.area, severity: f.severity, title: f.title, items: [{ ...f, persona: report.persona, file: report.file }] });
    }
  }
}
groups.sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity) || b.items.length - a.items.length);

const lines = [
  `# QA com agentes — resumo (${path.basename(dir)})`,
  "",
  `${reports.length} relatórios lidos${missing.length ? `, ${missing.length} sem bloco JSON (${missing.join(", ")})` : ""}.`,
  `Missões completas: ${reports.filter((r) => r.completed).length}/${reports.length}.`,
  "",
  "| Sev. | Achado | Área | Tela | Visto por |",
  "|---|---|---|---|---|",
  ...groups.map(
    (g) =>
      `| ${g.severity} | ${g.title.replace(/\|/g, "/")} | ${g.area ?? ""} | ${[...new Set(g.items.map((i) => i.screen).filter(Boolean))].join(", ")} | ${[...new Set(g.items.map((i) => i.persona))].join(", ")} |`,
  ),
  "",
  "Contagem por severidade: " + ORDER.map((s) => `${s} ${groups.filter((g) => g.severity === s).length}`).join(" · "),
  "",
  "Detalhes, passos e prints estão no relatório de cada persona nesta pasta.",
];
fs.writeFileSync(path.join(dir, "SUMMARY.md"), lines.join("\n") + "\n");
console.log(lines.join("\n"));

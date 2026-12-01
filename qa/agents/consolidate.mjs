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
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "SUMMARY.md" && f !== "FEEDBACK.md").sort()) {
  const text = fs.readFileSync(path.join(dir, file), "utf8");
  const block = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].pop();
  try {
    const data = JSON.parse(block?.[1] ?? "");
    reports.push({ file, ...data });
  } catch {
    missing.push(file);
  }
}

/** Google Play readiness across every persona's `play` block. */
function playSection(reports) {
  const play = reports.map((r) => ({ persona: r.persona, ...(r.play ?? {}) })).filter((p) => Object.keys(p).length > 1);
  if (!play.length) return ["## Prontidão Google Play", "", "Nenhum relatório trouxe o bloco `play`."];
  const sum = (k) => play.reduce((n, p) => n + (Number(p[k]) || 0), 0);
  const failed = (k) => play.filter((p) => p[k] === false).map((p) => p.persona);
  const found = (k) => [...new Set(play.map((p) => p[k]).filter(Boolean))];
  const union = (k) => [...new Set(play.flatMap((p) => (Array.isArray(p[k]) ? p[k] : [])))];
  const where = (k) => (found(k).length ? found(k).join("; ") : "**não encontrado por nenhuma persona**");
  return [
    "## Prontidão Google Play",
    "",
    `- **Pré-lançamento** (${sum("screens")} telas auditadas): alvos < 48dp ${sum("touchTarget")} · sem rótulo ${sum("contentLabel")} · contraste ${sum("contrast")} · crashes ${sum("crash")}`,
    `- **Voltar do Android** com problema: ${failed("backOk").join(", ") || "nenhuma"}`,
    `- **Girar a tela** perdeu estado: ${failed("rotateOk").join(", ") || "nenhuma"}`,
    `- **Segundo plano / reabrir** perdeu estado: ${failed("resumeOk").join(", ") || "nenhuma"}`,
    `- **Excluir conta no app:** ${where("deleteAccount")}`,
    `- **Política de privacidade no app:** ${where("privacyPolicy")}`,
    `- **Denunciar conteúdo de usuário:** ${where("ugcReport")}`,
    `- **Compras de bens digitais** (exigem Google Play Billing): ${union("digitalPurchases").join(", ") || "nenhuma"}`,
    `- **Dados pedidos** (conferir com Segurança dos dados): ${union("dataCollected").join(", ") || "—"}`,
  ];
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
  ...playSection(reports),
  "",
  "## Reverificação de correções (qa/agents/CORRECOES.md)",
  "",
  ...(() => {
    const all = reports.flatMap((r) => (r.rechecks ?? []).map((c) => ({ ...c, persona: r.persona })));
    if (!all.length) return ["Nenhum relatório trouxe reverificações."];
    const back = all.filter((c) => /voltou/i.test(c.result ?? ""));
    return [
      `${all.length} reverificações · ${all.length - back.length} confirmadas · ${back.length} voltaram`,
      ...back.map((c) => `- **${c.id} voltou** (visto por ${c.persona})`),
    ];
  })(),
  "",
  "Detalhes, passos e prints estão no relatório de cada persona nesta pasta.",
];
fs.writeFileSync(path.join(dir, "SUMMARY.md"), lines.join("\n") + "\n");
// Machine-readable groups, used to keep qa/agents/CORRECOES.md (the fix tracker) in sync.
fs.writeFileSync(
  path.join(dir, "groups.json"),
  JSON.stringify(groups.map((g) => ({ severity: g.severity, title: g.title, area: g.area, screens: [...new Set(g.items.map((i) => i.screen).filter(Boolean))], personas: [...new Set(g.items.map((i) => i.persona))] })), null, 1),
);
console.log(lines.join("\n"));

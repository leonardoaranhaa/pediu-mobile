import { describe, expect, it } from "vitest";
import { dataExportFileName, dataExportFileText, dataExportSummary } from "../lib/data-export";

const EXPORT = {
  exportedAt: "2026-12-06T10:00:00.000Z",
  profile: { name: "Ana Souza", email: "ana@exemplo.com", phone: "(11) 98765-4321", createdAt: new Date("2026-11-01T12:00:00Z") },
  addresses: [{}, {}],
  orders: [{}],
  notifications: [],
  consents: [{ kind: "terms", version: "1" }, { kind: "privacy", version: "1" }],
  supportTickets: [],
  paymentPreferences: { pixEnabled: 1, cardEnabled: 0, cashEnabled: 1 },
};

describe("data export for people (R2-36)", () => {
  it("sums up each kind of data in plain words, phone included", () => {
    const lines = Object.fromEntries(dataExportSummary(EXPORT).map((line) => [line.label, line.value]));
    expect(lines.Telefone).toBe("(11) 98765-4321");
    expect(lines["Endereços"]).toBe("2 endereços");
    expect(lines.Pedidos).toBe("1 pedido");
    expect(lines.Avisos).toBe("Nenhum");
    expect(lines["Formas de pagamento ligadas"]).toBe("PIX, Dinheiro");
    expect(JSON.stringify(lines)).not.toMatch(/openId|createdAt/);
  });

  it("names the file by day and keeps every field in it", () => {
    expect(dataExportFileName(EXPORT.exportedAt)).toBe("pediu-meus-dados-2026-12-06.json");
    expect(JSON.parse(dataExportFileText(EXPORT)).profile.phone).toBe("(11) 98765-4321");
  });
});

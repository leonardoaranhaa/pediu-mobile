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

  it("adds a courier's CNH, plate, vehicle, PIX, area, hours and photos (R3-01)", () => {
    const courier = {
      ...EXPORT,
      courierProfile: {
        vehicleType: "moto",
        vehiclePlate: "ABC1D23",
        documentNumber: "12345678901",
        pixKey: "ana@exemplo.com",
        workArea: "Centro",
        workHours: "18h às 23h",
        documentPhoto: "https://cdn.exemplo.com/cnh.jpg",
        vehiclePhoto: "data:image/jpeg;base64,AAAA",
        selfiePhoto: null,
      },
    };
    const lines = Object.fromEntries(dataExportSummary(courier).map((line) => [line.label, line.value]));
    expect(lines["Veículo"]).toBe("Moto");
    expect(lines.Placa).toBe("ABC1D23");
    expect(lines.CNH).toBe("12345678901");
    expect(lines["Chave PIX"]).toBe("ana@exemplo.com");
    expect(lines["Área de entrega"]).toBe("Centro");
    expect(lines["Horários"]).toBe("18h às 23h");
    expect(lines["Fotos dos documentos"]).toBe("2 no arquivo (CNH, veículo)");
    expect(JSON.parse(dataExportFileText(courier)).courierProfile.documentPhoto).toBe("https://cdn.exemplo.com/cnh.jpg");
  });

  it("carries notification choices, Clube, coupons, reviews and messages (QA R3-27)", () => {
    const full = {
      ...EXPORT,
      notificationPreferences: { orderUpdates: 1, supportMessages: 1, promotions: 0, pushEnabled: 0 },
      loyalty: { account: { points: 120 }, history: [{}, {}] },
      couponsUsed: [{}],
      reviews: [{}, {}, {}],
      orderChatMessages: [{}, {}],
      supportTicketMessages: [],
    };
    const lines = Object.fromEntries(dataExportSummary(full).map((line) => [line.label, line.value]));
    expect(lines["Notificações"]).toBe("Avisos de pedidos, suporte · push desligado");
    expect(lines["Clube Pediu"]).toBe("120 pontos · 2 movimentos");
    expect(lines["Cupons usados"]).toBe("1 cupom");
    expect(lines["Avaliações"]).toBe("3 avaliações");
    expect(lines["Mensagens dos pedidos"]).toBe("2 mensagens");
    expect(lines["Mensagens dos chamados"]).toBe("Nenhum");
    expect(JSON.parse(dataExportFileText(full)).notificationPreferences.pushEnabled).toBe(0);
  });

  it("leaves the courier lines out for customers", () => {
    expect(dataExportSummary({ ...EXPORT, courierProfile: null }).some((line) => line.label === "CNH")).toBe(false);
  });

  it("names the file by day and keeps every field in it", () => {
    expect(dataExportFileName(EXPORT.exportedAt)).toBe("pediu-meus-dados-2026-12-06.json");
    expect(JSON.parse(dataExportFileText(EXPORT)).profile.phone).toBe("(11) 98765-4321");
  });
});

describe("courier phone in the export summary (QA R4-14)", () => {
  it("uses the phone given in the courier sign-up when the account has none", () => {
    const lines = dataExportSummary({
      ...EXPORT,
      profile: { ...EXPORT.profile, phone: null },
      courierProfile: { phone: "11987654321", vehicleType: "moto" },
    });
    // Shown as in the sign-up form (QA R5-06).
    expect(lines.find((line) => line.label === "Telefone")?.value).toBe("(11) 98765-4321");
  });
});

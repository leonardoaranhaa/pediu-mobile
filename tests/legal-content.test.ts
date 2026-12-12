import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ACCOUNT_DELETION_PAGE,
  CONSENT_VERSION,
  LEGAL_CNPJ,
  LEGAL_CONSENT_KINDS,
  LEGAL_CONSENT_LABEL,
  LEGAL_CONTACT_EMAIL,
  LEGAL_DOCUMENTS,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_PUBLIC_URLS,
  LEGAL_ROUTES,
  formatLegalDate,
  legalVersionLine,
  type LegalPage,
} from "../shared/legal";

function plainText(page: LegalPage) {
  return [
    page.title,
    page.summary,
    ...page.sections.flatMap((section) => [section.title, ...section.paragraphs.flat()]),
  ].join("\n");
}

const pages: Array<[string, LegalPage]> = [
  ["terms", LEGAL_DOCUMENTS.terms],
  ["privacy", LEGAL_DOCUMENTS.privacy],
  ["deletion", ACCOUNT_DELETION_PAGE],
];

describe("legal texts", () => {
  it("has the Terms of Use and the Privacy Policy at the consent version", () => {
    expect(LEGAL_CONSENT_KINDS).toEqual(["terms", "privacy"]);
    expect(CONSENT_VERSION).toBe("1.0");
    expect(LEGAL_EFFECTIVE_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(LEGAL_EFFECTIVE_DATE))).toBe(false);
    for (const kind of LEGAL_CONSENT_KINDS) {
      const document = LEGAL_DOCUMENTS[kind];
      expect(document.kind).toBe(kind);
      expect(document.version).toBe(CONSENT_VERSION);
      expect(document.effectiveDate).toBe(LEGAL_EFFECTIVE_DATE);
    }
    expect(LEGAL_DOCUMENTS.terms.title).toBe("Termos de uso");
    expect(LEGAL_DOCUMENTS.privacy.title).toBe("Política de privacidade");
  });

  it("has no empty section, paragraph or list", () => {
    for (const [name, page] of pages) {
      expect(page.summary.trim(), name).not.toBe("");
      expect(page.sections.length, name).toBeGreaterThan(0);
      for (const section of page.sections) {
        expect(section.title.trim(), name).not.toBe("");
        expect(section.paragraphs.length, section.title).toBeGreaterThan(0);
        for (const paragraph of section.paragraphs) {
          const parts = typeof paragraph === "string" ? [paragraph] : paragraph;
          expect(parts.length, section.title).toBeGreaterThan(0);
          for (const part of parts) expect(part.trim(), section.title).not.toBe("");
        }
      }
      const titles = page.sections.map((section) => section.title);
      expect(new Set(titles).size, name).toBe(titles.length);
    }
  });

  it("shows no draft notes and no made-up CNPJ", () => {
    for (const [name, page] of pages) {
      const text = plainText(page);
      expect(text, name).not.toMatch(/rascunho|advogad|minuta|lorem/i);
      expect(text, name).not.toMatch(/TODO|FIXME|\bXX+\b|\[[^\]]*\]/);
      expect(text, name).not.toMatch(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/);
      if (!LEGAL_CNPJ) expect(text, name).not.toMatch(/CNPJ \d/);
    }
  });

  it("gives the contact e-mail in each page", () => {
    expect(LEGAL_CONTACT_EMAIL).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
    for (const [name, page] of pages) expect(plainText(page), name).toContain(LEGAL_CONTACT_EMAIL);
  });

  it("states the business rules in the Terms of Use", () => {
    const terms = plainText(LEGAL_DOCUMENTS.terms);
    expect(terms).toMatch(/intermediário/);
    expect(terms).toContain("A loja é responsável pelos produtos");
    expect(terms).toContain("não cobra taxa de serviço");
    expect(terms).toContain("aparecem antes de você confirmar o pedido");
    expect(terms).toContain("100% da taxa de entrega e da gorjeta");
    expect(terms).toContain("parceiros independentes");
    expect(terms).toMatch(/cancelar pelo app/);
    expect(terms).toContain("Código de Defesa do Consumidor");
  });

  it("covers what the LGPD asks the Privacy Policy to say", () => {
    const privacy = plainText(LEGAL_DOCUMENTS.privacy);
    expect(privacy).toContain("só durante um pedido e a entrega");
    expect(privacy).toContain("Não acompanhamos sua localização em segundo plano");
    expect(privacy).toContain("Não guardamos número de cartão");
    expect(privacy).toMatch(/art\. 7º, V\)/);
    expect(privacy).toMatch(/art\. 7º, II\)/);
    expect(privacy).toMatch(/art\. 18/);
    expect(privacy).toContain("Mercado Pago");
    expect(privacy).toContain("Excluir minha conta");
    expect(privacy).toContain("Não vendemos seus dados");
    expect(privacy).toMatch(/6 meses/);
    expect(privacy).toMatch(/5 anos/);
  });

  it("explains account deletion inside and outside the app", () => {
    const deletion = plainText(ACCOUNT_DELETION_PAGE);
    expect(deletion).toContain("Pediu");
    expect(deletion).toContain("Excluir minha conta");
    expect(deletion).toContain(`Envie um e-mail para ${LEGAL_CONTACT_EMAIL}`);
    expect(ACCOUNT_DELETION_PAGE.sections.map((section) => section.title)).toEqual([
      "Pelo app",
      "Sem o app",
      "O que apagamos",
      "O que guardamos e por quanto tempo",
    ]);
  });

  it("formats the version line in Portuguese", () => {
    expect(formatLegalDate("2026-11-30")).toBe("30/11/2026");
    expect(legalVersionLine({ version: "1.0", effectiveDate: "2026-11-30" })).toBe(
      "Versão 1.0 · em vigor desde 30/11/2026",
    );
  });

  it("serves every legal page from a route file, also as a public https address", () => {
    for (const [key, route] of Object.entries(LEGAL_ROUTES)) {
      expect(existsSync(`app${route}.tsx`), route).toBe(true);
      const url = LEGAL_PUBLIC_URLS[key as keyof typeof LEGAL_PUBLIC_URLS];
      expect(url.startsWith("https://"), url).toBe(true);
      expect(url.endsWith(route), url).toBe(true);
    }
  });
});

describe("consent at sign-up", () => {
  it("asks for the consent on the account step and sends it with the sign-up", () => {
    const register = readFileSync("app/register.tsx", "utf8");
    expect(LEGAL_CONSENT_LABEL).toBe("Li e aceito os Termos de uso e a Política de privacidade");
    expect(register).toContain("<LegalConsentCheckbox checked={acceptedLegal}");
    // The button stays tappable so it can say what is missing, but the sign-up
    // is never sent without the consent.
    expect(register).toContain("if (!accountReady || !acceptedLegal) return;");
    expect(register).toContain("acceptedLegalVersion: CONSENT_VERSION");
    expect(readFileSync("lib/signup-validation.ts", "utf8")).toContain(
      "marque que você leu e aceita os Termos de uso e a Política de privacidade",
    );
  });

  it("lets the privacy screen open each text and use the shared version", () => {
    const privacy = readFileSync("app/account/privacy.tsx", "utf8");
    expect(privacy).toContain("route={LEGAL_ROUTES[kind]}");
    expect(privacy).not.toMatch(/const CONSENT_VERSION =/);
  });
});

describe("ad credits in the native apps", () => {
  it("keeps prices and the PIX purchase on the web build only", () => {
    const ads = readFileSync("app/seller/ads.tsx", "utf8");
    expect(ads).toContain('const CAN_BUY_AD_CREDITS = Platform.OS === "web";');
    const gate = ads.indexOf("{CAN_BUY_AD_CREDITS ? (");
    expect(gate).toBeGreaterThan(-1);
    const beforeGate = ads.slice(0, gate);
    expect(beforeGate).not.toContain("buy.mutate(");
    expect(beforeGate).not.toContain("qrCode");
    expect(ads.match(/buy\.mutate\(/g)).toHaveLength(1);
    expect(ads).toContain("Seus créditos de anúncio acabaram.");
  });
});

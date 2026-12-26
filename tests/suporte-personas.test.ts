import { describe, expect, it } from "vitest";
import { personasFor } from "../qa/suporte/personas-do-pr.mjs";

describe("support personas for a PR", () => {
  it("picks the checkout personas for a checkout change", () => {
    expect(personasFor(["app/checkout.tsx"]).personas).toEqual(["15-ponta-a-ponta", "04-cliente-cupons"]);
  });
  it("joins areas and caps at 3 personas", () => {
    const result = personasFor(["app/checkout.tsx", "app/seller/index.tsx", "app/courier/index.tsx"]);
    expect(result.personas).toHaveLength(3);
    expect(result.areas).toEqual(["checkout-pagamento", "lojista", "motoboy"]);
  });
  it("falls back to the end-to-end persona", () => {
    expect(personasFor(["README.md"]).personas).toEqual(["15-ponta-a-ponta"]);
  });
});

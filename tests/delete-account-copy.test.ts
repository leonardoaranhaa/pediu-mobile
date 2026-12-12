import { describe, expect, it } from "vitest";
import { deleteAccountCopy, openOrderCount } from "../lib/delete-account-copy";

describe("delete account copy (QA R3-09)", () => {
  it("tells a store owner what happens to the store and the menu", () => {
    const copy = deleteAccountCopy({ isMerchant: true, storeName: "Cantina", openStoreOrders: 0 });
    expect(copy.intro).toContain("A loja Cantina fecha e sai do Pediu");
    expect(copy.intro).toContain("cardápio");
    expect(copy.confirm).toContain("cardápio");
    expect(copy.blocked).toBeNull();
  });

  it("blocks while the store still has open orders", () => {
    expect(deleteAccountCopy({ isMerchant: true, openStoreOrders: 1 }).blocked).toContain("1 pedido em andamento");
    expect(deleteAccountCopy({ isMerchant: true, openStoreOrders: 3 }).blocked).toContain("3 pedidos em andamento");
  });

  it("keeps the customer text without store lines", () => {
    const copy = deleteAccountCopy({ isMerchant: false });
    expect(copy.intro).not.toContain("loja");
    expect(copy.blocked).toBeNull();
  });

  it("counts only orders still in progress", () => {
    expect(
      openOrderCount([
        { status: "Pendente" },
        { status: "Preparando" },
        { status: "A caminho" },
        { status: "Entregue" },
        { status: "Cancelado" },
      ]),
    ).toBe(3);
    expect(openOrderCount(undefined)).toBe(0);
  });
});

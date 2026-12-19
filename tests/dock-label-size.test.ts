import { describe, expect, it } from "vitest";
import { dockLabelSize, dockLayout } from "../lib/screen-space";

const seller = ["Início", "Pedidos", "Cardápio", "Anúncios", "Ajustes"];
const customer = ["Início", "Busca", "Pedidos", "Perfil"];
const ops = { sideSpace: 56, itemPadding: 4, charWidth: 0.58 };
const customerDock = { sideSpace: 52, itemPadding: 0, baseSize: 11, charWidth: 0.55 };

describe("dockLabelSize", () => {
  it("keeps the full label size on a regular phone", () => {
    expect(dockLabelSize({ width: 390, labels: seller, ...ops })).toBe(12);
    expect(dockLabelSize({ width: 390, labels: customer, ...customerDock })).toBe(11);
  });

  it("shrinks, then drops to icons only, as the room per tab runs out", () => {
    // Small phone with display zoom 1.4: 360 / 1.4 dp wide.
    expect(dockLabelSize({ width: 257, labels: customer, ...customerDock })).toBe(11);
    expect(dockLabelSize({ width: 257, labels: ["Ofertas", "Corrida", "Ganhos", "Conta"], ...ops })).toBe(10);
    expect(dockLabelSize({ width: 257, labels: seller, ...ops })).toBeNull();
  });

  it("runs the bar edge to edge before a tab gets under 48dp", () => {
    expect(dockLayout({ width: 390, labels: seller, ...ops })).toEqual({ edge: false, labelSize: 12 });
    const zoomed = dockLayout({ width: 257, labels: seller, ...ops });
    expect(zoomed.edge).toBe(true);
    expect(257 / seller.length).toBeGreaterThanOrEqual(48);
    expect(dockLayout({ width: 257, labels: customer, ...customerDock })).toEqual({ edge: true, labelSize: 11 });
  });

  it("accounts for the system font scale, capped like the label itself", () => {
    expect(dockLabelSize({ width: 390, fontScale: 2, labels: seller, ...ops })).toBe(10);
    expect(dockLabelSize({ width: 360, fontScale: 2, labels: seller, ...ops })).toBeNull();
  });
});

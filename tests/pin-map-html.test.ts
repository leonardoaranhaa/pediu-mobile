import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "web" }, Text: () => null, View: () => null }));
vi.mock("react-native-webview", () => ({ WebView: () => null }));

import { MAP_UNAVAILABLE_MESSAGE, ROUTE_MAP_UNAVAILABLE_MESSAGE, mapHtml } from "../components/pin-map";

describe("map works without unpkg (QA R3-33)", () => {
  const html = mapHtml([{ latitude: -23.55, longitude: -46.63, label: "Entrega", color: "#E20D2A" }], true);

  it("carries Leaflet inside the page instead of loading it from a CDN", () => {
    expect(html).not.toMatch(/unpkg\.com/);
    expect(html).toContain("Leaflet 1.9.4");
    expect(html).toContain("leaflet-container");
    expect(html).toContain("data:image/png;base64,");
  });

  it("has a friendly notice for when the tiles do not load", () => {
    expect(html).toContain(MAP_UNAVAILABLE_MESSAGE);
    expect(html).toContain("tileerror");
  });
});

describe("route map notice (QA R3-64)", () => {
  it("does not ask the courier or the customer to save anything", () => {
    const route = mapHtml(
      [
        { latitude: -23.55, longitude: -46.63, label: "Loja", color: "#E20D2A" },
        { latitude: -23.56, longitude: -46.64, label: "Entrega", color: "#0A0" },
      ],
      false,
    );
    expect(route).toContain(ROUTE_MAP_UNAVAILABLE_MESSAGE);
    expect(route).not.toContain("você pode salvar");
  });
});

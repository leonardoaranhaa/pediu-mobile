import { describe, expect, it } from "vitest";
import {
  BRAZIL_CENTER,
  COUNTRY_PIN_MESSAGE,
  FAR_FROM_CEP_MESSAGE,
  geocodeRejection,
  isCountryLevelPin,
  isPinOutsideState,
} from "../shared/address-pin";

describe("store pin must be a street, not the country", () => {
  it("rejects the center of Brazil", () => {
    expect(isCountryLevelPin(BRAZIL_CENTER.latitude, BRAZIL_CENTER.longitude)).toBe(true);
    expect(
      geocodeRejection({
        latitude: -14.235,
        longitude: -51.925,
        type: "country",
      }),
    ).toBe(COUNTRY_PIN_MESSAGE);
  });

  it("rejects a state-sized box and a point far from the CEP city", () => {
    expect(
      geocodeRejection({
        latitude: -22.314,
        longitude: -49.06,
        boundingSpanKm: 400,
      }),
    ).toMatch(/cidade ou o estado/);
    expect(
      geocodeRejection(
        { latitude: -23.55, longitude: -46.63, road: "Paulista" },
        { latitude: -22.314, longitude: -49.06 },
      ),
    ).toBe(FAR_FROM_CEP_MESSAGE);
  });

  it("keeps a street point in Bauru", () => {
    expect(
      geocodeRejection(
        { latitude: -22.321, longitude: -49.07, type: "house", road: "Rua Example" },
        { latitude: -22.314, longitude: -49.06 },
      ),
    ).toBeNull();
  });
});

describe("address point must be in the address's state (QA R3-24)", () => {
  it("refuses Rio's point for an address in São Paulo", () => {
    expect(isPinOutsideState("SP", -22.9043, -43.1771)).toBe(true);
    expect(isPinOutsideState("RJ", -22.9043, -43.1771)).toBe(false);
  });

  it("keeps capitals, border towns and islands of their own state", () => {
    expect(isPinOutsideState("sp", -23.5505, -46.6333)).toBe(false);
    expect(isPinOutsideState("SP", -22.314, -49.06)).toBe(false);
    expect(isPinOutsideState("DF", -15.7939, -47.8828)).toBe(false);
    expect(isPinOutsideState("PE", -3.854, -32.424)).toBe(false);
    expect(isPinOutsideState("AM", -3.119, -60.0217)).toBe(false);
    expect(isPinOutsideState("RS", -30.0346, -51.2177)).toBe(false);
    expect(isPinOutsideState("SC", -27.5954, -48.548)).toBe(false);
    expect(isPinOutsideState("XX", 0, 0)).toBe(false);
  });
});

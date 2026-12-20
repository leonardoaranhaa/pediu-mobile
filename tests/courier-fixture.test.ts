import { describe, expect, it } from "vitest";
import { courierSignupFixture } from "../scripts/courier-fixture";
import { courierRegistrationProblem } from "../server/domain/courier-registration";
import { todayInBrazil } from "../shared/courier-checks";

describe("courier fixture for the go-live scripts", () => {
  it("passes the server checks for every vehicle and many seeds", () => {
    for (let seed = 0; seed < 60; seed += 1) {
      for (const vehicle of ["moto", "car", "bike"] as const) {
        const signup = { ...courierSignupFixture(seed, vehicle), vehiclePlate: vehicle === "bike" ? undefined : "ABC1D23" };
        expect(courierRegistrationProblem(signup, todayInBrazil())).toBeNull();
      }
    }
  });
});

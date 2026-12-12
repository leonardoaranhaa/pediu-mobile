import { describe, expect, it } from "vitest";
import { adminListView } from "../lib/admin-list-state";

const base = { data: undefined as unknown, isLoading: false, isError: false, error: null, fetchStatus: "idle" as const };

describe("Admin lists tell an error from an empty list (QA R3-17)", () => {
  it("says empty only when the server answered with no rows", () => {
    expect(adminListView({ ...base, data: [] }, true)).toBe("empty");
    expect(adminListView({ ...base, data: [{ id: 1 }] }, true)).toBe("rows");
    expect(adminListView(base, true)).toBe("none");
  });

  it("shows no connection, not empty, while the query waits offline", () => {
    expect(adminListView({ ...base, fetchStatus: "paused" }, true)).toBe("offline");
    expect(adminListView(base, false)).toBe("offline");
    expect(
      adminListView({ ...base, isError: true, error: new Error("Failed to fetch") }, true),
    ).toBe("offline");
    expect(adminListView({ ...base, data: [{ id: 1 }] }, false)).toBe("rows-offline");
  });

  it("shows a load error when the API fails", () => {
    expect(adminListView({ ...base, isError: true, error: new Error("Internal") }, true)).toBe("error");
    expect(
      adminListView({ ...base, data: [{ id: 1 }], isError: true, error: new Error("Internal") }, true),
    ).toBe("rows-error");
    expect(adminListView({ ...base, isLoading: true, fetchStatus: "fetching" }, true)).toBe("loading");
  });
});

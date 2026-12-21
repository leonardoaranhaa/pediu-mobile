import { describe, expect, it } from "vitest";
import { scrubEvent } from "../server/_core/sentry";

describe("server Sentry scrubbing", () => {
  it("keeps only the account id and drops request details", () => {
    const event = scrubEvent({
      type: undefined,
      user: { id: 42, email: "cliente@example.com", ip_address: "10.0.0.1", username: "Ana" },
      request: {
        url: "https://api.example.com/api/trpc/orders.create",
        cookies: { session: "abc" },
        headers: { authorization: "Bearer x" },
        data: { address: "Rua A, 10" },
        query_string: "phone=14999999999",
      },
    } as unknown as Parameters<typeof scrubEvent>[0]);
    expect(event.user).toEqual({ id: "42" });
    expect(event.request).toEqual({ url: "https://api.example.com/api/trpc/orders.create" });
  });

  it("drops a user with no id entirely", () => {
    const event = scrubEvent({ type: undefined, user: { email: "x@example.com" } } as unknown as Parameters<typeof scrubEvent>[0]);
    expect(event.user).toEqual({});
  });
});

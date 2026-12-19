import { TRPCError } from "@trpc/server";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { publicError } from "../server/_core/public-error";
import { FRIENDLY_FAILURE, friendlyUserMessage } from "../lib/user-message";

const wrapped = (cause: unknown) =>
  new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: String((cause as Error).message), cause });

describe("public error mapping", () => {
  it("turns a written business rule into a 400 with its text", () => {
    const mapped = publicError(wrapped(new Error("Estoque insuficiente")));
    expect(mapped.code).toBe("BAD_REQUEST");
    expect(mapped.message).toBe("Estoque insuficiente");
  });

  it("hides SQL and reports a lost race as 409", () => {
    const driver = Object.assign(new Error('duplicate key value violates unique constraint "x"'), { code: "23505" });
    const failed = new Error('Failed query: insert into "pediu_delivery_assignments" ("id","orderId") values ($1,$2)', { cause: driver });
    const mapped = publicError(wrapped(failed));
    expect(mapped.code).toBe("CONFLICT");
    expect(mapped.message).not.toMatch(/insert|pediu_/);
  });

  it("hides any other database failure behind a generic 500", () => {
    const failed = new Error("Failed query: select 1", { cause: Object.assign(new Error("boom"), { code: "57014" }) });
    const mapped = publicError(wrapped(failed));
    expect(mapped.code).toBe("INTERNAL_SERVER_ERROR");
    expect(mapped.message).toBe(FRIENDLY_FAILURE);
  });

  it("keeps the code of errors already raised as TRPCError", () => {
    const mapped = publicError(new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado" }));
    expect(mapped.code).toBe("NOT_FOUND");
    expect(mapped.message).toBe("Pedido não encontrado");
  });

  it("shows a validation rule we wrote, and hides the schema dump otherwise", () => {
    const schema = z
      .object({ min: z.number(), choices: z.array(z.string()) })
      .superRefine((value, ctx) => {
        if (value.min > value.choices.length)
          ctx.addIssue({ code: "custom", message: "Adicionais: o mínimo (9) passa do número de opções." });
      });
    const custom = schema.safeParse({ min: 9, choices: ["Bacon"] });
    const typed = schema.safeParse({ min: "nove", choices: [] });
    const asTrpc = (parsed: { error?: unknown }) =>
      new TRPCError({ code: "BAD_REQUEST", message: JSON.stringify(parsed.error), cause: parsed.error });
    expect(publicError(asTrpc(custom)).message).toBe("Adicionais: o mínimo (9) passa do número de opções.");
    expect(publicError(asTrpc(typed)).message).toBe("Confira os dados e tente de novo.");
  });

  // R2-03: an address without the recipient said "Confira a senha e tente de novo."
  it("names the field that failed instead of blaming the password", () => {
    const address = z.object({
      recipientName: z.string().trim().min(2).max(160),
      postalCode: z.string().trim().regex(/^\d{8}$/),
      state: z.string().trim().length(2),
    });
    const asTrpc = (input: unknown) => {
      const parsed = address.safeParse(input);
      return new TRPCError({ code: "BAD_REQUEST", message: parsed.error!.message, cause: parsed.error });
    };
    const valid = { recipientName: "Ana", postalCode: "20040020", state: "RJ" };
    expect(publicError(asTrpc({ ...valid, recipientName: "" })).message).toBe("Informe o nome de quem recebe.");
    expect(publicError(asTrpc({ ...valid, postalCode: "2004002" })).message).toBe("Informe o CEP com 8 números.");
    expect(publicError(asTrpc({ ...valid, recipientName: "A".repeat(161) })).message).toBe(
      "O nome de quem recebe pode ter no máximo 160 caracteres.",
    );
    const password = z.object({ nextPassword: z.string().min(8) }).safeParse({ nextPassword: "abc" });
    expect(
      publicError(new TRPCError({ code: "BAD_REQUEST", message: password.error!.message, cause: password.error })).message,
    ).toBe("A nova senha precisa ter pelo menos 8 caracteres.");
  });

  it("reads a schema dump that reached the app the same way", () => {
    const parsed = z.object({ recipientName: z.string().min(2) }).safeParse({ recipientName: "" });
    expect(friendlyUserMessage(parsed.error!.message)).toBe("Informe o nome de quem recebe.");
    expect(friendlyUserMessage('[{"code":"too_small","minimum":2,"path":["unknownField"]}]')).toBe(
      "Confira os dados e tente de novo.",
    );
  });
});

import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, publicProcedure, router } from "./trpc";
import { isServerSentryEnabled, Sentry } from "./sentry";

export const systemRouter = router({
  health: publicProcedure
    .input(
      z.object({
        timestamp: z.number().min(0, "timestamp cannot be negative"),
      }),
    )
    .query(() => ({
      ok: true,
    })),

  notifyOwner: adminProcedure
    .input(
      z.object({
        title: z.string().min(1, "title is required"),
        content: z.string().min(1, "content is required"),
      }),
    )
    .mutation(async ({ input }) => {
      const delivered = await notifyOwner(input);
      return {
        success: delivered,
      } as const;
    }),

  /** Sends one test error so the team can check that Sentry receives them. */
  sentryTest: adminProcedure.mutation(() => {
    if (!isServerSentryEnabled()) return { sent: false } as const;
    const eventId = Sentry.captureException(
      new Error("Teste do monitoramento de erros (servidor)"),
    );
    return { sent: true, eventId } as const;
  }),
});

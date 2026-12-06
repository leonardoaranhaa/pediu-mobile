import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { issuePasswordReset } from "./password-auth";
import { mercadoPagoConfigured, requestPixRefund } from "./payments";
import { openAiConfigured } from "./_core/openai";
import * as moderation from "./review-moderation";
import { reviewReportReasonLabel } from "../shared/review-reports";

const pagination = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

const orderStatusSchema = z.enum([
  "Pendente",
  "Aceito",
  "Preparando",
  "Pronto",
  "A caminho",
  "Entregue",
  "Cancelado",
]);

export const adminRouter = router({
  overview: adminProcedure.query(() => db.getAdminOverview()),

  users: adminProcedure
    .input(pagination)
    .query(({ input }) => db.listAdminUsers(input.limit, input.offset)),
  issuePasswordReset: adminProcedure
    .input(z.object({ email: z.string().trim().email().max(320) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await issuePasswordReset({
          email: input.email,
          createdByUserId: ctx.user.id,
        });
      } catch (error) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            error instanceof Error
              ? error.message
              : "Não foi possível gerar o código.",
        });
      }
    }),

  stores: adminProcedure
    .input(pagination)
    .query(async ({ input }) =>
      db.attachStoreOps(await db.listAdminStores(input.limit, input.offset)),
    ),

  storeReview: adminProcedure
    .input(
      z.object({
        storeId: z.number().int().positive(),
        decision: z.enum(["approved", "rejected"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const store = await db.getStoreById(input.storeId);
      if (!store) throw new Error("Estabelecimento não encontrado");
      await db.saveStoreOps(input.storeId, { approvalStatus: input.decision });
      if (input.decision === "approved") {
        try {
          const { sendPushToUser } = await import("./push");
          await sendPushToUser(
            store.ownerId,
            "Loja aprovada",
            `${store.name} já pode receber pedidos.`,
            { type: "store_approved", actionPath: "/(tabs)" },
          );
        } catch (error) {
          console.warn("[Stores] Failed to notify the owner about approval", error);
        }
      }
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: "store_reviewed",
        entityType: "store",
        entityId: input.storeId,
        metadata: JSON.stringify({ decision: input.decision }),
      });
      return { success: true as const, decision: input.decision };
    }),

  storeUpdate: adminProcedure
    .input(
      z
        .object({
          storeId: z.number().int().positive(),
          isOpen: z.boolean().optional(),
          flashEnabled: z.boolean().optional(),
          flashEtaMaxMinutes: z.number().int().min(5).max(120).optional(),
          flashFeeOverride: z
            .string()
            .regex(/^\d+(\.\d{1,2})?$/)
            .nullable()
            .optional(),
          kind: z.enum(["restaurant", "market", "service"]).optional(),
        })
        .refine(
          (input) =>
            Object.entries(input).some(
              ([key, value]) => key !== "storeId" && value !== undefined,
            ),
          "Informe ao menos uma alteração",
        ),
    )
    .mutation(async ({ ctx, input }) => {
      const {
        storeId,
        isOpen,
        flashEnabled,
        flashEtaMaxMinutes,
        flashFeeOverride,
        kind,
      } = input;
      const store = await db.adminUpdateStore(storeId, {
        ...(isOpen === undefined ? {} : { isOpen: isOpen ? 1 : 0 }),
        ...(flashEnabled === undefined
          ? {}
          : { flashEnabled: flashEnabled ? 1 : 0 }),
        ...(flashEtaMaxMinutes === undefined ? {} : { flashEtaMaxMinutes }),
        ...(flashFeeOverride === undefined ? {} : { flashFeeOverride }),
        ...(kind === undefined ? {} : { kind }),
      });
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: "store_updated",
        entityType: "store",
        entityId: storeId,
        metadata: JSON.stringify({
          isOpen,
          flashEnabled,
          flashEtaMaxMinutes,
          flashFeeOverride,
          kind,
        }),
      });
      return store;
    }),

  orders: adminProcedure
    .input(
      pagination.extend({
        status: orderStatusSchema.optional(),
        flash: z.boolean().optional(),
      }),
    )
    .query(({ input }) =>
      db.listAdminOrders(input.limit, input.offset, {
        status: input.status,
        flash: input.flash,
      }),
    ),

  tips: adminProcedure
    .input(
      pagination.extend({
        status: z.enum(["pending", "settled", "reversed"]).optional(),
        destination: z.enum(["courier", "store", "platform_pool"]).optional(),
      }),
    )
    .query(({ input }) =>
      db.listAdminTipSettlements(input.limit, input.offset, {
        status: input.status,
        destination: input.destination,
      }),
    ),

  payments: adminProcedure
    .input(pagination)
    .query(({ input }) => db.listAdminPayments(input.limit, input.offset)),

  refunds: adminProcedure
    .input(pagination)
    .query(({ input }) => db.listPaymentRefunds(input.limit, input.offset)),

  refund: adminProcedure
    .input(
      z.object({
        paymentId: z.number().int().positive(),
        amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
        idempotencyKey: z.string().trim().min(8).max(160),
        reason: z.string().trim().max(255).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const provider = (process.env.PIX_PROVIDER ?? "manual")
        .trim()
        .toLowerCase();
      const refund = await db.createPaymentRefund({ ...input, provider });
      if (refund.status === "refunded" || refund.status === "processing")
        return refund;
      try {
        const result = await requestPixRefund({
          paymentId: refund.paymentId,
          orderId: refund.orderId,
          transactionId:
            (await db.getPaymentById(refund.paymentId))?.transactionId ?? "",
          amount: refund.amount,
          idempotencyKey: input.idempotencyKey,
          reason: input.reason,
        });
        const updated = await db.updatePaymentRefund(refund.id, result);
        await db.createAdminAuditLog({
          actorId: ctx.user.id,
          action: "payment_refund_requested",
          entityType: "refund",
          entityId: refund.id,
          metadata: JSON.stringify({ provider, status: updated.status }),
        });
        return updated;
      } catch (error) {
        await db.updatePaymentRefund(refund.id, { status: "failed" });
        throw error;
      }
    }),

  reconcilePayments: adminProcedure
    .input(
      z.object({
        provider: z.string().trim().min(2).max(40),
        idempotencyKey: z.string().trim().min(8).max(160),
        periodStart: z.coerce.date(),
        periodEnd: z.coerce.date(),
        records: z
          .array(
            z.object({
              providerTransactionId: z.string().trim().min(1).max(160),
              status: z.string().trim().min(1).max(32),
              amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
              currency: z.literal("BRL"),
            }),
          )
          .max(500),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.periodEnd < input.periodStart)
        throw new Error("Período de reconciliação inválido");
      const result = await db.reconcilePaymentRecords(input);
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: "payment_reconciliation_completed",
        entityType: "payment_reconciliation_run",
        entityId: result.id,
        metadata: JSON.stringify({
          provider: input.provider,
          mismatches: result.mismatchCount,
        }),
      });
      return result;
    }),

  reconciliationRuns: adminProcedure
    .input(pagination)
    .query(({ input }) =>
      db.listPaymentReconciliationRuns(input.limit, input.offset),
    ),

  reconciliationItems: adminProcedure
    .input(
      z.object({
        runId: z.number().int().positive(),
        limit: z.number().int().min(1).max(500).default(500),
      }),
    )
    .query(({ input }) =>
      db.listPaymentReconciliationItems(input.runId, input.limit),
    ),

  support: adminProcedure
    .input(pagination)
    .query(({ input }) =>
      db.listAdminSupportTickets(input.limit, input.offset),
    ),

  supportStatus: adminProcedure
    .input(
      z.object({
        ticketId: z.number().int().positive(),
        status: z.enum(["open", "in_progress", "resolved", "closed"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await db.updateSupportTicketStatus(input.ticketId, input.status);
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: "support_ticket_status_updated",
        entityType: "support_ticket",
        entityId: input.ticketId,
        metadata: JSON.stringify({ status: input.status }),
      });
      return { success: true as const };
    }),

  credit: adminProcedure
    .input(pagination)
    .query(({ input }) => db.listAdminCustomers(input.limit, input.offset)),

  ledger: adminProcedure
    .input(pagination)
    .query(({ input }) => db.listAdminLedgerEntries(input.limit, input.offset)),

  audit: adminProcedure
    .input(pagination)
    .query(({ input }) => db.listAdminAuditLogs(input.limit, input.offset)),

  couriers: adminProcedure
    .input(pagination)
    .query(({ input }) =>
      db.listAdminCourierProfiles(input.limit, input.offset),
    ),

  courierReview: adminProcedure
    .input(
      z.object({
        profileId: z.number().int().positive(),
        status: z.enum(["approved", "rejected", "suspended"]),
        reason: z.string().trim().max(255).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const profile = await db.reviewCourierProfile(
        input.profileId,
        input.status,
        input.reason,
      );
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: `courier_${input.status}`,
        entityType: "courier_profile",
        entityId: input.profileId,
        metadata: JSON.stringify({
          status: input.status,
          reason: input.reason ?? null,
        }),
      });
      return profile;
    }),

  intelligence: adminProcedure.query(async () => {
    const settings = await db.getPlatformSettings();
    return {
      ai: openAiConfigured() ? "ligada" : "falta configurar",
      payments: mercadoPagoConfigured() ? "ligada" : "falta configurar",
      textModel: settings.textModel,
      imageModel: settings.imageModel,
      imageQuality: settings.imageQuality,
      speechModel: settings.speechModel,
      creditPrice: settings.creditPrice,
      dailyCap: settings.dailyCap,
    };
  }),

  intelligenceUpdate: adminProcedure
    .input(
      z.object({
        textModel: z.string().trim().min(2).max(80),
        imageModel: z.string().trim().min(2).max(80),
        imageQuality: z.enum(["low", "medium", "high"]),
        speechModel: z.string().trim().min(2).max(80),
        creditPrice: z.string().regex(/^\d+(\.\d{1,2})?$/),
        dailyCap: z.number().int().min(1).max(500),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const settings = await db.updatePlatformSettings(input);
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: "ai_settings_updated",
        entityType: "platform_settings",
        entityId: 1,
        metadata: JSON.stringify({
          textModel: input.textModel,
          imageModel: input.imageModel,
          dailyCap: input.dailyCap,
        }),
      });
      return settings;
    }),

  adsReview: adminProcedure.query(() => db.listAdsForReview(50)),

  /** Reported reviews (Google Play UGC policy), the open ones first by default. */
  reviewReports: adminProcedure
    .input(pagination.extend({ status: z.enum(["open", "all"]).default("open") }))
    .query(({ input }) => moderation.listReviewReportsForAdmin(input)),

  /** "remove" hides the review for everyone; "keep" leaves it (or puts it back). */
  reviewReportResolve: adminProcedure
    .input(
      z.object({
        reportId: z.number().int().positive(),
        decision: z.enum(["remove", "keep"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const result = await moderation.resolveReviewReport({
        reportId: input.reportId,
        decision: input.decision,
        adminId: ctx.user.id,
      });
      if (!result) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Denúncia não encontrada." });
      }
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: input.decision === "remove" ? "review_removed" : "review_kept",
        entityType: "review",
        entityId: result.reviewId,
        metadata: JSON.stringify({ reportId: input.reportId, reason: result.reason }),
      });
      // The terms promise the author the reason when their content is removed.
      if (input.decision === "remove" && !result.wasHidden) {
        try {
          const { sendPushToUser } = await import("./push");
          await sendPushToUser(
            result.authorId,
            "Sua avaliação foi retirada",
            `Motivo: ${reviewReportReasonLabel(result.reason)}. Se não concordar, fale com o suporte do Pediu.`,
            { type: "review_removed", orderId: result.orderId, actionPath: "/support" },
          );
        } catch (error) {
          console.warn("[Reviews] Failed to tell the author about the removal", error);
        }
      }
      return result;
    }),

  adResolve: adminProcedure
    .input(
      z.object({
        adId: z.number().int().positive(),
        storeId: z.number().int().positive(),
        decision: z.enum(["publish", "archive"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.decision === "archive") {
        await db.archiveGeneratedAd(input.storeId, input.adId);
      } else {
        await db.publishGeneratedAd(input.storeId, input.adId);
      }
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: `ad_${input.decision}`,
        entityType: "generated_ad",
        entityId: input.adId,
        metadata: JSON.stringify({ storeId: input.storeId }),
      });
      return { success: true as const };
    }),
});

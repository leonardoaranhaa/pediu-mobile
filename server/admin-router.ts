import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { issuePasswordReset } from "./password-auth";
import { mercadoPagoConfigured, requestPixRefund } from "./payments";
import { openAiConfigured } from "./_core/openai";
import {
  COURIER_CHECKLIST_MISSING,
  COURIER_DOCUMENTS_MISSING,
  CREDIT_PRICE_ERROR,
  DAILY_CAP_ERROR,
  REVIEW_REASON_MAX,
  courierDocumentGaps,
  parseCreditPrice,
  parseDailyCap,
  reviewReasonError,
} from "../shared/admin-review";
import * as moderation from "./review-moderation";
import * as profiles from "./admin-profile";
import { contactChanges } from "../shared/admin-profile";
import { courierIdentityProblems, missingChecklistItems, todayInBrazil } from "../shared/courier-checks";
import { lookupPlate } from "./plate-lookup";
import { reviewReportReasonLabel } from "../shared/review-reports";
import { fiadoAccountStatus } from "./domain/fiado-policy";

const pagination = z.object({
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0),
});

/** "0,5", "1,50" or "1.5" become "0.50"/"1.50"; anything else is refused in Portuguese. */
const creditPriceSchema = z
  .union([z.string(), z.number()])
  .transform((value, ctx) => {
    const decimal = parseCreditPrice(value);
    if (!decimal) {
      ctx.addIssue({ code: "custom", message: CREDIT_PRICE_ERROR });
      return z.NEVER;
    }
    return decimal;
  });

const dailyCapSchema = z
  .union([z.string(), z.number()])
  .transform((value, ctx) => {
    const cap = parseDailyCap(value);
    if (cap === null) {
      ctx.addIssue({ code: "custom", message: DAILY_CAP_ERROR });
      return z.NEVER;
    }
    return cap;
  });

/** Text the store owner or courier reads; required for a refusal or suspension. */
const reviewReasonSchema = z.string().trim().max(REVIEW_REASON_MAX).optional();

function requireReason(reason: string | undefined) {
  const problem = reviewReasonError(reason);
  if (problem) throw new TRPCError({ code: "BAD_REQUEST", message: problem });
  return reason!.trim();
}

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
    .input(pagination.extend({ search: z.string().trim().max(120).optional() }))
    .query(({ input }) =>
      db.listAdminUsers(input.limit, input.offset, input.search || undefined),
    ),
  /** One account's profile: data, orders, store, courier, reviews, tickets and history. */
  userProfile: adminProcedure
    .input(z.object({ userId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const profile = await profiles.getAdminUserProfile(input.userId);
      if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Conta não encontrada." });
      return profile;
    }),

  /** Name and phone only: e-mail and password stay with the person. */
  userUpdate: adminProcedure
    .input(
      z
        .object({
          userId: z.number().int().positive(),
          name: z.string().trim().min(2, "Escreva o nome com pelo menos 2 letras.").max(120).optional(),
          phone: z.string().trim().max(32).nullable().optional(),
        })
        .refine((input) => input.name !== undefined || input.phone !== undefined, "Informe ao menos uma alteração"),
    )
    .mutation(async ({ ctx, input }) => {
      let result: Awaited<ReturnType<typeof profiles.updateAccountContact>>;
      try {
        result = await profiles.updateAccountContact(input.userId, { name: input.name, phone: input.phone });
      } catch (error) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: error instanceof Error ? error.message : "Não foi possível salvar.",
        });
      }
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Conta não encontrada." });
      const changes = contactChanges(result.before, { name: input.name, phone: result.after.phone });
      if (Object.keys(changes).length) {
        await db.createAdminAuditLog({
          actorId: ctx.user.id,
          action: "user_updated",
          entityType: "user",
          entityId: input.userId,
          metadata: JSON.stringify({ changes }),
        });
      }
      return { id: result.after.id, name: result.after.name, phone: result.after.phone };
    }),

  /** Store name and phone, as customers see them. */
  storeContactUpdate: adminProcedure
    .input(
      z
        .object({
          storeId: z.number().int().positive(),
          name: z.string().trim().min(2, "Escreva o nome com pelo menos 2 letras.").max(160).optional(),
          phone: z.string().trim().max(32).nullable().optional(),
        })
        .refine((input) => input.name !== undefined || input.phone !== undefined, "Informe ao menos uma alteração"),
    )
    .mutation(async ({ ctx, input }) => {
      let result: Awaited<ReturnType<typeof profiles.updateStoreContact>>;
      try {
        result = await profiles.updateStoreContact(input.storeId, { name: input.name, phone: input.phone });
      } catch (error) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: error instanceof Error ? error.message : "Não foi possível salvar.",
        });
      }
      if (!result?.after) throw new TRPCError({ code: "NOT_FOUND", message: "Loja não encontrada." });
      const changes = contactChanges(result.before, { name: input.name, phone: result.after.phone });
      if (Object.keys(changes).length) {
        await db.createAdminAuditLog({
          actorId: ctx.user.id,
          action: "store_contact_updated",
          entityType: "store",
          entityId: input.storeId,
          metadata: JSON.stringify({ changes, storeName: result.after.name }),
        });
      }
      return result.after;
    }),

  /** Removes one review without a report (with a reason the author reads), or puts it back. */
  reviewModerate: adminProcedure
    .input(
      z.object({
        reviewId: z.number().int().positive(),
        decision: z.enum(["remove", "restore"]),
        reason: reviewReasonSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const reason = requireReason(input.reason);
      const result = await profiles.setReviewHiddenByAdmin({
        reviewId: input.reviewId,
        hidden: input.decision === "remove",
        adminId: ctx.user.id,
      });
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Avaliação não encontrada." });
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: input.decision === "remove" ? "review_removed_by_admin" : "review_restored",
        entityType: "review",
        entityId: result.reviewId,
        metadata: JSON.stringify({ reason, target: result.target, orderId: result.orderId }),
      });
      if (input.decision === "remove" && !result.wasHidden) {
        try {
          const { sendPushToUser } = await import("./push");
          await sendPushToUser(
            result.authorId,
            "Sua avaliação foi retirada",
            `Motivo: ${reason}. Se não concordar, fale com o suporte do Pediu.`,
            { type: "review_removed", orderId: result.orderId, actionPath: "/support" },
          );
        } catch (error) {
          console.warn("[Reviews] Failed to tell the author about the removal", error);
        }
      }
      return { reviewId: result.reviewId, hidden: input.decision === "remove" };
    }),

  issuePasswordReset: adminProcedure
    .input(z.object({ email: z.string().trim().email().max(320) }))
    .mutation(async ({ ctx, input }) => {
      let issued: Awaited<ReturnType<typeof issuePasswordReset>>;
      try {
        issued = await issuePasswordReset({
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
      // A code opens someone else's account: the trail says who made it, for whom.
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: "password_reset_issued",
        entityType: "user",
        entityId: issued.userId,
        metadata: JSON.stringify({ email: issued.email, expiresAt: issued.expiresAt }),
      });
      return { code: issued.code, expiresAt: issued.expiresAt, email: issued.email };
    }),

  stores: adminProcedure
    .input(
      pagination.extend({
        approval: z.enum(["pending", "approved", "rejected"]).optional(),
      }),
    )
    .query(async ({ input }) =>
      db.attachStoreReviewReasons(
        await db.attachStoreOps(
          await db.listAdminStores(input.limit, input.offset, input.approval),
        ),
      ),
    ),

  storeReview: adminProcedure
    .input(
      z.object({
        storeId: z.number().int().positive(),
        decision: z.enum(["approved", "rejected"]),
        reason: reviewReasonSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const reason =
        input.decision === "rejected" ? requireReason(input.reason) : input.reason || null;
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
        metadata: JSON.stringify({
          decision: input.decision,
          reason,
          storeName: store.name,
        }),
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

  orderDetail: adminProcedure
    .input(z.object({ orderId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const detail = await db.getAdminOrderDetail(input.orderId);
      if (!detail)
        throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado." });
      return detail;
    }),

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

  /** Store credit per store: totals and overdue accounts, no customer names. */
  creditOverview: adminProcedure.query(async () => {
    const accounts = await db.listFiadoAccountsForAdmin();
    const ledger = await db.listFiadoLedgerByCustomer(
      accounts.map((row) => row.customer.id),
    );
    const stores = new Map<
      number,
      {
        storeId: number;
        storeName: string;
        accounts: number;
        linked: number;
        open: number;
        overdueAccounts: number;
        overdue: number;
        limits: number;
      }
    >();
    for (const { customer, storeName } of accounts) {
      const row = stores.get(customer.storeId) ?? {
        storeId: customer.storeId,
        storeName,
        accounts: 0,
        linked: 0,
        open: 0,
        overdueAccounts: 0,
        overdue: 0,
        limits: 0,
      };
      const status = fiadoAccountStatus(ledger.get(customer.id) ?? [], customer.dueDay);
      row.accounts += 1;
      if (customer.userId && customer.acceptedAt) row.linked += 1;
      row.open += Number(customer.balance);
      row.limits += Number(customer.creditLimit);
      if (status.overdue) {
        row.overdueAccounts += 1;
        row.overdue += Number(status.balance);
      }
      stores.set(customer.storeId, row);
    }
    return [...stores.values()]
      .sort((a, b) => b.overdue - a.overdue || b.open - a.open)
      .map((row) => ({
        ...row,
        open: row.open.toFixed(2),
        overdue: row.overdue.toFixed(2),
        limits: row.limits.toFixed(2),
      }));
  }),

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
        reason: reviewReasonSchema,
        /** Checklist items the admin ticked (required, all of them, to approve). */
        checklist: z.array(z.string().max(40)).max(20).optional(),
        /** "Pedir correção": a refusal that asks the courier to fix and send again. */
        correction: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const reason =
        input.status === "approved" ? input.reason || undefined : requireReason(input.reason);
      const current = await db.getCourierProfileById(input.profileId);
      if (!current)
        throw new TRPCError({ code: "NOT_FOUND", message: "Perfil de entregador não encontrado." });
      const approving = input.status === "approved";
      const checklist = approving ? (input.checklist ?? []) : undefined;
      if (approving) {
        if (courierDocumentGaps(current).length)
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: COURIER_DOCUMENTS_MISSING });
        const problem = courierIdentityProblems(current, todayInBrazil())[0];
        if (problem)
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: `Não dá para aprovar: ${problem} Use Pedir correção.`,
          });
        if (missingChecklistItems(current.vehicleType, checklist ?? []).length)
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: COURIER_CHECKLIST_MISSING });
      }
      const correction = input.status === "rejected" && input.correction === true;
      const profile =
        approving || correction
          ? await db.reviewCourierProfile(input.profileId, input.status, reason, { checklist, correction })
          : await db.reviewCourierProfile(input.profileId, input.status, reason);
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: correction ? "courier_correction_requested" : `courier_${input.status}`,
        entityType: "courier_profile",
        entityId: input.profileId,
        metadata: JSON.stringify({
          status: input.status,
          reason: reason ?? null,
          ...(checklist ? { checklist } : {}),
        }),
      });
      return profile;
    }),

  /** Looks the plate up again (R$ 0,07 each when the service is on). */
  courierPlateLookup: adminProcedure
    .input(z.object({ profileId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const current = await db.getCourierProfileById(input.profileId);
      if (!current?.vehiclePlate)
        throw new TRPCError({ code: "NOT_FOUND", message: "Este cadastro não tem placa para consultar." });
      const lookup = await lookupPlate(current.vehiclePlate);
      const saved = await db.saveCourierPlateLookup(input.profileId, JSON.stringify(lookup));
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: "courier_plate_lookup",
        entityType: "courier_profile",
        entityId: input.profileId,
        metadata: JSON.stringify({ status: lookup.status }),
      });
      return saved;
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
        creditPrice: creditPriceSchema,
        dailyCap: dailyCapSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const before = await db.getPlatformSettings();
      const settings = await db.updatePlatformSettings(input);
      // The trail says what changed: "preço do crédito de R$ 1,00 para R$ 0,50".
      const changes: Record<string, { from: string; to: string }> = {};
      for (const key of Object.keys(input) as (keyof typeof input)[]) {
        const from = before[key] == null ? "" : String(before[key]);
        const to = String(input[key]);
        const same =
          key === "creditPrice" ? Number(from) === Number(to) : from === to;
        if (!same) changes[key] = { from, to };
      }
      await db.createAdminAuditLog({
        actorId: ctx.user.id,
        action: "ai_settings_updated",
        entityType: "platform_settings",
        entityId: 1,
        metadata: JSON.stringify({
          textModel: input.textModel,
          imageModel: input.imageModel,
          imageQuality: input.imageQuality,
          speechModel: input.speechModel,
          creditPrice: input.creditPrice,
          dailyCap: input.dailyCap,
          changes,
        }),
      });
      return settings;
    }),

  /** AI spend per store in the last 30 days (assistant, voice and ads). */
  aiUsageByStore: adminProcedure.query(() => db.listAiUsageByStore(30, 20)),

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

import { z } from "zod";
import { reportSupportTicket } from "./_core/sentry";
import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "drizzle-orm";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { getDb } from "./db";
import * as data from "./db";
import { sendPushToUser } from "./push";
import {
  orders,
  deliveryEvents,
  privacyConsents,
} from "../drizzle/schema";
import { calculateCouponDiscount } from "./domain/coupons";
import { deliveryCodesMatch } from "../shared/pilot-ops";
import { enforceDistributedRateLimit } from "./_core/distributed-rate-limit";
import * as moderation from "./review-moderation";
import {
  REVIEW_REPORT_DAILY_LIMIT,
  REVIEW_REPORT_DETAILS_MAX,
  REVIEW_REPORT_REASON_KEYS,
  reviewAuthorFirstName,
} from "../shared/review-reports";

import {
  classifyTrackingFreshness,
  isTrackingCapturedAtAcceptable,
  trackingAgeSeconds,
} from "./domain/tracking";
import {
  prioritizeFlashDeliveryQueue,
  suggestedFlashEtaMinutes,
} from "./domain/delivery-queue";
import {
  JUNTO_DISABLED_REASON,
  JUNTO_FEATURE_ENABLED,
  canJoinJuntoShare,
  generateJuntoInviteCode,
  planJuntoShare,
} from "./domain/junto";

/** Wrong-or-right code attempts allowed per order in 30 minutes; 4 digits means 10,000 combinations. */
export const DELIVERY_CODE_ATTEMPTS = 5;

async function ownedOrder(db: any, orderId: number, userId: number) {
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.customerId, userId)))
    .limit(1);
  return rows[0];
}

async function storeOwnedOrder(orderId: number, userId: number) {
  const order = await data.getOrderForUser(orderId, userId);
  const store = await data.getStoreForOwner(userId);
  return order && store?.id === order.storeId ? order : undefined;
}

async function participantOrder(orderId: number, userId: number) {
  const order = await data.getOrderForUser(orderId, userId);
  if (!order) return undefined;
  const store = await data.getStoreForOwner(userId);
  return {
    order,
    role:
      store?.id === order.storeId
        ? ("merchant" as const)
        : ("customer" as const),
  };
}

async function supportParticipant(
  ticketId: number,
  user: { id: number; role: "user" | "merchant" | "courier" | "admin" },
) {
  const ticket = await data.getSupportTicket(ticketId);
  if (!ticket) return undefined;
  if (ticket.userId === user.id) return { ticket, role: "customer" as const };
  if (user.role === "admin") return { ticket, role: "admin" as const };
  return undefined;
}

const reviewInput = z.discriminatedUnion("target", [
  z.object({
    orderId: z.number().int().positive(),
    target: z.literal("store"),
    productId: z.never().optional(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(2000).optional(),
    idempotencyKey: z.string().trim().min(8).max(160),
  }),
  z.object({
    orderId: z.number().int().positive(),
    target: z.literal("product"),
    productId: z.number().int().positive(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(2000).optional(),
    idempotencyKey: z.string().trim().min(8).max(160),
  }),
  z.object({
    orderId: z.number().int().positive(),
    target: z.literal("courier"),
    productId: z.never().optional(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(2000).optional(),
    idempotencyKey: z.string().trim().min(8).max(160),
  }),
]);

function sameReviewContext(
  existing: {
    userId: number;
    orderId: number;
    target: string;
    productId: number | null;
    rating: number;
    comment: string | null;
  },
  input: z.infer<typeof reviewInput>,
  userId: number,
) {
  return (
    existing.userId === userId &&
    existing.orderId === input.orderId &&
    existing.target === input.target &&
    (existing.productId ?? null) === (input.productId ?? null) &&
    existing.rating === input.rating &&
    (existing.comment ?? null) === (input.comment ?? null)
  );
}

function assertReviewReplayMatches(
  existing: Parameters<typeof sameReviewContext>[0],
  input: z.infer<typeof reviewInput>,
  userId: number,
) {
  if (!sameReviewContext(existing, input, userId)) {
    throw new Error(
      "Conflito de idempotência: chave já utilizada em outro contexto",
    );
  }
}

export const experienceRouter = router({
  flags: publicProcedure.query(() => ({
    flash: true,
    club: true,
    market: true,
    taste: true,
    tip: true,
    pediuJunto: JUNTO_FEATURE_ENABLED,
    tipDestination: "courier" as const,
    juntoPaymentModel: "host_pays" as const,
  })),
  junto: router({
    status: publicProcedure.query(() => ({
      enabled: JUNTO_FEATURE_ENABLED,
      paymentModel: "host_pays" as const,
      reason: JUNTO_FEATURE_ENABLED ? null : JUNTO_DISABLED_REASON,
      maxParticipantsDefault: 6,
    })),
    preview: protectedProcedure
      .input(
        z.object({
          storeId: z.number().int().positive(),
          maxParticipants: z.number().int().min(2).max(12).optional(),
          note: z.string().trim().max(255).optional(),
        }),
      )
      .query(({ ctx, input }) => {
        const plan = planJuntoShare({
          hostUserId: ctx.user.id,
          storeId: input.storeId,
          maxParticipants: input.maxParticipants,
          hostPaysAll: true,
          note: input.note,
        });
        if (!plan.ok)
          throw new TRPCError({ code: "BAD_REQUEST", message: plan.reason });
        return {
          ...plan,
          enabled: JUNTO_FEATURE_ENABLED,
          sampleInviteCode: generateJuntoInviteCode(
            ctx.user.id + input.storeId,
          ),
          joinRules: canJoinJuntoShare({
            shareStatus: "open",
            participantCount: 1,
            maxParticipants: plan.maxParticipants,
            alreadyJoined: false,
          }),
        };
      }),
    create: protectedProcedure
      .input(
        z.object({
          storeId: z.number().int().positive(),
          maxParticipants: z.number().int().min(2).max(12).default(6),
          note: z.string().trim().max(255).optional(),
          idempotencyKey: z.string().trim().min(8).max(160),
        }),
      )
      .mutation(() => {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: JUNTO_DISABLED_REASON,
        });
      }),
    join: protectedProcedure
      .input(
        z.object({
          inviteCode: z.string().trim().min(4).max(32),
          idempotencyKey: z.string().trim().min(8).max(160),
        }),
      )
      .mutation(() => {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: JUNTO_DISABLED_REASON,
        });
      }),
  }),
  coupons: router({
    validate: protectedProcedure
      .input(
        z.object({
          code: z.string().trim().min(1).max(40),
          subtotal: z.number().nonnegative(),
        }),
      )
      .query(async ({ input }) => {
        if (!(await getDb())) throw new Error("Database unavailable");
        // Same lookup as the checkout: the code matches whatever its case.
        const coupon = await data.getCouponByCode(input.code);
        return calculateCouponDiscount(coupon, input.subtotal);
      }),
  }),
  reviews: router({
    products: protectedProcedure
      .input(z.object({ orderId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const order = await data.getOrderForUser(input.orderId, ctx.user.id);
        if (!order) throw new Error("Pedido não encontrado");
        const items = await data.getOrderItems(input.orderId);
        return items.map((item) => item.productId);
      }),
    create: protectedProcedure
      .input(reviewInput)
      .mutation(async ({ ctx, input }) => {
        const order = await data.getOrderForUser(input.orderId, ctx.user.id);
        if (!order || order.status !== "Entregue") {
          throw new Error("Pedido não elegível para avaliação");
        }

        const existing = await data.getOrderReviewByIdempotencyKey(
          input.idempotencyKey,
        );
        if (existing) {
          assertReviewReplayMatches(existing, input, ctx.user.id);
          return {
            success: true as const,
            reviewId: existing.id,
            duplicate: true as const,
          };
        }

        if (input.target === "product") {
          const items = await data.getOrderItems(input.orderId);
          if (!items.some((item) => item.productId === input.productId)) {
            throw new Error("Produto não pertence ao pedido");
          }
        }

        if (input.target === "courier") {
          const assignment = await data.getDeliveryAssignmentByOrder(
            input.orderId,
          );
          if (!assignment || assignment.status === "cancelled") {
            throw new Error("O pedido não possui um entregador atribuído");
          }
        }

        const created = await data.createOrderReview({
          ...input,
          userId: ctx.user.id,
        });
        if (created.duplicate) {
          const raced = await data.getOrderReviewByIdempotencyKey(
            input.idempotencyKey,
          );
          if (!raced) throw new Error("Avaliação não encontrada após replay");
          assertReviewReplayMatches(raced, input, ctx.user.id);
        }
        return {
          success: true as const,
          reviewId: created.id,
          duplicate: created.duplicate,
        };
      }),
    list: protectedProcedure
      .input(z.object({ orderId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        if (!(await data.getOrderForUser(input.orderId, ctx.user.id)))
          throw new Error("Pedido não encontrado");
        // A review the admin removed stays visible only to whoever wrote it.
        return (await data.listOrderReviews(input.orderId)).filter(
          (review) => !review.hiddenAt || review.userId === ctx.user.id,
        );
      }),
    /**
     * A store's reviews with a comment, for its page and for the merchant:
     * removed ones never come, and the ones the viewer reported are gone for them.
     */
    store: publicProcedure
      .input(
        z.object({
          storeId: z.number().int().positive(),
          limit: z.number().int().min(1).max(30).default(10),
        }),
      )
      .query(async ({ ctx, input }) => {
        const viewerId = ctx.user?.id ?? null;
        const [summary, rows] = await Promise.all([
          moderation.getStoreRatingSummary(input.storeId),
          moderation.listVisibleStoreReviews({
            storeId: input.storeId,
            viewerId,
            limit: input.limit,
          }),
        ]);
        return {
          average: summary.average,
          count: summary.count,
          reviews: rows.map((row) => ({
            id: row.id,
            rating: row.rating,
            comment: row.comment?.trim() ?? "",
            createdAt: row.createdAt,
            authorName: reviewAuthorFirstName(row.authorName),
            mine: viewerId !== null && row.userId === viewerId,
          })),
        };
      }),
    /** Reports someone else's review (Google Play UGC policy); the admin decides. */
    report: protectedProcedure
      .input(
        z.object({
          reviewId: z.number().int().positive(),
          reason: z.enum(REVIEW_REPORT_REASON_KEYS),
          details: z.string().trim().max(REVIEW_REPORT_DETAILS_MAX).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const review = await moderation.getReviewForReport(input.reviewId);
        // Only store reviews are shown to other people, so only they can be reported.
        if (!review || review.hiddenAt || review.target !== "store") {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Esta avaliação não está mais disponível.",
          });
        }
        if (review.userId === ctx.user.id) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Esta avaliação é sua. Para mudar alguma coisa, fale com o suporte.",
          });
        }
        const since = new Date(Date.now() - 24 * 60 * 60_000);
        const recent = await moderation.countReviewReportsSince(ctx.user.id, since);
        if (recent >= REVIEW_REPORT_DAILY_LIMIT) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message:
              "Você já enviou muitas denúncias hoje. Tente de novo amanhã ou fale com o suporte.",
          });
        }
        const created = await moderation.createReviewReport({
          reviewId: review.id,
          reporterId: ctx.user.id,
          reason: input.reason,
          details: input.details,
        });
        if (created.duplicate) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Você já denunciou esta avaliação.",
          });
        }
        return { success: true as const, reportId: created.id };
      }),
  }),
  tracking: router({
    events: protectedProcedure
      .input(
        z.object({
          orderId: z.number().int().positive(),
          limit: z.number().int().min(1).max(100).default(100),
          offset: z.number().int().min(0).default(0),
        }),
      )
      .query(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        if (!(await ownedOrder(db, input.orderId, ctx.user.id)))
          throw new Error("Pedido não encontrado");
        return db
          .select()
          .from(deliveryEvents)
          .where(eq(deliveryEvents.orderId, input.orderId))
          .orderBy(desc(deliveryEvents.createdAt), desc(deliveryEvents.id))
          .limit(input.limit)
          .offset(input.offset);
      }),
  }),
  delivery: router({
    queue: protectedProcedure.query(async ({ ctx }) => {
      const store = await data.getStoreForOwner(ctx.user.id);
      if (!store) throw new Error("Loja não encontrada");
      const ordersForStore = await data.listOrdersForStore(store.id, 100, 0);
      const queue = prioritizeFlashDeliveryQueue(ordersForStore).map(
        (order) => ({
          id: order.id,
          status: order.status,
          total: order.total,
          isFlash: order.isFlash === 1,
          fulfillment: order.fulfillment,
          fulfillmentMode: order.fulfillmentMode,
          storeKind: store.kind,
          tipAmount: order.tipAmount,
          deliveryAddress: order.deliveryAddress,
          updatedAt: order.updatedAt,
          suggestedEtaMinutes: suggestedFlashEtaMinutes(order, store),
        }),
      );
      return {
        storeId: store.id,
        flashEtaMaxMinutes: store.flashEtaMaxMinutes ?? null,
        queue,
        flashCount: queue.filter((item) => item.isFlash).length,
      };
    }),
    current: protectedProcedure
      .input(z.object({ orderId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const order = await data.getOrderForUser(input.orderId, ctx.user.id);
        if (!order) throw new Error("Pedido não encontrado ou não autorizado");
        const assignment = await data.getDeliveryAssignmentByOrder(
          input.orderId,
        );
        const latestLocation = await data.getLatestDeliveryLocation(
          input.orderId,
        );
        const store = await data.getStoreById(order.storeId);
        const now = new Date();
        const offerState = await data.deliveryOfferStateForOrder(input.orderId, now);
        return {
          orderId: input.orderId,
          status: order.status,
          assignment: assignment ?? null,
          offerState,
          latestLocation: latestLocation ?? null,
          storePoint:
            store?.latitude && store.longitude
              ? {
                  latitude: Number(store.latitude),
                  longitude: Number(store.longitude),
                  name: store.name,
                }
              : null,
          destination:
            order.destinationLatitude && order.destinationLongitude
              ? {
                  latitude: Number(order.destinationLatitude),
                  longitude: Number(order.destinationLongitude),
                }
              : null,
          locationAgeSeconds: trackingAgeSeconds(
            latestLocation?.capturedAt,
            now,
          ),
          locationFreshness: classifyTrackingFreshness(
            latestLocation?.capturedAt,
            now,
          ),
        };
      }),
    assign: protectedProcedure
      .input(
        z.object({
          orderId: z.number().int().positive(),
          courierName: z.string().trim().min(2).max(160).optional(),
          courierPhone: z.string().trim().max(32).optional(),
          etaMinutes: z.number().int().min(1).max(240).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const order = await storeOwnedOrder(input.orderId, ctx.user.id);
        if (!order)
          throw new Error("Pedido não encontrado ou loja não autorizada");
        if (order.fulfillmentMode === "pickup")
          throw new Error("Pedidos de retirada não passam pelo entregador");
        if (!["Pronto", "A caminho"].includes(order.status))
          throw new Error(
            "A entrega só pode ser atribuída quando o pedido estiver pronto",
          );
        const store = await data.getStoreForOwner(ctx.user.id);
        const etaMinutes = suggestedFlashEtaMinutes(
          order,
          store,
          input.etaMinutes,
        );
        return data.upsertDeliveryAssignment({
          orderId: input.orderId,
          courierId: ctx.user.id,
          courierName:
            input.courierName ?? ctx.user.name?.trim() ?? "Entregador da loja",
          courierPhone: input.courierPhone,
          etaMinutes,
          status: order.status === "A caminho" ? "in_transit" : "assigned",
        });
      }),
    offer: protectedProcedure
      .input(
        z.object({
          orderId: z.number().int().positive(),
          courierUserId: z.number().int().positive(),
          etaMinutes: z.number().int().min(1).max(240).optional(),
          message: z.string().trim().max(255).optional(),
          idempotencyKey: z.string().trim().min(8).max(160),
          expiresInMinutes: z.number().int().min(1).max(120).default(10),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const order = await storeOwnedOrder(input.orderId, ctx.user.id);
        if (!order || order.status !== "Pronto")
          throw new Error(
            "O pedido precisa estar pronto e pertencer à sua loja",
          );
        if (order.fulfillmentMode === "pickup")
          throw new Error("Pedidos de retirada não passam pelo entregador");
        const offer = await data.createDeliveryOffer({
          ...input,
          ownerId: ctx.user.id,
          expiresAt: new Date(Date.now() + input.expiresInMinutes * 60_000),
        });
        if (offer.status === "pending") {
          try {
            await sendPushToUser(
              input.courierUserId,
              "Nova corrida",
              `A loja chamou você para o pedido #${input.orderId}. Abra a central do entregador.`,
              {
                type: "delivery",
                orderId: input.orderId,
                actionPath: "/courier",
              },
            );
          } catch (error) {
            console.warn(
              "[Delivery] Failed to notify courier about offer:",
              error,
            );
          }
        }
        return offer;
      }),
    location: protectedProcedure
      .input(
        z.object({
          orderId: z.number().int().positive(),
          latitude: z.number().min(-90).max(90),
          longitude: z.number().min(-180).max(180),
          etaMinutes: z.number().int().min(0).max(240).optional(),
          capturedAt: z.coerce.date().optional(),
          idempotencyKey: z.string().trim().min(8).max(160),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const order = await data.getOrderForUser(input.orderId, ctx.user.id);
        if (!order) throw new Error("Pedido não encontrado ou não autorizado");
        if (order.fulfillmentMode === "pickup")
          throw new Error(
            "Pedidos de retirada não possuem rastreamento courier",
          );
        if (!["Pronto", "A caminho"].includes(order.status))
          throw new Error("A posição só pode ser atualizada durante a entrega");
        const assignment = await data.getDeliveryAssignmentByOrder(
          input.orderId,
        );
        const store = await data.getStoreForOwner(ctx.user.id);
        const isStoreOwner = store?.id === order.storeId;
        const isAssignedCourier = assignment?.courierId === ctx.user.id;
        if (!assignment || (!isStoreOwner && !isAssignedCourier))
          throw new Error("A entrega ainda não foi atribuída a este operador");
        if (isAssignedCourier && !isStoreOwner) {
          const profile = await data.getCourierProfileByUser(ctx.user.id);
          if (
            !profile ||
            profile.status !== "approved" ||
            !profile.locationConsentAt
          )
            throw new Error(
              "O perfil de entregador precisa estar aprovado e com localização autorizada",
            );
        }
        const capturedAt = input.capturedAt ?? new Date();
        if (!isTrackingCapturedAtAcceptable(capturedAt))
          throw new Error("A posição está fora da janela segura de reconexão");
        const result = await data.recordDeliveryLocation({
          assignmentId: assignment.id,
          orderId: input.orderId,
          courierId: ctx.user.id,
          latitude: input.latitude.toFixed(7),
          longitude: input.longitude.toFixed(7),
          etaMinutes: input.etaMinutes,
          capturedAt,
          idempotencyKey: input.idempotencyKey,
        });
        if (result.dispatched) {
          try {
            await sendPushToUser(
              order.customerId,
              "Entrega a caminho",
              `O pedido #${order.id} saiu para entrega.`,
              { type: "delivery", orderId: order.id, status: "A caminho" },
            );
          } catch (error) {
            console.warn(
              "[Delivery] Failed to notify customer about dispatch:",
              error,
            );
          }
        }
        return {
          locationId: result.location.id,
          assignment: result.assignment,
          status: "A caminho" as const,
        };
      }),
    broadcast: protectedProcedure
      .input(z.object({ orderId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const result = await data.dispatchNearbyOffers(ctx.user.id, input.orderId);
        for (const courierUserId of result.courierUserIds) {
          try {
            await sendPushToUser(
              courierUserId,
              "Nova corrida",
              "Tem uma entrega perto de você. Abra a central do entregador.",
              { type: "delivery", orderId: input.orderId, actionPath: "/courier" },
            );
          } catch (error) {
            console.warn("[Delivery] Failed to notify nearby courier:", error);
          }
        }
        return result;
      }),
    arrive: protectedProcedure
      .input(z.object({ orderId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const arrival = await data.markCourierArrival(
          input.orderId,
          ctx.user.id,
        );
        if (arrival.changed) {
          // The store list shows the arrival on its next poll; the notice
          // reaches a store that is not looking at the screen.
          try {
            const order = await data.getOrderForUser(
              input.orderId,
              ctx.user.id,
            );
            const store = order
              ? await data.getStoreById(order.storeId)
              : undefined;
            if (store) {
              const courier = ctx.user.name?.trim() || "O motoboy";
              await sendPushToUser(
                store.ownerId,
                "Motoboy na loja",
                `${courier} chegou para retirar o pedido #${input.orderId}.`,
                {
                  type: "delivery",
                  orderId: input.orderId,
                  actionPath: "/seller/orders",
                },
              );
            }
          } catch (error) {
            console.warn(
              "[Delivery] Failed to tell the store the courier arrived:",
              error,
            );
          }
        }
        return arrival;
      }),
    pickup: protectedProcedure
      .input(z.object({ orderId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const result = await data.markCourierPickup(input.orderId, ctx.user.id);
        // "Saiu para entrega" reaches the customer outside the tracking
        // screen too, like Aceito, Pronto and Entregue (QA R3-61).
        if (result.dispatched) {
          const order = await data.getOrderForUser(input.orderId, ctx.user.id);
          if (order) {
            try {
              await sendPushToUser(
                order.customerId,
                "Entrega a caminho",
                `O pedido #${order.id} saiu para entrega.`,
                { type: "delivery", orderId: order.id, status: "A caminho" },
              );
            } catch (error) {
              console.warn(
                "[Delivery] Failed to notify customer about pickup:",
                error,
              );
            }
          }
        }
        return result;
      }),
    complete: protectedProcedure
      .input(
        z.object({
          orderId: z.number().int().positive(),
          code: z.string().trim().max(4).optional(),
          photo: z.string().max(350_000).optional(),
          cashReceived: z.boolean().optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const order = await data.getOrderForUser(input.orderId, ctx.user.id);
        if (!order) throw new Error("Pedido não encontrado ou não autorizado");
        if (order.status === "Entregue")
          return {
            success: true as const,
            status: "Entregue" as const,
            duplicate: true as const,
          };
        if (order.status !== "A caminho")
          throw new Error(
            "A entrega só pode ser encerrada quando estiver a caminho",
          );
        const assignment = await data.getDeliveryAssignmentByOrder(
          input.orderId,
        );
        const store = await data.getStoreForOwner(ctx.user.id);
        if (
          !assignment ||
          (assignment.courierId !== ctx.user.id && store?.id !== order.storeId)
        )
          throw new Error("A entrega ainda não foi atribuída a este operador");
        if (order.deliveryCode)
          await enforceDistributedRateLimit(ctx, {
            scope: "delivery-code",
            identity: order.id,
            limit: DELIVERY_CODE_ATTEMPTS,
            windowMs: 30 * 60_000,
            keyedBy: "identity",
            message:
              "Muitas tentativas de código neste pedido. Fale com o suporte do Pediu para concluir a entrega.",
          });
        if (!deliveryCodesMatch(order.deliveryCode, input.code ?? ""))
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "O código não confere com o que o cliente mostrou.",
          });
        const payment = await data.getPaymentForOrder(
          order.id,
          order.customerId,
        );
        if (
          (payment?.method === "cash" ||
            payment?.method === "card_credit" ||
            payment?.method === "card_debit") &&
          !input.cashReceived
        )
          throw new Error(
            payment.method === "cash"
              ? "Confirme que recebeu o dinheiro antes de concluir."
              : "Confirme que recebeu o pagamento no cartão antes de concluir.",
          );
        const completed = await data.completeDelivery(input.orderId, {
          photo: input.photo,
          cashReceived: input.cashReceived,
        });
        if (completed.changed) {
          const profile = await data.getCourierProfileByUser(ctx.user.id);
          if (profile)
            await data.setCourierAvailability(ctx.user.id, "available");
          try {
            await sendPushToUser(
              order.customerId,
              "Pedido entregue",
              `O pedido #${order.id} chegou. Conte como foi: toque para avaliar.`,
              {
                type: "delivery",
                orderId: order.id,
                status: "Entregue",
                actionPath: `/feedback/${order.id}`,
              },
            );
          } catch (error) {
            console.warn(
              "[Delivery] Failed to notify customer about completion:",
              error,
            );
          }
        }
        return { success: true as const, status: "Entregue" as const };
      }),
  }),
  chat: router({
    list: protectedProcedure
      .input(
        z.object({
          orderId: z.number().int().positive(),
          limit: z.number().int().min(1).max(200).default(100),
          offset: z.number().int().min(0).default(0),
        }),
      )
      .query(async ({ ctx, input }) => {
        if (!(await participantOrder(input.orderId, ctx.user.id)))
          throw new Error("Pedido não encontrado");
        return data.listChatMessages(input.orderId, input.limit, input.offset);
      }),
    send: protectedProcedure
      .input(
        z.object({
          orderId: z.number().int().positive(),
          body: z.string().trim().min(1).max(2000),
          idempotencyKey: z.string().trim().min(8).max(160),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const participant = await participantOrder(input.orderId, ctx.user.id);
        if (!participant) throw new Error("Pedido não encontrado");
        const existing = await data.getChatMessageByIdempotencyKey(
          input.idempotencyKey,
        );
        if (existing)
          return { messageId: existing.id, duplicate: true as const };
        const created = await data.createChatMessage({
          orderId: input.orderId,
          userId: ctx.user.id,
          role: participant.role,
          body: input.body,
          idempotencyKey: input.idempotencyKey,
        });
        const recipientId =
          participant.role === "customer"
            ? (await data.getStoreById(participant.order.storeId))?.ownerId
            : participant.order.customerId;
        if (!created.duplicate && recipientId) {
          try {
            await sendPushToUser(
              recipientId,
              "Nova mensagem no pedido",
              `Há uma nova mensagem no pedido #${participant.order.id}.`,
              { type: "order", orderId: participant.order.id },
            );
          } catch (error) {
            console.warn("[Chat] Failed to notify participant:", error);
          }
        }
        return { messageId: created.id, duplicate: created.duplicate };
      }),
    markRead: protectedProcedure
      .input(z.object({ orderId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        if (!(await participantOrder(input.orderId, ctx.user.id)))
          throw new Error("Pedido não encontrado");
        await data.markChatMessagesRead(input.orderId, ctx.user.id);
        return { success: true as const };
      }),
  }),
  support: router({
    list: protectedProcedure
      .input(
        z
          .object({
            limit: z.number().int().min(1).max(100).default(50),
            offset: z.number().int().min(0).default(0),
          })
          .optional(),
      )
      .query(({ ctx, input }) =>
        data.listSupportTicketsForUser(
          ctx.user.id,
          input?.limit ?? 50,
          input?.offset ?? 0,
        ),
      ),
    create: protectedProcedure
      .input(
        z.object({
          subject: z.string().trim().min(3).max(160),
          body: z.string().trim().min(10).max(4000),
          orderId: z.number().int().positive().optional(),
          // Sent by the app so the triage can tie a report to the app's last
          // error; no personal data.
          diagnostics: z
            .object({
              appEventId: z.string().trim().max(64).optional(),
              appVersion: z.string().trim().max(32).optional(),
              platform: z.enum(["android", "ios", "web"]).optional(),
            })
            .optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database unavailable");
        if (
          input.orderId &&
          !(await ownedOrder(db, input.orderId, ctx.user.id))
        )
          throw new Error("Pedido não encontrado");
        const ticketId = await data.createSupportTicket({
          userId: ctx.user.id,
          subject: input.subject,
          body: input.body,
          orderId: input.orderId,
        });
        reportSupportTicket({ ticketId, ...input.diagnostics });
        return { ticketId };
      }),
    messages: router({
      list: protectedProcedure
        .input(
          z.object({
            ticketId: z.number().int().positive(),
            limit: z.number().int().min(1).max(200).default(100),
            offset: z.number().int().min(0).default(0),
          }),
        )
        .query(async ({ ctx, input }) => {
          if (!(await supportParticipant(input.ticketId, ctx.user)))
            throw new Error("Chamado não encontrado ou não autorizado");
          return data.listSupportTicketMessages(
            input.ticketId,
            input.limit,
            input.offset,
          );
        }),
      send: protectedProcedure
        .input(
          z.object({
            ticketId: z.number().int().positive(),
            body: z.string().trim().min(1).max(4000),
            idempotencyKey: z.string().trim().min(8).max(160),
          }),
        )
        .mutation(async ({ ctx, input }) => {
          const participant = await supportParticipant(
            input.ticketId,
            ctx.user,
          );
          if (!participant)
            throw new Error("Chamado não encontrado ou não autorizado");
          const existing = await data.getSupportTicketMessageByIdempotencyKey(
            input.idempotencyKey,
          );
          if (existing)
            return { messageId: existing.id, duplicate: true as const };
          const created = await data.createSupportTicketMessage({
            ticketId: input.ticketId,
            userId: ctx.user.id,
            role: participant.role,
            body: input.body,
            idempotencyKey: input.idempotencyKey,
          });
          // The team's first answer moves an open ticket to "Em atendimento".
          if (
            !created.duplicate &&
            participant.role === "admin" &&
            participant.ticket.status === "open"
          ) {
            try {
              await data.updateSupportTicketStatus(participant.ticket.id, "in_progress");
              await data.createAdminAuditLog({
                actorId: ctx.user.id,
                action: "support_ticket_status_updated",
                entityType: "support_ticket",
                entityId: participant.ticket.id,
                metadata: JSON.stringify({ status: "in_progress", via: "reply" }),
              });
            } catch (error) {
              console.warn("[Support] Failed to mark the ticket in progress:", error);
            }
          }
          if (!created.duplicate && participant.role === "admin") {
            try {
              await sendPushToUser(
                participant.ticket.userId,
                "Nova mensagem do suporte",
                `Há uma atualização no chamado #${participant.ticket.id}.`,
                { type: "support", ticketId: participant.ticket.id },
              );
            } catch (error) {
              console.warn("[Support] Failed to notify ticket owner:", error);
            }
          }
          return { messageId: created.id, duplicate: created.duplicate };
        }),
      markRead: protectedProcedure
        .input(z.object({ ticketId: z.number().int().positive() }))
        .mutation(async ({ ctx, input }) => {
          if (!(await supportParticipant(input.ticketId, ctx.user)))
            throw new Error("Chamado não encontrado ou não autorizado");
          await data.markSupportTicketMessagesRead(input.ticketId);
          return { success: true as const };
        }),
    }),
  }),
  privacy: router({
    mine: protectedProcedure.input(z.object({ limit: z.number().int().min(1).max(100).default(50), offset: z.number().int().min(0).default(0) }).optional()).query(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Database unavailable"); return db.select().from(privacyConsents).where(eq(privacyConsents.userId, ctx.user.id)).orderBy(desc(privacyConsents.acceptedAt)).limit(input?.limit ?? 50).offset(input?.offset ?? 0); }),
    accept: protectedProcedure.input(z.object({ kind: z.enum(["terms", "privacy"]), version: z.string().trim().min(1).max(20) })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Database unavailable"); await db.insert(privacyConsents).values({ userId: ctx.user.id, kind: input.kind, version: input.version }).onConflictDoUpdate({ target: [privacyConsents.userId, privacyConsents.kind, privacyConsents.version], set: { acceptedAt: new Date() } }); return { success: true as const }; }),
    export: protectedProcedure.query(({ ctx }) => data.exportUserData(ctx.user.id)),
    requestDeletion: protectedProcedure.mutation(async ({ ctx }) => { const ticketId = await data.createSupportTicket({ userId: ctx.user.id, subject: "Solicitação de exclusão de conta", body: "Solicito a análise e a exclusão assistida dos dados da minha conta, respeitando as retenções legais e financeiras aplicáveis." }); return { ticketId, success: true as const }; }),
  }),
});

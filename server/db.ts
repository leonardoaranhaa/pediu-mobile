import { DEFAULT_IMAGE_MODEL, DEFAULT_SPEECH_MODEL, DEFAULT_TEXT_MODEL } from "../shared/ai-models";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  notExists,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  AdCredit,
  AdCreditPurchase,
  PlatformSettings,
  InsertAiUsage,
  AdminAuditLog,
  ChatMessage,
  CourierProfile,
  Coupon,
  Customer,
  FiadoPayment,
  CustomerAddress,
  CustomerPaymentPreferences,
  DeliveryAssignment,
  DeliveryLocation,
  DeliveryOffer,
  GeneratedAd,
  InsertAdminAuditLog,
  InsertCourierProfile,
  InsertGeneratedAd,
  InsertChatMessage,
  InsertCustomer,
  InsertCustomerAddress,
  InsertDeliveryAssignment,
  InsertDeliveryEvent,
  InsertDeliveryLocation,
  InsertLedgerEntry,
  InsertNotification,
  InsertOrder,
  InsertOrderReview,
  InsertProduct,
  InsertPushToken,
  InsertSale,
  InsertStore,
  InsertSupportTicketMessage,
  InsertUser,
  LedgerEntry,
  LoyaltyAccount,
  LoyaltyLedgerEntry,
  Notification,
  NotificationOutbox,
  NotificationPreferences,
  Order,
  OrderReview,
  Payment,
  PaymentReconciliationItem,
  PaymentReconciliationRun,
  Refund,
  Product,
  PushToken,
  Sale,
  Store,
  StoreCourier,
  SupportTicket,
  SupportTicketMessage,
  TipSettlement,
  User,
  accountRoles,
  accountPrefs,
  storeOps,
  fiadoPayments,
  fiadoNotices,
  reviewReports,
  adCredits,
  adCreditPurchases,
  platformSettings,
  aiUsage,
  adminAuditLogs,
  chatMessages,
  coupons,
  couponRedemptions,
  courierProfiles,
  customerAddresses,
  customerPaymentPreferences,
  customers,
  deliveryAssignments,
  deliveryEvents,
  deliveryLocations,
  deliveryOffers,
  emailVerificationTokens,
  generatedAds,
  ledgerEntries,
  loyaltyAccounts,
  loyaltyLedger,
  commissionEntries,
  commissionRules,
  financialLedger,
  notificationPreferences,
  notificationOutbox,
  notifications,
  orderItems,
  orderReviews,
  orders,
  payments,
  paymentReconciliationItems,
  paymentReconciliationRuns,
  paymentTransactions,
  privacyConsents,
  productOptionGroups,
  productOptions,
  products,
  courierEarnings,
  pushTokens,
  rateLimitBuckets,
  sales,
  storeCouriers,
  stores,
  supportTicketMessages,
  supportTickets,
  tipSettlements,
  users,
  webhookEvents,
  refunds,
} from "../drizzle/schema";
import {
  resolveOriginalRole,
  rolesFromLegacy,
  type AccountRole,
} from "../shared/account-roles";
import { isAdminEmail } from "./_core/env";
import { courierOnlineBlock, LEGACY_COURIER_DOCUMENTS_DEADLINE, todayInBrazil } from "../shared/courier-checks";
import {
  CITY_OFFER_TTL_MS,
  COURIER_AT_STORE_EVENT,
  NEARBY_COURIER_RADIUS_KM,
  STORE_NEVER_ACCEPTED_REASON,
  courierEarning,
  haversineKm,
  ignoreEmptyPriceBand,
  resolveStoreAvailability,
} from "../shared/pilot-ops";
import { postgresConnectionOptions } from "./postgres-url";
import { PIX_NOT_PAID_REASON } from "../shared/order-cancel";
import {
  DEFAULT_DISPATCH_OFFER_TTL_MS,
  answeredOfferOutcome,
  boundedDispatchOfferTtl,
  dispatchOfferExpiresAt,
  dispatchReofferKey,
  offerStillBlocksCourier,
} from "./domain/dispatch";
import {
  PICKUP_BEFORE_ACCEPT_MESSAGE,
  RIDE_NOT_YOURS_MESSAGE,
  courierArrivalOutcome,
  courierPickupOutcome,
  deriveCourierStage,
  hasLiveOffer,
  type CourierStage,
} from "./domain/courier-stage";
import {
  fiadoChargeDecision,
  fiadoPaymentDecision,
  NO_FIADO_LIMIT_MESSAGE,
} from "./domain/fiado-sale";
import {
  clampDueDay,
  clampLateFeePercent,
  fiadoAccountStatus,
  lateFeeCents,
  overdueMessage,
  type FiadoAccountStatus,
} from "./domain/fiado-policy";
import { paymentLabelWithChange, paymentMethodLabel, type OrderPaymentMethod } from "./domain/order-options";
import { isUndefinedColumn } from "./domain/sql-errors";
import {
  DEFAULT_STORE_OPS,
  storePauseView,
  type DeliveryFeeMode,
  type StoreApprovalStatus,
  type StoreOps,
} from "./domain/store-ops";
import { isTrackingCapturedAtAcceptable } from "./domain/tracking";
import { isUniqueConstraintError } from "./domain/idempotency";
import { planOptionSync } from "./domain/option-sync";
import {
  foldedColumn,
  looseFoldedColumn,
  looseSearchLikePattern,
  typoSearchLikePatterns,
  searchLikePattern,
} from "./domain/search-text";
import { planCourierProfileEdit, type CourierProfileEdit } from "./domain/courier-profile";
import {
  COUPON_ALREADY_USED_REASON,
  couponRedemptionRefusal,
  generateClubCouponCode,
  normalizeCouponCode,
} from "./domain/coupons";
import { TRPCError } from "@trpc/server";
import { PIX_TTL_MS, classifyPendingOrder } from "./pix-lifecycle";
import {
  calculateCommissionCents,
  comparePaymentForReconciliation,
  formatCents,
  normalizeCurrency,
  parseAmountToCents,
} from "./domain/finance";
import {
  DEFAULT_INVENTORY_RESERVATION_TTL_MS,
  inventoryAdjustmentForStatusChange,
  normalizeInventoryQuantity,
} from "./domain/inventory";
import {
  NOTIFICATION_OUTBOX_LOCK_TIMEOUT_MS,
  nextNotificationAttemptAt,
  shouldRetryNotification,
} from "./domain/notification-outbox";
import {
  boundedRateLimitLimit,
  boundedRateLimitWindow,
  decideDistributedRateLimit,
} from "./domain/distributed-rate-limit";
import {
  decodeMarketplaceCursor,
  encodeMarketplaceCursor,
  marketplaceFilterKey,
} from "./domain/marketplace-cursor";
import {
  calculateEarnPoints,
  LOYALTY_TIER_LABELS,
  planLoyaltyRedeem,
  pointsToNextTier,
  progressToNextTier,
  resolveLoyaltyTier,
  type LoyaltyTier,
} from "./domain/loyalty";
import {
  DEFAULT_TIP_DESTINATION,
  normalizeTipDestination,
  planTipSettlement,
  resolveTipRecipientUserId,
} from "./domain/tips";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "../shared/account-rules";

let _db: ReturnType<typeof drizzle> | null = null;
let _client: ReturnType<typeof postgres> | null = null;

type AppDatabase = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type DatabaseTransaction = Parameters<AppDatabase["transaction"]>[0] extends (
  tx: infer T,
  ...args: never[]
) => Promise<unknown>
  ? T
  : never;

function getInsertId(result: unknown): number {
  const row = Array.isArray(result) ? result[0] : undefined;
  const insertId = Number((row as { id?: number | string } | undefined)?.id);
  if (!Number.isInteger(insertId) || insertId <= 0) {
    throw new Error("Postgres insert did not return an id");
  }
  return insertId;
}

function getAffectedRows(result: unknown): number {
  if (result && typeof result === "object") {
    const value = result as {
      count?: number;
      rowCount?: number;
      affectedRows?: number | string;
    };
    if (typeof value.count === "number") return value.count;
    if (typeof value.rowCount === "number") return value.rowCount;
    if (value.affectedRows !== undefined) return Number(value.affectedRows);
  }
  return 0;
}

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      const options = postgresConnectionOptions(process.env.DATABASE_URL);
      const client = postgres(options.url, {
        prepare: options.prepare,
        max: options.max,
        ssl: options.ssl,
        connect_timeout: 20,
      });
      _client = client;
      _db = drizzle(client);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

/** Closes the pool opened by one-shot scripts so Node can exit. */
export async function closeDb() {
  const client = _client;
  _client = null;
  _db = null;
  if (client) await client.end({ timeout: 5 });
}

export async function consumeDistributedRateLimit(input: {
  bucketKey: string;
  limit: number;
  windowMs: number;
  now?: Date;
}) {
  const db = await getDb();
  if (!db) throw new Error("Rate limit database not available");
  const now = input.now ?? new Date();
  const windowMs = boundedRateLimitWindow(input.windowMs);
  const limit = boundedRateLimitLimit(input.limit);
  const expiresAt = new Date(now.getTime() + windowMs);

  return db.transaction(async (tx) => {
    await tx
      .insert(rateLimitBuckets)
      .values({
        bucketKey: input.bucketKey,
        requestCount: 0,
        windowStartedAt: now,
        expiresAt: now,
      })
      .onConflictDoNothing({ target: rateLimitBuckets.bucketKey });

    const rows = await tx
      .select()
      .from(rateLimitBuckets)
      .where(eq(rateLimitBuckets.bucketKey, input.bucketKey))
      .limit(1)
      .for("update");
    const bucket = rows[0];
    if (!bucket) throw new Error("Rate limit bucket was not created");

    if (bucket.expiresAt.getTime() <= now.getTime()) {
      await tx
        .update(rateLimitBuckets)
        .set({
          requestCount: 1,
          windowStartedAt: now,
          expiresAt,
          updatedAt: now,
        })
        .where(eq(rateLimitBuckets.bucketKey, input.bucketKey));
      return {
        allowed: true,
        retryAfterSeconds: 0,
        remaining: Math.max(0, limit - 1),
      };
    }

    const decision = decideDistributedRateLimit(
      bucket.requestCount,
      limit,
      bucket.expiresAt,
      now,
    );
    if (!decision.allowed) return decision;

    await tx
      .update(rateLimitBuckets)
      .set({
        requestCount: bucket.requestCount + 1,
        updatedAt: now,
      })
      .where(eq(rateLimitBuckets.bucketKey, input.bucketKey));
    return decision;
  });
}

export async function deleteExpiredRateLimitBuckets(
  batchSize = 500,
): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const now = new Date();
  const rows = await db
    .select({ bucketKey: rateLimitBuckets.bucketKey })
    .from(rateLimitBuckets)
    .where(lte(rateLimitBuckets.expiresAt, now))
    .orderBy(rateLimitBuckets.expiresAt)
    .limit(Math.max(1, Math.min(Math.floor(batchSize), 5_000)));
  if (!rows.length) return 0;
  const result = await db.delete(rateLimitBuckets).where(
    and(
      lte(rateLimitBuckets.expiresAt, now),
      inArray(
        rateLimitBuckets.bucketKey,
        rows.map((row) => row.bucketKey),
      ),
    ),
  );
  return getAffectedRows(result);
}

export async function getUserProfile(
  userId: number,
): Promise<User | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return result[0];
}

export async function updateUserProfile(
  userId: number,
  input: { name?: string; email?: string | null; phone?: string | null },
): Promise<User> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(users)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(users.id, userId));
  const updated = await getUserProfile(userId);
  if (!updated) throw new Error("User profile not found after update");
  return updated;
}

export async function updateUserTheme(
  userId: number,
  themePreference: "classic" | "ocean" | "sunset",
): Promise<User> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(users)
    .set({ themePreference, updatedAt: new Date() })
    .where(eq(users.id, userId));
  const updated = await getUserProfile(userId);
  if (!updated) throw new Error("User profile not found after theme update");
  return updated;
}

export async function createEmailVerificationToken(input: {
  userId: number;
  email: string;
  tokenHash: string;
  expiresAt: Date;
}): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .delete(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.userId, input.userId),
        isNull(emailVerificationTokens.verifiedAt),
      ),
    );
  await db.insert(emailVerificationTokens).values(input);
}

export async function confirmEmailVerification(
  tokenHash: string,
): Promise<boolean> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(emailVerificationTokens)
      .where(
        and(
          eq(emailVerificationTokens.tokenHash, tokenHash),
          isNull(emailVerificationTokens.verifiedAt),
          gt(emailVerificationTokens.expiresAt, new Date()),
        ),
      )
      .limit(1);
    const token = rows[0];
    if (!token) return false;
    await tx
      .update(users)
      .set({ email: token.email, updatedAt: new Date() })
      .where(eq(users.id, token.userId));
    await tx
      .update(emailVerificationTokens)
      .set({ verifiedAt: new Date() })
      .where(eq(emailVerificationTokens.id, token.id));
    return true;
  });
}

export async function getCustomerPaymentPreferences(
  userId: number,
): Promise<CustomerPaymentPreferences> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await db
    .select()
    .from(customerPaymentPreferences)
    .where(eq(customerPaymentPreferences.userId, userId))
    .limit(1);
  if (current[0]) return current[0];
  await db
    .insert(customerPaymentPreferences)
    .values({ userId })
    .onConflictDoNothing({ target: customerPaymentPreferences.userId });
  const created = await db
    .select()
    .from(customerPaymentPreferences)
    .where(eq(customerPaymentPreferences.userId, userId))
    .limit(1);
  if (!created[0])
    throw new Error("Payment preferences not found after creation");
  return created[0];
}

export async function updateCustomerPaymentPreferences(
  userId: number,
  input: Partial<
    Pick<
      CustomerPaymentPreferences,
      "pixEnabled" | "cardEnabled" | "cashEnabled"
    >
  >,
): Promise<CustomerPaymentPreferences> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await getCustomerPaymentPreferences(userId);
  await db
    .update(customerPaymentPreferences)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(customerPaymentPreferences.id, current.id));
  const updated = await db
    .select()
    .from(customerPaymentPreferences)
    .where(eq(customerPaymentPreferences.id, current.id))
    .limit(1);
  if (!updated[0])
    throw new Error("Payment preferences not found after update");
  return updated[0];
}

/** The personal data a data export carries about the person (LGPD access request). */
export const EXPORTED_PROFILE_COLUMNS = {
  id: users.id,
  openId: users.openId,
  name: users.name,
  email: users.email,
  phone: users.phone,
  role: users.role,
  themePreference: users.themePreference,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
  lastSignedIn: users.lastSignedIn,
};

function firstOrNull<T>(rows: T[]): T | null {
  return rows.length > 0 ? rows[0] : null;
}

export async function exportUserData(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [
    profile,
    addresses,
    customerOrders,
    userNotifications,
    consents,
    tickets,
    paymentPreferences,
    courierProfileRows,
    notificationPreferenceRows,
    loyaltyAccountRows,
    loyaltyHistory,
    couponsUsed,
    reviews,
    orderChat,
    ticketMessages,
    accountPrefRows,
  ] = await Promise.all([
    db
      .select(EXPORTED_PROFILE_COLUMNS)
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),
    db
      .select()
      .from(customerAddresses)
      .where(eq(customerAddresses.userId, userId)),
    db
      .select()
      .from(orders)
      .where(eq(orders.customerId, userId))
      .orderBy(desc(orders.createdAt)),
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt)),
    db
      .select()
      .from(privacyConsents)
      .where(eq(privacyConsents.userId, userId))
      .orderBy(desc(privacyConsents.acceptedAt)),
    db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, userId))
      .orderBy(desc(supportTickets.createdAt)),
    db
      .select()
      .from(customerPaymentPreferences)
      .where(eq(customerPaymentPreferences.userId, userId))
      .limit(1),
    // A courier's sign-up: CNH, plate, vehicle, PIX, area, hours and the
    // document photos (data URLs or links) are personal data too (R3-01).
    db
      .select()
      .from(courierProfiles)
      .where(eq(courierProfiles.userId, userId))
      .limit(1),
    // Everything below is kept about the person too, so "um arquivo com tudo"
    // holds (LGPD access request, QA R3-27).
    db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId))
      .limit(1),
    db
      .select()
      .from(loyaltyAccounts)
      .where(eq(loyaltyAccounts.userId, userId))
      .limit(1),
    db
      .select()
      .from(loyaltyLedger)
      .where(eq(loyaltyLedger.userId, userId))
      .orderBy(desc(loyaltyLedger.createdAt)),
    db
      .select({
        id: couponRedemptions.id,
        orderId: couponRedemptions.orderId,
        code: coupons.code,
        type: coupons.type,
        value: coupons.value,
        createdAt: couponRedemptions.createdAt,
      })
      .from(couponRedemptions)
      .innerJoin(coupons, eq(coupons.id, couponRedemptions.couponId))
      .where(eq(couponRedemptions.userId, userId))
      .orderBy(desc(couponRedemptions.createdAt)),
    db
      .select()
      .from(orderReviews)
      .where(eq(orderReviews.userId, userId))
      .orderBy(desc(orderReviews.createdAt)),
    // The whole conversation of each of the person's orders: what they wrote
    // and what the store or the courier answered.
    db
      .select()
      .from(chatMessages)
      .where(
        or(
          eq(chatMessages.userId, userId),
          inArray(
            chatMessages.orderId,
            db.select({ id: orders.id }).from(orders).where(eq(orders.customerId, userId)),
          ),
        ),
      )
      .orderBy(asc(chatMessages.createdAt)),
    db
      .select()
      .from(supportTicketMessages)
      .where(
        or(
          eq(supportTicketMessages.userId, userId),
          inArray(
            supportTicketMessages.ticketId,
            db.select({ id: supportTickets.id }).from(supportTickets).where(eq(supportTickets.userId, userId)),
          ),
        ),
      )
      .orderBy(asc(supportTicketMessages.createdAt)),
    db
      .select()
      .from(accountPrefs)
      .where(eq(accountPrefs.userId, userId))
      .limit(1),
  ]);
  if (!profile[0]) throw new Error("User profile not found");
  const paymentPreference: CustomerPaymentPreferences | null =
    paymentPreferences.length > 0 ? paymentPreferences[0] : null;
  const courierProfile: CourierProfile | null =
    courierProfileRows.length > 0 ? courierProfileRows[0] : null;
  return {
    exportedAt: new Date().toISOString(),
    profile: profile[0],
    addresses,
    orders: customerOrders,
    notifications: userNotifications,
    consents,
    supportTickets: tickets,
    paymentPreferences: paymentPreference,
    courierProfile,
    notificationPreferences: firstOrNull(notificationPreferenceRows),
    loyalty: {
      account: firstOrNull(loyaltyAccountRows),
      history: loyaltyHistory,
    },
    couponsUsed,
    reviews,
    orderChatMessages: orderChat,
    supportTicketMessages: ticketMessages,
    accountPreferences: firstOrNull(accountPrefRows),
  };
}

export async function createSupportTicket(input: {
  userId: number;
  subject: string;
  body: string;
  orderId?: number;
}): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(supportTickets).values(input).returning({ id: supportTickets.id });
  return getInsertId(result);
}

export async function getSupportTicket(
  ticketId: number,
): Promise<SupportTicket | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.id, ticketId))
    .limit(1);
  return result[0];
}

export async function listSupportTicketsForUser(
  userId: number,
  limit = 50,
  offset = 0,
): Promise<SupportTicket[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, userId))
    .orderBy(desc(supportTickets.updatedAt), desc(supportTickets.id))
    .limit(Math.min(limit, 100))
    .offset(Math.max(offset, 0));
}

export async function listSupportTicketMessages(
  ticketId: number,
  limit = 100,
  offset = 0,
): Promise<SupportTicketMessage[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(supportTicketMessages)
    .where(eq(supportTicketMessages.ticketId, ticketId))
    .orderBy(
      desc(supportTicketMessages.createdAt),
      desc(supportTicketMessages.id),
    )
    .limit(Math.min(limit, 200))
    .offset(Math.max(offset, 0));
}

export async function getSupportTicketMessageByIdempotencyKey(
  idempotencyKey: string,
): Promise<SupportTicketMessage | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(supportTicketMessages)
    .where(eq(supportTicketMessages.idempotencyKey, idempotencyKey))
    .limit(1);
  return result[0];
}

export async function createSupportTicketMessage(
  input: InsertSupportTicketMessage,
): Promise<{ id: number; duplicate: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  try {
    const result = await db.insert(supportTicketMessages).values(input).returning({ id: supportTicketMessages.id });
    return { id: getInsertId(result), duplicate: false };
  } catch (error) {
    const existing = input.idempotencyKey
      ? await getSupportTicketMessageByIdempotencyKey(input.idempotencyKey)
      : undefined;
    if (existing) return { id: existing.id, duplicate: true };
    throw error;
  }
}

export async function markSupportTicketMessagesRead(
  ticketId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(supportTicketMessages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(supportTicketMessages.ticketId, ticketId),
        sql`${supportTicketMessages.readAt} IS NULL`,
      ),
    );
}

export async function listOrderReviews(
  orderId: number,
): Promise<OrderReview[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(orderReviews)
    .where(eq(orderReviews.orderId, orderId))
    .orderBy(desc(orderReviews.createdAt))
    .limit(100);
}

export async function getOrderReviewByIdempotencyKey(
  idempotencyKey: string,
): Promise<OrderReview | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(orderReviews)
    .where(eq(orderReviews.idempotencyKey, idempotencyKey))
    .limit(1);
  return result[0];
}

export async function createOrderReview(
  input: InsertOrderReview,
): Promise<{ id: number; duplicate: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  try {
    const result = await db.insert(orderReviews).values(input).returning({ id: orderReviews.id });
    return { id: getInsertId(result), duplicate: false };
  } catch (error) {
    const existing = input.idempotencyKey
      ? await getOrderReviewByIdempotencyKey(input.idempotencyKey)
      : undefined;
    if (existing) return { id: existing.id, duplicate: true };
    if (isUniqueConstraintError(error))
      throw new TRPCError({
        code: "CONFLICT",
        message: "Você já avaliou este pedido.",
      });
    throw error;
  }
}

export async function listAccountRoles(
  userId: number,
  legacyRole?: string | null,
): Promise<AccountRole[]> {
  const fallback = rolesFromLegacy(legacyRole);
  try {
    const db = await getDb();
    if (!db) return fallback;
    const person = (
      await db
        .select({
          role: users.role,
          email: users.email,
          usesCustomerApp: users.usesCustomerApp,
          createdAt: users.createdAt,
          loginMethod: users.loginMethod,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1)
    )[0];
    if (!person || person.loginMethod === "closed") return fallback;
    const rows = await db
      .select({ role: accountRoles.role })
      .from(accountRoles)
      .where(eq(accountRoles.userId, userId));
    if (person.role === "admin" || isAdminEmail(person.email ?? "")) {
      const roles = new Set<AccountRole>(["admin"]);
      for (const row of rows) roles.add(row.role);
      return (["customer", "merchant", "courier", "admin"] as const).filter((role) =>
        roles.has(role),
      );
    }
    const store = (
      await db
        .select({ createdAt: stores.createdAt })
        .from(stores)
        .where(eq(stores.ownerId, userId))
        .orderBy(stores.createdAt)
        .limit(1)
    )[0];
    const courier = (
      await db
        .select({ createdAt: courierProfiles.createdAt })
        .from(courierProfiles)
        .where(eq(courierProfiles.userId, userId))
        .limit(1)
    )[0];
    return [
      resolveOriginalRole({
        legacyRole: person.role,
        usesCustomerApp: person.usesCustomerApp,
        userCreatedAt: person.createdAt,
        storeCreatedAt: store?.createdAt ?? null,
        courierCreatedAt: courier?.createdAt ?? null,
      }),
    ];
  } catch (error) {
    console.warn("[AccountRoles] Falling back to legacy role", error);
    return fallback;
  }
}

export async function grantAccountRole(
  userId: number,
  role: AccountRole,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .insert(accountRoles)
    .values({ userId, role })
    .onConflictDoNothing({
      target: [accountRoles.userId, accountRoles.role],
    });
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    }

    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0)
      updateSet.lastSignedIn = new Date();

    await db
      .insert(users)
      .values(values)
      .onConflictDoUpdate({ target: users.openId, set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

/** Escapes the LIKE wildcards so a typed "%" or "_" matches itself. */
function likePattern(text: string) {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export async function listAdminUsers(limit = 50, offset = 0, search?: string) {
  const db = await getDb();
  if (!db) return [];
  const term = search?.trim();
  const byId = term && /^#?\d+$/.test(term) ? Number(term.replace("#", "")) : null;
  const where = term
    ? or(
        ilike(users.name, likePattern(term)),
        ilike(users.email, likePattern(term)),
        ...(byId ? [eq(users.id, byId)] : []),
      )
    : undefined;
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      loginMethod: users.loginMethod,
      createdAt: users.createdAt,
      lastSignedIn: users.lastSignedIn,
    })
    .from(users)
    .where(where)
    .orderBy(desc(users.id))
    .limit(limit)
    .offset(offset);
}

/** "Name" (or the e-mail when there is no name) of each user id. */
async function adminUserNames(ids: Array<number | null | undefined>) {
  const wanted = [...new Set(ids.filter((id): id is number => typeof id === "number"))];
  const names = new Map<number, string>();
  const db = await getDb();
  if (!db || !wanted.length) return names;
  const rows = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(inArray(users.id, wanted));
  for (const row of rows) names.set(row.id, row.name?.trim() || row.email || `Conta #${row.id}`);
  return names;
}

async function adminStoreNames(ids: Array<number | null | undefined>) {
  const wanted = [...new Set(ids.filter((id): id is number => typeof id === "number"))];
  const names = new Map<number, string>();
  const db = await getDb();
  if (!db || !wanted.length) return names;
  const rows = await db
    .select({ id: stores.id, name: stores.name })
    .from(stores)
    .where(inArray(stores.id, wanted));
  for (const row of rows) names.set(row.id, row.name);
  return names;
}

/**
 * Stores for the team, the ones waiting for review first (oldest first) so a
 * new sign-up is never at the bottom of a long list. `approval` filters by the
 * review state; a store with no ops row counts as approved.
 */
export async function listAdminStores(
  limit = 50,
  offset = 0,
  approval?: StoreApprovalStatus,
) {
  const db = await getDb();
  if (!db) return [];
  const status = sql<string>`coalesce(${storeOps.approvalStatus}, 'approved')`;
  try {
    const rows = await db
      .select({ store: stores })
      .from(stores)
      .leftJoin(storeOps, eq(storeOps.storeId, stores.id))
      .where(approval ? sql`${status} = ${approval}` : undefined)
      .orderBy(sql`case when ${status} = 'pending' then 0 else 1 end`, asc(stores.id))
      .limit(limit)
      .offset(offset);
    return rows.map((row) => row.store);
  } catch (error) {
    if (!isMissingRelation(error)) throw error;
    // Without the ops table every store is approved.
    if (approval && approval !== "approved") return [];
    return db.select().from(stores).orderBy(asc(stores.id)).limit(limit).offset(offset);
  }
}

/** Reported reviews still waiting for the team's decision. */
async function countOpenReviewReports(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  try {
    const [row] = await db
      .select({ value: sql<number>`count(*)` })
      .from(reviewReports)
      .where(eq(reviewReports.status, "open"));
    return Number(row?.value ?? 0);
  } catch (error) {
    if (isMissingRelation(error)) return 0;
    throw error;
  }
}

/** Stores waiting for the team's review. */
async function countPendingStores(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  try {
    const [row] = await db
      .select({ value: sql<number>`count(*)` })
      .from(storeOps)
      .where(eq(storeOps.approvalStatus, "pending"));
    return Number(row?.value ?? 0);
  } catch (error) {
    if (isMissingRelation(error)) return 0;
    throw error;
  }
}

export async function listAdminOrders(
  limit = 50,
  offset = 0,
  filters?: { status?: Order["status"]; flash?: boolean },
) {
  const db = await getDb();
  if (!db) return [];
  const clauses = [];
  if (filters?.status) clauses.push(eq(orders.status, filters.status));
  if (filters?.flash === true) clauses.push(eq(orders.isFlash, 1));
  if (filters?.flash === false) clauses.push(eq(orders.isFlash, 0));
  const rows = await db
    .select()
    .from(orders)
    .where(clauses.length ? and(...clauses) : undefined)
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(limit)
    .offset(offset);
  const [storeNames, customerNames] = await Promise.all([
    adminStoreNames(rows.map((row) => row.storeId)),
    adminUserNames(rows.map((row) => row.customerId)),
  ]);
  return rows.map((row) => ({
    ...row,
    storeName: storeNames.get(row.storeId) ?? null,
    customerName: customerNames.get(row.customerId) ?? null,
  }));
}

/** Everything the team needs to check one order: items, people and payment. */
export async function getAdminOrderDetail(orderId: number) {
  const db = await getDb();
  if (!db) return null;
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return null;
  const [items, orderPayments, assignment, storeNames, customerNames] = await Promise.all([
    db
      .select({
        id: orderItems.id,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
        note: orderItems.note,
        productName: products.name,
      })
      .from(orderItems)
      .leftJoin(products, eq(products.id, orderItems.productId))
      .where(eq(orderItems.orderId, orderId)),
    db
      .select({ id: payments.id, method: payments.method, status: payments.status })
      .from(payments)
      .where(eq(payments.orderId, orderId)),
    getDeliveryAssignmentByOrder(orderId),
    adminStoreNames([order.storeId]),
    adminUserNames([order.customerId]),
  ]);
  return {
    order,
    storeName: storeNames.get(order.storeId) ?? null,
    customerName: customerNames.get(order.customerId) ?? null,
    courierName: assignment?.courierName ?? null,
    items,
    payments: orderPayments,
  };
}

export async function listAdminTipSettlements(
  limit = 50,
  offset = 0,
  filters?: {
    status?: TipSettlement["status"];
    destination?: TipSettlement["destination"];
  },
): Promise<Array<TipSettlement & { recipientName: string | null; storeName: string | null }>> {
  const db = await getDb();
  if (!db) return [];
  const clauses = [];
  if (filters?.status) clauses.push(eq(tipSettlements.status, filters.status));
  if (filters?.destination)
    clauses.push(eq(tipSettlements.destination, filters.destination));
  const rows = await db
    .select()
    .from(tipSettlements)
    .where(clauses.length ? and(...clauses) : undefined)
    .orderBy(desc(tipSettlements.createdAt), desc(tipSettlements.id))
    .limit(limit)
    .offset(offset);
  const [recipients, storeNames] = await Promise.all([
    adminUserNames(rows.map((row) => row.recipientUserId)),
    adminStoreNames(rows.map((row) => row.storeId)),
  ]);
  return rows.map((row) => ({
    ...row,
    recipientName: row.recipientUserId ? recipients.get(row.recipientUserId) ?? null : null,
    storeName: storeNames.get(row.storeId) ?? null,
  }));
}

/** Payments with the order total (the amount charged) and the store. */
export async function listAdminPayments(limit = 50, offset = 0) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({ payment: payments, amount: orders.total, storeId: orders.storeId })
    .from(payments)
    .leftJoin(orders, eq(orders.id, payments.orderId))
    .orderBy(desc(payments.createdAt), desc(payments.id))
    .limit(limit)
    .offset(offset);
  const storeNames = await adminStoreNames(rows.map((row) => row.storeId));
  return rows.map((row) => ({
    ...row.payment,
    amount: row.amount ?? null,
    storeName: row.storeId ? storeNames.get(row.storeId) ?? null : null,
  }));
}

export async function listAdminSupportTickets(
  limit = 50,
  offset = 0,
): Promise<Array<SupportTicket & { userName: string | null }>> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select()
    .from(supportTickets)
    .orderBy(desc(supportTickets.updatedAt))
    .limit(limit)
    .offset(offset);
  const names = await adminUserNames(rows.map((row) => row.userId));
  return rows.map((row) => ({ ...row, userName: names.get(row.userId) ?? null }));
}

export async function updateSupportTicketStatus(
  ticketId: number,
  status: "open" | "in_progress" | "resolved" | "closed",
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await db
    .select({ id: supportTickets.id, status: supportTickets.status })
    .from(supportTickets)
    .where(eq(supportTickets.id, ticketId))
    .limit(1);
  if (!current[0]) throw new Error("Support ticket not found");
  if (current[0].status === status) return;
  const result = await db
    .update(supportTickets)
    .set({ status, updatedAt: new Date() })
    .where(eq(supportTickets.id, ticketId));
  if (getAffectedRows(result) !== 1)
    throw new Error("Support ticket not found");
}

/**
 * Matches a coupon however its code was stored or typed: Club codes issued
 * before codes were uppercase still hold lowercase letters.
 */
export function couponCodeMatches(code: string): SQL {
  return sql`upper(${coupons.code}) = ${normalizeCouponCode(code)}`;
}

// Codes that differ only in case are not issued; if two exist anyway, the one
// typed exactly wins, then the oldest, so lookup and redemption pick the same.
function couponCodeOrder(code: string): SQL[] {
  return [sql`(${coupons.code} = ${code.trim()}) desc`, sql`${coupons.id}`];
}

export async function getCouponByCode(
  code: string,
): Promise<Coupon | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  if (!normalizeCouponCode(code)) return undefined;
  const result = await db
    .select()
    .from(coupons)
    .where(couponCodeMatches(code))
    .orderBy(...couponCodeOrder(code))
    .limit(1);
  return result[0];
}

export async function countCouponUsesForUser(
  couponId: number,
  userId: number,
): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(couponRedemptions)
    .where(
      and(
        eq(couponRedemptions.couponId, couponId),
        eq(couponRedemptions.userId, userId),
      ),
    );
  return Number(rows[0]?.total ?? 0);
}

type DbTx = Parameters<
  Parameters<NonNullable<Awaited<ReturnType<typeof getDb>>>["transaction"]>[0]
>[0];

/**
 * Takes one use of the coupon for this order inside the order transaction.
 * The UPDATE locks the coupon row, so parallel orders queue up here and the
 * total and per-customer limits cannot be passed by racing.
 */
async function redeemCouponInTx(
  tx: DbTx,
  code: string,
  userId: number,
  orderId: number,
) {
  // Resolve the row first (codes are matched ignoring case), then take the
  // use with a conditional UPDATE on that one row.
  const target = (
    await tx
      .select({ id: coupons.id })
      .from(coupons)
      .where(couponCodeMatches(code))
      .orderBy(...couponCodeOrder(code))
      .limit(1)
  )[0];
  const taken = target
    ? await tx
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(
          and(
            eq(coupons.id, target.id),
            eq(coupons.active, 1),
            or(isNull(coupons.ownerUserId), eq(coupons.ownerUserId, userId)),
            or(
              isNull(coupons.usageLimit),
              sql`${coupons.usedCount} < ${coupons.usageLimit}`,
            ),
          ),
        )
        .returning({
          id: coupons.id,
          perUserLimit: coupons.perUserLimit,
        })
    : [];
  const coupon = taken[0];
  if (!coupon) {
    const current = target
      ? (
          await tx
            .select({ ownerUserId: coupons.ownerUserId, active: coupons.active, expiresAt: coupons.expiresAt })
            .from(coupons)
            .where(eq(coupons.id, target.id))
            .limit(1)
        )[0]
      : undefined;
    throw new TRPCError({
      code: "CONFLICT",
      message: couponRedemptionRefusal(current, userId),
    });
  }
  if (coupon.perUserLimit != null) {
    const used = await tx
      .select({ total: sql<number>`count(*)::int` })
      .from(couponRedemptions)
      .where(
        and(
          eq(couponRedemptions.couponId, coupon.id),
          eq(couponRedemptions.userId, userId),
        ),
      );
    if (Number(used[0]?.total ?? 0) >= coupon.perUserLimit)
      throw new TRPCError({
        code: "CONFLICT",
        message: COUPON_ALREADY_USED_REASON,
      });
  }
  await tx
    .insert(couponRedemptions)
    .values({ couponId: coupon.id, userId, orderId });
}

/** Gives the coupon use back when its order is cancelled. */
async function releaseCouponInTx(tx: DbTx, orderId: number) {
  const released = await tx
    .delete(couponRedemptions)
    .where(eq(couponRedemptions.orderId, orderId))
    .returning({ couponId: couponRedemptions.couponId });
  for (const row of released) {
    await tx
      .update(coupons)
      .set({ usedCount: sql`greatest(${coupons.usedCount} - 1, 0)` })
      .where(eq(coupons.id, row.couponId));
  }
}

export async function listAdminCustomers(limit = 50, offset = 0) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(customers).limit(limit).offset(offset);
}

export async function listAdminLedgerEntries(limit = 50, offset = 0) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(ledgerEntries).limit(limit).offset(offset);
}

export async function createAdminAuditLog(
  input: InsertAdminAuditLog,
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(adminAuditLogs).values(input).returning({ id: adminAuditLogs.id });
  return getInsertId(result);
}

/** Newest first, with who did it and the name of the store or courier. */
export async function listAdminAuditLogs(
  limit = 50,
  offset = 0,
  /** Only the entries about one account, store or courier (the profile's history). */
  where?: SQL,
): Promise<Array<AdminAuditLog & { actorName: string | null; entityName: string | null }>> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select()
    .from(adminAuditLogs)
    .where(where)
    .orderBy(desc(adminAuditLogs.createdAt), desc(adminAuditLogs.id))
    .limit(limit)
    .offset(offset);
  const idsOf = (type: string) =>
    rows.filter((row) => row.entityType === type).map((row) => row.entityId);
  const courierIds = [
    ...new Set(idsOf("courier_profile").filter((id): id is number => typeof id === "number")),
  ];
  const courierUsers = courierIds.length
    ? await db
        .select({ id: courierProfiles.id, userId: courierProfiles.userId })
        .from(courierProfiles)
        .where(inArray(courierProfiles.id, courierIds))
    : [];
  const [actors, storeNames, courierNames, accountNames] = await Promise.all([
    adminUserNames(rows.map((row) => row.actorId)),
    adminStoreNames(idsOf("store")),
    adminUserNames(courierUsers.map((row) => row.userId)),
    adminUserNames(idsOf("user")),
  ]);
  const courierUserByProfile = new Map(courierUsers.map((row) => [row.id, row.userId]));
  return rows.map((row) => {
    let entityName: string | null = null;
    if (row.entityId && row.entityType === "store") entityName = storeNames.get(row.entityId) ?? null;
    if (row.entityId && row.entityType === "courier_profile") {
      const userId = courierUserByProfile.get(row.entityId);
      entityName = userId ? courierNames.get(userId) ?? null : null;
    }
    if (row.entityId && row.entityType === "user") entityName = accountNames.get(row.entityId) ?? null;
    return { ...row, actorName: actors.get(row.actorId) ?? null, entityName };
  });
}

/**
 * The reason the team gave when it refused each rejected store, so the admin
 * list shows it without opening the audit trail (QA R3-20).
 */
export async function attachStoreReviewReasons<
  T extends { id: number; approvalStatus: StoreApprovalStatus },
>(rows: T[]): Promise<Array<T & { reviewReason: string | null }>> {
  const rejected = rows.filter((row) => row.approvalStatus === "rejected").map((row) => row.id);
  const reasons = new Map<number, string | null>();
  const db = await getDb();
  if (db && rejected.length) {
    const logs = await db
      .select({ entityId: adminAuditLogs.entityId, metadata: adminAuditLogs.metadata })
      .from(adminAuditLogs)
      .where(
        and(
          eq(adminAuditLogs.action, "store_reviewed"),
          eq(adminAuditLogs.entityType, "store"),
          inArray(adminAuditLogs.entityId, rejected),
        ),
      )
      .orderBy(desc(adminAuditLogs.createdAt), desc(adminAuditLogs.id));
    for (const log of logs) {
      if (log.entityId === null || reasons.has(log.entityId)) continue;
      let reason: unknown = null;
      try {
        reason = log.metadata ? JSON.parse(log.metadata).reason : null;
      } catch {
        reason = null;
      }
      reasons.set(log.entityId, typeof reason === "string" && reason.trim() ? reason.trim() : null);
    }
  }
  return rows.map((row) => ({ ...row, reviewReason: reasons.get(row.id) ?? null }));
}

/** The team's last decision about a store, with the reason it gave. */
export async function getLatestStoreReview(
  storeId: number,
): Promise<{ decision: string | null; reason: string | null; createdAt: Date } | null> {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select({ metadata: adminAuditLogs.metadata, createdAt: adminAuditLogs.createdAt })
    .from(adminAuditLogs)
    .where(
      and(
        eq(adminAuditLogs.action, "store_reviewed"),
        eq(adminAuditLogs.entityType, "store"),
        eq(adminAuditLogs.entityId, storeId),
      ),
    )
    .orderBy(desc(adminAuditLogs.createdAt), desc(adminAuditLogs.id))
    .limit(1);
  if (!row) return null;
  let metadata: { decision?: unknown; reason?: unknown } = {};
  try {
    metadata = row.metadata ? JSON.parse(row.metadata) : {};
  } catch {
    metadata = {};
  }
  return {
    decision: typeof metadata.decision === "string" ? metadata.decision : null,
    reason:
      typeof metadata.reason === "string" && metadata.reason.trim() ? metadata.reason.trim() : null,
    createdAt: row.createdAt,
  };
}

/**
 * AI spend per store over the last `days` days, highest cost first. Usage
 * with no store (customer assistant) is left out.
 */
export async function listAiUsageByStore(days = 30, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const cost = sql<string>`coalesce(sum(${aiUsage.costBrl}), 0)`;
  const rows = await db
    .select({
      storeId: aiUsage.storeId,
      requests: sql<number>`count(*)::int`,
      images: sql<number>`coalesce(sum(${aiUsage.images}), 0)::int`,
      costBrl: cost,
    })
    .from(aiUsage)
    .where(and(gte(aiUsage.createdAt, since), sql`${aiUsage.storeId} is not null`))
    .groupBy(aiUsage.storeId)
    .orderBy(desc(cost))
    .limit(limit);
  const storeNames = await adminStoreNames(rows.map((row) => row.storeId));
  return rows.map((row) => ({
    storeId: row.storeId as number,
    storeName: storeNames.get(row.storeId as number) ?? null,
    requests: Number(row.requests),
    images: Number(row.images),
    costBrl: String(row.costBrl),
  }));
}

export async function getAdminOverview() {
  const db = await getDb();
  if (!db) {
    return {
      users: 0,
      stores: 0,
      openStores: 0,
      flashStores: 0,
      orders: 0,
      pendingOrders: 0,
      flashOrdersToday: 0,
      payments: 0,
      pendingPayments: 0,
      failedPayments: 0,
      openSupportTickets: 0,
      creditAccounts: 0,
      tipSettlements: 0,
      tipsSettled: 0,
      tipsPending: 0,
      tipsSettledAmount: "0.00",
      pendingCouriers: 0,
      pendingStores: 0,
      openReviewReports: 0,
    };
  }

  const [usersCount] = await db
    .select({ value: sql<number>`count(*)` })
    .from(users);
  const [storesCount] = await db
    .select({ value: sql<number>`count(*)` })
    .from(stores);
  const [openStores] = await db
    .select({ value: sql<number>`count(*)` })
    .from(stores)
    .where(eq(stores.isOpen, 1));
  const [flashStores] = await db
    .select({ value: sql<number>`count(*)` })
    .from(stores)
    .where(and(eq(stores.flashEnabled, 1), eq(stores.isOpen, 1)));
  const [ordersCount] = await db
    .select({ value: sql<number>`count(*)` })
    .from(orders);
  const [pendingOrders] = await db
    .select({ value: sql<number>`count(*)` })
    .from(orders)
    .where(eq(orders.status, "Pendente"));
  const [flashOrdersToday] = await db
    .select({ value: sql<number>`count(*)` })
    .from(orders)
    .where(
      and(eq(orders.isFlash, 1), sql`DATE(${orders.createdAt}) = CURRENT_DATE`),
    );
  const [paymentsCount] = await db
    .select({ value: sql<number>`count(*)` })
    .from(payments);
  const [pendingPayments] = await db
    .select({ value: sql<number>`count(*)` })
    .from(payments)
    .where(eq(payments.status, "pending"));
  const [failedPayments] = await db
    .select({ value: sql<number>`count(*)` })
    .from(payments)
    .where(eq(payments.status, "failed"));
  const [openSupportTickets] = await db
    .select({ value: sql<number>`count(*)` })
    .from(supportTickets)
    .where(sql`${supportTickets.status} in ('open','in_progress')`);
  const [creditAccounts] = await db
    .select({ value: sql<number>`count(*)` })
    .from(customers);
  const [tipSettlementsCount] = await db
    .select({ value: sql<number>`count(*)` })
    .from(tipSettlements);
  const [tipsSettled] = await db
    .select({ value: sql<number>`count(*)` })
    .from(tipSettlements)
    .where(eq(tipSettlements.status, "settled"));
  const [tipsPending] = await db
    .select({ value: sql<number>`count(*)` })
    .from(tipSettlements)
    .where(eq(tipSettlements.status, "pending"));
  const [tipsSettledAmount] = await db
    .select({ value: sql<string>`coalesce(sum(${tipSettlements.amount}), 0)` })
    .from(tipSettlements)
    .where(eq(tipSettlements.status, "settled"));
  const [pendingCouriers] = await db
    .select({ value: sql<number>`count(*)` })
    .from(courierProfiles)
    .where(eq(courierProfiles.status, "pending"));
  const pendingStores = await countPendingStores();
  const openReviewReports = await countOpenReviewReports();

  return {
    users: Number(usersCount?.value ?? 0),
    stores: Number(storesCount?.value ?? 0),
    openStores: Number(openStores?.value ?? 0),
    flashStores: Number(flashStores?.value ?? 0),
    orders: Number(ordersCount?.value ?? 0),
    pendingOrders: Number(pendingOrders?.value ?? 0),
    flashOrdersToday: Number(flashOrdersToday?.value ?? 0),
    payments: Number(paymentsCount?.value ?? 0),
    pendingPayments: Number(pendingPayments?.value ?? 0),
    failedPayments: Number(failedPayments?.value ?? 0),
    openSupportTickets: Number(openSupportTickets?.value ?? 0),
    creditAccounts: Number(creditAccounts?.value ?? 0),
    tipSettlements: Number(tipSettlementsCount?.value ?? 0),
    tipsSettled: Number(tipsSettled?.value ?? 0),
    tipsPending: Number(tipsPending?.value ?? 0),
    tipsSettledAmount: Number(tipsSettledAmount?.value ?? 0).toFixed(2),
    pendingCouriers: Number(pendingCouriers?.value ?? 0),
    pendingStores,
    openReviewReports,
  };
}

export async function adminUpdateStore(
  storeId: number,
  input: Partial<
    Pick<
      Store,
      | "isOpen"
      | "flashEnabled"
      | "flashEtaMaxMinutes"
      | "flashFeeOverride"
      | "kind"
    >
  >,
): Promise<Store> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);
  if (!current[0]) throw new Error("Estabelecimento não encontrado");
  const changes = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  );
  if (!Object.keys(changes).length) return current[0];
  await db.update(stores).set(changes).where(eq(stores.id, storeId));
  const updated = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);
  if (!updated[0])
    throw new Error("Estabelecimento não encontrado após atualização");
  return updated[0];
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/**
 * A courier may get rides only with a CNH in date and, for a profile from
 * before the new checks (no CPF on file), until the update deadline.
 * Same rule as courierOnlineBlock in shared/courier-checks.ts.
 */
function courierMayDeliverSql() {
  const today = sql`(now() AT TIME ZONE 'America/Sao_Paulo')::date`;
  return sql`((${courierProfiles.cnhExpiresAt} IS NULL OR ${courierProfiles.cnhExpiresAt} >= ${today}) AND (${courierProfiles.cpf} IS NOT NULL OR ${today} <= ${LEGACY_COURIER_DOCUMENTS_DEADLINE}::date))`;
}

export async function getCourierProfileByUser(
  userId: number,
): Promise<CourierProfile | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(courierProfiles)
    .where(eq(courierProfiles.userId, userId))
    .limit(1);
  return result[0];
}

export async function upsertCourierProfile(
  input: Omit<
    InsertCourierProfile,
    | "id"
    | "createdAt"
    | "updatedAt"
    | "status"
    | "approvedAt"
    | "statusReason"
    | "availability"
    | "plateLookup"
    | "plateLookupAt"
    | "reviewChecklist"
    | "correctionRequestedAt"
  > & { userId: number },
): Promise<CourierProfile> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(courierProfiles)
      .where(eq(courierProfiles.userId, input.userId))
      .limit(1);
    if (existing[0]) {
      // Documents sent again (after a refusal, a correction or the new
      // checks) always go back to the team: the old approval covered the old
      // documents. Never in the middle of a ride.
      if (existing[0].availability === "busy")
        throw new Error("Termine a corrida em andamento antes de enviar os documentos de novo.");
      await tx
        .update(courierProfiles)
        .set({
          ...input,
          status: "pending",
          availability: "offline",
          approvedAt: null,
          statusReason: null,
          correctionRequestedAt: null,
          reviewChecklist: null,
          plateLookup: null,
          plateLookupAt: null,
          updatedAt: new Date(),
        })
        .where(eq(courierProfiles.id, existing[0].id));
      const updated = await tx
        .select()
        .from(courierProfiles)
        .where(eq(courierProfiles.id, existing[0].id))
        .limit(1);
      if (!updated[0])
        throw new Error("Perfil de entregador não encontrado após atualização");
      return updated[0];
    }
    const result = await tx
      .insert(courierProfiles)
      .values({ ...input, status: "pending", availability: "offline" }).returning({ id: courierProfiles.id });
    await tx
      .insert(accountRoles)
      .values({ userId: input.userId, role: "courier" })
      .onConflictDoNothing({
        target: [accountRoles.userId, accountRoles.role],
      });
    const profileId = getInsertId(result);
    const created = await tx
      .select()
      .from(courierProfiles)
      .where(eq(courierProfiles.id, profileId))
      .limit(1);
    if (!created[0])
      throw new Error("Perfil de entregador não encontrado após criação");
    return created[0];
  });
}

/**
 * The courier edits their own profile after signing up (vehicle, plate, PIX,
 * area, hours, phone). A vehicle change goes back to the admin's review; see
 * planCourierProfileEdit for the rules.
 */
export async function updateCourierProfileDetails(
  userId: number,
  edit: CourierProfileEdit,
): Promise<CourierProfile> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const current = (
      await tx
        .select()
        .from(courierProfiles)
        .where(eq(courierProfiles.userId, userId))
        .limit(1)
        .for("update")
    )[0];
    if (!current)
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Envie o cadastro de entregador antes de editar os dados.",
      });
    const plan = planCourierProfileEdit(current, edit);
    if (!plan.ok) throw new TRPCError({ code: "BAD_REQUEST", message: plan.message });
    await tx
      .update(courierProfiles)
      .set({ ...plan.values, updatedAt: new Date() })
      .where(eq(courierProfiles.id, current.id));
    const updated = (
      await tx.select().from(courierProfiles).where(eq(courierProfiles.id, current.id)).limit(1)
    )[0];
    if (!updated) throw new Error("Perfil de entregador não encontrado após atualização");
    return updated;
  });
}

export async function setCourierLocationConsent(
  userId: number,
  accepted: boolean,
): Promise<CourierProfile> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const profile = await getCourierProfileByUser(userId);
  if (!profile)
    throw new Error(
      "Cadastre o perfil de entregador antes de habilitar a localização",
    );
  await db
    .update(courierProfiles)
    .set({
      locationConsentAt: accepted ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(courierProfiles.id, profile.id));
  const updated = await getCourierProfileByUser(userId);
  if (!updated)
    throw new Error("Perfil de entregador não encontrado após atualização");
  return updated;
}

export async function setCourierAvailability(
  userId: number,
  availability: CourierProfile["availability"],
  location?: { latitude: number; longitude: number },
): Promise<CourierProfile> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const profile = await getCourierProfileByUser(userId);
  if (!profile) throw new Error("Perfil de entregador não encontrado");
  if (availability === "available" && profile.status !== "approved")
    throw new Error("O perfil precisa ser aprovado antes de ficar disponível");
  const block = availability === "available" ? courierOnlineBlock(profile, todayInBrazil()) : null;
  if (block) throw new Error(block);
  await db
    .update(courierProfiles)
    .set({
      availability,
      updatedAt: new Date(),
      ...(location
        ? {
            lastLatitude: location.latitude.toFixed(7),
            lastLongitude: location.longitude.toFixed(7),
            lastLocationAt: new Date(),
          }
        : {}),
    })
    .where(eq(courierProfiles.id, profile.id));
  const updated = await getCourierProfileByUser(userId);
  if (!updated)
    throw new Error("Perfil de entregador não encontrado após atualização");
  return updated;
}

/** Saves what the plate lookup found (JSON from server/plate-lookup.ts). */
export async function saveCourierPlateLookup(
  profileId: number,
  json: string,
): Promise<CourierProfile | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  await db
    .update(courierProfiles)
    .set({ plateLookup: json, plateLookupAt: new Date() })
    .where(eq(courierProfiles.id, profileId));
  return getCourierProfileById(profileId);
}

/** Which fields of a profile (CPF, CNH, placa, RENAVAM) another courier account also uses. */
export function courierDuplicateFields(
  profile: Pick<CourierProfile, "id" | "cpf" | "documentNumber" | "vehiclePlate" | "renavam">,
  others: Pick<CourierProfile, "id" | "cpf" | "documentNumber" | "vehiclePlate" | "renavam">[],
): string[] {
  const fields: [keyof typeof profile, string][] = [
    ["cpf", "CPF"],
    ["documentNumber", "CNH"],
    ["vehiclePlate", "placa"],
    ["renavam", "RENAVAM"],
  ];
  return fields
    .filter(([key]) => {
      const value = profile[key];
      return Boolean(value) && others.some((other) => other.id !== profile.id && other[key] === value);
    })
    .map(([, label]) => label);
}

export async function listAdminCourierProfiles(limit = 50, offset = 0) {
  const db = await getDb();
  if (!db) return [];
  const rows = await listAdminCourierRows(db, limit, offset);
  // The courier table is small; comparing in memory keeps the query simple.
  const keys = await db
    .select({
      id: courierProfiles.id,
      cpf: courierProfiles.cpf,
      documentNumber: courierProfiles.documentNumber,
      vehiclePlate: courierProfiles.vehiclePlate,
      renavam: courierProfiles.renavam,
    })
    .from(courierProfiles);
  return rows.map((row) => ({ ...row, duplicates: courierDuplicateFields(row.profile, keys) }));
}

function listAdminCourierRows(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, limit: number, offset: number) {
  return db
    .select({
      profile: courierProfiles,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      },
    })
    .from(courierProfiles)
    .innerJoin(users, eq(users.id, courierProfiles.userId))
    .orderBy(desc(courierProfiles.createdAt))
    .limit(Math.min(limit, 100))
    .offset(Math.max(offset, 0));
}

export async function getCourierProfileById(
  profileId: number,
): Promise<CourierProfile | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(courierProfiles)
    .where(eq(courierProfiles.id, profileId))
    .limit(1);
  return rows[0];
}

export async function reviewCourierProfile(
  profileId: number,
  status: CourierProfile["status"],
  reason?: string,
  extra?: { checklist?: string[]; correction?: boolean },
): Promise<CourierProfile> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const current = await tx
      .select()
      .from(courierProfiles)
      .where(eq(courierProfiles.id, profileId))
      .limit(1);
    if (!current[0]) throw new Error("Perfil de entregador não encontrado");
    await tx
      .update(courierProfiles)
      .set({
        status,
        statusReason: reason || null,
        approvedAt: status === "approved" ? new Date() : null,
        availability:
          status === "approved" ? current[0].availability : "offline",
        reviewChecklist:
          status === "approved" && extra?.checklist ? JSON.stringify(extra.checklist) : current[0].reviewChecklist,
        correctionRequestedAt: extra?.correction ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(courierProfiles.id, profileId));
    await tx
      .insert(accountRoles)
      .values({ userId: current[0].userId, role: "courier" })
      .onConflictDoNothing({
        target: [accountRoles.userId, accountRoles.role],
      });
    const updated = await tx
      .select()
      .from(courierProfiles)
      .where(eq(courierProfiles.id, profileId))
      .limit(1);
    if (!updated[0])
      throw new Error("Perfil de entregador não encontrado após revisão");
    return updated[0];
  });
}

type CustomerAddressWrite = Omit<
  InsertCustomerAddress,
  "id" | "userId" | "isDefault" | "createdAt" | "updatedAt"
> & { isDefault?: boolean };

export async function listCustomerAddresses(
  userId: number,
): Promise<CustomerAddress[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(customerAddresses)
    .where(eq(customerAddresses.userId, userId))
    .orderBy(customerAddresses.createdAt)
    .limit(100);
}

export async function getCustomerAddress(
  userId: number,
  addressId: number,
): Promise<CustomerAddress | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(customerAddresses)
    .where(
      sql`${customerAddresses.id} = ${addressId} AND ${customerAddresses.userId} = ${userId}`,
    )
    .limit(1);
  return rows[0];
}

export async function createCustomerAddress(
  userId: number,
  input: CustomerAddressWrite,
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: customerAddresses.id })
      .from(customerAddresses)
      .where(eq(customerAddresses.userId, userId));
    const isDefault = input.isDefault === true || existing.length === 0;
    if (isDefault)
      await tx
        .update(customerAddresses)
        .set({ isDefault: 0 })
        .where(eq(customerAddresses.userId, userId));
    if (input.latitude == null || input.longitude == null) {
      throw new Error(
        "Marque o endereço no mapa antes de salvar. Confira rua, número e cidade, ou use o GPS.",
      );
    }
    const { isDefault: _requestedDefault, ...fields } = input;
    const result = await tx
      .insert(customerAddresses)
      .values({ ...fields, userId, isDefault: isDefault ? 1 : 0 }).returning({ id: customerAddresses.id });
    return getInsertId(result);
  });
}

export async function updateCustomerAddress(
  userId: number,
  addressId: number,
  input: Partial<CustomerAddressWrite>,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.transaction(async (tx) => {
    const current = await tx
      .select()
      .from(customerAddresses)
      .where(
        sql`${customerAddresses.id} = ${addressId} AND ${customerAddresses.userId} = ${userId}`,
      )
      .limit(1);
    if (!current[0]) throw new Error("Endereço não encontrado");
    const { isDefault, ...fields } = input;
    const latitude = fields.latitude === undefined ? current[0].latitude : fields.latitude;
    const longitude = fields.longitude === undefined ? current[0].longitude : fields.longitude;
    if (latitude == null || longitude == null || latitude === "" || longitude === "") {
      throw new Error(
        "Este endereço ainda não tem um ponto no mapa. Salve de novo com GPS ou com um endereço que o mapa reconheça.",
      );
    }
    if (isDefault === true)
      await tx
        .update(customerAddresses)
        .set({ isDefault: 0 })
        .where(eq(customerAddresses.userId, userId));
    await tx
      .update(customerAddresses)
      .set({
        ...fields,
        ...(isDefault === undefined ? {} : { isDefault: isDefault ? 1 : 0 }),
      })
      .where(
        sql`${customerAddresses.id} = ${addressId} AND ${customerAddresses.userId} = ${userId}`,
      );
  });
}

export async function deleteCustomerAddress(
  userId: number,
  addressId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.transaction(async (tx) => {
    const current = await tx
      .select()
      .from(customerAddresses)
      .where(
        sql`${customerAddresses.id} = ${addressId} AND ${customerAddresses.userId} = ${userId}`,
      )
      .limit(1);
    if (!current[0]) throw new Error("Endereço não encontrado");
    await tx
      .delete(customerAddresses)
      .where(
        sql`${customerAddresses.id} = ${addressId} AND ${customerAddresses.userId} = ${userId}`,
      );
    if (current[0].isDefault === 1) {
      const next = await tx
        .select({ id: customerAddresses.id })
        .from(customerAddresses)
        .where(eq(customerAddresses.userId, userId))
        .limit(1);
      if (next[0])
        await tx
          .update(customerAddresses)
          .set({ isDefault: 1 })
          .where(eq(customerAddresses.id, next[0].id));
    }
  });
}

export async function setDefaultCustomerAddress(
  userId: number,
  addressId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.transaction(async (tx) => {
    const current = await tx
      .select({ id: customerAddresses.id })
      .from(customerAddresses)
      .where(
        sql`${customerAddresses.id} = ${addressId} AND ${customerAddresses.userId} = ${userId}`,
      )
      .limit(1);
    if (!current[0]) throw new Error("Endereço não encontrado");
    await tx
      .update(customerAddresses)
      .set({ isDefault: 0 })
      .where(eq(customerAddresses.userId, userId));
    await tx
      .update(customerAddresses)
      .set({ isDefault: 1 })
      .where(eq(customerAddresses.id, addressId));
  });
}

export async function getStoreForOwner(
  ownerId: number,
): Promise<Store | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(stores)
    .where(eq(stores.ownerId, ownerId))
    .limit(1);
  return result[0];
}

export async function getStoreById(
  storeId: number,
): Promise<Store | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);
  return result[0];
}

export async function storeListedForCustomers(store: {
  ownerId: number;
  isOpen: number;
}): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const owner = (
    await db
      .select({ loginMethod: users.loginMethod })
      .from(users)
      .where(eq(users.id, store.ownerId))
      .limit(1)
  )[0];
  if (!owner || owner.loginMethod === "closed") return false;
  if (store.isOpen !== 0) return true;
  const merchant = (
    await db
      .select({ role: accountRoles.role })
      .from(accountRoles)
      .where(
        and(
          eq(accountRoles.userId, store.ownerId),
          eq(accountRoles.role, "merchant"),
        ),
      )
      .limit(1)
  )[0];
  return Boolean(merchant);
}

export async function createStore(input: InsertStore): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const storeId = await db.transaction(async (tx) => {
    const result = await tx.insert(stores).values(input).returning({ id: stores.id });
    const createdId = getInsertId(result);
    await tx
      .insert(accountRoles)
      .values({ userId: input.ownerId, role: "merchant" })
      .onConflictDoNothing({
        target: [accountRoles.userId, accountRoles.role],
      });
    return createdId;
  });
  await ensurePendingStoreOps(storeId);
  return storeId;
}

export type UpdateStoreInput = Partial<
  Pick<
    InsertStore,
    | "name"
    | "phone"
    | "address"
    | "pixKey"
    | "deliveryFee"
    | "deliveryEnabled"
    | "pickupEnabled"
    | "deliveryRadiusKm"
    | "latitude"
    | "longitude"
    | "isOpen"
    | "openingHours"
    | "legalName"
    | "taxId"
    | "taxIdKind"
    | "fiscalAddress"
    | "storefrontAddress"
    | "responsibleName"
    | "responsibleTaxId"
    | "responsiblePhone"
    | "courierMode"
    | "minOrder"
    | "prepMinutes"
    | "logoData"
    | "stateRegistration"
    | "cityRegistration"
    | "taxRegime"
    | "cnae"
    | "kind"
    | "flashEnabled"
    | "flashEtaMaxMinutes"
    | "flashFeeOverride"
  >
>;

export async function updateStoreForOwner(
  ownerId: number,
  input: UpdateStoreInput,
): Promise<Store> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await db
    .select({ id: stores.id })
    .from(stores)
    .where(eq(stores.ownerId, ownerId))
    .limit(1);
  if (!current[0]) throw new Error("Loja não encontrada");
  const changes = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  ) as UpdateStoreInput;
  if (!Object.keys(changes).length) return (await getStoreForOwner(ownerId))!;
  await db
    .update(stores)
    .set(changes)
    .where(and(eq(stores.id, current[0].id), eq(stores.ownerId, ownerId)));
  const updated = await getStoreForOwner(ownerId);
  if (!updated) throw new Error("Loja não encontrada após atualização");
  return updated;
}

export async function linkCourierToStore(
  ownerId: number,
  courierUserId: number,
): Promise<StoreCourier> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const store = await getStoreForOwner(ownerId);
  if (!store) throw new Error("Loja não encontrada");
  const profile = await getCourierProfileByUser(courierUserId);
  if (!profile || profile.status !== "approved")
    throw new Error("O entregador precisa estar aprovado antes do vínculo");
  const existing = await db
    .select()
    .from(storeCouriers)
    .where(
      sql`${storeCouriers.storeId} = ${store.id} AND ${storeCouriers.courierUserId} = ${courierUserId}`,
    )
    .limit(1);
  if (existing[0]) {
    await db
      .update(storeCouriers)
      .set({ status: "active", invitedBy: ownerId, updatedAt: new Date() })
      .where(eq(storeCouriers.id, existing[0].id));
    const updated = await db
      .select()
      .from(storeCouriers)
      .where(eq(storeCouriers.id, existing[0].id))
      .limit(1);
    if (!updated[0]) throw new Error("Vínculo não encontrado após atualização");
    return updated[0];
  }
  const result = await db.insert(storeCouriers).values({
    storeId: store.id,
    courierUserId,
    status: "active",
    invitedBy: ownerId,
  }).returning({ id: storeCouriers.id });
  const id = getInsertId(result);
  const created = await db
    .select()
    .from(storeCouriers)
    .where(eq(storeCouriers.id, id))
    .limit(1);
  if (!created[0]) throw new Error("Vínculo não encontrado após criação");
  return created[0];
}

export async function listCouriersForStore(ownerId: number) {
  const db = await getDb();
  if (!db) return [];
  const store = await getStoreForOwner(ownerId);
  if (!store) return [];
  return db
    .select({
      id: storeCouriers.id,
      courierUserId: storeCouriers.courierUserId,
      linkStatus: storeCouriers.status,
      profileStatus: courierProfiles.status,
      availability: courierProfiles.availability,
      vehicleType: courierProfiles.vehicleType,
      name: users.name,
      email: users.email,
      phone: courierProfiles.phone,
    })
    .from(storeCouriers)
    .innerJoin(
      courierProfiles,
      eq(courierProfiles.userId, storeCouriers.courierUserId),
    )
    .innerJoin(users, eq(users.id, storeCouriers.courierUserId))
    .where(eq(storeCouriers.storeId, store.id))
    .orderBy(desc(storeCouriers.updatedAt))
    .limit(100);
}

export async function getAdCreditsForStore(storeId: number): Promise<AdCredit> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await db
    .select()
    .from(adCredits)
    .where(eq(adCredits.storeId, storeId))
    .limit(1);
  if (current[0]) return current[0];
  await db.insert(adCredits).values({ storeId });
  const created = await db
    .select()
    .from(adCredits)
    .where(eq(adCredits.storeId, storeId))
    .limit(1);
  if (!created[0]) throw new Error("Ad credits not found after creation");
  return created[0];
}

export async function debitAdCredit(storeId: number, creditCost = 1) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await getAdCreditsForStore(storeId);
  const updated = await db
    .update(adCredits)
    .set({
      balance: sql`${adCredits.balance} - ${creditCost}`,
      lifetimeUsed: sql`${adCredits.lifetimeUsed} + ${creditCost}`,
    })
    .where(
      sql`${adCredits.storeId} = ${storeId} AND ${adCredits.balance} >= ${creditCost}`,
    );
  if (getAffectedRows(updated) !== 1) {
    throw new Error("Você ficou sem créditos de anúncio. Compre um pacote para continuar.");
  }
}

export async function refundAdCredit(storeId: number, creditCost = 1) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(adCredits)
    .set({
      balance: sql`${adCredits.balance} + ${creditCost}`,
      lifetimeUsed: sql`GREATEST(${adCredits.lifetimeUsed} - ${creditCost}, 0)`,
    })
    .where(eq(adCredits.storeId, storeId));
}

export async function grantAdCredits(storeId: number, credits: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await getAdCreditsForStore(storeId);
  await db
    .update(adCredits)
    .set({
      balance: sql`${adCredits.balance} + ${credits}`,
      lifetimeGranted: sql`${adCredits.lifetimeGranted} + ${credits}`,
    })
    .where(eq(adCredits.storeId, storeId));
}

export async function countRecentGeneratedAds(storeId: number, since: Date) {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(generatedAds)
    .where(
      and(eq(generatedAds.storeId, storeId), gte(generatedAds.createdAt, since)),
    );
  return rows[0]?.total ?? 0;
}

export async function saveGeneratedAd(input: InsertGeneratedAd): Promise<GeneratedAd> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db
    .insert(generatedAds)
    .values(input)
    .returning({ id: generatedAds.id });
  const adId = getInsertId(result);
  const rows = await db
    .select()
    .from(generatedAds)
    .where(eq(generatedAds.id, adId))
    .limit(1);
  if (!rows[0]) throw new Error("Anúncio não encontrado após criação");
  return rows[0];
}

export async function holdGeneratedAdForReview(
  storeId: number,
  adId: number,
  note: string,
): Promise<GeneratedAd> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(generatedAds)
    .set({ status: "review", moderationNote: note, updatedAt: new Date() })
    .where(sql`${generatedAds.id} = ${adId} AND ${generatedAds.storeId} = ${storeId}`);
  const updated = await getGeneratedAdForStore(storeId, adId);
  if (!updated) throw new Error("Anúncio não encontrado");
  return updated;
}

export async function recordAiUsage(entry: InsertAiUsage): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(aiUsage).values(entry);
}

const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: 1,
  textModel: DEFAULT_TEXT_MODEL,
  imageModel: DEFAULT_IMAGE_MODEL,
  imageQuality: "medium",
  speechModel: DEFAULT_SPEECH_MODEL,
  creditPrice: "1.00",
  dailyCap: 40,
  updatedAt: new Date(),
};

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const db = await getDb();
  if (!db) return DEFAULT_PLATFORM_SETTINGS;
  const rows = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  return rows[0] ?? DEFAULT_PLATFORM_SETTINGS;
}

export async function updatePlatformSettings(
  input: Partial<Omit<PlatformSettings, "id" | "updatedAt">>,
): Promise<PlatformSettings> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .insert(platformSettings)
    .values({ id: 1, ...input })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { ...input, updatedAt: new Date() },
    });
  return getPlatformSettings();
}

export async function createCreditPurchase(input: {
  storeId: number;
  credits: number;
  amount: string;
  idempotencyKey: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(adCreditPurchases)
    .where(eq(adCreditPurchases.idempotencyKey, input.idempotencyKey))
    .limit(1);
  if (existing[0]) return existing[0];
  const result = await db
    .insert(adCreditPurchases)
    .values({
      storeId: input.storeId,
      credits: input.credits,
      amount: input.amount,
      idempotencyKey: input.idempotencyKey,
      externalReference: "pending",
      status: "pending",
    })
    .returning({ id: adCreditPurchases.id });
  const id = getInsertId(result);
  const reference = `pediu-credits-${id}`;
  await db
    .update(adCreditPurchases)
    .set({ externalReference: reference })
    .where(eq(adCreditPurchases.id, id));
  const rows = await db
    .select()
    .from(adCreditPurchases)
    .where(eq(adCreditPurchases.id, id))
    .limit(1);
  if (!rows[0]) throw new Error("Não foi possível iniciar a compra de créditos.");
  return rows[0];
}

export async function attachCreditPurchaseCharge(
  purchaseId: number,
  charge: { providerTransactionId: string; qrCode?: string; qrCodeBase64?: string },
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(adCreditPurchases)
    .set({
      providerTransactionId: charge.providerTransactionId,
      qrCode: charge.qrCode ?? null,
      qrCodeBase64: charge.qrCodeBase64 ?? null,
    })
    .where(eq(adCreditPurchases.id, purchaseId));
}

export async function getCreditPurchaseByProvider(providerTransactionId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(adCreditPurchases)
    .where(eq(adCreditPurchases.providerTransactionId, providerTransactionId))
    .limit(1);
  return rows[0];
}

export async function applyCreditPurchaseStatus(input: {
  purchaseId: number;
  status: "pending" | "paid" | "failed" | "cancelled";
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(adCreditPurchases)
      .where(eq(adCreditPurchases.id, input.purchaseId))
      .limit(1);
    const purchase = rows[0];
    if (!purchase) throw new Error("Compra de créditos não encontrada");
    if (purchase.status === "paid") return purchase;
    if (input.status !== "paid") {
      await tx
        .update(adCreditPurchases)
        .set({ status: input.status })
        .where(eq(adCreditPurchases.id, purchase.id));
      return { ...purchase, status: input.status };
    }
    await tx
      .insert(adCredits)
      .values({ storeId: purchase.storeId })
      .onConflictDoNothing({ target: adCredits.storeId });
    await tx
      .update(adCredits)
      .set({
        balance: sql`${adCredits.balance} + ${purchase.credits}`,
        lifetimeGranted: sql`${adCredits.lifetimeGranted} + ${purchase.credits}`,
      })
      .where(eq(adCredits.storeId, purchase.storeId));
    await tx
      .update(adCreditPurchases)
      .set({ status: "paid", paidAt: new Date() })
      .where(eq(adCreditPurchases.id, purchase.id));
    return { ...purchase, status: "paid" as const };
  });
}

export async function setUsesCustomerApp(userId: number, enabled: boolean) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(users)
    .set({ usesCustomerApp: enabled ? 1 : 0 })
    .where(eq(users.id, userId));
}

export async function listAdsForReview(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(generatedAds)
    .where(eq(generatedAds.status, "review"))
    .orderBy(desc(generatedAds.updatedAt))
    .limit(limit);
}

export async function listGeneratedAdsForStore(
  storeId: number,
): Promise<GeneratedAd[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(generatedAds)
    .where(eq(generatedAds.storeId, storeId))
    .orderBy(desc(generatedAds.updatedAt), desc(generatedAds.id))
    .limit(100);
}

export async function getGeneratedAdForStore(
  storeId: number,
  adId: number,
): Promise<GeneratedAd | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(generatedAds)
    .where(
      sql`${generatedAds.id} = ${adId} AND ${generatedAds.storeId} = ${storeId}`,
    )
    .limit(1);
  return rows[0];
}

export async function createGeneratedAdWithCredit(
  input: InsertGeneratedAd,
  creditCost = 1,
): Promise<GeneratedAd> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const creditRows = await tx
      .select()
      .from(adCredits)
      .where(eq(adCredits.storeId, input.storeId))
      .limit(1);
    if (!creditRows[0]) {
      await tx.insert(adCredits).values({ storeId: input.storeId });
    }
    const updatedCredit = await tx
      .update(adCredits)
      .set({
        balance: sql`${adCredits.balance} - ${creditCost}`,
        lifetimeUsed: sql`${adCredits.lifetimeUsed} + ${creditCost}`,
      })
      .where(
        sql`${adCredits.storeId} = ${input.storeId} AND ${adCredits.balance} >= ${creditCost}`,
      );
    const affectedRows = getAffectedRows(updatedCredit);
    if (affectedRows !== 1)
      throw new Error("Você ficou sem créditos de criação de anúncio");
    const result = await tx
      .insert(generatedAds)
      .values({ ...input, generationCost: creditCost }).returning({ id: generatedAds.id });
    const adId = getInsertId(result);
    const rows = await tx
      .select()
      .from(generatedAds)
      .where(eq(generatedAds.id, adId))
      .limit(1);
    if (!rows[0]) throw new Error("Anúncio não encontrado após criação");
    return rows[0];
  });
}

export async function publishGeneratedAd(
  storeId: number,
  adId: number,
): Promise<GeneratedAd> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const current = await tx
      .select()
      .from(generatedAds)
      .where(
        sql`${generatedAds.id} = ${adId} AND ${generatedAds.storeId} = ${storeId}`,
      )
      .limit(1);
    if (!current[0]) throw new Error("Anúncio não encontrado");
    if (!current[0].productId)
      throw new Error("O anúncio precisa estar ligado a um produto");
    const product = await tx
      .select({ id: products.id, available: products.available })
      .from(products)
      .where(eq(products.id, current[0].productId))
      .limit(1);
    if (!product[0] || !product[0].available)
      throw new Error("Publique somente anúncios de produtos disponíveis");
    await tx
      .update(generatedAds)
      .set({ status: "archived", updatedAt: new Date() })
      .where(
        sql`${generatedAds.storeId} = ${storeId} AND ${generatedAds.productId} = ${current[0].productId} AND ${generatedAds.status} = 'published'`,
      );
    await tx
      .update(generatedAds)
      .set({
        status: "published",
        publishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        sql`${generatedAds.id} = ${adId} AND ${generatedAds.storeId} = ${storeId}`,
      );
    const updated = await tx
      .select()
      .from(generatedAds)
      .where(eq(generatedAds.id, adId))
      .limit(1);
    if (!updated[0]) throw new Error("Anúncio não encontrado após publicação");
    return updated[0];
  });
}

export async function archiveGeneratedAd(
  storeId: number,
  adId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db
    .update(generatedAds)
    .set({ status: "archived", updatedAt: new Date() })
    .where(
      sql`${generatedAds.id} = ${adId} AND ${generatedAds.storeId} = ${storeId}`,
    );
  const affectedRows = getAffectedRows(result);
  if (affectedRows !== 1) throw new Error("Anúncio não encontrado");
}

export type MarketplaceProduct = Omit<
  Product,
  "inventoryTracked" | "stockQuantity" | "reservedQuantity" | "imageData"
> & {
  imageData: string | null;
  storeName: string;
  deliveryFee: string;
  adId: number | null;
  adHeadline: string | null;
  adDescription: string | null;
  adOfferLabel: string | null;
  adImageKey: string | null;
  adImageData: string | null;
  storeKind: Store["kind"];
  flashEnabled: number;
  flashEtaMaxMinutes: number;
  storeOpen: boolean;
  nextOpenLabel: string | null;
  prepMinutes: number;
  logoData: string | null;
};

export type MarketplaceSearchInput = {
  category?: string;
  query?: string;
  minPrice?: number;
  maxPrice?: number;
  flash?: boolean;
  vertical?: Store["kind"];
  limit?: number;
  cursor?: string;
  offset?: number;
};

async function decorateMarketplace<
  T extends { storeId: number; storeOpen: boolean; nextOpenLabel: string | null },
>(items: T[]): Promise<T[]> {
  const loaded = await loadStoreOps(items.map((item) => item.storeId));
  if (!loaded) return items;
  return items.flatMap((item) => {
    const ops = loaded.get(item.storeId) ?? DEFAULT_STORE_OPS;
    if (ops.approvalStatus !== "approved") return [];
    const pause = storePauseView(ops);
    if (!pause.paused) return [item];
    return [
      {
        ...item,
        storeOpen: false,
        nextOpenLabel: pause.message ?? "Fechada no momento",
      },
    ];
  });
}

export async function searchAvailableProducts(
  input: MarketplaceSearchInput = {},
): Promise<{
  items: MarketplaceProduct[];
  hasMore: boolean;
  nextCursor: string | null;
}> {
  const db = await getDb();
  if (!db) return { items: [], hasMore: false, nextCursor: null };
  const prices = ignoreEmptyPriceBand(input.minPrice, input.maxPrice);
  const filters = [
    sql`(${products.inventoryTracked} = 0 OR ${products.stockQuantity} > ${products.reservedQuantity} OR ${products.available} = 0)`,
  ];
  if (input.category && input.category !== "Tudo")
    filters.push(eq(products.category, input.category));
  if (input.query?.trim()) {
    // Accent-insensitive: "acai" finds "Açaí" (R2-22).
    const pattern = searchLikePattern(input.query);
    // Sound-alike too: "piza" finds "Pizza", "arros" finds "Arroz" (QA R3-37).
    const loose = looseSearchLikePattern(input.query);
    // One letter wrong in a longer word: "tomatr" finds "Tomate" (QA R4-23). Product names only.
    const typos = typoSearchLikePatterns(input.query).map(
      (typo) => sql` OR ${looseFoldedColumn(products.name)} LIKE ${typo}`,
    );
    filters.push(
      sql`(${foldedColumn(products.name)} LIKE ${pattern} OR ${foldedColumn(products.category)} LIKE ${pattern} OR ${foldedColumn(stores.name)} LIKE ${pattern} OR ${looseFoldedColumn(products.name)} LIKE ${loose} OR ${looseFoldedColumn(products.category)} LIKE ${loose} OR ${looseFoldedColumn(stores.name)} LIKE ${loose}${sql.join(typos, sql``)})`,
    );
  }
  if (prices.minPrice !== undefined)
    filters.push(sql`${products.price} >= ${prices.minPrice.toFixed(2)}`);
  if (prices.maxPrice !== undefined)
    filters.push(sql`${products.price} <= ${prices.maxPrice.toFixed(2)}`);
  if (input.flash) filters.push(eq(stores.flashEnabled, 1));
  filters.push(
    sql`${stores.ownerId} not in (select ${users.id} from ${users} where ${users.loginMethod} = 'closed')`,
  );
  filters.push(
    sql`not (${stores.isOpen} = 0 and not exists (
      select 1 from ${accountRoles}
      where ${accountRoles.userId} = ${stores.ownerId}
        and ${accountRoles.role} = 'merchant'
    ))`,
  );
  if (input.vertical) filters.push(eq(stores.kind, input.vertical));
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 50);
  const filterKey = marketplaceFilterKey(input);
  const cursor = input.cursor ? decodeMarketplaceCursor(input.cursor) : null;
  if (cursor && cursor.filterKey !== filterKey)
    throw new Error("Cursor de marketplace incompatível com os filtros");
  if (cursor) {
    const cursorCreatedAt = new Date(cursor.createdAt);
    const cursorFilter =
      cursor.adId === null
        ? and(
            isNull(generatedAds.id),
            or(
              sql`${products.createdAt} < ${cursorCreatedAt.toISOString()}`,
              and(
                eq(products.createdAt, cursorCreatedAt),
                sql`${products.id} < ${cursor.productId}`,
              ),
            ),
          )
        : or(
            isNull(generatedAds.id),
            sql`${generatedAds.id} < ${cursor.adId}`,
            and(
              eq(generatedAds.id, cursor.adId),
              or(
                sql`${products.createdAt} < ${cursorCreatedAt.toISOString()}`,
                and(
                  eq(products.createdAt, cursorCreatedAt),
                  sql`${products.id} < ${cursor.productId}`,
                ),
              ),
            ),
          );
    if (!cursorFilter) throw new Error("Cursor de marketplace inválido");
    filters.push(cursorFilter);
  }

  const result = await db
    .select({
      id: products.id,
      storeId: products.storeId,
      name: products.name,
      category: products.category,
      description: products.description,
      imageData: products.imageData,
      price: products.price,
      saleUnit: products.saleUnit,
      packSize: products.packSize,
      available: products.available,
      createdAt: products.createdAt,
      storeName: stores.name,
      deliveryFee: stores.deliveryFee,
      prepMinutes: stores.prepMinutes,
      logoData: stores.logoData,
      adId: generatedAds.id,
      adHeadline: generatedAds.headline,
      adDescription: generatedAds.description,
      adOfferLabel: generatedAds.offerLabel,
      adImageKey: generatedAds.imageKey,
      adImageData: generatedAds.imageData,
      storeKind: stores.kind,
      flashEnabled: stores.flashEnabled,
      flashEtaMaxMinutes: stores.flashEtaMaxMinutes,
      storeIsOpen: stores.isOpen,
      openingHours: stores.openingHours,
    })
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    .leftJoin(
      generatedAds,
      and(
        eq(generatedAds.productId, products.id),
        eq(generatedAds.status, "published"),
      ),
    )
    .where(and(...filters))
    .orderBy(desc(generatedAds.id), desc(products.createdAt), desc(products.id))
    .limit(limit + 1)
    .offset(cursor ? 0 : Math.max(input.offset ?? 0, 0));

  const items = result.slice(0, limit).map((item) => {
    const availability = resolveStoreAvailability({
      isOpen: item.storeIsOpen,
      openingHours: item.openingHours,
    });
    const { storeIsOpen: _storeIsOpen, openingHours: _openingHours, ...rest } =
      item;
    return {
      ...rest,
      storeOpen: availability.open,
      nextOpenLabel: availability.nextOpenLabel,
    };
  });
  const hidden = await archivedProductIds(db);
  const listed = hidden.size ? items.filter((item) => !hidden.has(item.id)) : items;
  const hasMore = result.length > limit;
  const lastItem = listed.at(-1);
  const visible = await decorateMarketplace(listed);
  return {
    items: visible,
    hasMore,
    nextCursor:
      hasMore && lastItem
        ? encodeMarketplaceCursor({
            filterKey,
            adId: lastItem.adId,
            createdAt: lastItem.createdAt,
            productId: lastItem.id,
          })
        : null,
  };
}

export async function listAvailableProducts(
  category?: string,
): Promise<MarketplaceProduct[]> {
  return (await searchAvailableProducts({ category, limit: 50 })).items;
}

export async function listActiveCoupons(limit = 30, userId?: number): Promise<Coupon[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(coupons)
    .where(
      and(
        eq(coupons.active, 1),
        // Personal coupons (loyalty rewards) are never listed publicly.
        eq(coupons.isPublic, 1),
        isNull(coupons.ownerUserId),
        or(isNull(coupons.expiresAt), gt(coupons.expiresAt, new Date())),
        or(
          isNull(coupons.usageLimit),
          sql`${coupons.usedCount} < ${coupons.usageLimit}`,
        ),
        // For a signed-in customer, hide coupons they have already used up.
        userId == null
          ? undefined
          : or(
              isNull(coupons.perUserLimit),
              sql`(select count(*) from ${couponRedemptions} where ${couponRedemptions.couponId} = ${coupons.id} and ${couponRedemptions.userId} = ${userId}) < ${coupons.perUserLimit}`,
            ),
      ),
    )
    .orderBy(desc(coupons.createdAt))
    .limit(Math.min(Math.max(limit, 1), 50));
}

export async function createProduct(input: InsertProduct): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (input.inventoryTracked) {
    normalizeInventoryQuantity(input.stockQuantity ?? 0);
  }
  const result = await db.insert(products).values(input).returning({ id: products.id });
  return getInsertId(result);
}

export async function listProductsForStore(
  storeId: number,
): Promise<Product[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.storeId, storeId))
    .orderBy(products.createdAt, products.id)
    .limit(200);
  const hidden = await archivedProductIds(db);
  return hidden.size ? rows.filter((row) => !hidden.has(row.id)) : rows;
}

function sqlIdRows(result: unknown) {
  const list = Array.isArray(result)
    ? result
    : result && typeof result === "object" && Array.isArray((result as { rows?: unknown }).rows)
      ? (result as { rows: unknown[] }).rows
      : [];
  return list
    .map((row) => Number((row as { id?: unknown }).id))
    .filter((id) => Number.isInteger(id) && id > 0);
}

async function archivedProductIds(db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  try {
    const rows = await db.execute(sql`SELECT id FROM pediu_products WHERE archived = 1`);
    return new Set(sqlIdRows(rows));
  } catch (error) {
    if (isUndefinedColumn(error) || isMissingRelation(error)) return new Set<number>();
    throw error;
  }
}

async function productIsArchived(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  productId: number,
) {
  try {
    const rows = await db.execute(
      sql`SELECT id FROM pediu_products WHERE id = ${productId} AND archived = 1`,
    );
    return sqlIdRows(rows).length > 0;
  } catch (error) {
    if (isUndefinedColumn(error) || isMissingRelation(error)) return false;
    throw error;
  }
}

export async function isProductArchived(productId: number) {
  const db = await getDb();
  if (!db) return false;
  return productIsArchived(db, productId);
}

export async function archiveStoreProduct(storeId: number, productId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  try {
    const rows = await db.execute(
      sql`UPDATE pediu_products SET archived = 1 WHERE id = ${productId} AND "storeId" = ${storeId} AND archived = 0 RETURNING id`,
    );
    if (!sqlIdRows(rows).length) throw new Error("Produto não encontrado");
  } catch (error) {
    if (error instanceof Error && error.message === "Produto não encontrado") throw error;
    if (isUndefinedColumn(error) || isMissingRelation(error)) {
      throw new Error("Arquivar produto ainda não está disponível. Avise o suporte do Pediu.");
    }
    throw error;
  }
}

export async function updateStoreProduct(
  storeId: number,
  productId: number,
  patch: {
    name: string;
    category: string;
    description?: string | null;
    price: string;
    saleUnit?: Product["saleUnit"];
    packSize?: string | null;
    inventoryTracked: number;
    stockQuantity: number;
    imageData?: string | null;
  },
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updated = await db
    .update(products)
    .set(patch)
    .where(and(eq(products.id, productId), eq(products.storeId, storeId)));
  if (getAffectedRows(updated) !== 1) throw new Error("Produto não encontrado");
}

export async function updateProductAvailability(
  productId: number,
  available: boolean,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(products)
    .set({ available: available ? 1 : 0 })
    .where(eq(products.id, productId));
}

export async function updateProductInventory(input: {
  productId: number;
  inventoryTracked: boolean;
  stockQuantity: number;
}): Promise<Product> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const stockQuantity = normalizeInventoryQuantity(input.stockQuantity);
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(products)
      .where(eq(products.id, input.productId))
      .limit(1)
      .for("update");
    const product = rows[0];
    if (!product) throw new Error("Produto não encontrado");
    if (!input.inventoryTracked && product.reservedQuantity > 0)
      throw new Error("Não é possível desativar estoque com reservas ativas");
    if (input.inventoryTracked && stockQuantity < product.reservedQuantity)
      throw new Error("O estoque não pode ficar abaixo das reservas ativas");
    await tx
      .update(products)
      .set({
        inventoryTracked: input.inventoryTracked ? 1 : 0,
        stockQuantity,
      })
      .where(eq(products.id, input.productId));
    const updated = await tx
      .select()
      .from(products)
      .where(eq(products.id, input.productId))
      .limit(1);
    if (!updated[0]) throw new Error("Produto não encontrado após atualização");
    return updated[0];
  });
}

type InventoryOrderItem = { productId: number; quantity: number };

async function reserveInventory(
  tx: Parameters<
    Parameters<NonNullable<Awaited<ReturnType<typeof getDb>>>["transaction"]>[0]
  >[0],
  items: InventoryOrderItem[],
): Promise<void> {
  const quantities = new Map<number, number>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0)
      throw new Error("Quantidade de item inválida");
    quantities.set(
      item.productId,
      (quantities.get(item.productId) ?? 0) + item.quantity,
    );
  }
  const productIds = [...quantities.keys()].sort((a, b) => a - b);
  const rows = await tx
    .select()
    .from(products)
    .where(inArray(products.id, productIds))
    .for("update");
  const byId = new Map(rows.map((product) => [product.id, product]));
  for (const productId of productIds) {
    const product = byId.get(productId);
    const quantity = quantities.get(productId)!;
    if (!product) throw new Error("Produto não encontrado");
    if (
      product.inventoryTracked &&
      product.stockQuantity - product.reservedQuantity < quantity
    )
      throw new Error(`Estoque insuficiente para o produto ${product.name}`);
  }
  for (const productId of productIds) {
    const product = byId.get(productId)!;
    if (product.inventoryTracked) {
      await tx
        .update(products)
        .set({
          reservedQuantity: sql`${products.reservedQuantity} + ${quantities.get(productId)!}`,
        })
        .where(eq(products.id, productId));
    }
  }
}

async function adjustInventoryForOrder(
  tx: Parameters<
    Parameters<NonNullable<Awaited<ReturnType<typeof getDb>>>["transaction"]>[0]
  >[0],
  orderId: number,
  from: Order["status"],
  to: Order["status"],
): Promise<void> {
  const adjustment = inventoryAdjustmentForStatusChange(from, to);
  if (adjustment === "none") return;
  const items = await tx
    .select({ productId: orderItems.productId, quantity: orderItems.quantity })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  const quantities = new Map<number, number>();
  for (const item of items)
    quantities.set(
      item.productId,
      (quantities.get(item.productId) ?? 0) + item.quantity,
    );
  const productIds = [...quantities.keys()].sort((a, b) => a - b);
  if (productIds.length === 0) return;
  const productsForOrder = await tx
    .select()
    .from(products)
    .where(inArray(products.id, productIds))
    .for("update");
  for (const product of productsForOrder) {
    if (!product.inventoryTracked) continue;
    const quantity = quantities.get(product.id)!;
    if (product.reservedQuantity < quantity)
      throw new Error("Reserva de estoque inconsistente para o pedido");
    await tx
      .update(products)
      .set(
        adjustment === "release"
          ? {
              reservedQuantity: sql`${products.reservedQuantity} - ${quantity}`,
            }
          : {
              stockQuantity: sql`${products.stockQuantity} - ${quantity}`,
              reservedQuantity: sql`${products.reservedQuantity} - ${quantity}`,
            },
      )
      .where(eq(products.id, product.id));
  }
}

export async function getProductById(productId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  return result[0];
}

export async function getProductForStore(productId: number, storeId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(products)
    .where(
      sql`${products.id} = ${productId} AND ${products.storeId} = ${storeId}`,
    )
    .limit(1);
  return result[0];
}

export async function getAvailableProductForStore(
  productId: number,
  storeId: number,
  options?: { allowOutOfStock?: boolean },
) {
  const db = await getDb();
  if (!db) return undefined;
  const stockPredicate = options?.allowOutOfStock
    ? sql`1 = 1`
    : sql`(${products.inventoryTracked} = 0 OR ${products.stockQuantity} > ${products.reservedQuantity})`;
  const result = await db
    .select()
    .from(products)
    .where(
      sql`${products.id} = ${productId} AND ${products.storeId} = ${storeId} AND ${products.available} = 1 AND ${stockPredicate}`,
    )
    .limit(1);
  const product = result[0];
  if (!product || (await productIsArchived(db, product.id))) return undefined;
  return product;
}

export async function getOrderForCustomer(orderId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(orders)
    .where(sql`${orders.id} = ${orderId} AND ${orders.customerId} = ${userId}`)
    .limit(1);
  return result[0];
}

export async function getOrderByIdempotencyKey(
  userId: number,
  idempotencyKey: string,
) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(orders)
    .where(
      sql`${orders.customerId} = ${userId} AND ${orders.idempotencyKey} = ${idempotencyKey}`,
    )
    .limit(1);
  return result[0];
}

export async function getOrderForUser(orderId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(orders)
    .where(
      sql`${orders.id} = ${orderId} AND (${orders.customerId} = ${userId} OR ${orders.storeId} IN (SELECT id FROM pediu_stores WHERE "ownerId" = ${userId}) OR ${orders.id} IN (SELECT "orderId" FROM pediu_delivery_assignments WHERE "courierId" = ${userId}))`,
    )
    .limit(1);
  return result[0];
}

export async function getOrderItems(orderId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
}

/**
 * The orders a store sees. A PIX order reaches the store only once a PIX for it
 * is paid: one still waiting, or one that expired or failed without payment,
 * never existed for the store (same rule as orderVisibleToStore).
 */
export function storeVisibleOrdersWhere(storeId: number): SQL | undefined {
  const pixFor = (paid: boolean) =>
    sql`select 1 from ${payments} where ${payments.orderId} = ${orders.id} and ${payments.method} = 'pix'${
      paid ? sql` and ${payments.status} = 'paid'` : sql``
    }`;
  return and(
    eq(orders.storeId, storeId),
    or(sql`not exists (${pixFor(false)})`, sql`exists (${pixFor(true)})`),
  );
}

export async function listOrdersForStore(
  storeId: number,
  limit = 50,
  offset = 0,
): Promise<Order[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(orders)
    .where(storeVisibleOrdersWhere(storeId))
    .orderBy(desc(orders.updatedAt), desc(orders.id))
    .limit(Math.min(limit, 100))
    .offset(Math.max(offset, 0));
}

export async function getCustomerCredit(
  storeId: number,
  customerId: number,
): Promise<Customer | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(customers)
    .where(
      sql`${customers.id} = ${customerId} AND ${customers.storeId} = ${storeId}`,
    )
    .limit(1);
  return result[0];
}

export async function getCustomerCreditByUser(
  storeId: number,
  userId: number,
): Promise<Customer | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(customers)
    .where(
      sql`${customers.userId} = ${userId} AND ${customers.storeId} = ${storeId}`,
    )
    .limit(1);
  return result[0];
}

export async function updateStoreOpen(
  storeId: number,
  isOpen: boolean,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(stores)
    .set({ isOpen: isOpen ? 1 : 0 })
    .where(eq(stores.id, storeId));
}

export async function setCustomerCreditLimit(
  storeId: number,
  customerId: number,
  creditLimit: string,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(customers)
    .set({ creditLimit })
    .where(
      sql`${customers.id} = ${customerId} AND ${customers.storeId} = ${storeId}`,
    );
}

export async function blockCustomer(
  storeId: number,
  customerId: number,
  blocked: boolean,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(customers)
    .set({ status: blocked ? "blocked" : "active" })
    .where(
      sql`${customers.id} = ${customerId} AND ${customers.storeId} = ${storeId}`,
    );
}

export async function createOrder(
  input: InsertOrder,
  items: Array<{
    productId: number;
    quantity: number;
    unitPrice: string;
    note?: string;
  }>,
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    await reserveInventory(tx, items);
    const result = await tx.insert(orders).values(input).returning({ id: orders.id });
    const orderId = getInsertId(result);
    if (items.length > 0)
      await tx
        .insert(orderItems)
        .values(items.map((item) => ({ ...item, orderId })));
    await tx.insert(deliveryEvents).values({ orderId, eventType: "Pendente" });
    return orderId;
  });
}

export async function createOrderWithPayment(
  input: InsertOrder,
  items: Array<{
    productId: number;
    quantity: number;
    unitPrice: string;
    note?: string;
  }>,
  paymentMethod: OrderPaymentMethod,
): Promise<{ orderId: number; paymentId: number }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (items.length === 0) throw new Error("Pedido sem itens");

  return db.transaction(async (tx) => {
    await reserveInventory(tx, items);
    const orderResult = await tx.insert(orders).values(input).returning({ id: orders.id });
    const orderId = getInsertId(orderResult);
    if (input.couponCode)
      await redeemCouponInTx(tx, input.couponCode, input.customerId, orderId);
    const itemRows = items.map((item) => ({ ...item, orderId }));
    await tx.insert(orderItems).values(itemRows);
    const paymentResult = await tx
      .insert(payments)
      .values({ orderId, method: paymentMethod, status: "pending" }).returning({ id: payments.id });
    const paymentId = getInsertId(paymentResult);
    await tx.insert(deliveryEvents).values({ orderId, eventType: "Pendente" });
    return { orderId, paymentId };
  });
}

export async function createOrderWithFiado(
  input: InsertOrder,
  items: Array<{
    productId: number;
    quantity: number;
    unitPrice: string;
    note?: string;
  }>,
  creditCustomerId: number,
  storeId: number,
): Promise<{ orderId: number; created: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (items.length === 0) throw new Error("Pedido sem itens");
  const requested = Number(input.total);
  if (!Number.isFinite(requested) || requested <= 0)
    throw new Error("Valor de fiado inválido");

  return db.transaction(async (tx) => {
    const customerRows = await tx
      .select()
      .from(customers)
      .where(
        sql`${customers.id} = ${creditCustomerId} AND ${customers.storeId} = ${storeId}`,
      )
      .limit(1)
      .for("update");
    const customer = customerRows[0];
    if (!customer) throw new Error("Cliente não cadastrado para esta loja");
    if (customer.status !== "active") throw new Error("Cliente bloqueado");
    if (!customer.acceptedAt)
      throw new Error("Aceite o fiado desta loja no app antes de comprar fiado");

    const existingOrders = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(
        sql`${orders.customerId} = ${input.customerId} AND ${orders.storeId} = ${storeId} AND ${orders.idempotencyKey} = ${input.idempotencyKey}`,
      )
      .limit(1);
    if (existingOrders[0])
      return { orderId: existingOrders[0].id, created: false };

    await assertFiadoNotOverdueInTx(tx, customer);
    const limit = Number(customer.creditLimit);
    const balance = Number(customer.balance);
    if (
      !Number.isFinite(limit) ||
      !Number.isFinite(balance) ||
      balance + requested > limit
    ) {
      throw new Error("Limite de fiado insuficiente");
    }

    await reserveInventory(tx, items);
    const result = await tx.insert(orders).values(input).returning({ id: orders.id });
    const orderId = getInsertId(result);
    if (input.couponCode)
      await redeemCouponInTx(tx, input.couponCode, input.customerId, orderId);
    await tx
      .insert(orderItems)
      .values(items.map((item) => ({ ...item, orderId })));

    const newBalance = (balance + requested).toFixed(2);
    await tx
      .update(customers)
      .set({ balance: newBalance })
      .where(
        sql`${customers.id} = ${creditCustomerId} AND ${customers.storeId} = ${storeId}`,
      );
    await tx.insert(ledgerEntries).values({
      storeId,
      customerId: creditCustomerId,
      orderId,
      type: "credit",
      amount: input.total,
      balanceAfter: newBalance,
      note: "Compra via Pediu",
    });
    await tx
      .insert(payments)
      .values({ orderId, method: "fiado", status: "paid" });
    await tx.insert(deliveryEvents).values({ orderId, eventType: "Pendente" });
    return { orderId, created: true };
  });
}

export async function listOrdersForCustomer(
  customerId: number,
  limit = 50,
  offset = 0,
) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: orders.id,
      customerId: orders.customerId,
      storeId: orders.storeId,
      storeName: stores.name,
      status: orders.status,
      total: orders.total,
      cancelReason: orders.cancelReason,
      deliveryCode: orders.deliveryCode,
      changeFor: orders.changeFor,
      deliveryAddress: orders.deliveryAddress,
      fulfillmentMode: orders.fulfillmentMode,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
      // "Pendente" alone does not say the store is waiting for the PIX.
      pixPending: sql<boolean>`exists (select 1 from ${payments} where ${payments.orderId} = ${orders.id} and ${payments.method} = 'pix' and ${payments.status} = 'pending')`,
      // Stars the customer gave (the store's review first): an order already
      // rated says "Avaliado" instead of offering "Avaliar pedido" (QA R3-63).
      reviewRating: sql<number | null>`(select ${orderReviews.rating} from ${orderReviews} where ${orderReviews.orderId} = ${orders.id} and ${orderReviews.userId} = ${orders.customerId} order by (${orderReviews.target} = 'store') desc, ${orderReviews.id} desc limit 1)`,
    })
    .from(orders)
    .innerJoin(stores, eq(stores.id, orders.storeId))
    .where(eq(orders.customerId, customerId))
    // Newest order first, by when it was placed: a status change must not move
    // a card under the customer's finger (QA R2-35).
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(Math.min(limit, 100))
    .offset(Math.max(offset, 0));
}

export async function transitionOrderStatus(
  orderId: number,
  status: Order["status"],
  expectedStatus: Order["status"],
  /** Saved with a cancellation: the sentence the customer reads (see shared/order-cancel). */
  cancelReason?: string,
): Promise<{ changed: boolean; status: Order["status"] }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const result = await tx
      .update(orders)
      .set({
        status,
        updatedAt: new Date(),
        ...(status === "Cancelado" && cancelReason ? { cancelReason: cancelReason.slice(0, 255) } : {}),
      })
      .where(
        sql`${orders.id} = ${orderId} AND ${orders.status} = ${expectedStatus}`,
      );
    if (getAffectedRows(result) === 1) {
      await adjustInventoryForOrder(tx, orderId, expectedStatus, status);
      if (status === "Cancelado") {
        await releaseCouponInTx(tx, orderId);
        await reverseFiadoForOrderInTx(tx, orderId);
      }
      await tx.insert(deliveryEvents).values({ orderId, eventType: status });
      return { changed: true, status };
    }
    const current = await tx
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    return {
      changed: false,
      status: current[0]?.status ?? status,
    };
  });
}

export async function expireStaleInventoryReservations(
  input: {
    now?: Date;
    ttlMs?: number;
    limit?: number;
  } = {},
): Promise<number[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = input.now ?? new Date();
  const ttlMs = input.ttlMs ?? DEFAULT_INVENTORY_RESERVATION_TTL_MS;
  const limit = Math.min(Math.max(input.limit ?? 100, 1), 500);

  const outcome = await db.transaction(async (tx) => {
    const pendingRows = await tx
      .select({
        id: orders.id,
        customerId: orders.customerId,
        storeId: orders.storeId,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        paymentMethod: payments.method,
        paymentStatus: payments.status,
      })
      .from(orders)
      .leftJoin(payments, eq(payments.orderId, orders.id))
      .where(eq(orders.status, "Pendente"))
      .orderBy(orders.createdAt, orders.id)
      .limit(limit);
    const staleOrders = pendingRows
      .map((row) => ({
        ...row,
        decision: classifyPendingOrder({
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          paymentMethod: row.paymentMethod,
          paymentStatus: row.paymentStatus,
          now,
          acceptTtlMs: ttlMs,
          pixTtlMs: PIX_TTL_MS,
        }),
      }))
      .filter((row) => row.decision !== "keep");
    const expiredOrderIds: number[] = [];
    const notices: Array<{
      orderId: number;
      customerId: number;
      /** Null when the store never saw the order (a PIX that was not paid). */
      ownerId: number | null;
      reason: string;
    }> = [];

    for (const staleOrder of staleOrders) {
      const reason =
        staleOrder.decision === "pix_expired"
          ? PIX_NOT_PAID_REASON
          : STORE_NEVER_ACCEPTED_REASON;
      const result = await tx
        .update(orders)
        .set({
          status: "Cancelado",
          cancelReason: reason,
          updatedAt: now,
        })
        .where(
          and(eq(orders.id, staleOrder.id), eq(orders.status, "Pendente")),
        );
      if (getAffectedRows(result) !== 1) continue;

      await adjustInventoryForOrder(tx, staleOrder.id, "Pendente", "Cancelado");
      await releaseCouponInTx(tx, staleOrder.id);
      await reverseFiadoForOrderInTx(tx, staleOrder.id);
      await tx
        .update(payments)
        .set({ status: "cancelled" })
        .where(
          and(
            eq(payments.orderId, staleOrder.id),
            eq(payments.status, "pending"),
          ),
        );
      await tx.insert(deliveryEvents).values({
        orderId: staleOrder.id,
        eventType: "Cancelado",
      });
      expiredOrderIds.push(staleOrder.id);
      const owner = (
        await tx
          .select({ ownerId: stores.ownerId })
          .from(stores)
          .where(eq(stores.id, staleOrder.storeId))
          .limit(1)
      )[0];
      if (owner) {
        notices.push({
          orderId: staleOrder.id,
          customerId: staleOrder.customerId,
          ownerId: staleOrder.decision === "pix_expired" ? null : owner.ownerId,
          reason,
        });
      }
    }

    return { expiredOrderIds, notices };
  });

  try {
    const { sendPushToUser } = await import("./push");
    for (const notice of outcome.notices) {
      await sendPushToUser(
        notice.customerId,
        "Pedido cancelado",
        notice.reason,
        { type: "order", orderId: notice.orderId },
      );
      if (notice.ownerId === null) continue;
      await sendPushToUser(
        notice.ownerId,
        "Pedido cancelado",
        `O pedido #${notice.orderId} foi cancelado porque a loja não aceitou a tempo.`,
        { type: "order", orderId: notice.orderId, actionPath: "/seller/orders" },
      );
    }
  } catch (error) {
    console.warn("[Orders] Failed to notify about an expired order:", error);
  }

  return outcome.expiredOrderIds;
}

export async function createDeliveryEvent(
  input: InsertDeliveryEvent,
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(deliveryEvents).values(input).returning({ id: deliveryEvents.id });
  return getInsertId(result);
}

export async function getDeliveryAssignmentByOrder(
  orderId: number,
): Promise<DeliveryAssignment | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.orderId, orderId))
    .limit(1);
  return result[0];
}

export async function getLatestDeliveryLocation(
  orderId: number,
): Promise<DeliveryLocation | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(deliveryLocations)
    .where(eq(deliveryLocations.orderId, orderId))
    .orderBy(desc(deliveryLocations.capturedAt), desc(deliveryLocations.id))
    .limit(1);
  return result[0];
}

export async function upsertDeliveryAssignment(
  input: InsertDeliveryAssignment,
): Promise<DeliveryAssignment> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await getDeliveryAssignmentByOrder(input.orderId);
  if (current) {
    const assignmentFields = { ...input };
    delete assignmentFields.id;
    await db
      .update(deliveryAssignments)
      .set({ ...assignmentFields, updatedAt: new Date() })
      .where(eq(deliveryAssignments.id, current.id));
    const updated = await getDeliveryAssignmentByOrder(input.orderId);
    if (!updated)
      throw new Error("Atribuição de entrega não encontrada após atualização");
    return updated;
  }
  const result = await db.insert(deliveryAssignments).values(input).returning({ id: deliveryAssignments.id });
  const id = getInsertId(result);
  const created = await db
    .select()
    .from(deliveryAssignments)
    .where(eq(deliveryAssignments.id, id))
    .limit(1);
  if (!created[0])
    throw new Error("Atribuição de entrega não encontrada após criação");
  return created[0];
}

export async function recordDeliveryLocation(
  input: InsertDeliveryLocation,
): Promise<{
  location: DeliveryLocation;
  assignment: DeliveryAssignment;
  created: boolean;
  dispatched: boolean;
}> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const capturedAt = input.capturedAt ?? input.createdAt ?? new Date();
    if (!isTrackingCapturedAtAcceptable(capturedAt)) {
      throw new Error("A posição está fora da janela segura de reconexão");
    }

    const existing = await tx
      .select()
      .from(deliveryLocations)
      .where(eq(deliveryLocations.idempotencyKey, input.idempotencyKey))
      .limit(1);
    if (existing[0]) {
      const assignments = await tx
        .select()
        .from(deliveryAssignments)
        .where(eq(deliveryAssignments.orderId, input.orderId))
        .limit(1);
      if (!assignments[0])
        throw new Error("Atribuição de entrega não encontrada");
      return {
        location: existing[0],
        assignment: assignments[0],
        created: false,
        dispatched: false,
      };
    }

    let location: DeliveryLocation;
    try {
      const result = await tx.insert(deliveryLocations).values(input).returning({ id: deliveryLocations.id });
      const id = getInsertId(result);
      const created = await tx
        .select()
        .from(deliveryLocations)
        .where(eq(deliveryLocations.id, id))
        .limit(1);
      if (!created[0]) throw new Error("Posição não encontrada após criação");
      location = created[0];
    } catch (error) {
      const concurrent = await tx
        .select()
        .from(deliveryLocations)
        .where(eq(deliveryLocations.idempotencyKey, input.idempotencyKey))
        .limit(1);
      if (!concurrent[0]) throw error;
      const assignments = await tx
        .select()
        .from(deliveryAssignments)
        .where(eq(deliveryAssignments.orderId, input.orderId))
        .limit(1);
      if (!assignments[0])
        throw new Error("Atribuição de entrega não encontrada");
      return {
        location: concurrent[0],
        assignment: assignments[0],
        created: false,
        dispatched: false,
      };
    }

    const currentAssignments = await tx
      .select()
      .from(deliveryAssignments)
      .where(eq(deliveryAssignments.id, input.assignmentId))
      .limit(1);
    const currentAssignment = currentAssignments[0];
    if (!currentAssignment) {
      throw new Error("Atribuição de entrega não encontrada");
    }
    const shouldUpdateCurrent =
      !currentAssignment.lastLocationAt ||
      capturedAt.getTime() >= currentAssignment.lastLocationAt.getTime();
    if (shouldUpdateCurrent) {
      await tx
        .update(deliveryAssignments)
        .set({
          currentLatitude: input.latitude,
          currentLongitude: input.longitude,
          etaMinutes: input.etaMinutes,
          lastLocationAt: capturedAt,
          status: "in_transit",
          updatedAt: new Date(),
        })
        .where(eq(deliveryAssignments.id, input.assignmentId));
    }
    const orderUpdate = await tx
      .update(orders)
      .set({ status: "A caminho", updatedAt: new Date() })
      .where(
        sql`${orders.id} = ${input.orderId} AND ${orders.status} = 'Pronto'`,
      );
    const dispatched = getAffectedRows(orderUpdate) === 1;
    if (dispatched) {
      await tx.insert(deliveryEvents).values({
        orderId: input.orderId,
        eventType: "A caminho",
        latitude: input.latitude,
        longitude: input.longitude,
      });
    }
    const assignments = await tx
      .select()
      .from(deliveryAssignments)
      .where(eq(deliveryAssignments.orderId, input.orderId))
      .limit(1);
    if (!assignments[0])
      throw new Error("Atribuição de entrega não encontrada após atualização");
    return { location, assignment: assignments[0], created: true, dispatched };
  });
}

export async function updateDeliveryAssignmentStatus(
  orderId: number,
  status: DeliveryAssignment["status"],
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(deliveryAssignments)
    .set({ status, updatedAt: new Date() })
    .where(eq(deliveryAssignments.orderId, orderId));
}

export async function completeDelivery(
  orderId: number,
  extra: { photo?: string; cashReceived?: boolean } = {},
): Promise<{ changed: boolean; status: Order["status"] }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const outcome = await db.transaction(async (tx) => {
    const result = await tx
      .update(orders)
      .set({ status: "Entregue", updatedAt: new Date() })
      .where(sql`${orders.id} = ${orderId} AND ${orders.status} = 'A caminho'`);
    const changed = getAffectedRows(result) === 1;
    if (changed) {
      await adjustInventoryForOrder(tx, orderId, "A caminho", "Entregue");
      await tx
        .update(deliveryAssignments)
        .set({ status: "delivered", updatedAt: new Date() })
        .where(eq(deliveryAssignments.orderId, orderId));
      await tx
        .insert(deliveryEvents)
        .values({ orderId, eventType: "Entregue" });
      const delivered = (
        await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1)
      )[0];
      const assignment = (
        await tx
          .select()
          .from(deliveryAssignments)
          .where(eq(deliveryAssignments.orderId, orderId))
          .limit(1)
      )[0];
      if (extra.photo && delivered) {
        await tx
          .update(orders)
          .set({ deliveryPhoto: extra.photo })
          .where(eq(orders.id, orderId));
      }
      const payment = (
        await tx
          .select()
          .from(payments)
          .where(eq(payments.orderId, orderId))
          .limit(1)
      )[0];
      if (
        (payment?.method === "cash" ||
          payment?.method === "card_credit" ||
          payment?.method === "card_debit") &&
        extra.cashReceived
      ) {
        await tx
          .update(payments)
          .set({ status: "paid" })
          .where(eq(payments.id, payment.id));
      }
      if (delivered) {
        const existingSale = (
          await tx
            .select({ id: sales.id })
            .from(sales)
            .where(eq(sales.orderId, orderId))
            .limit(1)
        )[0];
        if (!existingSale) {
          await tx.insert(sales).values({
            storeId: delivered.storeId,
            customerId: delivered.customerId,
            orderId,
            total: delivered.total,
            paymentMethod:
              payment?.method === "cash" ||
              payment?.method === "fiado" ||
              payment?.method === "card" ||
              payment?.method === "card_credit" ||
              payment?.method === "card_debit" ||
              payment?.method === "pix"
                ? payment.method
                : "pix",
            note: "Pedido entregue pelo aplicativo",
          });
        }
        if (payment?.method === "fiado") {
          await recordFiadoCommissionInTx(tx, delivered, payment.id);
        }
        if (assignment) {
          const existingEarning = (
            await tx
              .select({ id: courierEarnings.id })
              .from(courierEarnings)
              .where(eq(courierEarnings.orderId, orderId))
              .limit(1)
          )[0];
          if (!existingEarning) {
            await tx.insert(courierEarnings).values({
              courierUserId: assignment.courierId,
              orderId,
              amount: courierEarning(
                delivered.deliveryFeeSnapshot,
                delivered.tipAmount,
              ).toFixed(2),
            });
          }
        }
      }
      return { changed: true, status: "Entregue" as const };
    }
    const current = await tx
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (current[0]?.status === "Entregue")
      return { changed: false, status: "Entregue" as const };
    throw new Error("A entrega não está pronta para ser encerrada");
  });
  if (outcome.changed) {
    try {
      await creditLoyaltyForDeliveredOrder(orderId);
    } catch (error) {
      console.warn(
        "[Loyalty] Failed to credit points for delivered order:",
        error,
      );
    }
    try {
      await settleTipForDeliveredOrder(orderId);
    } catch (error) {
      console.warn("[Tips] Failed to settle tip for delivered order:", error);
    }
  }
  return outcome;
}

async function listNearbyCouriers(
  tx: DatabaseTransaction,
  orderId: number,
  storeId: number,
) {
  const store = (
    await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1)
  )[0];
  const order = (
    await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1)
  )[0];
  if (!store?.latitude || !store.longitude || !order) return [];
  const storePoint = {
    latitude: Number(store.latitude),
    longitude: Number(store.longitude),
  };
  const drop =
    order.destinationLatitude && order.destinationLongitude
      ? {
          latitude: Number(order.destinationLatitude),
          longitude: Number(order.destinationLongitude),
        }
      : null;
  const profiles = await tx
    .select({
      userId: courierProfiles.userId,
      lastLatitude: courierProfiles.lastLatitude,
      lastLongitude: courierProfiles.lastLongitude,
    })
    .from(courierProfiles)
    .where(
      and(
        eq(courierProfiles.status, "approved"),
        eq(courierProfiles.availability, "available"),
        courierMayDeliverSql(),
      ),
    );
  const offered = await tx
    .select({
      courierUserId: deliveryOffers.courierUserId,
      status: deliveryOffers.status,
      expiresAt: deliveryOffers.expiresAt,
    })
    .from(deliveryOffers)
    .where(eq(deliveryOffers.orderId, orderId));
  const now = new Date();
  const seen = new Set(
    offered
      .filter((row) =>
        offerStillBlocksCourier(row.status, row.expiresAt, now),
      )
      .map((row) => row.courierUserId),
  );
  const payout = courierEarning(order.deliveryFeeSnapshot, order.tipAmount).toFixed(2);
  const dropoff = drop ? haversineKm(storePoint, drop) : null;
  return profiles
    .flatMap((profile) => {
      if (seen.has(profile.userId) || !profile.lastLatitude || !profile.lastLongitude)
        return [];
      const pickup = haversineKm(
        {
          latitude: Number(profile.lastLatitude),
          longitude: Number(profile.lastLongitude),
        },
        storePoint,
      );
      if (pickup > NEARBY_COURIER_RADIUS_KM) return [];
      return [
        {
          courierUserId: profile.userId,
          payoutAmount: payout,
          pickupDistanceKm: pickup.toFixed(2),
          dropoffDistanceKm: dropoff == null ? undefined : dropoff.toFixed(2),
          pickupKm: pickup,
        },
      ];
    })
    .sort((a, b) => a.pickupKm - b.pickupKm);
}

async function upsertCourierOffer(
  tx: DatabaseTransaction,
  input: {
    orderId: number;
    storeId: number;
    courierUserId: number;
    idempotencyKey: string;
    expiresAt: Date;
    now: Date;
    payoutAmount?: string | null;
    pickupDistanceKm?: string | null;
    dropoffDistanceKm?: string | null;
    message: string;
  },
): Promise<"live" | "accepted" | "revived" | "created"> {
  const existing = (
    await tx
      .select()
      .from(deliveryOffers)
      .where(eq(deliveryOffers.idempotencyKey, input.idempotencyKey))
      .limit(1)
  )[0];
  const others = await tx
    .select({
      id: deliveryOffers.id,
      status: deliveryOffers.status,
      expiresAt: deliveryOffers.expiresAt,
    })
    .from(deliveryOffers)
    .where(
      and(
        eq(deliveryOffers.orderId, input.orderId),
        eq(deliveryOffers.courierUserId, input.courierUserId),
      ),
    );
  const blocking = others.filter(
    (row) =>
      row.id !== existing?.id &&
      offerStillBlocksCourier(row.status, row.expiresAt, input.now),
  );
  if (blocking.some((row) => row.status === "accepted")) return "accepted";
  if (existing?.status === "accepted") return "accepted";
  if (blocking.length > 0) return "live";
  if (
    existing &&
    offerStillBlocksCourier(existing.status, existing.expiresAt, input.now)
  ) {
    return "live";
  }
  if (existing) {
    await tx
      .update(deliveryOffers)
      .set({
        status: "pending",
        expiresAt: input.expiresAt,
        respondedAt: null,
        payoutAmount: input.payoutAmount ?? existing.payoutAmount,
        pickupDistanceKm: input.pickupDistanceKm ?? existing.pickupDistanceKm,
        dropoffDistanceKm: input.dropoffDistanceKm ?? existing.dropoffDistanceKm,
        message: input.message,
      })
      .where(eq(deliveryOffers.id, existing.id));
    return "revived";
  }
  await tx.insert(deliveryOffers).values({
    orderId: input.orderId,
    storeId: input.storeId,
    courierUserId: input.courierUserId,
    payoutAmount: input.payoutAmount,
    pickupDistanceKm: input.pickupDistanceKm,
    dropoffDistanceKm: input.dropoffDistanceKm,
    message: input.message,
    idempotencyKey: input.idempotencyKey,
    expiresAt: input.expiresAt,
    status: "pending",
  });
  return "created";
}

async function reofferDeliveryWithinTransaction(
  tx: DatabaseTransaction,
  input: {
    orderId: number;
    storeId: number;
    now: Date;
    ttlMs: number;
    excludeCourierUserId?: number;
  },
): Promise<DeliveryOffer | undefined> {
  const order = (
    await tx
      .select({ id: orders.id, status: orders.status })
      .from(orders)
      .where(
        and(eq(orders.id, input.orderId), eq(orders.storeId, input.storeId)),
      )
      .for("update")
      .limit(1)
  )[0];
  if (!order || order.status !== "Pronto") return undefined;

  const assignment = (
    await tx
      .select({ id: deliveryAssignments.id })
      .from(deliveryAssignments)
      .where(eq(deliveryAssignments.orderId, input.orderId))
      .for("update")
      .limit(1)
  )[0];
  if (assignment) return undefined;

  const pendingOffer = (
    await tx
      .select({ id: deliveryOffers.id })
      .from(deliveryOffers)
      .where(
        and(
          eq(deliveryOffers.orderId, input.orderId),
          eq(deliveryOffers.status, "pending"),
          gt(deliveryOffers.expiresAt, input.now),
        ),
      )
      .limit(1)
  )[0];
  if (pendingOffer) return undefined;

  const candidate = (
    await tx
      .select({
        courierUserId: storeCouriers.courierUserId,
        courierName: users.name,
        courierPhone: courierProfiles.phone,
      })
      .from(storeCouriers)
      .innerJoin(
        courierProfiles,
        eq(courierProfiles.userId, storeCouriers.courierUserId),
      )
      .innerJoin(users, eq(users.id, storeCouriers.courierUserId))
      .where(
        and(
          eq(storeCouriers.storeId, input.storeId),
          eq(storeCouriers.status, "active"),
          eq(courierProfiles.status, "approved"),
          eq(courierProfiles.availability, "available"),
          courierMayDeliverSql(),
          input.excludeCourierUserId
            ? sql`${storeCouriers.courierUserId} <> ${input.excludeCourierUserId}`
            : sql`1 = 1`,
          // Any earlier offer moves the chain to the next courier. A new
          // nearby broadcast can still revive an expired offer afterwards.
          notExists(
            tx
              .select({ id: deliveryOffers.id })
              .from(deliveryOffers)
              .where(
                and(
                  eq(deliveryOffers.orderId, input.orderId),
                  eq(
                    deliveryOffers.courierUserId,
                    storeCouriers.courierUserId,
                  ),
                ),
              ),
          ),
        ),
      )
      .orderBy(storeCouriers.updatedAt, storeCouriers.courierUserId)
      .for("update")
      .limit(1)
  )[0];
  const nearbyMatches = candidate
    ? []
    : await listNearbyCouriers(tx, input.orderId, input.storeId);
  const nearby = nearbyMatches.find(
    (match) => match.courierUserId !== input.excludeCourierUserId,
  );
  const courierUserId = candidate?.courierUserId ?? nearby?.courierUserId;
  if (!courierUserId || courierUserId === input.excludeCourierUserId) return undefined;

  const idempotencyKey = dispatchReofferKey(input.orderId, courierUserId);
  const expiresAt = dispatchOfferExpiresAt(input.now, input.ttlMs);
  const outcome = await upsertCourierOffer(tx, {
    orderId: input.orderId,
    storeId: input.storeId,
    courierUserId,
    idempotencyKey,
    expiresAt,
    now: input.now,
    payoutAmount: nearby?.payoutAmount,
    pickupDistanceKm: nearby?.pickupDistanceKm,
    dropoffDistanceKm: nearby?.dropoffDistanceKm,
    message: "Nova oferta de entrega disponível",
  });
  if (outcome === "accepted") return undefined;
  const created = (
    await tx
      .select()
      .from(deliveryOffers)
      .where(eq(deliveryOffers.idempotencyKey, idempotencyKey))
      .limit(1)
  )[0];
  return created;
}

export async function createDeliveryOffer(input: {
  ownerId: number;
  orderId: number;
  courierUserId: number;
  etaMinutes?: number;
  message?: string;
  idempotencyKey: string;
  expiresAt: Date;
}): Promise<DeliveryOffer> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const store = (
      await tx
        .select()
        .from(stores)
        .where(eq(stores.ownerId, input.ownerId))
        .limit(1)
    )[0];
    if (!store) throw new Error("Loja não encontrada");
    const order = (
      await tx
        .select()
        .from(orders)
        .where(
          sql`${orders.id} = ${input.orderId} AND ${orders.storeId} = ${store.id}`,
        )
        .limit(1)
    )[0];
    if (!order || order.status !== "Pronto")
      throw new Error("O pedido precisa estar pronto para receber uma oferta");
    const profile = (
      await tx
        .select()
        .from(courierProfiles)
        .where(
          and(
            eq(courierProfiles.userId, input.courierUserId),
            eq(courierProfiles.status, "approved"),
            courierMayDeliverSql(),
          ),
        )
        .limit(1)
    )[0];
    if (!profile || profile.availability !== "available")
      throw new Error("Entregador indisponível ou não aprovado");
    const link = (
      await tx
        .select()
        .from(storeCouriers)
        .where(
          sql`${storeCouriers.storeId} = ${store.id} AND ${storeCouriers.courierUserId} = ${input.courierUserId} AND ${storeCouriers.status} = 'active'`,
        )
        .limit(1)
    )[0];
    if (!link) throw new Error("Entregador não vinculado a esta loja");
    const existing = (
      await tx
        .select()
        .from(deliveryOffers)
        .where(eq(deliveryOffers.idempotencyKey, input.idempotencyKey))
        .limit(1)
    )[0];
    if (existing) return existing;
    const assignment = (
      await tx
        .select({ id: deliveryAssignments.id })
        .from(deliveryAssignments)
        .where(eq(deliveryAssignments.orderId, input.orderId))
        .limit(1)
    )[0];
    if (assignment)
      throw new Error("O pedido já possui uma atribuição de entrega");
    const storePoint =
      store.latitude != null && store.longitude != null
        ? { latitude: Number(store.latitude), longitude: Number(store.longitude) }
        : null;
    const courierPoint =
      profile.lastLatitude != null && profile.lastLongitude != null
        ? {
            latitude: Number(profile.lastLatitude),
            longitude: Number(profile.lastLongitude),
          }
        : null;
    const destinationPoint =
      order.destinationLatitude != null && order.destinationLongitude != null
        ? {
            latitude: Number(order.destinationLatitude),
            longitude: Number(order.destinationLongitude),
          }
        : null;
    const result = await tx.insert(deliveryOffers).values({
      orderId: input.orderId,
      storeId: store.id,
      courierUserId: input.courierUserId,
      etaMinutes: input.etaMinutes,
      message: input.message,
      idempotencyKey: input.idempotencyKey,
      expiresAt: input.expiresAt,
      status: "pending",
      payoutAmount: courierEarning(order.deliveryFeeSnapshot, order.tipAmount).toFixed(2),
      pickupDistanceKm:
        storePoint && courierPoint
          ? haversineKm(courierPoint, storePoint).toFixed(2)
          : null,
      dropoffDistanceKm:
        storePoint && destinationPoint
          ? haversineKm(storePoint, destinationPoint).toFixed(2)
          : null,
    }).returning({ id: deliveryOffers.id });
    const id = getInsertId(result);
    const created = await tx
      .select()
      .from(deliveryOffers)
      .where(eq(deliveryOffers.id, id))
      .limit(1);
    if (!created[0]) throw new Error("Oferta não encontrada após criação");
    return created[0];
  });
}

export async function dispatchNearbyOffers(ownerId: number, orderId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const store = (
      await tx.select().from(stores).where(eq(stores.ownerId, ownerId)).limit(1)
    )[0];
    if (!store) throw new Error("Loja não encontrada");
    if (!store.latitude || !store.longitude)
      throw new Error("Marque o ponto da loja no mapa antes de chamar um motoboy.");
    const order = (
      await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.storeId, store.id)))
        .limit(1)
    )[0];
    if (!order || order.status !== "Pronto")
      throw new Error("O pedido precisa estar pronto para chamar um motoboy.");
    if (order.fulfillmentMode === "pickup")
      throw new Error("Pedidos de retirada não passam pelo entregador.");
    const assignment = (
      await tx
        .select({ id: deliveryAssignments.id })
        .from(deliveryAssignments)
        .where(eq(deliveryAssignments.orderId, orderId))
        .limit(1)
    )[0];
    if (assignment) throw new Error("Este pedido já tem um motoboy.");
    const nearby = await listNearbyCouriers(tx, orderId, store.id);
    const created: number[] = [];
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CITY_OFFER_TTL_MS);
    for (const courier of nearby) {
      const outcome = await upsertCourierOffer(tx, {
        orderId,
        storeId: store.id,
        courierUserId: courier.courierUserId,
        idempotencyKey: `nearby-${orderId}-${courier.courierUserId}`,
        expiresAt,
        now,
        payoutAmount: courier.payoutAmount,
        pickupDistanceKm: courier.pickupDistanceKm,
        dropoffDistanceKm: courier.dropoffDistanceKm,
        message: "Corrida perto de você",
      });
      if (outcome === "accepted") continue;
      created.push(courier.courierUserId);
    }
    return { courierUserIds: created };
  });
}

/**
 * "Cheguei na loja": moves the assignment to "arrived" and stores a delivery
 * event, whose time is the arrival the store and the customer see. Repeating
 * the tap returns what is stored instead of failing.
 */
export async function markCourierArrival(
  orderId: number,
  courierUserId: number,
): Promise<{
  status: "arrived" | "in_transit";
  arrivedAt: Date | null;
  changed: boolean;
}> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const assignment = (
      await tx
        .select({ id: deliveryAssignments.id, status: deliveryAssignments.status })
        .from(deliveryAssignments)
        .where(
          and(
            eq(deliveryAssignments.orderId, orderId),
            eq(deliveryAssignments.courierId, courierUserId),
          ),
        )
        .for("update")
        .limit(1)
    )[0];
    if (!assignment) throw new Error(RIDE_NOT_YOURS_MESSAGE);
    const outcome = courierArrivalOutcome(assignment.status);
    if ("refusal" in outcome) throw new Error(outcome.refusal);
    if (outcome.action === "keep") {
      const arrival = (
        await tx
          .select({ createdAt: deliveryEvents.createdAt })
          .from(deliveryEvents)
          .where(
            and(
              eq(deliveryEvents.orderId, orderId),
              eq(deliveryEvents.eventType, COURIER_AT_STORE_EVENT),
            ),
          )
          .orderBy(desc(deliveryEvents.createdAt))
          .limit(1)
      )[0];
      return {
        status:
          assignment.status === "in_transit"
            ? ("in_transit" as const)
            : ("arrived" as const),
        arrivedAt: arrival?.createdAt ?? null,
        changed: false,
      };
    }
    const arrivedAt = new Date();
    await tx
      .update(deliveryAssignments)
      .set({ status: "arrived", updatedAt: arrivedAt })
      .where(eq(deliveryAssignments.id, assignment.id));
    await tx.insert(deliveryEvents).values({
      orderId,
      eventType: COURIER_AT_STORE_EVENT,
      createdAt: arrivedAt,
    });
    return { status: "arrived" as const, arrivedAt, changed: true };
  });
}

export async function markCourierPickup(orderId: number, courierUserId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const assignment = (
      await tx
        .select()
        .from(deliveryAssignments)
        .where(
          and(
            eq(deliveryAssignments.orderId, orderId),
            eq(deliveryAssignments.courierId, courierUserId),
          ),
        )
        .limit(1)
    )[0];
    if (!assignment) throw new Error(PICKUP_BEFORE_ACCEPT_MESSAGE);
    const outcome = courierPickupOutcome(assignment.status);
    if ("refusal" in outcome) throw new Error(outcome.refusal);
    // A retry after the pickup went through (answer lost on a bad connection).
    if (outcome.action === "keep") return { status: "A caminho" as const, dispatched: false };
    await tx
      .update(deliveryAssignments)
      .set({ status: "in_transit", updatedAt: new Date() })
      .where(eq(deliveryAssignments.id, assignment.id));
    const updated = await tx
      .update(orders)
      .set({ status: "A caminho", updatedAt: new Date() })
      .where(and(eq(orders.id, orderId), eq(orders.status, "Pronto")));
    // True only for the tap that moved the order: the customer is told once (QA R3-61).
    const dispatched = getAffectedRows(updated) === 1;
    if (dispatched) {
      await tx.insert(deliveryEvents).values({ orderId, eventType: "A caminho" });
    }
    return { status: "A caminho" as const, dispatched };
  });
}

export async function listCourierEarnings(courierUserId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(courierEarnings)
    .where(eq(courierEarnings.courierUserId, courierUserId))
    .orderBy(desc(courierEarnings.createdAt))
    .limit(30);
}

export async function replaceProductOptions(
  productId: number,
  groups: Array<{
    name: string;
    required: boolean;
    minChoices?: number;
    maxChoices?: number;
    choices: Array<{ name: string; priceDelta: string }>;
  }>,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.transaction(async (tx) => {
    const storedGroups = await tx
      .select({ id: productOptionGroups.id, name: productOptionGroups.name })
      .from(productOptionGroups)
      .where(eq(productOptionGroups.productId, productId))
      .orderBy(productOptionGroups.id)
      .for("update");
    const storedChoices = storedGroups.length
      ? await tx
          .select({ id: productOptions.id, groupId: productOptions.groupId, name: productOptions.name })
          .from(productOptions)
          .where(inArray(productOptions.groupId, storedGroups.map((group) => group.id)))
          .orderBy(productOptions.id)
      : [];
    // Update in place so carts holding these choice ids keep working.
    const plan = planOptionSync(
      storedGroups.map((group) => ({
        ...group,
        choices: storedChoices.filter((choice) => choice.groupId === group.id),
      })),
      groups.map((group) => {
        const minChoices = group.minChoices ?? (group.required ? 1 : 0);
        return {
          name: group.name,
          required: minChoices > 0 ? 1 : 0,
          minChoices,
          maxChoices: group.maxChoices ?? 1,
          choices: group.choices,
        };
      }),
    );
    if (plan.deleteGroupIds.length) {
      await tx.delete(productOptionGroups).where(inArray(productOptionGroups.id, plan.deleteGroupIds));
    }
    for (const change of plan.groups) {
      let groupId: number | undefined;
      if (change.kind === "update") {
        groupId = change.id;
        await tx.update(productOptionGroups).set(change.fields).where(eq(productOptionGroups.id, change.id));
        if (change.deleteChoiceIds.length) {
          await tx.delete(productOptions).where(inArray(productOptions.id, change.deleteChoiceIds));
        }
        for (const choice of change.updateChoices) {
          await tx
            .update(productOptions)
            .set({ name: choice.name, priceDelta: choice.priceDelta })
            .where(eq(productOptions.id, choice.id));
        }
      } else {
        const inserted = await tx
          .insert(productOptionGroups)
          .values({ productId, ...change.fields })
          .returning({ id: productOptionGroups.id });
        groupId = inserted[0]?.id;
      }
      if (groupId && change.insertChoices.length) {
        await tx.insert(productOptions).values(
          change.insertChoices.map((choice) => ({ groupId, name: choice.name, priceDelta: choice.priceDelta })),
        );
      }
    }
  });
}

export async function listProductOptions(productId: number) {
  const db = await getDb();
  if (!db) return [];
  const groups = await db
    .select()
    .from(productOptionGroups)
    .where(eq(productOptionGroups.productId, productId))
    // Updated rows can move on disk; keep the order the merchant created them in.
    .orderBy(productOptionGroups.id);
  if (!groups.length) return [];
  const choices = await db
    .select()
    .from(productOptions)
    .where(
      inArray(
        productOptions.groupId,
        groups.map((group) => group.id),
      ),
    )
    .orderBy(productOptions.id);
  return groups.map((group) => ({
    ...group,
    choices: choices.filter((choice) => choice.groupId === group.id),
  }));
}

function isMissingRelation(error: unknown) {
  const queue: unknown[] = [error];
  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== "object") continue;
    const record = current as { code?: string; cause?: unknown };
    if (record.code === "42P01") return true;
    if (record.cause) queue.push(record.cause);
  }
  return false;
}

export async function getStoreTourDone(userId: number) {
  const db = await getDb();
  if (!db) return false;
  try {
    const row = (
      await db
        .select({ storeTourDone: accountPrefs.storeTourDone })
        .from(accountPrefs)
        .where(eq(accountPrefs.userId, userId))
        .limit(1)
    )[0];
    return row?.storeTourDone === 1;
  } catch (error) {
    if (isMissingRelation(error)) return false;
    throw error;
  }
}

function mapStoreOps(row: {
  approvalStatus: StoreApprovalStatus;
  cardCreditEnabled: number;
  cardDebitEnabled: number;
  pausedUntil: Date | null;
  pauseManual: number;
  feeMode: DeliveryFeeMode;
  feePerKm: string;
}): StoreOps {
  return {
    approvalStatus: row.approvalStatus,
    cardCreditEnabled: row.cardCreditEnabled === 1,
    cardDebitEnabled: row.cardDebitEnabled === 1,
    pausedUntil: row.pausedUntil,
    pauseManual: row.pauseManual === 1,
    feeMode: row.feeMode,
    feePerKm: row.feePerKm,
  };
}

async function loadStoreOps(
  storeIds: number[],
): Promise<Map<number, StoreOps> | null> {
  const unique = [...new Set(storeIds)];
  if (!unique.length) return new Map();
  const db = await getDb();
  if (!db) return null;
  try {
    const rows = await db
      .select()
      .from(storeOps)
      .where(inArray(storeOps.storeId, unique));
    const now = new Date();
    const expired = rows
      .filter(
        (row) =>
          row.pauseManual !== 1 &&
          row.pausedUntil != null &&
          row.pausedUntil.getTime() <= now.getTime(),
      )
      .map((row) => row.storeId);
    if (expired.length) {
      await db
        .update(storeOps)
        .set({ pausedUntil: null, updatedAt: now })
        .where(
          and(inArray(storeOps.storeId, expired), eq(storeOps.pauseManual, 0)),
        );
    }
    return new Map(
      rows.map((row) => [
        row.storeId,
        mapStoreOps(
          expired.includes(row.storeId) ? { ...row, pausedUntil: null } : row,
        ),
      ]),
    );
  } catch (error) {
    if (isMissingRelation(error)) return null;
    throw error;
  }
}

export async function getStoreOps(storeId: number): Promise<StoreOps> {
  const loaded = await loadStoreOps([storeId]);
  if (!loaded) return { ...DEFAULT_STORE_OPS };
  return loaded.get(storeId) ?? { ...DEFAULT_STORE_OPS };
}

export async function withStoreOps<T extends { id: number }>(store: T) {
  const ops = await getStoreOps(store.id);
  const pause = storePauseView(ops);
  return {
    ...store,
    approvalStatus: ops.approvalStatus,
    cardCreditEnabled: ops.cardCreditEnabled,
    cardDebitEnabled: ops.cardDebitEnabled,
    feeMode: ops.feeMode,
    feePerKm: ops.feePerKm,
    paused: pause.paused,
    pauseMessage: pause.message,
    pauseManual: ops.pauseManual,
  };
}

export async function attachStoreOps<T extends { id: number }>(rows: T[]) {
  const loaded = await loadStoreOps(rows.map((row) => row.id));
  return rows.map((row) => ({
    ...row,
    approvalStatus: loaded?.get(row.id)?.approvalStatus ?? "approved",
  }));
}

async function ensurePendingStoreOps(storeId: number) {
  const db = await getDb();
  if (!db) return;
  try {
    await db
      .insert(storeOps)
      .values({ storeId, approvalStatus: "pending", updatedAt: new Date() })
      .onConflictDoNothing({ target: storeOps.storeId });
  } catch (error) {
    if (isMissingRelation(error)) return;
    try {
      await db.delete(stores).where(eq(stores.id, storeId));
    } catch {
      // The friendly message below is what the store owner should see.
    }
    throw new Error("Não foi possível concluir o cadastro da loja. Tente de novo.");
  }
}

export async function saveStoreOps(
  storeId: number,
  input: Partial<{
    approvalStatus: StoreApprovalStatus;
    cardCreditEnabled: boolean;
    cardDebitEnabled: boolean;
    pausedUntil: Date | null;
    pauseManual: boolean;
    feeMode: DeliveryFeeMode;
    feePerKm: string;
  }>,
) {
  const db = await getDb();
  if (!db) throw new Error("Não foi possível salvar agora. Tente de novo.");
  const current = await getStoreOps(storeId);
  const next = {
    approvalStatus: input.approvalStatus ?? current.approvalStatus,
    cardCreditEnabled: (input.cardCreditEnabled ?? current.cardCreditEnabled) ? 1 : 0,
    cardDebitEnabled: (input.cardDebitEnabled ?? current.cardDebitEnabled) ? 1 : 0,
    pausedUntil:
      input.pausedUntil === undefined ? current.pausedUntil : input.pausedUntil,
    pauseManual: (input.pauseManual ?? current.pauseManual) ? 1 : 0,
    feeMode: input.feeMode ?? current.feeMode,
    feePerKm: input.feePerKm ?? current.feePerKm,
    updatedAt: new Date(),
  };
  try {
    await db
      .insert(storeOps)
      .values({ storeId, ...next })
      .onConflictDoUpdate({
        target: storeOps.storeId,
        set: next,
      });
  } catch (error) {
    if (isMissingRelation(error)) {
      const matchesToday =
        next.approvalStatus === "approved" &&
        next.cardCreditEnabled === 0 &&
        next.cardDebitEnabled === 0 &&
        next.pauseManual === 0 &&
        next.pausedUntil == null &&
        next.feeMode === "fixed" &&
        Number(next.feePerKm) === 0;
      if (matchesToday) return { ...DEFAULT_STORE_OPS };
      throw new Error("Não foi possível salvar agora. Tente de novo em instantes.");
    }
    throw error;
  }
  return getStoreOps(storeId);
}

export async function setStoreTourDone(userId: number) {
  const db = await getDb();
  if (!db) return;
  try {
    await db
      .insert(accountPrefs)
      .values({ userId, storeTourDone: 1, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: accountPrefs.userId,
        set: { storeTourDone: 1, updatedAt: new Date() },
      });
  } catch (error) {
    if (isMissingRelation(error)) return;
    throw error;
  }
}

export type StoreOrderLine = {
  productId: number;
  name: string;
  quantity: number;
  unitPrice: string;
  note: string | null;
  available: boolean;
};

/** The courier side of a delivery order, as the store list and the tracking show it. */
export type OrderCourierProgress = {
  courierStage: CourierStage;
  courierName: string | null;
  /** When the courier tapped "Cheguei na loja", while that is still news. */
  courierArrivedAt: Date | null;
};

type CourierFacts = {
  assignments: { orderId: number; courierName: string; status: string }[];
  arrivals: { orderId: number; createdAt: Date }[];
  offers: { orderId: number; status: string; expiresAt: Date }[];
};

function courierProgressFor(
  order: { id: number; status?: string | null; fulfillmentMode?: string | null },
  facts: CourierFacts,
  now: Date,
): OrderCourierProgress {
  const assignment = facts.assignments.find((row) => row.orderId === order.id);
  const live = assignment && assignment.status !== "cancelled" ? assignment : undefined;
  const courierStage = deriveCourierStage({
    orderStatus: order.status ?? "",
    fulfillmentMode: order.fulfillmentMode,
    assignmentStatus: live?.status,
    hasPendingOffer: hasLiveOffer(
      facts.offers.filter((offer) => offer.orderId === order.id),
      now,
    ),
  });
  const arrivedAt =
    courierStage === "at_store"
      ? facts.arrivals
          .filter((row) => row.orderId === order.id)
          .reduce<Date | null>(
            (latest, row) => (!latest || row.createdAt > latest ? row.createdAt : latest),
            null,
          )
      : null;
  return {
    courierStage,
    courierName: live?.courierName ?? null,
    courierArrivedAt: arrivedAt,
  };
}

/** Assignment, arrival and open offers of the delivery orders still with the store. */
async function loadCourierFacts(
  db: AppDatabase,
  rows: { id: number; status?: string | null; fulfillmentMode?: string | null }[],
): Promise<CourierFacts> {
  const delivery = rows.filter((order) => order.fulfillmentMode !== "pickup");
  const liveIds = delivery
    .filter((order) => order.status === "Pronto" || order.status === "A caminho")
    .map((order) => order.id);
  const readyIds = delivery
    .filter((order) => order.status === "Pronto")
    .map((order) => order.id);
  if (!liveIds.length) return { assignments: [], arrivals: [], offers: [] };
  const assignments = await db
    .select({
      orderId: deliveryAssignments.orderId,
      courierName: deliveryAssignments.courierName,
      status: deliveryAssignments.status,
    })
    .from(deliveryAssignments)
    .where(inArray(deliveryAssignments.orderId, liveIds));
  const arrivals = readyIds.length
    ? await db
        .select({
          orderId: deliveryEvents.orderId,
          createdAt: deliveryEvents.createdAt,
        })
        .from(deliveryEvents)
        .where(
          and(
            inArray(deliveryEvents.orderId, readyIds),
            eq(deliveryEvents.eventType, COURIER_AT_STORE_EVENT),
          ),
        )
    : [];
  const unassignedReadyIds = readyIds.filter(
    (id) =>
      !assignments.some(
        (row) => row.orderId === id && row.status !== "cancelled",
      ),
  );
  const offers = unassignedReadyIds.length
    ? await db
        .select({
          orderId: deliveryOffers.orderId,
          status: deliveryOffers.status,
          expiresAt: deliveryOffers.expiresAt,
        })
        .from(deliveryOffers)
        .where(
          and(
            inArray(deliveryOffers.orderId, unassignedReadyIds),
            eq(deliveryOffers.status, "pending"),
          ),
        )
    : [];
  return { assignments, arrivals, offers };
}

export async function enrichOrdersForStore<
  T extends {
    id: number;
    customerId: number;
    status?: string | null;
    fulfillmentMode?: string | null;
  },
>(rows: T[]) {
  const now = new Date();
  const noFacts: CourierFacts = { assignments: [], arrivals: [], offers: [] };
  const empty = rows.map((order) => ({
    ...order,
    lines: [] as StoreOrderLine[],
    customerName: null as string | null,
    paymentMethod: null as string | null,
    paymentLabel: paymentMethodLabel(null),
    ...courierProgressFor(order, noFacts, now),
  }));
  const db = await getDb();
  if (!db || rows.length === 0) return empty;
  const orderIds = rows.map((order) => order.id);
  const customerIds = [...new Set(rows.map((order) => order.customerId))];
  const lines = await db
    .select({
      orderId: orderItems.orderId,
      productId: orderItems.productId,
      quantity: orderItems.quantity,
      unitPrice: orderItems.unitPrice,
      note: orderItems.note,
      name: products.name,
      available: products.available,
    })
    .from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(inArray(orderItems.orderId, orderIds));
  const names = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, customerIds));
  const pays = await db
    .select({ orderId: payments.orderId, method: payments.method })
    .from(payments)
    .where(inArray(payments.orderId, orderIds));
  const courierFacts = await loadCourierFacts(db, rows);
  const nameById = new Map(names.map((row) => [row.id, row.name]));
  const payByOrder = new Map(pays.map((row) => [row.orderId, row.method]));
  return rows.map((order) => {
    const method = payByOrder.get(order.id) ?? null;
    return {
      ...order,
      lines: lines
        .filter((line) => line.orderId === order.id)
        .map((line) => ({
          productId: line.productId,
          name: line.name,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          note: line.note,
          available: line.available === 1,
        })),
      customerName: nameById.get(order.customerId) ?? null,
      paymentMethod: method,
      paymentLabel: paymentLabelWithChange(
        method,
        "changeFor" in order
          ? (order as { changeFor?: string | number | null }).changeFor
          : null,
        method === "fiado" && order.fulfillmentMode === "delivery"
          ? courierEarning(
              (order as { deliveryFeeSnapshot?: unknown }).deliveryFeeSnapshot,
              (order as { tipAmount?: unknown }).tipAmount,
            )
          : undefined,
      ),
      ...courierProgressFor(order, courierFacts, now),
    };
  });
}

export async function expireAndReofferDeliveryOffers(
  input: {
    now?: Date;
    ttlMs?: number;
    limit?: number;
  } = {},
): Promise<
  Array<{ offerId: number; orderId: number; reoffer?: DeliveryOffer }>
> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = input.now ?? new Date();
  const ttlMs = boundedDispatchOfferTtl(
    input.ttlMs ?? DEFAULT_DISPATCH_OFFER_TTL_MS,
  );
  const limit = Math.min(Math.max(input.limit ?? 100, 1), 500);

  return db.transaction(async (tx) => {
    const staleOffers = await tx
      .select({
        id: deliveryOffers.id,
        orderId: deliveryOffers.orderId,
        storeId: deliveryOffers.storeId,
      })
      .from(deliveryOffers)
      .where(
        and(
          eq(deliveryOffers.status, "pending"),
          lte(deliveryOffers.expiresAt, now),
        ),
      )
      .orderBy(deliveryOffers.expiresAt, deliveryOffers.id)
      .for("update")
      .limit(limit);
    const result: Array<{
      offerId: number;
      orderId: number;
      reoffer?: DeliveryOffer;
    }> = [];

    for (const staleOffer of staleOffers) {
      const updated = await tx
        .update(deliveryOffers)
        .set({ status: "expired", respondedAt: now })
        .where(
          and(
            eq(deliveryOffers.id, staleOffer.id),
            eq(deliveryOffers.status, "pending"),
          ),
        );
      if (getAffectedRows(updated) !== 1) continue;
      const reoffer = await reofferDeliveryWithinTransaction(tx, {
        orderId: staleOffer.orderId,
        storeId: staleOffer.storeId,
        now,
        ttlMs,
      });
      result.push({
        offerId: staleOffer.id,
        orderId: staleOffer.orderId,
        ...(reoffer ? { reoffer } : {}),
      });
    }
    return result;
  });
}

/**
 * Whether the store's courier call for an order is still out: "none" (never
 * called), "live" (an offer can still be accepted) or "lapsed" (every offer
 * expired or was turned down). Lets Entregas say a call ran out instead of
 * still showing "Oferta enviada" (QA R3-14).
 */
export async function deliveryOfferStateForOrder(
  orderId: number,
  now = new Date(),
): Promise<"none" | "live" | "lapsed"> {
  const db = await getDb();
  if (!db) return "none";
  const rows = await db
    .select({ status: deliveryOffers.status, expiresAt: deliveryOffers.expiresAt })
    .from(deliveryOffers)
    .where(eq(deliveryOffers.orderId, orderId));
  if (!rows.length) return "none";
  return hasLiveOffer(rows, now) ? "live" : "lapsed";
}

export async function listPendingDeliveryOffers(courierUserId: number) {
  const db = await getDb();
  if (!db) return [];
  await expireAndReofferDeliveryOffers({ limit: 100 });
  return db
    .select({
      id: deliveryOffers.id,
      orderId: deliveryOffers.orderId,
      storeId: deliveryOffers.storeId,
      status: deliveryOffers.status,
      etaMinutes: deliveryOffers.etaMinutes,
      payoutAmount: deliveryOffers.payoutAmount,
      pickupDistanceKm: deliveryOffers.pickupDistanceKm,
      dropoffDistanceKm: deliveryOffers.dropoffDistanceKm,
      message: deliveryOffers.message,
      expiresAt: deliveryOffers.expiresAt,
      createdAt: deliveryOffers.createdAt,
      storeName: stores.name,
      storeAddress: stores.address,
      storeKind: stores.kind,
      storeLatitude: stores.latitude,
      storeLongitude: stores.longitude,
      deliveryAddress: orders.deliveryAddress,
      destinationLatitude: orders.destinationLatitude,
      destinationLongitude: orders.destinationLongitude,
      isFlash: orders.isFlash,
      deliveryFee: orders.deliveryFeeSnapshot,
      tipAmount: orders.tipAmount,
      // What the courier charges at the door in cash or card (QA R3-58).
      orderTotal: orders.total,
      changeFor: orders.changeFor,
      paymentMethod: sql<string | null>`(
        SELECT ${payments.method} FROM ${payments}
        WHERE ${payments.orderId} = ${orders.id}
        ORDER BY ${payments.id} DESC
        LIMIT 1
      )`,
    })
    .from(deliveryOffers)
    .innerJoin(stores, eq(stores.id, deliveryOffers.storeId))
    .innerJoin(orders, eq(orders.id, deliveryOffers.orderId))
    .where(
      and(
        eq(deliveryOffers.courierUserId, courierUserId),
        eq(deliveryOffers.status, "pending"),
      ),
    )
    // The offer that expires first comes first (the app sorts the same way).
    .orderBy(asc(deliveryOffers.expiresAt), asc(deliveryOffers.id))
    .limit(50);
}

export async function respondToDeliveryOffer(input: {
  offerId: number;
  courierUserId: number;
  accept: boolean;
}): Promise<{
  offer: DeliveryOffer;
  assignment?: DeliveryAssignment;
  reoffer?: DeliveryOffer;
}> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const found = (
      await tx
        .select({ id: deliveryOffers.id, orderId: deliveryOffers.orderId })
        .from(deliveryOffers)
        .where(
          sql`${deliveryOffers.id} = ${input.offerId} AND ${deliveryOffers.courierUserId} = ${input.courierUserId}`,
        )
        .limit(1)
    )[0];
    if (!found) throw new Error("Oferta não encontrada ou não autorizada");
    // Lock the order before touching any offer, the same order the reoffer path
    // uses. Otherwise one courier accepting while another declines the same ride
    // lock the order and the offers in opposite order and deadlock.
    await tx
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.id, found.orderId))
      .for("update");
    // Read the offer again under the lock: another courier may have just won it.
    const offer = (
      await tx
        .select()
        .from(deliveryOffers)
        .where(eq(deliveryOffers.id, found.id))
        .limit(1)
    )[0];
    if (!offer) throw new Error("Oferta não encontrada ou não autorizada");
    if (offer.status !== "pending") {
      const assignment = (
        await tx
          .select()
          .from(deliveryAssignments)
          .where(
            sql`${deliveryAssignments.orderId} = ${offer.orderId} AND ${deliveryAssignments.courierId} = ${input.courierUserId}`,
          )
          .limit(1)
      )[0];
      const outcome = answeredOfferOutcome({
        status: offer.status,
        accept: input.accept,
        hasOwnAssignment: Boolean(assignment),
      });
      if ("refusal" in outcome) throw new Error(outcome.refusal);
      return { offer, assignment };
    }
    if (!input.accept) {
      await tx
        .update(deliveryOffers)
        .set({ status: "rejected", respondedAt: new Date() })
        .where(eq(deliveryOffers.id, offer.id));
      const rejected = (
        await tx
          .select()
          .from(deliveryOffers)
          .where(eq(deliveryOffers.id, offer.id))
          .limit(1)
      )[0];
      if (!rejected) throw new Error("Oferta não encontrada após recusa");
      const reoffer = await reofferDeliveryWithinTransaction(tx, {
        orderId: offer.orderId,
        storeId: offer.storeId,
        now: new Date(),
        ttlMs: DEFAULT_DISPATCH_OFFER_TTL_MS,
        excludeCourierUserId: input.courierUserId,
      });
      return { offer: rejected, ...(reoffer ? { reoffer } : {}) };
    }
    if (offer.expiresAt <= new Date()) throw new Error("Esta oferta expirou");
    const profile = (
      await tx
        .select()
        .from(courierProfiles)
        .where(
          and(
            eq(courierProfiles.userId, input.courierUserId),
            eq(courierProfiles.status, "approved"),
            courierMayDeliverSql(),
          ),
        )
        .limit(1)
    )[0];
    if (!profile || profile.availability !== "available")
      throw new Error("O entregador está indisponível");
    const order = (
      await tx
        .select()
        .from(orders)
        .where(eq(orders.id, offer.orderId))
        .limit(1)
    )[0];
    if (!order || order.status !== "Pronto")
      throw new Error("O pedido não está mais disponível");
    const existingAssignment = (
      await tx
        .select()
        .from(deliveryAssignments)
        .where(eq(deliveryAssignments.orderId, offer.orderId))
        .limit(1)
    )[0];
    if (existingAssignment)
      throw new Error("O pedido já foi aceito por outro entregador");
    const user = (
      await tx
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, input.courierUserId))
        .limit(1)
    )[0];
    const assignmentResult = await tx.insert(deliveryAssignments).values({
      orderId: offer.orderId,
      courierId: input.courierUserId,
      courierName: user?.name?.trim() || "Entregador Pediu",
      courierPhone: profile.phone,
      etaMinutes: offer.etaMinutes,
      status: "assigned",
    }).returning({ id: deliveryAssignments.id });
    const assignmentId = getInsertId(assignmentResult);
    await tx
      .update(deliveryOffers)
      .set({ status: "accepted", respondedAt: new Date() })
      .where(eq(deliveryOffers.id, offer.id));
    await tx
      .update(deliveryOffers)
      .set({ status: "cancelled", respondedAt: new Date() })
      .where(
        and(
          eq(deliveryOffers.orderId, offer.orderId),
          eq(deliveryOffers.status, "pending"),
        ),
      );
    await tx
      .update(courierProfiles)
      .set({ availability: "busy", updatedAt: new Date() })
      .where(eq(courierProfiles.userId, input.courierUserId));
    const accepted = (
      await tx
        .select()
        .from(deliveryOffers)
        .where(eq(deliveryOffers.id, offer.id))
        .limit(1)
    )[0];
    const assignment = (
      await tx
        .select()
        .from(deliveryAssignments)
        .where(eq(deliveryAssignments.id, assignmentId))
        .limit(1)
    )[0];
    if (!accepted || !assignment)
      throw new Error("Oferta aceita sem atribuição persistida");
    return { offer: accepted, assignment };
  });
}

export async function listActiveDeliveriesForCourier(courierUserId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      assignment: deliveryAssignments,
      order: orders,
      store: {
        id: stores.id,
        name: stores.name,
        phone: stores.phone,
        address: stores.address,
        latitude: stores.latitude,
        longitude: stores.longitude,
      },
    })
    .from(deliveryAssignments)
    .innerJoin(orders, eq(orders.id, deliveryAssignments.orderId))
    .innerJoin(stores, eq(stores.id, orders.storeId))
    .where(
      and(
        eq(deliveryAssignments.courierId, courierUserId),
        inArray(deliveryAssignments.status, [
          "assigned",
          "arrived",
          "in_transit",
        ]),
      ),
    )
    .orderBy(desc(deliveryAssignments.updatedAt))
    .limit(20);
}

export async function listChatMessages(
  orderId: number,
  limit = 100,
  offset = 0,
): Promise<ChatMessage[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.orderId, orderId))
    .orderBy(chatMessages.createdAt, chatMessages.id)
    .limit(Math.min(limit, 200))
    .offset(Math.max(offset, 0));
}

export async function getChatMessageByIdempotencyKey(
  idempotencyKey: string,
): Promise<ChatMessage | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.idempotencyKey, idempotencyKey))
    .limit(1);
  return result[0];
}

export async function createChatMessage(
  input: InsertChatMessage,
): Promise<{ id: number; duplicate: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  try {
    const result = await db.insert(chatMessages).values(input).returning({ id: chatMessages.id });
    return { id: getInsertId(result), duplicate: false };
  } catch (error) {
    const existing = input.idempotencyKey
      ? await getChatMessageByIdempotencyKey(input.idempotencyKey)
      : undefined;
    if (existing) return { id: existing.id, duplicate: true };
    throw error;
  }
}

export async function markChatMessagesRead(
  orderId: number,
  userId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(chatMessages)
    .set({ readAt: new Date() })
    .where(
      sql`${chatMessages.orderId} = ${orderId} AND ${chatMessages.userId} <> ${userId} AND ${chatMessages.readAt} IS NULL`,
    );
}

export async function getPendingPixPaymentForOrder(
  orderId: number,
): Promise<Payment | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(payments)
    .where(
      sql`${payments.orderId} = ${orderId} AND ${payments.method} = 'pix' AND ${payments.status} = 'pending'`,
    )
    .limit(1);
  return result[0];
}

export async function getPaymentByTransactionId(
  transactionId: string,
): Promise<Payment | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(payments)
    .where(eq(payments.transactionId, transactionId))
    .limit(1);
  return result[0];
}

export async function getPaymentById(
  paymentId: number,
): Promise<Payment | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(payments)
    .where(eq(payments.id, paymentId))
    .limit(1);
  return result[0];
}

export async function createPendingPixPayment(
  orderId: number,
  pixKey: string,
  transactionId?: string,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(payments).values({
    orderId,
    method: "pix",
    status: "pending",
    pixKey,
    transactionId,
  }).returning({ id: payments.id });
  return getInsertId(result);
}

export async function getPixTransactionForPayment(paymentId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(paymentTransactions)
    .where(
      and(
        eq(paymentTransactions.paymentId, paymentId),
        eq(paymentTransactions.provider, "mercado_pago"),
      ),
    )
    .orderBy(desc(paymentTransactions.id))
    .limit(1);
  return result[0];
}

export async function createMercadoPagoPaymentTransaction(input: {
  paymentId: number;
  providerTransactionId: string;
  amount: string;
  currency: "BRL";
  idempotencyKey: string;
  externalReference: string;
  status: "pending" | "failed";
  qrCode?: string;
  qrCodeBase64?: string;
  ticketUrl?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const verifyExisting = (
    existing: Awaited<ReturnType<typeof getPixTransactionForPayment>>,
  ) => {
    if (
      !existing ||
      existing.paymentId !== input.paymentId ||
      existing.provider !== "mercado_pago" ||
      existing.providerTransactionId !== input.providerTransactionId ||
      existing.amount !== input.amount ||
      existing.currency !== input.currency ||
      existing.externalReference !== input.externalReference ||
      existing.idempotencyKey !== input.idempotencyKey
    ) {
      throw new Error(
        "Mercado Pago idempotency record does not match the local payment",
      );
    }
    return existing;
  };

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(paymentTransactions)
        .where(
          and(
            eq(paymentTransactions.provider, "mercado_pago"),
            eq(paymentTransactions.idempotencyKey, input.idempotencyKey),
          ),
        )
        .limit(1);
      if (existingRows[0]) return verifyExisting(existingRows[0]);

      const localPayments = await tx
        .select()
        .from(payments)
        .where(eq(payments.id, input.paymentId))
        .limit(1);
      const payment = localPayments[0];
      if (
        !payment ||
        payment.method !== "pix" ||
        payment.status !== "pending"
      ) {
        throw new Error("Local payment is not pending PIX");
      }

      const result = await tx.insert(paymentTransactions).values({
        paymentId: input.paymentId,
        provider: "mercado_pago",
        providerTransactionId: input.providerTransactionId,
        amount: input.amount,
        currency: input.currency,
        idempotencyKey: input.idempotencyKey,
        externalReference: input.externalReference,
        status: input.status,
        qrCode: input.qrCode,
        qrCodeBase64: input.qrCodeBase64,
        ticketUrl: input.ticketUrl,
      }).returning({ id: paymentTransactions.id });
      const transactionId = getInsertId(result);
      await tx
        .update(payments)
        .set({
          transactionId: input.providerTransactionId,
          ...(input.status === "failed" ? { status: "failed" as const } : {}),
        })
        .where(eq(payments.id, input.paymentId));
      const savedRows = await tx
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.id, transactionId))
        .limit(1);
      if (!savedRows[0])
        throw new Error("Mercado Pago transaction was not persisted");
      return savedRows[0];
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
    const existing = await getPixTransactionForPayment(input.paymentId);
    return verifyExisting(existing);
  }
}

export async function getMercadoPagoPaymentContext(
  providerTransactionId: string,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db
    .select({
      paymentId: payments.id,
      paymentMethod: payments.method,
      orderId: orders.id,
      orderTotal: orders.total,
      provider: paymentTransactions.provider,
      providerTransactionId: paymentTransactions.providerTransactionId,
      transactionAmount: paymentTransactions.amount,
      currency: paymentTransactions.currency,
      externalReference: paymentTransactions.externalReference,
    })
    .from(paymentTransactions)
    .innerJoin(payments, eq(paymentTransactions.paymentId, payments.id))
    .innerJoin(orders, eq(payments.orderId, orders.id))
    .where(
      and(
        eq(paymentTransactions.provider, "mercado_pago"),
        eq(paymentTransactions.providerTransactionId, providerTransactionId),
      ),
    )
    .limit(1);
  return result[0];
}

export async function createOrderPayment(
  orderId: number,
  method: "pix" | "card" | "cash",
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db
    .insert(payments)
    .values({ orderId, method, status: "pending" }).returning({ id: payments.id });
  return getInsertId(result);
}

export async function getPaymentForUser(
  paymentId: number,
  userId: number,
): Promise<
  | (Payment & {
      pixQrCode: string | null;
      pixQrCodeBase64: string | null;
      pixTicketUrl: string | null;
    })
  | undefined
> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select({ payment: payments })
    .from(payments)
    .innerJoin(orders, eq(payments.orderId, orders.id))
    .where(
      sql`${payments.id} = ${paymentId} AND (${orders.customerId} = ${userId} OR ${orders.storeId} IN (SELECT id FROM pediu_stores WHERE "ownerId" = ${userId}))`,
    )
    .limit(1);
  const payment = result[0]?.payment;
  if (!payment) return undefined;
  const transactions = await db
    .select({
      qrCode: paymentTransactions.qrCode,
      qrCodeBase64: paymentTransactions.qrCodeBase64,
      ticketUrl: paymentTransactions.ticketUrl,
    })
    .from(paymentTransactions)
    .where(
      and(
        eq(paymentTransactions.paymentId, payment.id),
        eq(paymentTransactions.provider, "mercado_pago"),
      ),
    )
    .orderBy(desc(paymentTransactions.id))
    .limit(1);
  return {
    ...payment,
    pixQrCode: transactions[0]?.qrCode ?? null,
    pixQrCodeBase64: transactions[0]?.qrCodeBase64 ?? null,
    pixTicketUrl: transactions[0]?.ticketUrl ?? null,
  };
}

export async function getPaymentForOrder(
  orderId: number,
  userId: number,
): Promise<Payment | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select({ payment: payments })
    .from(payments)
    .innerJoin(orders, eq(payments.orderId, orders.id))
    .where(
      sql`${payments.orderId} = ${orderId} AND ${orders.customerId} = ${userId}`,
    )
    .limit(1);
  return result[0]?.payment;
}

export type PaymentStatus = "pending" | "paid" | "failed" | "cancelled";

export function canTransitionPayment(
  current: PaymentStatus,
  next: PaymentStatus,
): boolean {
  if (current === next) return true;
  if (current === "pending")
    return next === "paid" || next === "failed" || next === "cancelled";
  if (current === "failed") return next === "pending";
  return false;
}

export async function updatePaymentStatus(
  paymentId: number,
  status: Exclude<PaymentStatus, "cancelled">,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(payments).set({ status }).where(eq(payments.id, paymentId));
}

export async function applyPaymentWebhook(input: {
  provider: string;
  providerEventId: string;
  eventType: string;
  paymentId?: number;
  transactionId?: string;
  amount: string;
  currency: "BRL";
  status: PaymentStatus;
}): Promise<{
  paymentId: number;
  status: PaymentStatus;
  duplicate: boolean;
  releaseToStore?: boolean;
  refundCancelledOrder?: boolean;
  orderId?: number;
  customerId?: number;
  storeId?: number;
  amount?: string;
  transactionId?: string | null;
}> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const providerAmountCents = parseAmountToCents(input.amount);
  const currency = normalizeCurrency(input.currency);

  const existingEvent = await db
    .select()
    .from(webhookEvents)
    .where(
      and(
        eq(webhookEvents.provider, input.provider),
        eq(webhookEvents.providerEventId, input.providerEventId),
      ),
    )
    .limit(1);
  if (existingEvent[0]?.status === "processed") {
    const existingPayment = input.paymentId
      ? await getPaymentById(input.paymentId)
      : input.transactionId
        ? await getPaymentByTransactionId(input.transactionId)
        : undefined;
    if (!existingPayment)
      throw new Error(
        "Payment webhook already processed without a resolvable payment",
      );
    return {
      paymentId: existingPayment.id,
      status: existingPayment.status,
      duplicate: true,
    };
  }

  try {
    return await db.transaction(async (tx) => {
      let event = existingEvent[0];
      if (!event) {
        const result = await tx.insert(webhookEvents).values({
          provider: input.provider,
          providerEventId: input.providerEventId,
          eventType: input.eventType,
          status: "received",
        }).returning({ id: webhookEvents.id });
        const eventId = getInsertId(result);
        const rows = await tx
          .select()
          .from(webhookEvents)
          .where(eq(webhookEvents.id, eventId))
          .limit(1);
        event = rows[0];
      }
      if (!event) throw new Error("Webhook event was not persisted");

      const paymentRows = await tx
        .select({ payment: payments, order: orders })
        .from(payments)
        .innerJoin(orders, eq(payments.orderId, orders.id))
        .where(
          input.paymentId
            ? eq(payments.id, input.paymentId)
            : eq(payments.transactionId, input.transactionId ?? ""),
        )
        .limit(1);
      const payment = paymentRows[0]?.payment;
      const order = paymentRows[0]?.order;
      if (!payment) {
        await tx
          .update(webhookEvents)
          .set({ status: "failed" })
          .where(eq(webhookEvents.id, event.id));
        throw new Error("Payment not found for webhook");
      }
      if (!order || parseAmountToCents(order.total) !== providerAmountCents) {
        await tx
          .update(webhookEvents)
          .set({ status: "failed", processedAt: new Date() })
          .where(eq(webhookEvents.id, event.id));
        throw new Error("Payment webhook amount mismatch");
      }
      // Mercado Pago sends several notifications for one payment (created,
      // updated, retries), each with its own request id. Only the first one
      // that moves the payment to "paid" may alert the store or refund.
      const becamePaid = input.status === "paid" && payment.status !== "paid";
      const refundCancelledOrder = becamePaid && order.status === "Cancelado";
      const releaseToStore =
        becamePaid &&
        order.status === "Pendente" &&
        payment.method === "pix";
      if (!canTransitionPayment(payment.status, input.status)) {
        await tx
          .update(webhookEvents)
          .set({ status: "ignored", processedAt: new Date() })
          .where(eq(webhookEvents.id, event.id));
        return {
          paymentId: payment.id,
          status: payment.status,
          duplicate: false,
          releaseToStore: false,
          refundCancelledOrder: false,
          orderId: order.id,
          customerId: order.customerId,
          storeId: order.storeId,
          amount: order.total,
          transactionId: input.transactionId ?? payment.transactionId ?? null,
        };
      }
      await tx
        .update(payments)
        .set({
          status: input.status,
          transactionId: input.transactionId ?? payment.transactionId,
        })
        .where(eq(payments.id, payment.id));
      if (input.provider === "mercado_pago") {
        await tx
          .update(paymentTransactions)
          .set({
            status: input.status,
            providerTransactionId: input.transactionId ?? payment.transactionId,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(paymentTransactions.paymentId, payment.id),
              eq(paymentTransactions.provider, "mercado_pago"),
            ),
          );
      }
      if (releaseToStore) {
        await tx
          .update(orders)
          .set({ updatedAt: new Date() })
          .where(eq(orders.id, order.id));
      }
      if (input.status === "paid" && order.status !== "Cancelado") {
        const providerTransactionId =
          input.transactionId ?? payment.transactionId ?? null;
        const transactionIdempotencyKey = `webhook:${input.provider}:${input.providerEventId}`;
        const paidTransaction = {
          paymentId: payment.id,
          provider: input.provider,
          providerTransactionId,
          status: "paid" as const,
          amount: order.total,
          currency,
          idempotencyKey: transactionIdempotencyKey,
        };
        const paidTransactionUpdate = {
          paymentId: payment.id,
          status: "paid" as const,
          amount: order.total,
          currency,
        };
        if (providerTransactionId) {
          await tx
            .insert(paymentTransactions)
            .values(paidTransaction)
            .onConflictDoUpdate({
              target: [
                paymentTransactions.provider,
                paymentTransactions.providerTransactionId,
              ],
              set: paidTransactionUpdate,
            });
        } else {
          await tx
            .insert(paymentTransactions)
            .values(paidTransaction)
            .onConflictDoUpdate({
              target: [
                paymentTransactions.provider,
                paymentTransactions.idempotencyKey,
              ],
              set: paidTransactionUpdate,
            });
        }

        const commissionRows = await tx
          .select()
          .from(commissionRules)
          .where(
            and(
              or(
                eq(commissionRules.storeId, order.storeId),
                isNull(commissionRules.storeId),
              ),
              lte(commissionRules.activeFrom, new Date()),
              or(
                isNull(commissionRules.activeUntil),
                gt(commissionRules.activeUntil, new Date()),
              ),
            ),
          )
          .orderBy(
            desc(commissionRules.storeId),
            desc(commissionRules.activeFrom),
          )
          .limit(1);
        const commissionRule = commissionRows[0];
        const commissionAmount = formatCents(
          calculateCommissionCents(providerAmountCents, commissionRule),
        );
        const saleReference = `payment:${payment.id}:sale`;
        const [existingSale] = await tx
          .select({ id: financialLedger.id })
          .from(financialLedger)
          .where(eq(financialLedger.referenceId, saleReference))
          .limit(1);
        if (!existingSale) {
          await tx.insert(financialLedger).values({
            storeId: order.storeId,
            orderId: order.id,
            paymentId: payment.id,
            type: "sale",
            direction: "credit",
            amount: order.total,
            currency,
            referenceId: saleReference,
            note: `Venda confirmada pelo provider ${input.provider}`,
          });
        }
        if (Number(commissionAmount) > 0) {
          const commissionReference = `payment:${payment.id}:commission`;
          const [existingCommission] = await tx
            .select({ id: financialLedger.id })
            .from(financialLedger)
            .where(eq(financialLedger.referenceId, commissionReference))
            .limit(1);
          if (!existingCommission) {
            await tx.insert(commissionEntries).values({
              orderId: order.id,
              paymentId: payment.id,
              ruleId: commissionRule?.id,
              grossAmount: order.total,
              commissionAmount,
            });
            await tx.insert(financialLedger).values({
              storeId: order.storeId,
              orderId: order.id,
              paymentId: payment.id,
              type: "commission",
              direction: "debit",
              amount: commissionAmount,
              currency,
              referenceId: commissionReference,
              note: "Comissão da plataforma sobre venda paga",
            });
          }
        }
      }
      await tx
        .update(webhookEvents)
        .set({ status: "processed", processedAt: new Date() })
        .where(eq(webhookEvents.id, event.id));
      return {
        paymentId: payment.id,
        status: input.status,
        duplicate: payment.status === input.status,
        releaseToStore,
        refundCancelledOrder,
        orderId: order.id,
        customerId: order.customerId,
        storeId: order.storeId,
        amount: order.total,
        transactionId: input.transactionId ?? payment.transactionId ?? null,
      };
    });
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const [racedEvent] = await db
        .select()
        .from(webhookEvents)
        .where(
          and(
            eq(webhookEvents.provider, input.provider),
            eq(webhookEvents.providerEventId, input.providerEventId),
          ),
        )
        .limit(1);
      const racedPayment = input.paymentId
        ? await getPaymentById(input.paymentId)
        : input.transactionId
          ? await getPaymentByTransactionId(input.transactionId)
          : undefined;
      if (
        racedEvent &&
        racedPayment &&
        (racedEvent.status === "processed" || racedEvent.status === "ignored")
      ) {
        return {
          paymentId: racedPayment.id,
          status: racedPayment.status,
          duplicate: true,
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 15 * (attempt + 1)));
    }
    throw error;
  }
}

export async function listRecentCancelledPix(since: Date) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ orderId: orders.id })
    .from(orders)
    .innerJoin(payments, eq(payments.orderId, orders.id))
    .where(
      and(
        eq(orders.status, "Cancelado"),
        eq(payments.method, "pix"),
        sql`${payments.transactionId} is not null`,
        gte(orders.updatedAt, since),
      ),
    )
    .limit(30);
}

export async function getOrderPaymentContext(orderId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select({
      payment: payments,
      total: orders.total,
      customerId: orders.customerId,
    })
    .from(payments)
    .innerJoin(orders, eq(payments.orderId, orders.id))
    .where(eq(payments.orderId, orderId))
    .limit(1);
  return rows[0];
}

export async function listExpiredCreditPurchases(now = new Date(), ttlMs = PIX_TTL_MS) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(adCreditPurchases)
    .where(
      and(
        eq(adCreditPurchases.status, "pending"),
        lte(adCreditPurchases.createdAt, new Date(now.getTime() - ttlMs)),
      ),
    )
    .limit(50);
}

export async function cancelPendingPaymentForOrder(
  orderId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(payments)
    .set({ status: "cancelled" })
    .where(and(eq(payments.orderId, orderId), eq(payments.status, "pending")));
}

export type PaymentRefundRequest = {
  paymentId: number;
  provider: string;
  amount: string;
  idempotencyKey: string;
  reason?: string;
};

export async function createPaymentRefund(
  input: PaymentRefundRequest,
): Promise<Refund> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const amountCents = parseAmountToCents(input.amount);
  return db.transaction(async (tx) => {
    const paymentRows = await tx
      .select({ payment: payments, order: orders })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .where(eq(payments.id, input.paymentId))
      .for("update")
      .limit(1);
    const paymentRow = paymentRows[0];
    if (!paymentRow) throw new Error("Payment not found");
    if (paymentRow.payment.status !== "paid")
      throw new Error("Somente pagamentos confirmados podem ser estornados");

    const existing = await tx
      .select()
      .from(refunds)
      .where(
        and(
          eq(refunds.provider, input.provider),
          eq(refunds.idempotencyKey, input.idempotencyKey),
        ),
      )
      .limit(1);
    if (existing[0]) return existing[0];

    const previousRefunds = await tx
      .select({ amount: refunds.amount, status: refunds.status })
      .from(refunds)
      .where(eq(refunds.paymentId, input.paymentId))
      .limit(100);
    const refundedCents = previousRefunds.reduce(
      (sum, refund) =>
        refund.status === "failed"
          ? sum
          : sum + parseAmountToCents(refund.amount),
      0,
    );
    const paidCents = parseAmountToCents(paymentRow.order.total);
    if (amountCents + refundedCents > paidCents)
      throw new Error("Refund excede o valor ainda disponível");

    try {
      const result = await tx.insert(refunds).values({
        paymentId: input.paymentId,
        orderId: paymentRow.order.id,
        provider: input.provider,
        idempotencyKey: input.idempotencyKey,
        status: "pending",
        amount: formatCents(amountCents),
        currency: "BRL",
        reason: input.reason,
      }).returning({ id: refunds.id });
      const refundId = getInsertId(result);
      const created = await tx
        .select()
        .from(refunds)
        .where(eq(refunds.id, refundId))
        .limit(1);
      if (!created[0]) throw new Error("Refund was not persisted");
      return created[0];
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      const [raced] = await tx
        .select()
        .from(refunds)
        .where(
          and(
            eq(refunds.provider, input.provider),
            eq(refunds.idempotencyKey, input.idempotencyKey),
          ),
        )
        .limit(1);
      if (!raced) throw error;
      return raced;
    }
  });
}

export async function updatePaymentRefund(
  refundId: number,
  input: {
    status: "processing" | "refunded" | "failed";
    providerRefundId?: string;
  },
): Promise<Refund> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(refunds)
    .set({
      status: input.status,
      providerRefundId: input.providerRefundId,
      completedAt: input.status === "refunded" ? new Date() : undefined,
    })
    .where(eq(refunds.id, refundId));
  const [updated] = await db
    .select()
    .from(refunds)
    .where(eq(refunds.id, refundId))
    .limit(1);
  if (!updated) throw new Error("Refund not found");
  return updated;
}

export async function listPaymentRefunds(
  limit = 100,
  offset = 0,
): Promise<Refund[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(refunds)
    .orderBy(desc(refunds.createdAt), desc(refunds.id))
    .limit(limit)
    .offset(offset);
}

export type ProviderReconciliationRecord = {
  providerTransactionId: string;
  status: string;
  amount: string;
  currency: string;
};

export async function reconcilePaymentRecords(input: {
  provider: string;
  idempotencyKey: string;
  periodStart: Date;
  periodEnd: Date;
  records: ProviderReconciliationRecord[];
}): Promise<PaymentReconciliationRun & { items: PaymentReconciliationItem[] }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (input.records.length > 500)
    throw new Error("Reconciliação limitada a 500 registros por execução");
  for (const record of input.records) {
    if (!record.providerTransactionId.trim())
      throw new Error("Registro de reconciliação sem transaction id");
    parseAmountToCents(record.amount);
    normalizeCurrency(record.currency);
  }

  const existingRun = await db
    .select()
    .from(paymentReconciliationRuns)
    .where(
      and(
        eq(paymentReconciliationRuns.provider, input.provider),
        eq(paymentReconciliationRuns.idempotencyKey, input.idempotencyKey),
      ),
    )
    .limit(1);
  if (existingRun[0]) {
    const existingItems = await db
      .select()
      .from(paymentReconciliationItems)
      .where(eq(paymentReconciliationItems.runId, existingRun[0].id))
      .orderBy(paymentReconciliationItems.id)
      .limit(500);
    return { ...existingRun[0], items: existingItems };
  }

  return db.transaction(async (tx) => {
    let run: PaymentReconciliationRun | undefined;
    try {
      const result = await tx.insert(paymentReconciliationRuns).values({
        provider: input.provider,
        idempotencyKey: input.idempotencyKey,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        status: "running",
      }).returning({ id: paymentReconciliationRuns.id });
      const runId = getInsertId(result);
      const [created] = await tx
        .select()
        .from(paymentReconciliationRuns)
        .where(eq(paymentReconciliationRuns.id, runId))
        .limit(1);
      run = created;
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      const [raced] = await tx
        .select()
        .from(paymentReconciliationRuns)
        .where(
          and(
            eq(paymentReconciliationRuns.provider, input.provider),
            eq(paymentReconciliationRuns.idempotencyKey, input.idempotencyKey),
          ),
        )
        .limit(1);
      if (!raced) throw error;
      const racedItems = await tx
        .select()
        .from(paymentReconciliationItems)
        .where(eq(paymentReconciliationItems.runId, raced.id))
        .orderBy(paymentReconciliationItems.id)
        .limit(500);
      return { ...raced, items: racedItems };
    }
    if (!run) throw new Error("Reconciliation run was not persisted");

    const seen = new Set<string>();
    let matchedCount = 0;
    let mismatchCount = 0;
    for (const record of input.records) {
      const duplicate = seen.has(record.providerTransactionId);
      seen.add(record.providerTransactionId);
      const transactionRows = await tx
        .select({
          transaction: paymentTransactions,
          payment: payments,
          order: orders,
        })
        .from(paymentTransactions)
        .innerJoin(payments, eq(paymentTransactions.paymentId, payments.id))
        .innerJoin(orders, eq(payments.orderId, orders.id))
        .where(
          and(
            eq(paymentTransactions.provider, input.provider),
            eq(
              paymentTransactions.providerTransactionId,
              record.providerTransactionId,
            ),
          ),
        )
        .limit(1);
      const internal = transactionRows[0];
      const comparison = comparePaymentForReconciliation({
        providerAmount: record.amount,
        providerCurrency: record.currency,
        providerStatus: record.status,
        internalAmount: internal?.order.total,
        internalCurrency: internal?.transaction.currency,
        internalStatus: internal?.payment.status,
        paymentExists: Boolean(internal),
        duplicate,
      });
      if (comparison.classification === "matched") matchedCount += 1;
      else mismatchCount += 1;
      await tx.insert(paymentReconciliationItems).values({
        runId: run.id,
        providerTransactionId: record.providerTransactionId,
        paymentId: internal?.payment.id,
        orderId: internal?.order.id,
        classification: comparison.classification,
        providerStatus: record.status,
        internalStatus: internal?.payment.status,
        providerAmount: record.amount,
        internalAmount: internal?.order.total,
        currency: record.currency.toUpperCase(),
        details: comparison.details,
      });
    }

    const providerTransactionIds = new Set(
      input.records.map((record) => record.providerTransactionId),
    );
    const internalRows = await tx
      .select({
        transaction: paymentTransactions,
        payment: payments,
        order: orders,
      })
      .from(paymentTransactions)
      .innerJoin(payments, eq(paymentTransactions.paymentId, payments.id))
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .where(
        and(
          eq(paymentTransactions.provider, input.provider),
          gte(paymentTransactions.createdAt, input.periodStart),
          lte(paymentTransactions.createdAt, input.periodEnd),
        ),
      )
      .limit(500);
    for (const internal of internalRows) {
      const providerTransactionId = internal.transaction.providerTransactionId;
      if (
        !providerTransactionId ||
        providerTransactionIds.has(providerTransactionId)
      )
        continue;
      mismatchCount += 1;
      await tx.insert(paymentReconciliationItems).values({
        runId: run.id,
        providerTransactionId,
        paymentId: internal.payment.id,
        orderId: internal.order.id,
        classification: "missing_provider",
        providerStatus: "missing",
        internalStatus: internal.payment.status,
        providerAmount: "0.00",
        internalAmount: internal.order.total,
        currency: internal.transaction.currency,
        details: "Transação interna não apareceu no relatório do PSP",
      });
    }

    await tx
      .update(paymentReconciliationRuns)
      .set({
        status: "completed",
        matchedCount,
        mismatchCount,
        completedAt: new Date(),
      })
      .where(eq(paymentReconciliationRuns.id, run.id));
    const [completed] = await tx
      .select()
      .from(paymentReconciliationRuns)
      .where(eq(paymentReconciliationRuns.id, run.id))
      .limit(1);
    const items = await tx
      .select()
      .from(paymentReconciliationItems)
      .where(eq(paymentReconciliationItems.runId, run.id))
      .orderBy(paymentReconciliationItems.id)
      .limit(500);
    if (!completed) throw new Error("Reconciliation run disappeared");
    return { ...completed, items };
  });
}

export async function listPaymentReconciliationRuns(
  limit = 50,
  offset = 0,
): Promise<PaymentReconciliationRun[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(paymentReconciliationRuns)
    .orderBy(
      desc(paymentReconciliationRuns.createdAt),
      desc(paymentReconciliationRuns.id),
    )
    .limit(limit)
    .offset(offset);
}

export async function listPaymentReconciliationItems(
  runId: number,
  limit = 500,
): Promise<PaymentReconciliationItem[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(paymentReconciliationItems)
    .where(eq(paymentReconciliationItems.runId, runId))
    .orderBy(paymentReconciliationItems.id)
    .limit(limit);
}

export async function listCustomersForStore(
  storeId: number,
): Promise<Customer[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(customers)
    .where(eq(customers.storeId, storeId))
    .orderBy(customers.createdAt, customers.id)
    .limit(200);
}

export async function createCustomer(input: InsertCustomer): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(customers).values(input).returning({ id: customers.id });
  return getInsertId(result);
}

export async function listLedgerEntriesForStore(
  storeId: number,
): Promise<LedgerEntry[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(ledgerEntries)
    .where(eq(ledgerEntries.storeId, storeId))
    .orderBy(desc(ledgerEntries.createdAt), desc(ledgerEntries.id))
    .limit(200);
}

export async function createLedgerEntry(
  input: InsertLedgerEntry,
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0)
    throw new Error("Valor de lançamento inválido");

  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(customers)
      .where(
        sql`${customers.id} = ${input.customerId} AND ${customers.storeId} = ${input.storeId}`,
      )
      .limit(1)
      .for("update");
    const customer = rows[0];
    if (!customer) throw new Error("Cliente não pertence a esta loja");
    if (customer.status !== "active" && input.type !== "payment")
      throw new Error("Cliente bloqueado");

    const current = Number(customer.balance);
    let newBalance = Math.max(0, current - amount);
    if (input.type === "late_fee")
      throw new Error("A multa é lançada pelo próprio app no vencimento");
    if (input.type === "credit") {
      await assertFiadoNotOverdueInTx(tx, customer);
      const limit = Number(customer.creditLimit);
      if (!Number.isFinite(limit) || limit <= 0) throw new Error(NO_FIADO_LIMIT_MESSAGE);
      newBalance = current + amount;
      if (newBalance > limit) throw new Error("Lançamento excede o limite de crédito");
    } else if (input.type === "payment") {
      const decision = fiadoPaymentDecision(current, amount);
      if (!decision.ok) throw new Error(decision.message);
      newBalance = decision.newBalance;
    }

    const result = await tx
      .insert(ledgerEntries)
      .values({ ...input, balanceAfter: newBalance.toFixed(2) }).returning({ id: ledgerEntries.id });
    await tx
      .update(customers)
      .set({ balance: newBalance.toFixed(2) })
      .where(
        sql`${customers.id} = ${input.customerId} AND ${customers.storeId} = ${input.storeId}`,
      );
    return getInsertId(result);
  });
}

/**
 * A sale with, for app orders, the order's delivery fee and tip: the sale
 * total is what the customer paid, and those two go to delivery, not to the
 * store, so the sales list shows them apart (QA R3-08). Null on counter sales.
 */
export type StoreSale = Sale & {
  deliveryFee: string | null;
  tipAmount: string | null;
  couponCode: string | null;
  discount: string | null;
};

export async function listSalesForStore(storeId: number): Promise<StoreSale[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: sales.id,
      storeId: sales.storeId,
      customerId: sales.customerId,
      orderId: sales.orderId,
      total: sales.total,
      paymentMethod: sales.paymentMethod,
      note: sales.note,
      createdAt: sales.createdAt,
      deliveryFee: orders.deliveryFeeSnapshot,
      tipAmount: orders.tipAmount,
      // Coupons are not paid back to the store: the discount is out of the
      // store's part, and Vendas says so (QA R3-59).
      couponCode: orders.couponCode,
      discount: orders.discount,
    })
    .from(sales)
    .leftJoin(orders, eq(orders.id, sales.orderId))
    .where(eq(sales.storeId, storeId))
    .orderBy(desc(sales.createdAt), desc(sales.id))
    .limit(200);
}

export async function createSale(
  input: InsertSale & { creditLimit?: string | null },
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const { creditLimit: proposedLimitRaw, ...sale } = input;
  if (sale.paymentMethod !== "fiado") {
    const result = await db.insert(sales).values(sale).returning({ id: sales.id });
    return getInsertId(result);
  }
  if (!sale.customerId) throw new Error("Escolha o cliente para lançar no fiado");
  const amount = Number(sale.total);
  const proposed =
    proposedLimitRaw == null || proposedLimitRaw === "" ? null : Number(proposedLimitRaw);

  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(customers)
      .where(and(eq(customers.id, sale.customerId!), eq(customers.storeId, sale.storeId)))
      .limit(1)
      .for("update");
    const customer = rows[0];
    if (!customer) throw new Error("Cliente não pertence a esta loja");
    if (customer.status === "active") await assertFiadoNotOverdueInTx(tx, customer);
    const decision = fiadoChargeDecision({
      amount,
      balance: Number(customer.balance),
      creditLimit: Number(customer.creditLimit),
      proposedLimit: proposed,
      status: customer.status,
    });
    if (!decision.ok) throw new Error(decision.message);
    const inserted = await tx.insert(sales).values(sale).returning({ id: sales.id });
    const saleId = getInsertId(inserted);
    await tx.insert(ledgerEntries).values({
      storeId: sale.storeId,
      customerId: sale.customerId!,
      type: "credit",
      amount: amount.toFixed(2),
      balanceAfter: decision.newBalance.toFixed(2),
      note: sale.note ?? "Venda fiada",
    });
    await tx
      .update(customers)
      .set({
        creditLimit: decision.creditLimit.toFixed(2),
        balance: decision.newBalance.toFixed(2),
      })
      .where(and(eq(customers.id, customer.id), eq(customers.storeId, sale.storeId)));
    return saleId;
  });
}


/**
 * An order bought on store credit never passes through Pediu's PIX, so the
 * platform's commission is recorded at delivery as a debit of the store,
 * netted in its next payout. Recorded once per order.
 */
async function recordFiadoCommissionInTx(
  tx: DbTx,
  order: Pick<Order, "id" | "storeId" | "total">,
  paymentId: number,
) {
  const reference = `order:${order.id}:fiado-commission`;
  const [existing] = await tx
    .select({ id: financialLedger.id })
    .from(financialLedger)
    .where(eq(financialLedger.referenceId, reference))
    .limit(1);
  if (existing) return;
  const now = new Date();
  const [rule] = await tx
    .select()
    .from(commissionRules)
    .where(
      and(
        or(
          eq(commissionRules.storeId, order.storeId),
          isNull(commissionRules.storeId),
        ),
        lte(commissionRules.activeFrom, now),
        or(isNull(commissionRules.activeUntil), gt(commissionRules.activeUntil, now)),
      ),
    )
    .orderBy(desc(commissionRules.storeId), desc(commissionRules.activeFrom))
    .limit(1);
  const totalCents = Math.round(Number(order.total) * 100);
  const commissionAmount = formatCents(calculateCommissionCents(totalCents, rule));
  if (Number(commissionAmount) <= 0) return;
  await tx.insert(commissionEntries).values({
    orderId: order.id,
    paymentId,
    ruleId: rule?.id,
    grossAmount: order.total,
    commissionAmount,
  });
  await tx.insert(financialLedger).values({
    storeId: order.storeId,
    orderId: order.id,
    paymentId,
    type: "commission",
    direction: "debit",
    amount: commissionAmount,
    referenceId: reference,
    note: "Comissão da plataforma sobre pedido no fiado",
  });
}

// ---------------------------------------------------------------------------
// Store credit (fiado) policy: see server/domain/fiado-policy.ts.
// ---------------------------------------------------------------------------

async function fiadoLedgerInTx(tx: DbTx, customerId: number) {
  return tx
    .select({
      id: ledgerEntries.id,
      type: ledgerEntries.type,
      amount: ledgerEntries.amount,
      createdAt: ledgerEntries.createdAt,
      orderId: ledgerEntries.orderId,
    })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.customerId, customerId))
    .orderBy(asc(ledgerEntries.createdAt), asc(ledgerEntries.id));
}

/** New purchases on credit stop while a due date passed with money open. */
async function assertFiadoNotOverdueInTx(
  tx: DbTx,
  customer: Pick<Customer, "id" | "dueDay">,
) {
  const status = fiadoAccountStatus(
    await fiadoLedgerInTx(tx, customer.id),
    customer.dueDay,
  );
  if (status.overdue) throw new Error(overdueMessage(status));
}

/**
 * A cancelled order bought on credit leaves the customer's debt: the purchase
 * is reversed once, with the order's number, and the fiado payment is closed.
 */
async function reverseFiadoForOrderInTx(tx: DbTx, orderId: number) {
  const [payment] = await tx
    .select({ id: payments.id, status: payments.status })
    .from(payments)
    .where(and(eq(payments.orderId, orderId), eq(payments.method, "fiado")))
    .limit(1);
  if (!payment) return;
  const charges = await tx
    .select()
    .from(ledgerEntries)
    .where(eq(ledgerEntries.orderId, orderId));
  const charge = charges.find((entry) => entry.type === "credit");
  if (!charge || charges.some((entry) => entry.type === "reversal")) {
    if (payment.status === "paid")
      await tx
        .update(payments)
        .set({ status: "cancelled" })
        .where(eq(payments.id, payment.id));
    return;
  }
  const [customer] = await tx
    .select()
    .from(customers)
    .where(eq(customers.id, charge.customerId))
    .limit(1)
    .for("update");
  if (!customer) return;
  const amount = Number(charge.amount);
  const newBalance = Math.max(0, Number(customer.balance) - amount).toFixed(2);
  await tx.insert(ledgerEntries).values({
    storeId: charge.storeId,
    customerId: charge.customerId,
    orderId,
    type: "reversal",
    amount: amount.toFixed(2),
    balanceAfter: newBalance,
    note: `Pedido #${orderId} cancelado`,
  });
  await tx
    .update(customers)
    .set({ balance: newBalance })
    .where(eq(customers.id, customer.id));
  await tx
    .update(payments)
    .set({ status: "cancelled" })
    .where(eq(payments.id, payment.id));
}

export async function getFiadoLateFeePercent(storeId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  try {
    const [row] = await db
      .select({ percent: storeOps.fiadoLateFeePercent })
      .from(storeOps)
      .where(eq(storeOps.storeId, storeId))
      .limit(1);
    return clampLateFeePercent(row?.percent);
  } catch (error) {
    if (isUndefinedColumn(error)) return 0;
    throw error;
  }
}

export async function setFiadoLateFeePercent(storeId: number, percent: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const value = clampLateFeePercent(percent).toFixed(2);
  await db
    .insert(storeOps)
    .values({ storeId, fiadoLateFeePercent: value })
    .onConflictDoUpdate({
      target: storeOps.storeId,
      set: { fiadoLateFeePercent: value, updatedAt: new Date() },
    });
  return Number(value);
}

export async function setCustomerDueDay(
  storeId: number,
  customerId: number,
  dueDay: number,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(customers)
    .set({ dueDay: clampDueDay(dueDay) })
    .where(and(eq(customers.id, customerId), eq(customers.storeId, storeId)));
}

/** All ledger entries of these accounts, oldest first, grouped by account. */
export async function listFiadoLedgerByCustomer(
  customerIds: number[],
): Promise<Map<number, LedgerEntry[]>> {
  const grouped = new Map<number, LedgerEntry[]>();
  const ids = [...new Set(customerIds)];
  if (!ids.length) return grouped;
  const db = await getDb();
  if (!db) return grouped;
  const rows = await db
    .select()
    .from(ledgerEntries)
    .where(inArray(ledgerEntries.customerId, ids))
    .orderBy(asc(ledgerEntries.createdAt), asc(ledgerEntries.id));
  for (const row of rows) {
    const list = grouped.get(row.customerId) ?? [];
    list.push(row);
    grouped.set(row.customerId, list);
  }
  return grouped;
}

export async function setFiadoInvite(
  storeId: number,
  customerId: number,
  code: string,
  expiresAt: Date,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [customer] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.id, customerId), eq(customers.storeId, storeId)))
    .limit(1);
  if (!customer) throw new Error("Cliente não encontrado");
  if (customer.userId && customer.acceptedAt)
    throw new Error("Este cliente já usa o fiado pelo app");
  if (Number(customer.creditLimit) <= 0) throw new Error(NO_FIADO_LIMIT_MESSAGE);
  await db
    .update(customers)
    .set({ inviteCode: code, inviteExpiresAt: expiresAt })
    .where(eq(customers.id, customerId));
}

export async function getFiadoInvite(code: string, now = new Date()) {
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db
    .select({ customer: customers, storeName: stores.name })
    .from(customers)
    .innerJoin(stores, eq(stores.id, customers.storeId))
    .where(eq(customers.inviteCode, code))
    .limit(1);
  if (!row) return undefined;
  if (!row.customer.inviteExpiresAt || row.customer.inviteExpiresAt < now)
    return undefined;
  return {
    customerId: row.customer.id,
    storeId: row.customer.storeId,
    storeName: row.storeName,
    customerName: row.customer.name,
    creditLimit: row.customer.creditLimit,
    dueDay: row.customer.dueDay,
    lateFeePercent: await getFiadoLateFeePercent(row.customer.storeId),
  };
}

export async function acceptFiadoInvite(userId: number, code: string, now = new Date()) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const [customer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.inviteCode, code))
      .limit(1)
      .for("update");
    if (!customer || !customer.inviteExpiresAt || customer.inviteExpiresAt < now)
      throw new Error("Esse código não vale mais. Peça um novo à loja.");
    const [other] = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(
        and(
          eq(customers.storeId, customer.storeId),
          eq(customers.userId, userId),
        ),
      )
      .limit(1);
    if (other && other.id !== customer.id)
      throw new Error("Você já tem fiado nesta loja");
    await tx
      .update(customers)
      .set({
        userId,
        acceptedAt: now,
        inviteCode: null,
        inviteExpiresAt: null,
      })
      .where(eq(customers.id, customer.id));
    return { customerId: customer.id, storeId: customer.storeId };
  });
}

export async function listFiadoAccountsForUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ customer: customers, storeName: stores.name })
    .from(customers)
    .innerJoin(stores, eq(stores.id, customers.storeId))
    .where(and(eq(customers.userId, userId), sql`${customers.acceptedAt} is not null`))
    .orderBy(asc(stores.name));
}

export async function getFiadoAccountForUser(userId: number, customerId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db
    .select({ customer: customers, storeName: stores.name })
    .from(customers)
    .innerJoin(stores, eq(stores.id, customers.storeId))
    .where(
      and(
        eq(customers.id, customerId),
        eq(customers.userId, userId),
        sql`${customers.acceptedAt} is not null`,
      ),
    )
    .limit(1);
  return row;
}

export async function createFiadoPayment(input: {
  storeId: number;
  customerId: number;
  userId: number;
  amount: string;
  idempotencyKey: string;
}): Promise<FiadoPayment> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [created] = await db
    .insert(fiadoPayments)
    .values({ ...input, externalReference: `pediu-fiado-pending-${input.idempotencyKey}`.slice(0, 80) })
    .returning();
  const externalReference = `pediu-fiado-${created.id}`;
  await db
    .update(fiadoPayments)
    .set({ externalReference })
    .where(eq(fiadoPayments.id, created.id));
  return { ...created, externalReference };
}

export async function attachFiadoPaymentCharge(
  id: number,
  charge: { providerTransactionId: string; qrCode: string; qrCodeBase64?: string },
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(fiadoPayments)
    .set({
      providerTransactionId: charge.providerTransactionId,
      qrCode: charge.qrCode,
      qrCodeBase64: charge.qrCodeBase64 ?? null,
    })
    .where(eq(fiadoPayments.id, id));
}

export async function getFiadoPaymentByProvider(providerTransactionId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db
    .select()
    .from(fiadoPayments)
    .where(eq(fiadoPayments.providerTransactionId, providerTransactionId))
    .limit(1);
  return row;
}

export async function getFiadoPaymentForUser(userId: number, id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db
    .select()
    .from(fiadoPayments)
    .where(and(eq(fiadoPayments.id, id), eq(fiadoPayments.userId, userId)))
    .limit(1);
  return row;
}

/** PIX charges for store credit that were never paid and have expired. */
export async function listExpiredFiadoPayments(now = new Date()) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(fiadoPayments)
    .where(
      and(
        eq(fiadoPayments.status, "pending"),
        lte(fiadoPayments.createdAt, new Date(now.getTime() - PIX_TTL_MS)),
      ),
    )
    .limit(50);
}

/**
 * Moves a fiado PIX payment to its new status. When it becomes paid, the
 * amount comes off the customer's account (never below zero; anything above
 * the balance is recorded for the store to give back) and the store's
 * receivable is recorded for the payout.
 */
export async function applyFiadoPaymentStatus(input: {
  paymentId: number;
  status: "paid" | "failed" | "cancelled";
}): Promise<{ changed: boolean; becamePaid: boolean; overpaid: string }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const [payment] = await tx
      .select()
      .from(fiadoPayments)
      .where(eq(fiadoPayments.id, input.paymentId))
      .limit(1)
      .for("update");
    if (!payment || payment.status !== "pending")
      return { changed: false, becamePaid: false, overpaid: "0.00" };
    await tx
      .update(fiadoPayments)
      .set({
        status: input.status,
        ...(input.status === "paid" ? { paidAt: new Date() } : {}),
      })
      .where(eq(fiadoPayments.id, payment.id));
    if (input.status !== "paid")
      return { changed: true, becamePaid: false, overpaid: "0.00" };

    const [customer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.id, payment.customerId))
      .limit(1)
      .for("update");
    const amount = Number(payment.amount);
    const balance = Number(customer?.balance ?? 0);
    const applied = Math.min(amount, balance);
    const overpaid = Math.max(0, amount - applied);
    if (customer && applied > 0) {
      const newBalance = (balance - applied).toFixed(2);
      await tx.insert(ledgerEntries).values({
        storeId: payment.storeId,
        customerId: payment.customerId,
        type: "payment",
        amount: applied.toFixed(2),
        balanceAfter: newBalance,
        note: "Pagamento por PIX no app",
      });
      await tx
        .update(customers)
        .set({ balance: newBalance })
        .where(eq(customers.id, customer.id));
    }
    const reference = `fiado-payment:${payment.id}:receivable`;
    const [existing] = await tx
      .select({ id: financialLedger.id })
      .from(financialLedger)
      .where(eq(financialLedger.referenceId, reference))
      .limit(1);
    if (!existing) {
      await tx.insert(financialLedger).values({
        storeId: payment.storeId,
        type: "receivable",
        direction: "credit",
        amount: amount.toFixed(2),
        referenceId: reference,
        note:
          overpaid > 0
            ? `Fiado pago por PIX; R$ ${overpaid.toFixed(2)} acima do saldo para devolver ao cliente`
            : "Fiado pago por PIX no app",
      });
    }
    return { changed: true, becamePaid: true, overpaid: overpaid.toFixed(2) };
  });
}

/** Accounts linked in the app with money open: the reminder sweep reads these. */
export async function listFiadoAccountsForNotices() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      customer: customers,
      storeName: stores.name,
      ownerId: stores.ownerId,
    })
    .from(customers)
    .innerJoin(stores, eq(stores.id, customers.storeId))
    .where(
      and(
        sql`${customers.userId} is not null`,
        sql`${customers.acceptedAt} is not null`,
        gt(customers.balance, "0"),
      ),
    )
    .limit(1000);
}

/** Records a notice once per account, due date and kind; false if it was already sent. */
export async function claimFiadoNotice(
  customerId: number,
  dueDate: string,
  kind: "reminder_before" | "reminder_due" | "overdue",
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const inserted = await db
    .insert(fiadoNotices)
    .values({ customerId, dueDate, kind })
    .onConflictDoNothing()
    .returning({ id: fiadoNotices.id });
  return inserted.length > 0;
}

/**
 * The store's late fee for one passed due date, charged once. It reads the
 * account again inside the transaction, so a payment made meanwhile counts.
 */
export async function applyFiadoLateFee(
  customerId: number,
  dueDate: string,
  percent: number,
  now = new Date(),
): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  return db.transaction(async (tx) => {
    const [customer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.id, customerId))
      .limit(1)
      .for("update");
    if (!customer) return null;
    const status: FiadoAccountStatus = fiadoAccountStatus(
      await fiadoLedgerInTx(tx, customer.id),
      customer.dueDay,
      now,
    );
    if (!status.overdue || status.overdueSince !== dueDate) return null;
    const fee = lateFeeCents(status.overduePrincipal, percent);
    if (fee <= 0) return null;
    const claimed = await tx
      .insert(fiadoNotices)
      .values({ customerId, dueDate, kind: "late_fee" })
      .onConflictDoNothing()
      .returning({ id: fiadoNotices.id });
    if (!claimed.length) return null;
    const amount = (fee / 100).toFixed(2);
    const newBalance = (Number(customer.balance) + fee / 100).toFixed(2);
    await tx.insert(ledgerEntries).values({
      storeId: customer.storeId,
      customerId: customer.id,
      type: "late_fee",
      amount,
      balanceAfter: newBalance,
      note: `Multa do vencimento de ${dueDate.slice(8, 10)}/${dueDate.slice(5, 7)}`,
    });
    await tx
      .update(customers)
      .set({ balance: newBalance })
      .where(eq(customers.id, customer.id));
    return amount;
  });
}

/** Every store's fiado accounts, for the admin's totals per store. */
export async function listFiadoAccountsForAdmin() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ customer: customers, storeName: stores.name })
    .from(customers)
    .innerJoin(stores, eq(stores.id, customers.storeId))
    .orderBy(asc(stores.name))
    .limit(2000);
}

export async function registerPushToken(input: InsertPushToken): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .insert(pushTokens)
    .values(input)
    .onConflictDoUpdate({
      target: pushTokens.token,
      set: { userId: input.userId, platform: input.platform },
    });
}

export async function listPushTokensForUser(
  userId: number,
): Promise<PushToken[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(pushTokens).where(eq(pushTokens.userId, userId));
}

export async function createNotification(
  input: InsertNotification,
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(notifications).values(input).returning({ id: notifications.id });
  return getInsertId(result);
}

export async function createNotificationWithOutbox(input: {
  notification: InsertNotification;
  payload: string;
}): Promise<{ notificationId: number; outboxId: number }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const notificationResult = await tx
      .insert(notifications)
      .values(input.notification).returning({ id: notifications.id });
    const notificationId = getInsertId(notificationResult);
    const outboxResult = await tx.insert(notificationOutbox).values({
      notificationId,
      userId: input.notification.userId,
      payload: input.payload,
    }).returning({ id: notificationOutbox.id });
    return { notificationId, outboxId: getInsertId(outboxResult) };
  });
}

export async function enqueueNotificationOutbox(input: {
  notificationId: number;
  userId: number;
  payload: string;
}): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(notificationOutbox).values(input).returning({ id: notificationOutbox.id });
  return getInsertId(result);
}

export async function claimNotificationOutbox(
  now = new Date(),
): Promise<NotificationOutbox | undefined> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const staleBefore = new Date(
    now.getTime() - NOTIFICATION_OUTBOX_LOCK_TIMEOUT_MS,
  );
  return db.transaction(async (tx) => {
    await tx
      .update(notificationOutbox)
      .set({ status: "pending", lockedAt: null })
      .where(
        and(
          eq(notificationOutbox.status, "processing"),
          lte(notificationOutbox.lockedAt, staleBefore),
        ),
      );
    const candidate = (
      await tx
        .select()
        .from(notificationOutbox)
        .where(
          and(
            eq(notificationOutbox.status, "pending"),
            lte(notificationOutbox.availableAt, now),
          ),
        )
        .orderBy(notificationOutbox.availableAt, notificationOutbox.id)
        .for("update")
        .limit(1)
    )[0];
    if (!candidate) return undefined;
    await tx
      .update(notificationOutbox)
      .set({
        status: "processing",
        lockedAt: now,
        attemptCount: sql`${notificationOutbox.attemptCount} + 1`,
      })
      .where(
        and(
          eq(notificationOutbox.id, candidate.id),
          eq(notificationOutbox.status, "pending"),
        ),
      );
    const claimed = (
      await tx
        .select()
        .from(notificationOutbox)
        .where(eq(notificationOutbox.id, candidate.id))
        .limit(1)
    )[0];
    return claimed;
  });
}

export async function markNotificationOutboxSent(
  outboxId: number,
  sentAt = new Date(),
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(notificationOutbox)
    .set({ status: "sent", lockedAt: null, sentAt, lastError: null })
    .where(
      and(
        eq(notificationOutbox.id, outboxId),
        eq(notificationOutbox.status, "processing"),
      ),
    );
}

export async function markNotificationOutboxSkipped(
  outboxId: number,
  reason: string,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(notificationOutbox)
    .set({ status: "skipped", lockedAt: null, lastError: reason })
    .where(
      and(
        eq(notificationOutbox.id, outboxId),
        eq(notificationOutbox.status, "processing"),
      ),
    );
}

export async function markNotificationOutboxFailed(
  outbox: NotificationOutbox,
  error: string,
  now = new Date(),
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const retryAt = nextNotificationAttemptAt(now, outbox.attemptCount);
  const terminal = !shouldRetryNotification(outbox.attemptCount);
  await db
    .update(notificationOutbox)
    .set({
      status: terminal ? "failed" : "pending",
      availableAt: retryAt,
      lockedAt: null,
      lastError: error.slice(0, 500),
    })
    .where(
      and(
        eq(notificationOutbox.id, outbox.id),
        eq(notificationOutbox.status, "processing"),
      ),
    );
}

export async function listNotificationsForUser(
  userId: number,
  limit = 50,
  offset = 0,
): Promise<Notification[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(Math.min(limit, 100))
    .offset(Math.max(offset, 0));
}

export async function markNotificationRead(
  userId: number,
  notificationId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      sql`${notifications.id} = ${notificationId} AND ${notifications.userId} = ${userId}`,
    );
}

export async function getNotificationPreferences(
  userId: number,
): Promise<NotificationPreferences> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId))
    .limit(1);
  if (current[0]) return current[0];
  // First read: promotions start off (opt-in). Rows already saved keep their values.
  await db
    .insert(notificationPreferences)
    .values({ userId, ...DEFAULT_NOTIFICATION_PREFERENCES })
    .onConflictDoNothing({ target: notificationPreferences.userId });
  const created = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId))
    .limit(1);
  if (!created[0])
    throw new Error("Notification preferences not found after creation");
  return created[0];
}

export async function updateNotificationPreferences(
  userId: number,
  input: Partial<
    Pick<
      NotificationPreferences,
      "orderUpdates" | "supportMessages" | "promotions" | "pushEnabled"
    >
  >,
): Promise<NotificationPreferences> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await getNotificationPreferences(userId);
  await db
    .update(notificationPreferences)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(notificationPreferences.id, current.id));
  const updated = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.id, current.id))
    .limit(1);
  if (!updated[0])
    throw new Error("Notification preferences not found after update");
  return updated[0];
}

export async function ensureLoyaltyAccount(
  userId: number,
): Promise<LoyaltyAccount> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(loyaltyAccounts)
    .where(eq(loyaltyAccounts.userId, userId))
    .limit(1);
  if (existing[0]) return existing[0];
  await db
    .insert(loyaltyAccounts)
    .values({ userId })
    .onConflictDoUpdate({
      target: loyaltyAccounts.userId,
      set: { userId },
    });
  const created = await db
    .select()
    .from(loyaltyAccounts)
    .where(eq(loyaltyAccounts.userId, userId))
    .limit(1);
  if (!created[0]) throw new Error("Conta de fidelidade não encontrada");
  return created[0];
}

export async function getLoyaltySummary(userId: number) {
  const account = await ensureLoyaltyAccount(userId);
  const next = pointsToNextTier(account.lifetimePoints);
  return {
    points: account.points,
    lifetimePoints: account.lifetimePoints,
    tier: account.tier as LoyaltyTier,
    tierLabel: LOYALTY_TIER_LABELS[account.tier as LoyaltyTier],
    progress: progressToNextTier(account.lifetimePoints),
    nextTier: next.nextTier,
    nextTierLabel: next.nextTier ? LOYALTY_TIER_LABELS[next.nextTier] : null,
    pointsToNextTier: next.pointsNeeded,
    redeemBlockPoints: 100,
    redeemCreditBrl: "5.00",
  };
}

export async function listLoyaltyHistory(
  userId: number,
  limit = 50,
  offset = 0,
): Promise<LoyaltyLedgerEntry[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(loyaltyLedger)
    .where(eq(loyaltyLedger.userId, userId))
    .orderBy(desc(loyaltyLedger.createdAt), desc(loyaltyLedger.id))
    .limit(Math.min(limit, 100))
    .offset(Math.max(offset, 0));
}

/**
 * Saves the Club reward under a fresh code inside the redemption transaction.
 * A clash with an existing code (in any case) is very unlikely with 40 random
 * bits; it is retried rather than failing the redemption. ON CONFLICT keeps a
 * concurrent clash from aborting the transaction.
 */
async function insertClubCoupon(
  tx: DbTx,
  userId: number,
  creditAmount: string,
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateClubCouponCode();
    const clash = await tx
      .select({ id: coupons.id })
      .from(coupons)
      .where(couponCodeMatches(code))
      .limit(1);
    if (clash[0]) continue;
    const inserted = await tx
      .insert(coupons)
      .values({
        code,
        type: "fixed",
        value: creditAmount,
        minSubtotal: "0.00",
        maxDiscount: creditAmount,
        active: 1,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60_000),
        ownerUserId: userId,
        isPublic: 0,
        usageLimit: 1,
      })
      .onConflictDoNothing({ target: coupons.code })
      .returning({ code: coupons.code });
    if (inserted[0]) return inserted[0].code;
  }
  throw new Error("Não foi possível gerar o cupom agora. Tente de novo.");
}

/** Club rewards this customer can still use, newest first. */
export async function listOwnedCoupons(userId: number, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      code: coupons.code,
      type: coupons.type,
      value: coupons.value,
      // "Seus cupons" says the minimum and the cap, like Vantagens (QA R3-39).
      minSubtotal: coupons.minSubtotal,
      maxDiscount: coupons.maxDiscount,
      expiresAt: coupons.expiresAt,
    })
    .from(coupons)
    .where(
      and(
        eq(coupons.ownerUserId, userId),
        eq(coupons.active, 1),
        or(isNull(coupons.expiresAt), gt(coupons.expiresAt, new Date())),
        or(
          isNull(coupons.usageLimit),
          sql`${coupons.usedCount} < ${coupons.usageLimit}`,
        ),
      ),
    )
    .orderBy(desc(coupons.createdAt), desc(coupons.id))
    .limit(Math.min(Math.max(limit, 1), 50));
}

export async function redeemLoyaltyPoints(
  userId: number,
  blocks = 1,
  idempotencyKey: string,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const duplicateResult = (existing: LoyaltyLedgerEntry, balance: number) => ({
    duplicate: true as const,
    pointsSpent: existing.points,
    creditAmount: ((existing.points / 100) * 5).toFixed(2),
    couponCode: existing.note?.replace("coupon:", "") ?? null,
    balance,
  });

  try {
    return await db.transaction(async (tx) => {
      // Upsert locks the unique user key; FOR UPDATE serializes concurrent
      // redemptions against the same balance.
      await tx
        .insert(loyaltyAccounts)
        .values({ userId })
        .onConflictDoUpdate({
          target: loyaltyAccounts.userId,
          set: { userId },
        });
      const account = (
        await tx
          .select()
          .from(loyaltyAccounts)
          .where(eq(loyaltyAccounts.userId, userId))
          .for("update")
          .limit(1)
      )[0];
      if (!account) throw new Error("Conta de fidelidade não encontrada");

      const existing = (
        await tx
          .select()
          .from(loyaltyLedger)
          .where(eq(loyaltyLedger.idempotencyKey, idempotencyKey))
          .for("update")
          .limit(1)
      )[0];
      if (existing) {
        if (existing.userId !== userId)
          throw new Error("Chave de idempotência já usada por outro usuário");
        return duplicateResult(existing, account.points);
      }

      const plan = planLoyaltyRedeem(account.points, blocks);
      if (!plan.ok) throw new Error(plan.reason);
      const couponCode = await insertClubCoupon(
        tx,
        userId,
        plan.creditAmount,
      );

      const newPoints = account.points - plan.pointsSpent;
      await tx
        .update(loyaltyAccounts)
        .set({ points: newPoints, updatedAt: new Date() })
        .where(eq(loyaltyAccounts.id, account.id));
      await tx.insert(loyaltyLedger).values({
        accountId: account.id,
        userId,
        direction: "debit",
        points: plan.pointsSpent,
        reason: "redeem",
        note: `coupon:${couponCode}`,
        idempotencyKey,
      });

      return {
        duplicate: false as const,
        pointsSpent: plan.pointsSpent,
        creditAmount: plan.creditAmount,
        couponCode,
        balance: newPoints,
      };
    });
  } catch (error) {
    // A concurrent request can win the unique ledger constraint after this
    // transaction started. Resolve that retry only for the same user.
    if (isUniqueConstraintError(error)) {
      const existing = await db
        .select()
        .from(loyaltyLedger)
        .where(eq(loyaltyLedger.idempotencyKey, idempotencyKey))
        .limit(1);
      if (existing[0]) {
        if (existing[0].userId !== userId)
          throw new Error("Chave de idempotência já usada por outro usuário");
        const account = await ensureLoyaltyAccount(userId);
        return duplicateResult(existing[0], account.points);
      }
    }
    throw error;
  }
}

/** Credits Club points after a delivered order. Tip is excluded from eligible spend. */
export async function creditLoyaltyForDeliveredOrder(
  orderId: number,
): Promise<{ credited: boolean; points: number }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const idempotencyKey = `loyalty-earn-order-${orderId}`;
  const existing = await db
    .select()
    .from(loyaltyLedger)
    .where(eq(loyaltyLedger.idempotencyKey, idempotencyKey))
    .limit(1);
  if (existing[0]) return { credited: false, points: existing[0].points };

  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  const order = orderRows[0];
  if (!order || order.status !== "Entregue")
    return { credited: false, points: 0 };
  const eligible = Math.max(
    0,
    Number(order.total) - Number(order.tipAmount ?? 0),
  );

  return db.transaction(async (tx) => {
    const concurrent = await tx
      .select()
      .from(loyaltyLedger)
      .where(eq(loyaltyLedger.idempotencyKey, idempotencyKey))
      .for("update")
      .limit(1);
    if (concurrent[0]) return { credited: false, points: concurrent[0].points };

    // The unique-key upsert plus row lock prevents two delivered orders from
    // losing points while creating or updating the same account.
    await tx
      .insert(loyaltyAccounts)
      .values({ userId: order.customerId })
      .onConflictDoUpdate({
        target: loyaltyAccounts.userId,
        set: { userId: order.customerId },
      });
    const account = (
      await tx
        .select()
        .from(loyaltyAccounts)
        .where(eq(loyaltyAccounts.userId, order.customerId))
        .for("update")
        .limit(1)
    )[0];
    if (!account) throw new Error("Conta de fidelidade não encontrada");

    const points = calculateEarnPoints(eligible, account.tier as LoyaltyTier);
    if (points <= 0) return { credited: false, points: 0 };
    const lifetimePoints = account.lifetimePoints + points;
    const tier = resolveLoyaltyTier(lifetimePoints);
    await tx
      .update(loyaltyAccounts)
      .set({
        points: account.points + points,
        lifetimePoints,
        tier,
        updatedAt: new Date(),
      })
      .where(eq(loyaltyAccounts.id, account.id));
    await tx.insert(loyaltyLedger).values({
      accountId: account.id,
      userId: order.customerId,
      orderId,
      direction: "credit",
      points,
      reason: "order_delivered",
      note: `Pedido #${orderId}`,
      idempotencyKey,
    });
    return { credited: true, points };
  });
}

/** Settles a delivered-order tip exactly once; the destination is frozen on the order. */
export async function settleTipForDeliveredOrder(orderId: number): Promise<{
  settled: boolean;
  duplicate?: boolean;
  amount?: string;
  destination?: string;
  recipientUserId?: number | null;
  settlementId?: number;
}> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const idempotencyKey = `tip-settle-order-${orderId}`;
  const existing = await db
    .select()
    .from(tipSettlements)
    .where(eq(tipSettlements.idempotencyKey, idempotencyKey))
    .limit(1);
  if (existing[0])
    return {
      settled: false,
      duplicate: true,
      amount: existing[0].amount,
      destination: existing[0].destination,
      recipientUserId: existing[0].recipientUserId,
      settlementId: existing[0].id,
    };

  const order = (
    await db.select().from(orders).where(eq(orders.id, orderId)).limit(1)
  )[0];
  if (!order || order.status !== "Entregue") return { settled: false };
  const plan = planTipSettlement(
    order.tipAmount,
    order.tipDestination ?? DEFAULT_TIP_DESTINATION,
  );
  if (!plan.ok) return { settled: false };

  const assignment = await getDeliveryAssignmentByOrder(orderId);
  const store = await getStoreById(order.storeId);
  const destination = normalizeTipDestination(plan.destination);
  const recipientUserId = resolveTipRecipientUserId({
    destination,
    courierUserId: assignment?.courierId,
    storeOwnerId: store?.ownerId,
  });

  return db.transaction(async (tx) => {
    const concurrent = await tx
      .select()
      .from(tipSettlements)
      .where(eq(tipSettlements.idempotencyKey, idempotencyKey))
      .for("update")
      .limit(1);
    if (concurrent[0])
      return {
        settled: false,
        duplicate: true,
        amount: concurrent[0].amount,
        destination: concurrent[0].destination,
        recipientUserId: concurrent[0].recipientUserId,
        settlementId: concurrent[0].id,
      };

    const result = await tx
      .insert(tipSettlements)
      .values({
        orderId,
        storeId: order.storeId,
        amount: plan.amount,
        destination,
        recipientUserId,
        status: "settled",
        idempotencyKey,
        note: plan.note,
        settledAt: new Date(),
      })
      .returning({ id: tipSettlements.id });
    const settlementId = getInsertId(result);
    if (destination === "store") {
      await tx.insert(financialLedger).values({
        storeId: order.storeId,
        orderId,
        type: "tip",
        direction: "credit",
        amount: plan.amount,
        currency: "BRL",
        referenceId: idempotencyKey,
        note: plan.note,
      });
    }
    return {
      settled: true,
      amount: plan.amount,
      destination,
      recipientUserId,
      settlementId,
    };
  });
}

export async function getTipSettlementForOrder(
  orderId: number,
): Promise<TipSettlement | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(tipSettlements)
    .where(eq(tipSettlements.orderId, orderId))
    .limit(1);
  return rows[0];
}

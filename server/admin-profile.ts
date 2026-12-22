import { and, desc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  accountRoles,
  adminAuditLogs,
  courierEarnings,
  courierProfiles,
  customers,
  deliveryAssignments,
  orderReviews,
  orders,
  reviewReports,
  storeOps,
  stores,
  supportTickets,
  users,
} from "../drizzle/schema";
import { maskDocument } from "../shared/admin-profile";
import { getDb, getUserProfile, listAdminAuditLogs, updateUserProfile } from "./db";
import { normalizePhone } from "./password-auth";
import { getStoreRatingSummary } from "./review-moderation";

/**
 * One account as the Pediu team sees it in the Panel: who it is, what it did
 * as a customer, its store and its courier profile if it has them, the
 * reviews it wrote and received, its support tickets and the team's own
 * history about it. Read only: nobody signs in as the person from here.
 */

const RECENT = 10;

type ReviewRow = {
  id: number;
  orderId: number;
  target: string;
  rating: number;
  comment: string | null;
  hidden: boolean;
  createdAt: Date;
  /** The store the order was from (reviews written) or the author (reviews received). */
  otherName: string | null;
};

function toNumber(value: unknown) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

export async function getAdminUserProfile(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const [account] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      loginMethod: users.loginMethod,
      createdAt: users.createdAt,
      lastSignedIn: users.lastSignedIn,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!account) return undefined;

  const author = alias(users, "review_author");

  const [roleRows, [orderStats], recentOrders, written, [reports], fiado, [store], [courier], tickets] =
    await Promise.all([
      db.select({ role: accountRoles.role }).from(accountRoles).where(eq(accountRoles.userId, userId)),
      db
        .select({
          total: sql<number>`count(*)::int`,
          delivered: sql<number>`count(*) filter (where ${orders.status} = 'Entregue')::int`,
          cancelled: sql<number>`count(*) filter (where ${orders.status} = 'Cancelado')::int`,
          spent: sql<string | null>`sum(${orders.total}) filter (where ${orders.status} = 'Entregue')`,
          lastAt: sql<Date | null>`max(${orders.createdAt})`.mapWith(orders.createdAt),
        })
        .from(orders)
        .where(eq(orders.customerId, userId)),
      db
        .select({
          id: orders.id,
          status: orders.status,
          total: orders.total,
          createdAt: orders.createdAt,
          storeName: stores.name,
        })
        .from(orders)
        .innerJoin(stores, eq(stores.id, orders.storeId))
        .where(eq(orders.customerId, userId))
        .orderBy(desc(orders.createdAt), desc(orders.id))
        .limit(RECENT),
      db
        .select({
          id: orderReviews.id,
          orderId: orderReviews.orderId,
          target: orderReviews.target,
          rating: orderReviews.rating,
          comment: orderReviews.comment,
          hiddenAt: orderReviews.hiddenAt,
          createdAt: orderReviews.createdAt,
          otherName: stores.name,
        })
        .from(orderReviews)
        .innerJoin(orders, eq(orders.id, orderReviews.orderId))
        .innerJoin(stores, eq(stores.id, orders.storeId))
        .where(eq(orderReviews.userId, userId))
        .orderBy(desc(orderReviews.createdAt), desc(orderReviews.id))
        .limit(RECENT),
      db
        .select({ made: sql<number>`count(*)::int` })
        .from(reviewReports)
        .where(eq(reviewReports.reporterId, userId)),
      db
        .select({
          id: customers.id,
          storeName: stores.name,
          balance: customers.balance,
          creditLimit: customers.creditLimit,
          status: customers.status,
        })
        .from(customers)
        .innerJoin(stores, eq(stores.id, customers.storeId))
        .where(eq(customers.userId, userId)),
      db
        .select({
          id: stores.id,
          name: stores.name,
          phone: stores.phone,
          address: stores.address,
          taxId: stores.taxId,
          taxIdKind: stores.taxIdKind,
          responsibleName: stores.responsibleName,
          kind: stores.kind,
          isOpen: stores.isOpen,
          createdAt: stores.createdAt,
          approvalStatus: storeOps.approvalStatus,
          pausedUntil: storeOps.pausedUntil,
        })
        .from(stores)
        .leftJoin(storeOps, eq(storeOps.storeId, stores.id))
        .where(eq(stores.ownerId, userId))
        .limit(1),
      db
        .select({
          id: courierProfiles.id,
          status: courierProfiles.status,
          statusReason: courierProfiles.statusReason,
          vehicleType: courierProfiles.vehicleType,
          vehiclePlate: courierProfiles.vehiclePlate,
          phone: courierProfiles.phone,
          cpf: courierProfiles.cpf,
          documentNumber: courierProfiles.documentNumber,
          availability: courierProfiles.availability,
          approvedAt: courierProfiles.approvedAt,
          createdAt: courierProfiles.createdAt,
        })
        .from(courierProfiles)
        .where(eq(courierProfiles.userId, userId))
        .limit(1),
      db
        .select({
          id: supportTickets.id,
          subject: supportTickets.subject,
          status: supportTickets.status,
          orderId: supportTickets.orderId,
          updatedAt: supportTickets.updatedAt,
        })
        .from(supportTickets)
        .where(eq(supportTickets.userId, userId))
        .orderBy(desc(supportTickets.updatedAt))
        .limit(RECENT),
    ]);

  let storeSection = null;
  if (store) {
    const [[storeOrders], rating, received] = await Promise.all([
      db
        .select({
          total: sql<number>`count(*)::int`,
          delivered: sql<number>`count(*) filter (where ${orders.status} = 'Entregue')::int`,
          cancelled: sql<number>`count(*) filter (where ${orders.status} = 'Cancelado')::int`,
        })
        .from(orders)
        .where(eq(orders.storeId, store.id)),
      getStoreRatingSummary(store.id),
      db
        .select({
          id: orderReviews.id,
          orderId: orderReviews.orderId,
          target: orderReviews.target,
          rating: orderReviews.rating,
          comment: orderReviews.comment,
          hiddenAt: orderReviews.hiddenAt,
          createdAt: orderReviews.createdAt,
          otherName: author.name,
        })
        .from(orderReviews)
        .innerJoin(orders, eq(orders.id, orderReviews.orderId))
        .leftJoin(author, eq(author.id, orderReviews.userId))
        .where(and(eq(orders.storeId, store.id), eq(orderReviews.target, "store")))
        .orderBy(desc(orderReviews.createdAt), desc(orderReviews.id))
        .limit(RECENT),
    ]);
    const { taxId, ...rest } = store;
    storeSection = {
      ...rest,
      taxIdMasked: maskDocument(taxId),
      approvalStatus: store.approvalStatus ?? "approved",
      orders: {
        total: toNumber(storeOrders?.total),
        delivered: toNumber(storeOrders?.delivered),
        cancelled: toNumber(storeOrders?.cancelled),
      },
      rating,
      reviewsReceived: received.map(toReviewRow),
    };
  }

  let courierSection = null;
  if (courier) {
    const courierReviewsWhere = and(
      eq(orderReviews.target, "courier"),
      eq(deliveryAssignments.courierId, userId),
    )!;
    const [[deliveries], [earned], [rating], received] = await Promise.all([
      db
        .select({ delivered: sql<number>`count(*) filter (where ${deliveryAssignments.status} = 'delivered')::int` })
        .from(deliveryAssignments)
        .where(eq(deliveryAssignments.courierId, userId)),
      db
        .select({ total: sql<string | null>`sum(${courierEarnings.amount})` })
        .from(courierEarnings)
        .where(eq(courierEarnings.courierUserId, userId)),
      db
        .select({
          average: sql<string | null>`avg(${orderReviews.rating})`,
          count: sql<number>`count(*)::int`,
        })
        .from(orderReviews)
        .innerJoin(deliveryAssignments, eq(deliveryAssignments.orderId, orderReviews.orderId))
        .where(and(courierReviewsWhere, isNull(orderReviews.hiddenAt))),
      db
        .select({
          id: orderReviews.id,
          orderId: orderReviews.orderId,
          target: orderReviews.target,
          rating: orderReviews.rating,
          comment: orderReviews.comment,
          hiddenAt: orderReviews.hiddenAt,
          createdAt: orderReviews.createdAt,
          otherName: author.name,
        })
        .from(orderReviews)
        .innerJoin(deliveryAssignments, eq(deliveryAssignments.orderId, orderReviews.orderId))
        .leftJoin(author, eq(author.id, orderReviews.userId))
        .where(courierReviewsWhere)
        .orderBy(desc(orderReviews.createdAt), desc(orderReviews.id))
        .limit(RECENT),
    ]);
    const count = toNumber(rating?.count);
    const average = rating?.average == null ? null : Number(rating.average);
    const { cpf, documentNumber, ...rest } = courier;
    courierSection = {
      ...rest,
      cpfMasked: maskDocument(cpf),
      cnhMasked: maskDocument(documentNumber),
      deliveries: toNumber(deliveries?.delivered),
      earnings: toNumber(earned?.total).toFixed(2),
      rating: { average: count > 0 && Number.isFinite(average) ? average : null, count },
      reviewsReceived: received.map(toReviewRow),
    };
  }

  // The team's history about this person: their account, store, courier
  // profile, the reviews they wrote or received and their tickets.
  const reviewIds = [
    ...written.map((row) => row.id),
    ...(storeSection?.reviewsReceived.map((row) => row.id) ?? []),
    ...(courierSection?.reviewsReceived.map((row) => row.id) ?? []),
  ];
  const about: SQL[] = [
    and(eq(adminAuditLogs.entityType, "user"), eq(adminAuditLogs.entityId, userId))!,
  ];
  if (store) about.push(and(eq(adminAuditLogs.entityType, "store"), eq(adminAuditLogs.entityId, store.id))!);
  if (courier)
    about.push(
      and(eq(adminAuditLogs.entityType, "courier_profile"), eq(adminAuditLogs.entityId, courier.id))!,
    );
  if (reviewIds.length)
    about.push(and(eq(adminAuditLogs.entityType, "review"), inArray(adminAuditLogs.entityId, reviewIds))!);
  if (tickets.length)
    about.push(
      and(
        eq(adminAuditLogs.entityType, "support_ticket"),
        inArray(adminAuditLogs.entityId, tickets.map((ticket) => ticket.id)),
      )!,
    );
  const history = await listAdminAuditLogs(30, 0, or(...about));

  const roles = new Set<string>(roleRows.map((row) => row.role));
  if (!roles.size) roles.add(account.role === "user" ? "customer" : account.role);

  return {
    account: { ...account, roles: [...roles] },
    customer: {
      orders: {
        total: toNumber(orderStats?.total),
        delivered: toNumber(orderStats?.delivered),
        cancelled: toNumber(orderStats?.cancelled),
        spent: toNumber(orderStats?.spent).toFixed(2),
        lastAt: orderStats?.lastAt ?? null,
      },
      recentOrders,
      reviewsWritten: written.map(toReviewRow),
      reportsMade: toNumber(reports?.made),
      fiado,
    },
    store: storeSection,
    courier: courierSection,
    tickets,
    history,
  };
}

function toReviewRow(row: {
  id: number;
  orderId: number;
  target: string;
  rating: number;
  comment: string | null;
  hiddenAt: Date | null;
  createdAt: Date;
  otherName: string | null;
}): ReviewRow {
  const { hiddenAt, ...rest } = row;
  return { ...rest, hidden: Boolean(hiddenAt) };
}

export type AdminUserProfile = NonNullable<Awaited<ReturnType<typeof getAdminUserProfile>>>;

/**
 * Name and phone of an account. E-mail and password stay with the person:
 * the e-mail is how they sign in and get a new password.
 */
export async function updateAccountContact(
  userId: number,
  input: { name?: string; phone?: string | null },
) {
  const before = await getUserProfile(userId);
  if (!before) return undefined;
  const patch: { name?: string; phone?: string | null } = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.phone !== undefined) patch.phone = normalizePhone(input.phone);
  const after = await updateUserProfile(userId, patch);
  return { before, after };
}

/** Name and phone a store shows to customers. */
export async function updateStoreContact(
  storeId: number,
  input: { name?: string; phone?: string | null },
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [before] = await db
    .select({ id: stores.id, name: stores.name, phone: stores.phone, ownerId: stores.ownerId })
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);
  if (!before) return undefined;
  const patch: { name?: string; phone?: string | null } = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.phone !== undefined) patch.phone = normalizePhone(input.phone);
  const [after] = await db
    .update(stores)
    .set(patch)
    .where(eq(stores.id, storeId))
    .returning({ id: stores.id, name: stores.name, phone: stores.phone, ownerId: stores.ownerId });
  return { before, after };
}

/**
 * The admin removes one review (it leaves every listing and average) or puts
 * it back. Open reports about a removed review are closed as "removed".
 */
export async function setReviewHiddenByAdmin(input: {
  reviewId: number;
  hidden: boolean;
  adminId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const [review] = await tx
      .select({
        id: orderReviews.id,
        orderId: orderReviews.orderId,
        authorId: orderReviews.userId,
        target: orderReviews.target,
        hiddenAt: orderReviews.hiddenAt,
      })
      .from(orderReviews)
      .where(eq(orderReviews.id, input.reviewId))
      .limit(1);
    if (!review) return undefined;
    const now = new Date();
    await tx
      .update(orderReviews)
      .set({ hiddenAt: input.hidden ? (review.hiddenAt ?? now) : null })
      .where(eq(orderReviews.id, review.id));
    if (input.hidden) {
      await tx
        .update(reviewReports)
        .set({ status: "removed", resolvedBy: input.adminId, resolvedAt: now })
        .where(and(eq(reviewReports.reviewId, review.id), eq(reviewReports.status, "open")));
    }
    return {
      reviewId: review.id,
      orderId: review.orderId,
      authorId: review.authorId,
      target: review.target,
      wasHidden: Boolean(review.hiddenAt),
    };
  });
}

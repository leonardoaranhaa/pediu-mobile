import { and, desc, eq, gte, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { orderReviews, orders, reviewReports, stores, users } from "../drizzle/schema";
import type { ReviewReportReason, ReviewReportStatus } from "../shared/review-reports";
import { getDb } from "./db";
import { isUniqueConstraintError } from "./domain/idempotency";

/**
 * Reviews and their reports (Google Play UGC policy). A review leaves every
 * listing and average once the admin removes it (hiddenAt), and leaves the
 * screen of whoever reported it right away.
 */

/** A store's own reviews (not product or courier ones) that the admin has not removed. */
export function storeRatingWhere(storeId: number): SQL {
  return and(
    eq(orders.storeId, storeId),
    eq(orderReviews.target, "store"),
    isNull(orderReviews.hiddenAt),
  )!;
}

/**
 * The store reviews one viewer may read: not removed by the admin, with a
 * comment, and not reported by this viewer (hidden for them at once).
 */
export function visibleStoreReviewsWhere(storeId: number, viewerId?: number | null): SQL {
  return and(
    storeRatingWhere(storeId),
    sql`nullif(btrim(${orderReviews.comment}), '') is not null`,
    viewerId
      ? sql`not exists (select 1 from ${reviewReports} where ${reviewReports.reviewId} = ${orderReviews.id} and ${reviewReports.reporterId} = ${viewerId})`
      : undefined,
  )!;
}

export type VisibleStoreReview = {
  id: number;
  userId: number;
  rating: number;
  comment: string | null;
  createdAt: Date;
  authorName: string | null;
};

export async function listVisibleStoreReviews(input: {
  storeId: number;
  viewerId?: number | null;
  limit: number;
}): Promise<VisibleStoreReview[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: orderReviews.id,
      userId: orderReviews.userId,
      rating: orderReviews.rating,
      comment: orderReviews.comment,
      createdAt: orderReviews.createdAt,
      authorName: users.name,
    })
    .from(orderReviews)
    .innerJoin(orders, eq(orders.id, orderReviews.orderId))
    .leftJoin(users, eq(users.id, orderReviews.userId))
    .where(visibleStoreReviewsWhere(input.storeId, input.viewerId))
    .orderBy(desc(orderReviews.createdAt), desc(orderReviews.id))
    .limit(input.limit);
}

/** Average and count of the store's ratings, removed reviews left out. */
export async function getStoreRatingSummary(
  storeId: number,
): Promise<{ average: number | null; count: number }> {
  const db = await getDb();
  if (!db) return { average: null, count: 0 };
  const [row] = await db
    .select({
      average: sql<string | null>`avg(${orderReviews.rating})`,
      count: sql<number>`count(*)::int`,
    })
    .from(orderReviews)
    .innerJoin(orders, eq(orders.id, orderReviews.orderId))
    .where(storeRatingWhere(storeId));
  const count = Number(row?.count ?? 0);
  const average = row?.average == null ? null : Number(row.average);
  return { average: count > 0 && Number.isFinite(average) ? average : null, count };
}

export type ReviewForReport = {
  id: number;
  userId: number;
  orderId: number;
  target: string;
  hiddenAt: Date | null;
  storeId: number;
};

export async function getReviewForReport(reviewId: number): Promise<ReviewForReport | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db
    .select({
      id: orderReviews.id,
      userId: orderReviews.userId,
      orderId: orderReviews.orderId,
      target: orderReviews.target,
      hiddenAt: orderReviews.hiddenAt,
      storeId: orders.storeId,
    })
    .from(orderReviews)
    .innerJoin(orders, eq(orders.id, orderReviews.orderId))
    .where(eq(orderReviews.id, reviewId))
    .limit(1);
  return row;
}

export async function countReviewReportsSince(reporterId: number, since: Date): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(reviewReports)
    .where(and(eq(reviewReports.reporterId, reporterId), gte(reviewReports.createdAt, since)));
  return Number(row?.count ?? 0);
}

/** One report per person and review: a second one comes back as duplicate. */
export async function createReviewReport(input: {
  reviewId: number;
  reporterId: number;
  reason: ReviewReportReason;
  details?: string | null;
}): Promise<{ id: number | null; duplicate: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  try {
    const [row] = await db
      .insert(reviewReports)
      .values({
        reviewId: input.reviewId,
        reporterId: input.reporterId,
        reason: input.reason,
        details: input.details?.trim() || null,
      })
      .returning({ id: reviewReports.id });
    return { id: row?.id ?? null, duplicate: false };
  } catch (error) {
    if (isUniqueConstraintError(error)) return { id: null, duplicate: true };
    throw error;
  }
}

export type AdminReviewReport = {
  id: number;
  reason: string;
  details: string | null;
  status: ReviewReportStatus;
  createdAt: Date;
  resolvedAt: Date | null;
  reporterId: number;
  reporterName: string | null;
  reviewId: number;
  rating: number;
  comment: string | null;
  reviewCreatedAt: Date;
  hiddenAt: Date | null;
  authorId: number;
  authorName: string | null;
  storeId: number;
  storeName: string | null;
  reportCount: number;
};

export async function listReviewReportsForAdmin(input: {
  status: "open" | "all";
  limit: number;
  offset: number;
}): Promise<AdminReviewReport[]> {
  const db = await getDb();
  if (!db) return [];
  const reporter = alias(users, "reporter");
  const author = alias(users, "author");
  const rows = await db
    .select({
      id: reviewReports.id,
      reason: reviewReports.reason,
      details: reviewReports.details,
      status: reviewReports.status,
      createdAt: reviewReports.createdAt,
      resolvedAt: reviewReports.resolvedAt,
      reporterId: reviewReports.reporterId,
      reporterName: reporter.name,
      reviewId: orderReviews.id,
      rating: orderReviews.rating,
      comment: orderReviews.comment,
      reviewCreatedAt: orderReviews.createdAt,
      hiddenAt: orderReviews.hiddenAt,
      authorId: orderReviews.userId,
      authorName: author.name,
      storeId: orders.storeId,
      storeName: stores.name,
      reportCount: sql<number>`(select count(*)::int from ${reviewReports} as "same" where "same"."reviewId" = ${orderReviews.id})`,
    })
    .from(reviewReports)
    .innerJoin(orderReviews, eq(orderReviews.id, reviewReports.reviewId))
    .innerJoin(orders, eq(orders.id, orderReviews.orderId))
    .leftJoin(stores, eq(stores.id, orders.storeId))
    .leftJoin(reporter, eq(reporter.id, reviewReports.reporterId))
    .leftJoin(author, eq(author.id, orderReviews.userId))
    .where(input.status === "open" ? eq(reviewReports.status, "open") : undefined)
    .orderBy(desc(reviewReports.createdAt), desc(reviewReports.id))
    .limit(input.limit)
    .offset(input.offset);
  return rows.map((row) => ({ ...row, reportCount: Number(row.reportCount ?? 1) }));
}

/**
 * The admin decision on a report. "remove" hides the review for everyone,
 * with the other reviews the same person left on that order (they carry the
 * same comment); "keep" shows them again. Every report of the review takes
 * the decision, so the admin does not judge the same text twice.
 */
export async function resolveReviewReport(input: {
  reportId: number;
  decision: "remove" | "keep";
  adminId: number;
}): Promise<
  | {
      reviewId: number;
      orderId: number;
      authorId: number;
      reason: string;
      wasHidden: boolean;
      status: ReviewReportStatus;
    }
  | undefined
> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const [report] = await tx
      .select({
        reviewId: reviewReports.reviewId,
        reason: reviewReports.reason,
        orderId: orderReviews.orderId,
        authorId: orderReviews.userId,
        hiddenAt: orderReviews.hiddenAt,
      })
      .from(reviewReports)
      .innerJoin(orderReviews, eq(orderReviews.id, reviewReports.reviewId))
      .where(eq(reviewReports.id, input.reportId))
      .limit(1);
    if (!report) return undefined;
    const now = new Date();
    const status: ReviewReportStatus = input.decision === "remove" ? "removed" : "kept";
    await tx
      .update(orderReviews)
      .set({ hiddenAt: input.decision === "remove" ? (report.hiddenAt ?? now) : null })
      .where(and(eq(orderReviews.orderId, report.orderId), eq(orderReviews.userId, report.authorId)));
    await tx
      .update(reviewReports)
      .set({ status, resolvedBy: input.adminId, resolvedAt: now })
      .where(eq(reviewReports.reviewId, report.reviewId));
    return {
      reviewId: report.reviewId,
      orderId: report.orderId,
      authorId: report.authorId,
      reason: report.reason,
      wasHidden: Boolean(report.hiddenAt),
      status,
    };
  });
}

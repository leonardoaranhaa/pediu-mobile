import { PgDialect } from "drizzle-orm/pg-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../server/routers";
import * as db from "../server/db";
import * as moderation from "../server/review-moderation";
import * as push from "../server/push";
import {
  REVIEW_REPORT_DAILY_LIMIT,
  formatReviewAverage,
  reviewAuthorFirstName,
  reviewReportReasonLabel,
} from "../shared/review-reports";

const base = {
  openId: "u",
  email: "u@test.local",
  loginMethod: "test",
  lastSignedIn: new Date(),
};
const customer = { ...base, id: 20, name: "Ana Souza", role: "user" as const };
const author = { ...base, id: 21, name: "Bruno Lima", role: "user" as const };
const merchant = { ...base, id: 10, name: "Loja", role: "merchant" as const };
const admin = { ...base, id: 1, name: "Admin", role: "admin" as const };

const storeReview = {
  id: 401,
  userId: author.id,
  orderId: 101,
  target: "store",
  hiddenAt: null,
  storeId: 7,
};

const caller = (user: unknown) => appRouter.createCaller({ user } as any);
const render = (fragment: Parameters<PgDialect["sqlToQuery"]>[0]) =>
  new PgDialect().sqlToQuery(fragment);

describe("reporting a review", () => {
  afterEach(() => vi.restoreAllMocks());

  it("records one report per person and review", async () => {
    vi.spyOn(moderation, "getReviewForReport").mockResolvedValue(storeReview);
    vi.spyOn(moderation, "countReviewReportsSince").mockResolvedValue(0);
    const create = vi
      .spyOn(moderation, "createReviewReport")
      .mockResolvedValueOnce({ id: 9, duplicate: false })
      .mockResolvedValueOnce({ id: null, duplicate: true });

    await expect(
      caller(customer).pediu.experience.reviews.report({ reviewId: 401, reason: "offensive" }),
    ).resolves.toEqual({ success: true, reportId: 9 });
    expect(create).toHaveBeenCalledWith({
      reviewId: 401,
      reporterId: customer.id,
      reason: "offensive",
      details: undefined,
    });

    await expect(
      caller(customer).pediu.experience.reviews.report({ reviewId: 401, reason: "spam" }),
    ).rejects.toMatchObject({ code: "CONFLICT", message: "Você já denunciou esta avaliação." });
  });

  it("lets a merchant report a review on their store, with the optional text", async () => {
    vi.spyOn(moderation, "getReviewForReport").mockResolvedValue(storeReview);
    vi.spyOn(moderation, "countReviewReportsSince").mockResolvedValue(0);
    const create = vi
      .spyOn(moderation, "createReviewReport")
      .mockResolvedValue({ id: 10, duplicate: false });

    await caller(merchant).pediu.experience.reviews.report({
      reviewId: 401,
      reason: "other",
      details: "  Cita o nome de um funcionário  ",
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ reporterId: merchant.id, reason: "other", details: "Cita o nome de um funcionário" }),
    );
  });

  it("refuses your own review, a removed one, and reviews nobody else sees", async () => {
    const create = vi.spyOn(moderation, "createReviewReport");
    vi.spyOn(moderation, "countReviewReportsSince").mockResolvedValue(0);
    const lookup = vi.spyOn(moderation, "getReviewForReport");

    lookup.mockResolvedValueOnce(storeReview);
    await expect(
      caller(author).pediu.experience.reviews.report({ reviewId: 401, reason: "spam" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    lookup.mockResolvedValueOnce({ ...storeReview, hiddenAt: new Date() });
    await expect(
      caller(customer).pediu.experience.reviews.report({ reviewId: 401, reason: "spam" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    lookup.mockResolvedValueOnce({ ...storeReview, target: "courier" });
    await expect(
      caller(customer).pediu.experience.reviews.report({ reviewId: 401, reason: "spam" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    lookup.mockResolvedValueOnce(undefined);
    await expect(
      caller(customer).pediu.experience.reviews.report({ reviewId: 999, reason: "spam" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(create).not.toHaveBeenCalled();
  });

  it("limits how many reports one person sends in a day", async () => {
    vi.spyOn(moderation, "getReviewForReport").mockResolvedValue(storeReview);
    const count = vi
      .spyOn(moderation, "countReviewReportsSince")
      .mockResolvedValue(REVIEW_REPORT_DAILY_LIMIT);
    const create = vi.spyOn(moderation, "createReviewReport");

    await expect(
      caller(customer).pediu.experience.reviews.report({ reviewId: 401, reason: "fake" }),
    ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(count).toHaveBeenCalledWith(customer.id, expect.any(Date));
    const since = count.mock.calls[0][1] as Date;
    expect(Date.now() - since.getTime()).toBeGreaterThanOrEqual(24 * 60 * 60_000 - 1000);
    expect(create).not.toHaveBeenCalled();
  });

  it("needs a signed-in person and a known reason", async () => {
    await expect(
      caller(null).pediu.experience.reviews.report({ reviewId: 401, reason: "spam" }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(
      caller(customer).pediu.experience.reviews.report({ reviewId: 401, reason: "boring" as never }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("store reviews shown to people", () => {
  afterEach(() => vi.restoreAllMocks());

  it("leaves out removed reviews and the ones the viewer reported", () => {
    const forViewer = render(moderation.visibleStoreReviewsWhere(7, customer.id));
    expect(forViewer.sql).toContain('"pediu_order_reviews"."hiddenAt" is null');
    expect(forViewer.sql).toContain('"pediu_order_reviews"."target" = $');
    expect(forViewer.sql).toMatch(
      /not exists \(select 1 from "pediu_review_reports" where "pediu_review_reports"."reviewId" = "pediu_order_reviews"."id" and "pediu_review_reports"."reporterId" = \$\d+\)/,
    );
    expect(forViewer.params).toEqual(expect.arrayContaining([7, "store", customer.id]));

    const forGuest = render(moderation.visibleStoreReviewsWhere(7, null));
    expect(forGuest.sql).toContain('"pediu_order_reviews"."hiddenAt" is null');
    expect(forGuest.sql).not.toContain("not exists");
  });

  it("averages only the store ratings the admin has not removed", () => {
    const where = render(moderation.storeRatingWhere(7));
    expect(where.sql).toContain('"pediu_orders"."storeId" = $');
    expect(where.sql).toContain('"pediu_order_reviews"."hiddenAt" is null');
    expect(where.params).toEqual([7, "store"]);
  });

  it("asks for the viewer's list, shows first names only and marks the viewer's own review", async () => {
    vi.spyOn(moderation, "getStoreRatingSummary").mockResolvedValue({ average: 4.25, count: 4 });
    const list = vi.spyOn(moderation, "listVisibleStoreReviews").mockResolvedValue([
      { id: 401, userId: author.id, rating: 5, comment: " Muito bom ", createdAt: new Date(), authorName: "Bruno Lima" },
      { id: 402, userId: customer.id, rating: 4, comment: "Chegou quente", createdAt: new Date(), authorName: "Ana Souza" },
    ]);

    const result = await caller(customer).pediu.experience.reviews.store({ storeId: 7 });
    expect(list).toHaveBeenCalledWith({ storeId: 7, viewerId: customer.id, limit: 10 });
    expect(result.average).toBe(4.25);
    expect(result.count).toBe(4);
    expect(result.reviews).toEqual([
      expect.objectContaining({ id: 401, authorName: "Bruno", comment: "Muito bom", mine: false }),
      expect.objectContaining({ id: 402, authorName: "Ana", mine: true }),
    ]);
    expect(JSON.stringify(result)).not.toContain("Lima");
    expect(result.reviews[0]).not.toHaveProperty("userId");

    await caller(null).pediu.experience.reviews.store({ storeId: 7 });
    expect(list).toHaveBeenLastCalledWith({ storeId: 7, viewerId: null, limit: 10 });
  });

  it("keeps a removed review out of the order's review list for everyone but its author", async () => {
    const order = { id: 101, customerId: author.id, storeId: 7, status: "Entregue" } as any;
    vi.spyOn(db, "getOrderForUser").mockResolvedValue(order);
    const hidden = {
      id: 401,
      orderId: 101,
      userId: author.id,
      target: "store",
      productId: null,
      rating: 1,
      comment: "texto retirado",
      idempotencyKey: "review-101-store",
      hiddenAt: new Date(),
      createdAt: new Date(),
    };
    vi.spyOn(db, "listOrderReviews").mockResolvedValue([hidden]);
    await expect(caller(merchant).pediu.experience.reviews.list({ orderId: 101 })).resolves.toEqual([]);
    await expect(caller(author).pediu.experience.reviews.list({ orderId: 101 })).resolves.toHaveLength(1);
  });
});

describe("admin decides on reported reviews", () => {
  afterEach(() => vi.restoreAllMocks());

  it("removes the review for everyone, logs it and tells the author why", async () => {
    const resolve = vi.spyOn(moderation, "resolveReviewReport").mockResolvedValue({
      reviewId: 401,
      orderId: 101,
      authorId: author.id,
      reason: "offensive",
      wasHidden: false,
      status: "removed",
    });
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);
    const notify = vi.spyOn(push, "sendPushToUser").mockResolvedValue({} as any);

    await expect(
      caller(admin).admin.reviewReportResolve({ reportId: 9, decision: "remove" }),
    ).resolves.toMatchObject({ status: "removed" });
    expect(resolve).toHaveBeenCalledWith({ reportId: 9, decision: "remove", adminId: admin.id });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: admin.id, action: "review_removed", entityType: "review", entityId: 401 }),
    );
    expect(notify).toHaveBeenCalledWith(
      author.id,
      "Sua avaliação foi retirada",
      expect.stringContaining(reviewReportReasonLabel("offensive")),
      expect.objectContaining({ type: "review_removed" }),
    );
  });

  it("keeps the review without bothering its author", async () => {
    vi.spyOn(moderation, "resolveReviewReport").mockResolvedValue({
      reviewId: 401,
      orderId: 101,
      authorId: author.id,
      reason: "spam",
      wasHidden: false,
      status: "kept",
    });
    const audit = vi.spyOn(db, "createAdminAuditLog").mockResolvedValue(1);
    const notify = vi.spyOn(push, "sendPushToUser").mockResolvedValue({} as any);

    await caller(admin).admin.reviewReportResolve({ reportId: 9, decision: "keep" });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: "review_kept" }));
    expect(notify).not.toHaveBeenCalled();
  });

  it("answers an unknown report with not found", async () => {
    vi.spyOn(moderation, "resolveReviewReport").mockResolvedValue(undefined);
    await expect(
      caller(admin).admin.reviewReportResolve({ reportId: 404, decision: "remove" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lists the open reports by default", async () => {
    const list = vi.spyOn(moderation, "listReviewReportsForAdmin").mockResolvedValue([]);
    await caller(admin).admin.reviewReports({});
    expect(list).toHaveBeenCalledWith({ status: "open", limit: 50, offset: 0 });
  });

  it("keeps the list and the decision to admins", async () => {
    const list = vi.spyOn(moderation, "listReviewReportsForAdmin");
    const resolve = vi.spyOn(moderation, "resolveReviewReport");
    for (const user of [customer, merchant]) {
      await expect(caller(user).admin.reviewReports({})).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        caller(user).admin.reviewReportResolve({ reportId: 9, decision: "remove" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect(list).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
  });
});

describe("review report copy", () => {
  it("shows first names and a Brazilian average", () => {
    expect(reviewAuthorFirstName("  Maria  das Dores ")).toBe("Maria");
    expect(reviewAuthorFirstName(null)).toBe("Cliente");
    expect(formatReviewAverage(4.25)).toBe("4,3");
    expect(formatReviewAverage(null)).toBeNull();
    expect(reviewReportReasonLabel("personal_data")).toBe("Dados pessoais expostos");
    expect(reviewReportReasonLabel("unknown")).toBe("Outro motivo");
  });
});

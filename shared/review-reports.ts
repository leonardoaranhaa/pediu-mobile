/**
 * Reporting a review (Google Play user-generated content policy): anyone
 * signed in who sees someone else's review can report it, the review leaves
 * their screen at once, and the admin decides whether it stays or is removed
 * for everyone.
 */

export const REVIEW_REPORT_REASONS = [
  { key: "offensive", label: "Ofensivo ou discriminatório" },
  { key: "spam", label: "Spam ou propaganda" },
  { key: "personal_data", label: "Dados pessoais expostos" },
  { key: "fake", label: "Falso ou não aconteceu" },
  { key: "other", label: "Outro motivo" },
] as const;

export type ReviewReportReason = (typeof REVIEW_REPORT_REASONS)[number]["key"];

export const REVIEW_REPORT_REASON_KEYS = REVIEW_REPORT_REASONS.map((reason) => reason.key) as [
  ReviewReportReason,
  ...ReviewReportReason[],
];

/** Free text that goes with a report ("Outro motivo" or any extra detail). */
export const REVIEW_REPORT_DETAILS_MAX = 500;

/** Reports one person can send in 24 hours; stops a flood of reports from one account. */
export const REVIEW_REPORT_DAILY_LIMIT = 10;

/** Status of a report: waiting for the admin, review removed for everyone, or review kept. */
export type ReviewReportStatus = "open" | "removed" | "kept";

export const REVIEW_REPORT_STATUS_LABELS: Record<ReviewReportStatus, string> = {
  open: "Aguardando análise",
  removed: "Avaliação retirada",
  kept: "Avaliação mantida",
};

export const REVIEW_REPORT_RECEIVED = {
  title: "Recebemos sua denúncia",
  message: "A avaliação saiu da sua tela. A equipe do Pediu vai analisar e retirar se ela quebrar as regras.",
};

export function reviewReportReasonLabel(key: string | null | undefined): string {
  return REVIEW_REPORT_REASONS.find((reason) => reason.key === key)?.label ?? "Outro motivo";
}

/** Reviews show only the first name of who wrote them. */
export function reviewAuthorFirstName(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, 40) : "Cliente";
}

/** "4,6" for the store page; null when no review counts yet. */
export function formatReviewAverage(average: number | null | undefined): string | null {
  if (average == null || !Number.isFinite(average) || average <= 0) return null;
  return (Math.round(average * 10) / 10).toFixed(1).replace(".", ",");
}

import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";
import { askToJoin } from "@/components/auth-prompt";
import { Pressable } from "@/components/pressable";
import { ReviewReportSheet } from "@/components/review-report-sheet";
import { themedStyleSheet } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { THEMED_TOKENS as T } from "@/lib/themed-tokens";
import { trpc } from "@/lib/trpc";
import { formatReviewAverage } from "@/shared/review-reports";

function when(value: Date | string) {
  return new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function stars(rating: number) {
  const full = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(full) + "☆".repeat(5 - full);
}

/**
 * A store's reviews with a comment, for its page and for the merchant. Each
 * review someone else wrote has "Denunciar" (Google Play UGC policy); a
 * reported review leaves this screen at once.
 */
export function StoreReviews({
  storeId,
  emptyText,
  limit = 10,
  style,
}: {
  storeId: number;
  /** Shown when there is no review with a comment; without it the section stays out of the way. */
  emptyText?: string;
  limit?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const query = trpc.pediu.experience.reviews.store.useQuery(
    { storeId, limit },
    { enabled: Number.isInteger(storeId) && storeId > 0, staleTime: 60_000 },
  );
  const [reporting, setReporting] = useState<{ id: number; authorName: string } | null>(null);
  const [reported, setReported] = useState<number[]>([]);
  // "Recebemos sua denúncia...", on the screen where the review was (R3-05).
  const [reportNotice, setReportNotice] = useState("");

  const reviews = (query.data?.reviews ?? []).filter((review) => !reported.includes(review.id));
  const average = formatReviewAverage(query.data?.average);
  const count = query.data?.count ?? 0;

  if (!query.data && !emptyText) return null;
  if (!reviews.length && !average && !emptyText && !reportNotice) return null;

  const openReport = (review: { id: number; authorName: string }) => {
    if (!user) {
      askToJoin({ action: "account", returnTo: `/store/${storeId}` });
      return;
    }
    setReporting(review);
  };

  return (
    <View style={[styles.root, style]}>
      <Text accessibilityRole="header" style={styles.title}>
        Avaliações
      </Text>
      {average ? (
        <Text style={styles.summary} accessibilityLabel={`Nota média ${average} de 5, ${count} ${count === 1 ? "avaliação" : "avaliações"}`}>
          <Text style={styles.star}>★</Text> {average} · {count} {count === 1 ? "avaliação" : "avaliações"}
        </Text>
      ) : null}
      {reportNotice ? (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {reportNotice}
        </Text>
      ) : null}
      {query.isLoading ? <Text style={styles.muted}>Carregando avaliações...</Text> : null}
      {query.isError ? <Text style={styles.muted}>Não foi possível carregar as avaliações agora.</Text> : null}
      {query.data && !reviews.length && emptyText ? <Text style={styles.muted}>{emptyText}</Text> : null}
      {reviews.map((review) => (
        <View key={review.id} style={styles.card}>
          <View style={styles.head}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={styles.author}>{review.mine ? `${review.authorName} (você)` : review.authorName}</Text>
              <Text style={styles.meta}>
                <Text accessibilityLabel={`Nota ${review.rating} de 5`} style={styles.star}>
                  {stars(review.rating)}
                </Text>
                {`  ${when(review.createdAt)}`}
              </Text>
            </View>
            {review.mine ? null : (
              <Pressable
                accessibilityLabel={`Denunciar avaliação de ${review.authorName}`}
                accessibilityHint="Abre os motivos. A avaliação sai da sua tela depois de enviar."
                onPress={() => openReport({ id: review.id, authorName: review.authorName })}
                style={styles.report}
                hitSlop={4}
              >
                <MaterialIcons name="outlined-flag" size={18} color={T.muted} />
                <Text style={styles.reportText}>Denunciar</Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.comment}>{review.comment}</Text>
        </View>
      ))}
      <ReviewReportSheet
        review={reporting}
        onClose={() => setReporting(null)}
        onReported={(id, notice) => {
          setReporting(null);
          setReportNotice(`${notice.title}. ${notice.message}`);
          setReported((ids) => (ids.includes(id) ? ids : [...ids, id]));
          void utils.pediu.experience.reviews.store.invalidate({ storeId });
        }}
      />
    </View>
  );
}

const styles = themedStyleSheet(() => ({
  root: { gap: 10 },
  title: { fontFamily: T.fontBody, fontSize: 20, fontWeight: "900", color: T.text },
  summary: { fontFamily: T.fontBody, fontSize: 15, fontWeight: "800", color: T.text },
  star: { color: T.primary },
  muted: { fontFamily: T.fontBody, fontSize: 14, color: T.muted },
  notice: { fontFamily: T.fontBody, fontSize: 14, fontWeight: "800", lineHeight: 20, color: T.text },
  card: {
    backgroundColor: T.surface,
    borderWidth: 1,
    borderColor: T.line,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  author: { fontFamily: T.fontBody, fontSize: 15, fontWeight: "800", color: T.text },
  meta: { fontFamily: T.fontBody, fontSize: 13, color: T.muted },
  comment: { fontFamily: T.fontBody, fontSize: 15, lineHeight: 21, color: T.text },
  report: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 10,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  reportText: { fontFamily: T.fontBody, fontSize: 14, fontWeight: "800", color: T.muted },
}));

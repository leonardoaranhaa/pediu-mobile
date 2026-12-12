import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Field, PEDIU, themedStyleSheet } from "@/components/pediu-page";
import { Pressable } from "@/components/pressable";
import { edgeModalProps } from "@/components/edge-modal";
import { useDismissOnBack } from "@/hooks/use-dismiss-on-back";
import { bottomSafeInset } from "@/lib/screen-space";
import { trpc } from "@/lib/trpc";
import {
  REVIEW_REPORT_DETAILS_MAX,
  REVIEW_REPORT_REASONS,
  REVIEW_REPORT_RECEIVED,
  type ReviewReportReason,
} from "@/shared/review-reports";

export type ReviewReportNotice = { title: string; message: string };

/** Lets back (Android button, browser back, Escape) close only the sheet. */
function CloseOnBack({ onClose }: { onClose: () => void }) {
  useDismissOnBack(onClose);
  return null;
}

/**
 * "Denunciar" on someone else's review (Google Play UGC policy): pick why,
 * send, and the review leaves this person's screen at once (onReported).
 */
export function ReviewReportSheet({
  review,
  onClose,
  onReported,
}: {
  /** The review being reported; null keeps the sheet closed. */
  review: { id: number; authorName: string } | null;
  onClose: () => void;
  /**
   * Called with the review id once it is reported (now or before) and what to
   * tell the person ("Recebemos sua denúncia..."). The screen shows it in
   * place: a browser alert can be blocked or missed (R3-05).
   */
  onReported: (reviewId: number, notice: ReviewReportNotice) => void;
}) {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<ReviewReportReason | null>(null);
  const [details, setDetails] = useState("");
  const report = trpc.pediu.experience.reviews.report.useMutation();
  const reviewId = review?.id;
  const { reset } = report;
  useEffect(() => {
    setReason(null);
    setDetails("");
    reset();
  }, [reviewId, reset]);

  const send = () => {
    if (!review || !reason || report.isPending) return;
    report.mutate(
      { reviewId: review.id, reason, details: details.trim() || undefined },
      {
        onSuccess: () => onReported(review.id, REVIEW_REPORT_RECEIVED),
        onError: (error) => {
          // Reported before (another device, a retry): it is hidden for them all the same.
          if (error.data?.code === "CONFLICT" || error.data?.code === "NOT_FOUND") {
            onReported(review.id, {
              title: error.data.code === "CONFLICT" ? "Você já denunciou esta avaliação" : "Esta avaliação já saiu do ar",
              message: "Ela não aparece mais para você.",
            });
          }
        },
      },
    );
  };

  const errorCode = report.error?.data?.code;
  const showError = report.error && errorCode !== "CONFLICT" && errorCode !== "NOT_FOUND";
  const ready = Boolean(reason) && !report.isPending;

  return (
    <Modal visible={Boolean(review)} transparent animationType="slide" onRequestClose={onClose} {...edgeModalProps}>
      {review ? <CloseOnBack onClose={onClose} /> : null}
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar sem denunciar"
          style={{ flex: 1 }}
          onPress={onClose}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottomSafeInset(insets.bottom, Platform.OS) + 12 }]}
        >
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            <Text accessibilityRole="header" style={styles.title}>
              Denunciar avaliação
            </Text>
            <Text style={styles.body}>
              {review
                ? `O que há de errado na avaliação de ${review.authorName}? Ela sai da sua tela na hora e a equipe do Pediu analisa.`
                : "Ela sai da sua tela na hora e a equipe do Pediu analisa."}
            </Text>
            <Text style={styles.label}>MOTIVO</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="Motivo da denúncia" style={{ gap: 8 }}>
              {REVIEW_REPORT_REASONS.map((item) => {
                const selected = reason === item.key;
                return (
                  <Pressable
                    key={item.key}
                    accessibilityRole="radio"
                    accessibilityLabel={item.label}
                    // Both, like the theme picker: VoiceOver reads "selected", TalkBack and the web "checked" (R3-02).
                    accessibilityState={{ selected, checked: selected }}
                    onPress={() => setReason(item.key)}
                    style={[styles.option, selected && styles.optionOn]}
                  >
                    <MaterialIcons
                      name={selected ? "radio-button-checked" : "radio-button-unchecked"}
                      size={22}
                      color={selected ? PEDIU.coral : PEDIU.muted}
                    />
                    <Text style={[styles.optionText, selected && styles.optionTextOn]}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {reason === "other" ? (
              <Field
                label="CONTE O QUE ACONTECEU (OPCIONAL)"
                value={details}
                onChangeText={setDetails}
                placeholder="Ex.: cita o nome de outra pessoa"
                maxLength={REVIEW_REPORT_DETAILS_MAX}
                multiline
              />
            ) : null}
            {showError ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {report.error?.message || "Não foi possível enviar. Tente de novo."}
              </Text>
            ) : null}
            <Pressable
              accessibilityState={{ disabled: !ready }}
              disabled={!ready}
              onPress={send}
              style={[styles.confirm, !ready && styles.disabled]}
            >
              <Text style={styles.confirmText}>{report.isPending ? "Enviando..." : "Enviar denúncia"}</Text>
            </Pressable>
            <Pressable onPress={onClose} style={styles.keep}>
              <Text style={styles.keepText}>Voltar sem denunciar</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = themedStyleSheet(() => ({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: PEDIU.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: "90%",
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  title: { color: PEDIU.ink, fontSize: 22, fontWeight: "900" },
  body: { color: PEDIU.muted, fontSize: 15, lineHeight: 21 },
  label: { color: PEDIU.muted, fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  option: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PEDIU.line,
    backgroundColor: PEDIU.canvas,
  },
  optionOn: { borderColor: PEDIU.coral, backgroundColor: PEDIU.coralSoft },
  optionText: { color: PEDIU.ink, fontSize: 15, fontWeight: "700", flexShrink: 1 },
  optionTextOn: { fontWeight: "900" },
  error: { color: PEDIU.danger, fontSize: 13, fontWeight: "700" },
  confirm: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: PEDIU.coral,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: 4,
  },
  confirmText: { color: PEDIU.onPrimary, fontSize: 16, fontWeight: "900" },
  disabled: { opacity: 0.45 },
  keep: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: PEDIU.line,
    alignItems: "center",
    justifyContent: "center",
  },
  keepText: { color: PEDIU.ink, fontSize: 15, fontWeight: "800" },
}));

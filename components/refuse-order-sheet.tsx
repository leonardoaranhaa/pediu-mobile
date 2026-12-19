import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Modal, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Field } from "@/components/pediu-page";
import { Pressable } from "@/components/pressable";
import { edgeModalProps } from "@/components/edge-modal";
import { useDismissOnBack } from "@/hooks/use-dismiss-on-back";
import { bottomSafeInset } from "@/lib/screen-space";
import { useAppPreferences } from "@/lib/app-preferences";
import type { AppTheme } from "@/lib/app-preferences-core";
import { STORE_REFUSAL_REASONS, STORE_REFUSAL_REASON_MAX } from "@/shared/order-cancel";

const OTHER = "__other__";

/** Lets back (Android button, browser back, Escape) close only the sheet. */
function CloseOnBack({ onClose }: { onClose: () => void }) {
  useDismissOnBack(onClose);
  return null;
}

/**
 * Asks before the store refuses an order: one tap on "Recusar" no longer
 * cancels it. The store picks why (the customer reads it) and confirms.
 */
export function RefuseOrderSheet({
  order,
  busy = false,
  onConfirm,
  onClose,
}: {
  /** The order being refused; null keeps the sheet closed. */
  order: { id: number; customerName?: string | null } | null;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { theme } = useAppPreferences();
  const styles = useMemo(() => sheetStyles(theme), [theme]);
  const [choice, setChoice] = useState<string>("");
  const [other, setOther] = useState("");
  const orderId = order?.id;
  useEffect(() => {
    setChoice("");
    setOther("");
  }, [orderId]);
  const reason = choice === OTHER ? other.trim() : choice;
  const ready = Boolean(reason) && !busy;
  return (
    <Modal
      visible={Boolean(order)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      {...edgeModalProps}
    >
      {order ? <CloseOnBack onClose={onClose} /> : null}
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar sem recusar"
          style={{ flex: 1 }}
          onPress={onClose}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottomSafeInset(insets.bottom, Platform.OS) + 12 }]}
        >
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            <Text accessibilityRole="header" style={styles.title}>
              {order ? `Recusar o pedido #${order.id}?` : "Recusar o pedido?"}
            </Text>
            <Text style={styles.body}>
              {order?.customerName?.trim()
                ? `${order.customerName.trim()} recebe o motivo e o pedido é cancelado. Não dá para desfazer.`
                : "O cliente recebe o motivo e o pedido é cancelado. Não dá para desfazer."}
            </Text>
            <Text style={styles.label}>POR QUE A LOJA VAI RECUSAR?</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="Motivo da recusa" style={{ gap: 8 }}>
              {[...STORE_REFUSAL_REASONS, OTHER].map((item) => {
                const selected = choice === item;
                const label = item === OTHER ? "Outro motivo" : item;
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: selected, selected }}
                    aria-checked={selected}
                    onPress={() => setChoice(item)}
                    style={[styles.option, selected && styles.optionOn]}
                  >
                    <MaterialIcons
                      name={selected ? "radio-button-checked" : "radio-button-unchecked"}
                      size={22}
                      color={selected ? theme.primary : theme.muted}
                    />
                    <Text style={[styles.optionText, selected && styles.optionTextOn]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {choice === OTHER ? (
              <Field
                label="ESCREVA O MOTIVO"
                value={other}
                onChangeText={setOther}
                placeholder="Ex.: Sem entregador agora"
                maxLength={STORE_REFUSAL_REASON_MAX}
                autoFocus
              />
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !ready }}
              disabled={!ready}
              onPress={() => onConfirm(reason)}
              style={[styles.confirm, !ready && styles.disabled]}
            >
              {/* Off until a reason is chosen: say what is missing instead of a faded "Recusar" (QA R3-14). */}
              <Text style={styles.confirmText}>
                {busy
                  ? "Recusando..."
                  : !choice
                    ? "Escolha um motivo"
                    : !reason
                      ? "Escreva o motivo"
                      : "Recusar pedido"}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.keep}>
              <Text style={styles.keepText}>Voltar sem recusar</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// Built from the theme in context, so the sheet always matches the screen under it.
function sheetStyles(theme: AppTheme) {
  return StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: theme.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: "90%",
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  title: { color: theme.ink, fontSize: 22, fontWeight: "900" },
  body: { color: theme.muted, fontSize: 15, lineHeight: 21 },
  label: { color: theme.muted, fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  option: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.canvas,
  },
  optionOn: { borderColor: theme.primary, backgroundColor: theme.primarySoft },
  optionText: { color: theme.ink, fontSize: 15, fontWeight: "700", flexShrink: 1 },
  optionTextOn: { fontWeight: "900" },
  confirm: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: theme.danger,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: 4,
  },
  // Card color on danger: light on the light-mode red, dark on the dark-mode coral.
  confirmText: { color: theme.card, fontSize: 16, fontWeight: "900" },
  disabled: { opacity: 0.45 },
  keep: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: theme.line,
    alignItems: "center",
    justifyContent: "center",
  },
  keepText: { color: theme.ink, fontSize: 15, fontWeight: "800" },
  });
}

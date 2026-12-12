import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { EmptyState } from "@/components/pediu/empty-state";
import { Field, Page, PEDIU, s } from "@/components/pediu-page";
import { useIsOnline } from "@/hooks/use-is-online";
import { adminListView, type AdminListQuery } from "@/lib/admin-list-state";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";
import { REVIEW_REASON_MAX, reviewReasonError } from "@/shared/admin-review";

/** Loading and "not for you" states shared by every admin screen. */
export function AdminGate({
  title,
  loading,
  allowed,
  children,
}: {
  title: string;
  loading: boolean;
  allowed: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  if (loading)
    return (
      <Page title={title} eyebrow="PAINEL DO PEDIU">
        <ActivityIndicator color={PEDIU.coral} />
      </Page>
    );
  if (!allowed)
    return (
      <Page title="Acesso restrito" eyebrow="PAINEL DO PEDIU">
        <EmptyState
          icon="lock-outline"
          title="Só a equipe do Pediu"
          body="Esta área é usada pela equipe do Pediu para cuidar de lojas, pedidos e entregadores."
          actionLabel="Voltar"
          onAction={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        />
      </Page>
    );
  return <>{children}</>;
}

/**
 * Loading, "no connection", "could not load" and empty for an admin list, so a
 * list that did not load never reads as "nothing to review" (QA R3-17).
 * `what` completes "Não deu para carregar …". Renders nothing once rows are in,
 * apart from a short note when they may be out of date.
 */
export function AdminListState({
  query,
  what,
  empty,
}: {
  query: AdminListQuery;
  what: string;
  empty: ReactNode;
}) {
  const view = adminListView(query, useIsOnline());
  const retry = () => void query.refetch();
  if (view === "rows" || view === "none") return null;
  if (view === "rows-offline" || view === "rows-error")
    return (
      <Text accessibilityRole="alert" style={styles.staleNote}>
        {view === "rows-offline"
          ? "Sem conexão: esta lista pode estar desatualizada. Ela atualiza sozinha quando a internet voltar."
          : "Não deu para atualizar esta lista agora. O que aparece pode estar desatualizado."}
      </Text>
    );
  if (view === "loading") return <ActivityIndicator color={PEDIU.coral} />;
  if (view === "offline")
    return (
      <EmptyState
        icon="wifi-off"
        title="Sem conexão"
        body={`Não deu para carregar ${what}. Confira a internet: a lista também volta sozinha quando a conexão voltar.`}
        actionLabel="Tentar de novo"
        onAction={retry}
      />
    );
  if (view === "error")
    return (
      <EmptyState
        icon="cloud-off"
        title={`Não foi possível carregar ${what}`}
        body="O servidor não respondeu. Isso não quer dizer que a lista está vazia. Tente de novo em instantes."
        actionLabel="Tentar de novo"
        onAction={retry}
      />
    );
  return <>{empty}</>;
}

export type ChipTone = "neutral" | "selected" | "positive" | "accent" | "danger";

/** A 48dp chip for admin filters and quick actions. */
export function AdminChip({
  label,
  onPress,
  tone = "neutral",
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  tone?: ChipTone;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const filled = tone !== "neutral";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, selected: tone === "selected" }}
      style={[
        styles.chip,
        tone === "selected" && styles.chipSelected,
        tone === "positive" && styles.chipPositive,
        tone === "accent" && styles.chipAccent,
        tone === "danger" && styles.chipDanger,
        disabled && { opacity: 0.5 },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          filled && styles.chipTextFilled,
          tone === "accent" && { color: THEMED_TOKENS.accentFg },
          tone === "danger" && { color: THEMED_TOKENS.error },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Inline confirmation for a decision the other person will feel (refusing a
 * store, suspending a courier). It says what happens and asks for the reason
 * the store owner or courier will read in the app.
 */
export function ReasonPanel({
  title,
  body,
  confirmLabel,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const problem = reviewReasonError(reason);
  const submit = () => {
    setTouched(true);
    if (!problem) onConfirm(reason.trim());
  };
  return (
    <View style={styles.panel} accessibilityLiveRegion="polite">
      <Text style={s.rowTitle}>{title}</Text>
      <Text style={s.muted}>{body}</Text>
      <Field
        label="MOTIVO (A PESSOA VAI LER)"
        value={reason}
        onChangeText={setReason}
        placeholder="Ex.: Cardápio sem preços. Corrija e peça uma nova análise."
        multiline
        maxLength={REVIEW_REASON_MAX}
        error={touched && problem ? problem : error ?? undefined}
      />
      <View style={styles.panelActions}>
        <AdminChip label="Cancelar" onPress={onCancel} disabled={busy} />
        <AdminChip
          label={busy ? "Salvando..." : confirmLabel}
          tone="danger"
          onPress={submit}
          disabled={busy}
        />
      </View>
    </View>
  );
}

const styles = themedStyleSheet(() => ({
  chip: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEMED_TOKENS.line,
    backgroundColor: THEMED_TOKENS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  chipSelected: { backgroundColor: THEMED_TOKENS.ink, borderColor: THEMED_TOKENS.ink },
  chipPositive: { backgroundColor: THEMED_TOKENS.success, borderColor: THEMED_TOKENS.success },
  chipAccent: { backgroundColor: THEMED_TOKENS.accent, borderColor: THEMED_TOKENS.accent },
  chipDanger: { borderColor: THEMED_TOKENS.error, borderWidth: 2 },
  chipText: { color: THEMED_TOKENS.text, fontSize: 13, fontWeight: "800" },
  chipTextFilled: { color: THEMED_TOKENS.inkFg },
  panel: {
    gap: 10,
    marginTop: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEMED_TOKENS.error,
    backgroundColor: THEMED_TOKENS.canvas,
  },
  staleNote: { color: THEMED_TOKENS.error, fontSize: 13, fontWeight: "700" },
  panelActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" },
}));

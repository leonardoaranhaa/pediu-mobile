import { MaterialIcons } from "@expo/vector-icons";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { OrdersOfflineNotice } from "@/components/orders-offline-notice";
import { Pressable } from "@/components/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAssistantConversation } from "@/hooks/use-assistant-conversation";
import { useAuth } from "@/hooks/use-auth";
import { useDismissOnBack } from "@/hooks/use-dismiss-on-back";
import { useIsOnline } from "@/hooks/use-is-online";
import { ASSISTANT_CONFIRMATION_DROPPED, assistantAnsweredLabel, assistantHistory, type ChatBubble } from "@/lib/assistant-conversation";
import { bottomSafeInset } from "@/lib/screen-space";
import { cartLineKey, type CartProduct } from "@/lib/cart";
import { useAppPreferences } from "@/lib/app-preferences";
import { placeholderColor } from "@/lib/app-preferences-core";
import { isNetworkError, userFacingError } from "@/lib/user-message";
import { useCart } from "@/providers/cart-provider";
import { trpc } from "@/lib/trpc";
import type {
  AssistantCard,
  AssistantClientAction,
  AssistantNavigation,
  AssistantPending,
  AssistantTurn,
} from "@/shared/assistant";
import { ASSISTANT_SIMPLE_NOTE, ASSISTANT_UNAVAILABLE } from "@/shared/assistant";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

type Audience = "guest" | "customer" | "merchant" | "courier";

// Every suggestion is answered from the app's data even without the AI model (R2-16).
const CHIPS: Record<Audience, string[]> = {
  guest: ["O que tem perto?", "Buscar pizza", "Doces perto de mim"],
  customer: [
    "O que tem perto?",
    "Ver meus pedidos",
    "Repetir último pedido",
    "O que tem na sacola?",
    "Meus cupons",
    "Quero uma pizza",
  ],
  merchant: ["Pedidos de agora", "Vendas de hoje", "Pausar a loja"],
  courier: ["Entregas para mim", "Quanto ganhei hoje?", "Ficar disponível"],
};

function greeting(audience: Audience, simple: boolean) {
  if (audience === "merchant") {
    return simple
      ? "Posso mostrar os pedidos de agora e as vendas de hoje."
      : "Posso cuidar dos pedidos, da loja e das vendas. O que você precisa?";
  }
  if (audience === "courier") return "Posso mostrar as entregas e o que você ganhou hoje.";
  if (audience === "guest") {
    return simple
      ? "Posso mostrar as lojas abertas e buscar pratos. Para pedir, entre na sua conta."
      : "Posso buscar lojas e produtos. Para pedir, entre na sua conta.";
  }
  return simple
    ? "Posso mostrar o que tem perto, seus pedidos, a sacola e os cupons. Toque numa sugestão ou escreva o nome de um prato."
    : "Pode falar o que quer pedir. Eu monto a sacola com você.";
}

const VOICE_OFF =
  "A voz está indisponível agora porque o assistente inteligente está desligado. Escreva sua mensagem ou toque numa sugestão.";
const VOICE_OFFLINE = "Sem conexão: a voz precisa de internet. Escreva sua mensagem.";

/** What a browser's speech recognition error means for the person (R2-62). */
function webVoiceProblem(code: string | undefined) {
  if (code === "not-allowed" || code === "service-not-allowed") {
    return "O navegador não deixou usar o microfone. Libere o microfone para este site ou escreva sua mensagem.";
  }
  if (code === "no-speech") return "Não ouvi nada. Toque no microfone e fale de novo, ou escreva.";
  if (code === "audio-capture") return "Não encontrei um microfone neste aparelho. Escreva sua mensagem.";
  if (code === "network") return VOICE_OFFLINE;
  if (code === "aborted") return "";
  return "A voz está indisponível agora. Escreva sua mensagem.";
}

type Voice = "idle" | "asking" | "listening" | "transcribing";

type WebRecognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
};

function nextId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * What was typed and not sent, per account and role, kept while the app is
 * open: closing the chat with back no longer loses it (QA R3-57).
 */
const unsentDrafts = new Map<string, string>();

export function AssistantChat({
  audience,
  onClose,
  onNavigate,
  onLeave,
}: {
  audience: Audience;
  onClose: () => void;
  onNavigate?: (target: AssistantNavigation) => void;
  /**
   * Called when a link opens another screen, so the host can open the chat
   * again when the person comes back (QA R3-57).
   */
  onLeave?: () => void;
}) {
  const { theme } = useAppPreferences();
  const cart = useCart();
  const { user, isAuthenticated } = useAuth();
  const insets = useSafeAreaInsets();
  const online = useIsOnline();
  // Back (Android button, browser back, Escape) closes only this sheet.
  useDismissOnBack(onClose);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  // Fail at once without internet instead of waiting in silence (R2-17).
  const chat = trpc.pediu.assistant.chat.useMutation({ networkMode: "always" });
  const confirm = trpc.pediu.assistant.confirm.useMutation({ networkMode: "always" });
  const cancel = trpc.pediu.assistant.cancel.useMutation({ networkMode: "always" });
  const transcribe = trpc.pediu.voice.transcribe.useMutation({ networkMode: "always" });
  const status = trpc.pediu.assistant.status.useQuery(undefined, {
    staleTime: 5 * 60_000,
    retry: false,
  });
  const [lastTurnSimple, setLastTurnSimple] = useState(false);
  const simpleMode = status.data?.smart === false || lastTurnSimple;
  const draftKey = `${user?.id ?? "visitante"}:${audience}`;
  const [draft, setDraftState] = useState(() => unsentDrafts.get(draftKey) ?? "");
  const setDraft = (value: string) => {
    setDraftState(value);
    if (value) unsentDrafts.set(draftKey, value);
    else unsentDrafts.delete(draftKey);
  };
  // Kept on the phone per account, so closing the chat or the app keeps it (R2-63).
  const { bubbles, setBubbles } = useAssistantConversation(user?.id, audience);
  const [voice, setVoice] = useState<Voice>("idle");
  const [voiceNote, setVoiceNote] = useState("");
  const recognitionRef = useRef<WebRecognition | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  // The "no internet" voice notice goes away once the connection is back (QA R3-56).
  useEffect(() => {
    if (online) setVoiceNote((note) => (note === VOICE_OFFLINE ? "" : note));
  }, [online]);
  // A notice below the thread shrinks it: keep the last message in view (QA R3-56).
  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [voiceNote, online]);
  const busy = chat.isPending || confirm.isPending || cancel.isPending || transcribe.isPending;
  const listening = voice === "listening" || recorderState.isRecording;

  useEffect(
    () => () => {
      recognitionRef.current?.abort?.();
      recognitionRef.current = null;
    },
    [],
  );

  const cartPayload = useMemo(
    () =>
      cart.items.map((item) => ({
        productId: item.id,
        quantity: item.quantity,
        optionIds: item.options?.map((option) => option.id),
        note: item.note,
        name: item.name,
        storeName: item.storeName,
      })),
    [cart.items],
  );

  const say = (text: string) =>
    setBubbles((current) => [...current, { id: nextId(), role: "assistant", text, local: true }]);

  const applyActions = (actions: AssistantClientAction[]) => {
    for (const action of actions) {
      if (action.type === "add") {
        const result = cart.addItem(action.product as CartProduct, action.quantity);
        if (!result.ok && result.error) say(result.error ?? "Não consegui atualizar a sacola.");
      } else if (action.type === "remove") {
        cart.removeItem(cartLineKey({ id: action.productId, options: (action.optionIds ?? []).map((id) => ({ id, groupId: 0, groupName: "", name: "", priceDelta: "0" })) }));
      } else if (action.quantity <= 0) {
        cart.removeItem(cartLineKey({ id: action.productId, options: (action.optionIds ?? []).map((id) => ({ id, groupId: 0, groupName: "", name: "", priceDelta: "0" })) }));
      } else {
        cart.updateQuantity(
          cartLineKey({ id: action.productId, options: (action.optionIds ?? []).map((id) => ({ id, groupId: 0, groupName: "", name: "", priceDelta: "0" })) }),
          action.quantity,
        );
      }
    }
  };

  /**
   * Opens what the answer points to. The sheet closes first: on a phone a
   * modal would stay on top of the screen it opens.
   */
  const follow = (target?: AssistantNavigation) => {
    if (!target) return;
    onClose();
    // These open another screen; back from it comes back to the chat.
    if (!onNavigate || !["orders", "cart", "catalog", "store_orders"].includes(target.screen)) onLeave?.();
    if (target.screen === "search") {
      router.navigate((target.query ? { pathname: "/search", params: { q: target.query } } : "/search") as never);
      return;
    }
    if (target.screen === "coupons") return router.navigate("/coupons" as never);
    if (target.screen === "login") return router.navigate("/login" as never);
    if (target.screen === "help") return router.navigate("/help" as never);
    if (onNavigate) {
      onNavigate(target);
      return;
    }
    if (target.screen === "track" && target.orderId) {
      router.push({ pathname: "/order/track", params: { orderId: String(target.orderId) } });
    }
    if (target.screen === "orders") router.push("/orders" as never);
    if (target.screen === "cart") router.push("/cart" as never);
    if (target.screen === "catalog") router.push("/seller/catalog" as never);
    if (target.screen === "store_orders") router.push("/seller/orders" as never);
    // From the courier's own screen this stays there instead of stacking a copy.
    if (target.screen === "courier") router.navigate("/courier");
  };

  /** A store or product card opens its page, so an answer always leads somewhere. */
  const openCard = (card: AssistantCard) => {
    onClose();
    onLeave?.();
    // An order card opens the order (QA R3-57).
    if (card.orderId) {
      router.push({ pathname: "/order/track", params: { orderId: String(card.orderId) } });
      return;
    }
    if (card.productId) {
      router.push({ pathname: "/product/[id]", params: { id: String(card.productId) } } as never);
    } else if (card.storeId) {
      router.push({ pathname: "/store/[id]", params: { id: String(card.storeId) } } as never);
    }
  };

  const showTurn = (turn: AssistantTurn) => {
    applyActions(turn.clientActions ?? []);
    setLastTurnSimple(Boolean(turn.simple));
    setBubbles((current) => [
      ...current,
      {
        id: nextId(),
        role: "assistant",
        text: turn.reply || ASSISTANT_UNAVAILABLE,
        cards: turn.cards,
        pending: turn.pendingConfirmation,
        navigation: turn.navigation,
      },
    ]);
  };

  const markFailed = (id: string, failed: ChatBubble["failed"]) =>
    setBubbles((current) => current.map((item) => (item.id === id ? { ...item, failed } : item)));

  /**
   * Sends a message. Without internet the message stays in the chat as
   * "não enviada" with "Enviar de novo"; nothing is lost and the assistant
   * is never blamed for the network (R2-17).
   */
  const send = async (text: string, options: { fromDraft?: boolean; retryOf?: string } = {}) => {
    const content = text.trim();
    // While an answer is on its way the typed text stays in the field.
    if (!content || busy) return;
    const mine: ChatBubble = { id: nextId(), role: "user", text: content };
    const kept = options.retryOf ? bubbles.filter((item) => item.id !== options.retryOf) : bubbles;
    const history = assistantHistory([...kept, mine]);
    setBubbles((current) => [...current.filter((item) => item.id !== options.retryOf), mine]);
    if (options.fromDraft) setDraft("");
    if (!online) {
      markFailed(mine.id, "offline");
      return;
    }
    try {
      const turn = await chat.mutateAsync({ messages: history, cart: cartPayload });
      showTurn(turn);
    } catch (error) {
      if (isNetworkError(error)) {
        markFailed(mine.id, "offline");
        return;
      }
      markFailed(mine.id, "error");
      say(userFacingError(error));
    }
  };
  const sendRef = useRef(send);
  sendRef.current = send;

  // A used question loses its buttons, so they no longer look active (QA R4-06).
  const markAnswered = (id: string, answered: "confirmed" | "cancelled") =>
    setBubbles((current) =>
      current.map((item) => (item.id === id ? { ...item, pending: undefined, answered } : item)),
    );

  const onConfirm = async (bubbleId: string, pending: AssistantPending) => {
    try {
      const turn = await confirm.mutateAsync({ token: pending.token, cart: cartPayload });
      markAnswered(bubbleId, "confirmed");
      showTurn(turn);
    } catch (error) {
      say(
        isNetworkError(error)
          ? "Sem conexão com a internet. Nada foi confirmado; toque em Confirmar de novo quando a conexão voltar."
          : "Não consegui confirmar agora. Tente de novo.",
      );
    }
  };

  const onCancel = async (bubbleId: string, pending: AssistantPending) => {
    try {
      const turn = await cancel.mutateAsync({ token: pending.token });
      markAnswered(bubbleId, "cancelled");
      showTurn(turn);
    } catch {
      say("Nada foi alterado.");
    }
  };

  const toggleWebVoice = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const RecognitionConstructor =
      (globalThis as { SpeechRecognition?: new () => WebRecognition }).SpeechRecognition ||
      (globalThis as { webkitSpeechRecognition?: new () => WebRecognition }).webkitSpeechRecognition;
    if (!RecognitionConstructor) {
      setVoiceNote("A voz não está disponível neste navegador. Escreva sua mensagem.");
      return;
    }
    if (!online) {
      setVoiceNote(VOICE_OFFLINE);
      return;
    }
    let recognition: WebRecognition;
    try {
      recognition = new RecognitionConstructor();
    } catch {
      setVoiceNote("A voz está indisponível agora. Escreva sua mensagem.");
      return;
    }
    let heard = false;
    let problem = false;
    recognition.lang = "pt-BR";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? "";
      if (!transcript) return;
      heard = true;
      setVoiceNote("");
      void sendRef.current(transcript);
    };
    recognition.onerror = (event) => {
      problem = true;
      setVoiceNote(webVoiceProblem(event.error));
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setVoice("idle");
      if (!heard && !problem) setVoiceNote("Não ouvi nada. Toque no microfone e fale de novo, ou escreva.");
    };
    try {
      recognition.start();
      recognitionRef.current = recognition;
      setVoice("listening");
      setVoiceNote("Ouvindo… Fale agora. Toque no microfone para parar.");
    } catch {
      setVoice("idle");
      setVoiceNote("Não consegui ligar o microfone. Escreva sua mensagem.");
    }
  };

  /** The microphone always says what is happening: asking, listening, or why not (R2-62). */
  const toggleMic = async () => {
    if (Platform.OS === "web") {
      toggleWebVoice();
      return;
    }
    if (recorderState.isRecording) {
      setVoice("transcribing");
      setVoiceNote("Entendendo o que você falou…");
      try {
        await recorder.stop();
        const uri = recorder.uri;
        if (!uri) throw new Error("");
        const audioBase64 = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const heard = await transcribe.mutateAsync({ audioBase64, mimeType: "audio/m4a" });
        setVoice("idle");
        setVoiceNote("");
        await sendRef.current(heard.text);
      } catch (error) {
        setVoice("idle");
        setVoiceNote(
          isNetworkError(error)
            ? "Sem conexão: o áudio não foi enviado. Escreva sua mensagem ou fale de novo quando a conexão voltar."
            : error instanceof Error && error.message
              ? userFacingError(error)
              : "Não consegui ouvir. Pode escrever?",
        );
      }
      return;
    }
    // Voice on the phone is transcribed by the AI model, for signed-in accounts.
    if (status.data?.smart === false) {
      setVoiceNote(VOICE_OFF);
      return;
    }
    if (!isAuthenticated) {
      setVoiceNote("Para falar com o assistente, entre na sua conta. Por enquanto, escreva sua mensagem.");
      return;
    }
    if (!online) {
      setVoiceNote(VOICE_OFFLINE);
      return;
    }
    setVoice("asking");
    setVoiceNote("O Pediu vai pedir para usar o microfone. Ele só grava enquanto você fala.");
    const permission = await requestRecordingPermissionsAsync().catch(() => null);
    if (!permission?.granted) {
      setVoice("idle");
      setVoiceNote(
        permission?.canAskAgain === false
          ? "O microfone está bloqueado para o Pediu. Libere nas configurações do celular ou escreva sua mensagem."
          : "Sem acesso ao microfone. Toque no microfone de novo para permitir, ou escreva sua mensagem.",
      );
      return;
    }
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setVoice("listening");
      setVoiceNote("Ouvindo… Toque em parar quando terminar.");
    } catch {
      setVoice("idle");
      setVoiceNote("Não consegui ligar o microfone. Escreva sua mensagem.");
    }
  };

  const startOver = () => {
    setBubbles([]);
    setVoiceNote("");
  };

  const offlineQuery = {
    fetchStatus: "idle" as const,
    isError: chat.isError,
    error: chat.error,
  };

  return (
    <KeyboardAvoidingView
      style={[styles.backdrop, { paddingTop: Math.max(insets.top, 12) }]}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
    >
      <View style={[styles.sheet, { backgroundColor: theme.card, paddingBottom: bottomSafeInset(insets.bottom, Platform.OS) }]}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.kicker, { color: theme.primary }]}>PEDIU</Text>
            <Text style={[styles.title, { color: theme.ink }]}>Fale com o Pediu</Text>
          </View>
          {bubbles.length ? (
            <Pressable accessibilityLabel="Começar nova conversa" onPress={startOver} disabled={busy} style={styles.iconButton}>
              <MaterialIcons name="add-comment" size={22} color={theme.ink} />
            </Pressable>
          ) : null}
          <Pressable accessibilityLabel="Fechar assistente" onPress={onClose} style={styles.iconButton}>
            <MaterialIcons name="close" size={24} color={theme.ink} />
          </Pressable>
        </View>
        {simpleMode ? (
          <View style={[styles.note, { backgroundColor: theme.canvas, borderColor: theme.line }]}>
            <MaterialIcons name="info-outline" size={18} color={theme.muted} />
            <Text style={[styles.noteText, { color: theme.ink }]}>{ASSISTANT_SIMPLE_NOTE}</Text>
          </View>
        ) : null}
        <OrdersOfflineNotice
          query={offlineQuery}
          message="Suas mensagens ficam guardadas aqui. Toque em Enviar de novo quando a conexão voltar."
        />
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.thread}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.bubble, styles.assistantBubble, { backgroundColor: theme.canvas, borderColor: theme.line }]}>
            <Text style={[styles.bubbleText, { color: theme.ink }]}>{greeting(audience, simpleMode)}</Text>
          </View>
          {bubbles.map((bubble) => (
            <View key={bubble.id} style={{ gap: 4 }}>
              <View
                style={[
                  styles.bubble,
                  bubble.role === "user"
                    ? { backgroundColor: theme.primary, alignSelf: "flex-end", opacity: bubble.failed ? 0.75 : 1 }
                    : [styles.assistantBubble, { backgroundColor: theme.canvas, borderColor: theme.line }],
                ]}
              >
                <Text style={[styles.bubbleText, { color: bubble.role === "user" ? theme.onPrimary : theme.ink }]}>
                  {bubble.text}
                </Text>
                {bubble.cards?.map((card, index) => {
                  const opens = Boolean(card.productId || card.storeId || card.orderId);
                  const body = (
                    <>
                      <Text style={[styles.cardTitle, { color: theme.ink }]}>{card.title}</Text>
                      {card.subtitle ? <Text style={{ color: theme.muted }}>{card.subtitle}</Text> : null}
                      <View style={styles.cardMeta}>
                        {card.amount ? <Text style={{ color: theme.ink, fontWeight: "700" }}>{card.amount}</Text> : null}
                        {card.badge ? <Text style={{ color: theme.primary }}>{card.badge}</Text> : null}
                      </View>
                    </>
                  );
                  const key = `${bubble.id}-${card.productId ?? card.storeId ?? index}-${index}`;
                  return opens ? (
                    <Pressable
                      key={key}
                      accessibilityLabel={`${card.title}${card.subtitle ? `, ${card.subtitle}` : ""}`}
                      accessibilityHint={card.orderId ? "Abre o pedido" : card.productId ? "Abre o produto" : "Abre a loja"}
                      onPress={() => openCard(card)}
                      style={[styles.card, { borderColor: theme.line, backgroundColor: theme.card }]}
                    >
                      {body}
                    </Pressable>
                  ) : (
                    <View key={key} style={[styles.card, { borderColor: theme.line, backgroundColor: theme.card }]}>
                      {body}
                    </View>
                  );
                })}
                {bubble.answered && !bubble.pending ? (
                  <Text style={{ color: theme.muted, fontWeight: "700" }}>{assistantAnsweredLabel(bubble.answered)}</Text>
                ) : null}
                {bubble.confirmationDropped && !bubble.pending && !bubble.answered ? (
                  <Text style={{ color: theme.muted, fontWeight: "700" }}>{ASSISTANT_CONFIRMATION_DROPPED}</Text>
                ) : null}
                {bubble.pending ? (
                  <View style={styles.confirmRow}>
                    <Pressable
                      accessibilityLabel="Confirmar"
                      style={[styles.confirm, { backgroundColor: theme.primary }]}
                      disabled={busy}
                      onPress={() => void onConfirm(bubble.id, bubble.pending!)}
                    >
                      <Text style={[styles.confirmText, { color: theme.onPrimary }]}>Confirmar</Text>
                    </Pressable>
                    <Pressable
                      accessibilityLabel="Cancelar"
                      style={[styles.confirm, { backgroundColor: theme.canvas, borderWidth: 1, borderColor: theme.line }]}
                      disabled={busy}
                      onPress={() => void onCancel(bubble.id, bubble.pending!)}
                    >
                      <Text style={{ color: theme.ink, fontWeight: "700" }}>Cancelar</Text>
                    </Pressable>
                  </View>
                ) : null}
                {bubble.navigation ? (
                  <Pressable onPress={() => follow(bubble.navigation)} style={styles.link}>
                    <Text style={[styles.linkText, { color: theme.primary }]}>{bubble.navigation.label}</Text>
                    <MaterialIcons name="arrow-forward" size={18} color={theme.primary} />
                  </Pressable>
                ) : null}
              </View>
              {bubble.failed ? (
                <View style={styles.failedRow}>
                  <Text style={[styles.failedText, { color: theme.danger }]}>
                    {bubble.failed === "offline" ? "Não enviada: sem conexão." : "Não enviada."}
                  </Text>
                  <Pressable
                    accessibilityLabel={`Enviar de novo: ${bubble.text}`}
                    disabled={busy}
                    onPress={() => void send(bubble.text, { retryOf: bubble.id })}
                    style={[styles.retry, { borderColor: theme.line, backgroundColor: theme.canvas }]}
                  >
                    <MaterialIcons name="refresh" size={18} color={theme.ink} />
                    <Text style={{ color: theme.ink, fontWeight: "700" }}>Enviar de novo</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ))}
          {chat.isPending ? (
            <View
              accessibilityLiveRegion="polite"
              style={[styles.bubble, styles.assistantBubble, styles.thinking, { backgroundColor: theme.canvas, borderColor: theme.line }]}
            >
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.bubbleText, { color: theme.muted }]}>Pensando…</Text>
            </View>
          ) : null}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={styles.chips}>
          {CHIPS[audience].map((chip) => (
            <Pressable key={chip} style={[styles.chip, { borderColor: theme.line, backgroundColor: theme.canvas }]} onPress={() => void send(chip)} disabled={busy}>
              <Text style={{ color: theme.ink }}>{chip}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {voiceNote ? (
          <View accessibilityLiveRegion="polite" style={[styles.note, { backgroundColor: theme.canvas, borderColor: listening ? theme.primary : theme.line }]}>
            <MaterialIcons name={listening ? "graphic-eq" : "mic-none"} size={18} color={listening ? theme.primary : theme.muted} />
            <Text style={[styles.noteText, { color: theme.ink }]}>{voiceNote}</Text>
          </View>
        ) : null}
        <View style={[styles.composer, { borderColor: theme.line, backgroundColor: theme.canvas }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            accessibilityLabel="Mensagem para o assistente"
            placeholder="Escreva aqui"
            placeholderTextColor={placeholderColor(theme)}
            style={[styles.input, { color: theme.ink }]}
            onSubmitEditing={() => void send(draft, { fromDraft: true })}
            returnKeyType="send"
          />
          <Pressable
            accessibilityLabel={listening ? "Parar de ouvir" : "Falar com o assistente"}
            style={[styles.send, { backgroundColor: listening ? theme.ink : theme.primary }]}
            onPress={() => void toggleMic()}
            disabled={(busy && !listening) || voice === "asking" || voice === "transcribing"}
          >
            {voice === "transcribing" ? (
              <ActivityIndicator size="small" color={theme.onPrimary} />
            ) : (
              <MaterialIcons name={listening ? "stop" : "mic"} size={20} color={listening ? theme.canvas : theme.onPrimary} />
            )}
          </Pressable>
          <Pressable accessibilityLabel="Enviar" style={[styles.send, { backgroundColor: theme.primary }]} onPress={() => void send(draft, { fromDraft: true })} disabled={busy || !draft.trim()}>
            <MaterialIcons name="send" size={20} color={theme.onPrimary} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// Every tappable part is at least 48 dp (R2-61).
const styles = themedStyleSheet(() => ({
  backdrop: { flex: 1, backgroundColor: "rgba(17,17,17,0.35)", justifyContent: "flex-end" },
  sheet: { maxHeight: "92%", minHeight: "72%", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16, paddingTop: 16, gap: 10 },
  header: { flexDirection: "row", alignItems: "center", gap: 4 },
  kicker: { fontSize: 12, fontWeight: "800", letterSpacing: 0.6 },
  title: { fontSize: 22, fontWeight: "800" },
  thread: { gap: 10, paddingVertical: 8 },
  bubble: { maxWidth: "88%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  assistantBubble: { alignSelf: "flex-start", borderWidth: 1 },
  bubbleText: { fontSize: 16, lineHeight: 22 },
  thinking: { flexDirection: "row", alignItems: "center", gap: 8 },
  card: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 2, minHeight: 48 },
  cardTitle: { fontWeight: "800", fontSize: 16 },
  cardMeta: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  confirmRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  confirm: { borderRadius: 999, paddingHorizontal: 16, minHeight: 48, justifyContent: "center" },
  confirmText: { color: "#FFFFFF", fontWeight: "800" },
  link: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48, alignSelf: "flex-start" },
  linkText: { fontWeight: "800", fontSize: 16 },
  failedRow: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", flexWrap: "wrap", gap: 8 },
  failedText: { fontSize: 14, fontWeight: "700" },
  retry: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14 },
  note: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  noteText: { flex: 1, fontSize: 14, lineHeight: 19 },
  // A horizontal ScrollView grows on the vertical axis by default; on the web
  // that stretched the suggestions into tall ovals. Keep the row as tall as its chips.
  chipRow: { flexGrow: 0, flexShrink: 0 },
  chips: { gap: 8, paddingVertical: 2, alignItems: "center" },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, minHeight: 48, justifyContent: "center", alignSelf: "center" },
  composer: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 24, padding: 4 },
  input: { flex: 1, minWidth: 0, fontSize: 16, paddingHorizontal: 10, minHeight: 48 },
  iconButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", flexShrink: 0 },
}));

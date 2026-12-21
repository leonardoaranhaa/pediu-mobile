import { MaterialIcons } from "@expo/vector-icons";
import { LARGE_TEXT_MAX_WIDTH } from "@/lib/large-text";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Pressable } from "@/components/pressable";
import { AssistantChat } from "@/components/assistant-chat";
import { edgeModalProps } from "@/components/edge-modal";
import { askToJoin } from "@/components/auth-prompt";
import {
  CourierProfileEditor,
  PhotoButton,
  VehicleChoice,
  vehicleLabels,
} from "@/components/courier-profile-forms";
import { useAuth } from "@/hooks/use-auth";
import { clearCourierSignupDraft, useCourierSignupDraft } from "@/hooks/use-courier-signup-draft";
import { useIsOnline } from "@/hooks/use-is-online";
import { useAppPreferences } from "@/lib/app-preferences";
import { confirmSignOut } from "@/lib/confirm";
import {
  collectOnDeliveryCopy,
  collectsOnDelivery,
  fiadoCourierLine,
  courierRequestNotice,
  deliveryConfirmationGap,
  isNetworkFailure,
  type CourierRequestNotice,
} from "@/lib/courier-delivery";
import {
  courierSignupPhotoNotice,
  type CourierSignupDraft,
  type CourierSignupPhoto,
} from "@/lib/courier-signup-draft";
import { COURIER_PAY_RULE, COURIER_PAY_WHERE } from "@/shared/courier-pay";
import {
  brDateInput,
  CNH_CATEGORIES,
  courierIdentityProblems,
  courierOnlineBlock,
  cpfInput,
  formatBrDate,
  LEGACY_COURIER_DOCUMENTS_DEADLINE,
  needsDocumentUpdate,
  parseBrDate,
  renavamInput,
  todayInBrazil,
} from "@/shared/courier-checks";
import {
  acceptRefusalEndsOffer,
  declineOffer,
  dueDeclines,
  endOffer,
  markDeclined,
  offerCardState,
  restoreOffer,
  trackOffers,
  undoDecline,
  visibleOffers,
  type TrackedOffer,
} from "@/lib/courier-offers";
import type { AppRouter } from "@/server/routers";
import { trpc } from "@/lib/trpc";
import {
  Card,
  Field,
  OutlineButton,
  Page,
  PrimaryButton,
  PEDIU,
  Row,
  s,
} from "@/components/pediu-page";
import { RouteMap } from "@/components/pin-map";
import {
  OpsBadge,
  OpsButton,
  OpsCard,
  OpsDock,
  OpsHeader,
  OpsMetric,
  OpsOrderLines,
  OpsSectionTitle,
  OpsShell,
} from "@/components/pediu-ops-ui";
import { readPositionWithFallback } from "@/lib/courier-location";
import {
  CNH_DIGITS,
  cnhInput,
  cnhInputNotice,
  missingCourierDocuments,
  missingDocumentsHint,
  plateInput,
} from "@/lib/courier-documents";
import {
  countdownLabel,
  courierEarning,
  formatKm,
  formatMoney,
  mapsNavigationUrl,
  wazeNavigationUrl,
} from "@/shared/pilot-ops";

type VehicleType = "bike" | "moto" | "car";
type CourierOffer = inferRouterOutputs<AppRouter>["pediu"]["courier"]["offers"][number];

function offerPaymentLine(offer: CourierOffer) {
  const collect = collectOnDeliveryCopy({
    paymentMethod: offer.paymentMethod,
    total: offer.orderTotal,
    changeFor: offer.changeFor,
  });
  if (collect) return collect.offer;
  if (offer.paymentMethod === "fiado")
    return fiadoCourierLine({ deliveryFee: offer.deliveryFee, tipAmount: offer.tipAmount });
  return offer.paymentMethod === "card_credit"
    ? "Crédito na entrega · maquininha"
    : offer.paymentMethod === "card_debit"
      ? "Débito na entrega · maquininha"
      : offer.paymentMethod === "cash"
        ? "Dinheiro na entrega"
        : offer.paymentMethod === "pix"
          ? "PIX"
          : offer.storeKind === "market"
            ? "Sacola separada · retire no mercado e entregue no endereço"
            : (offer.message ?? "Nova corrida perto de você");
}

/**
 * The offers, the one that expires first on top. At 0:00 "Aceitar" turns off
 * and the card says why it is going away; "Recusar" waits a few seconds with
 * "Desfazer" before the refusal goes out.
 */
function OfferList({
  offers,
  loading,
  accepting,
  onAccept,
  onDecline,
  availability,
}: {
  offers: CourierOffer[] | undefined;
  loading: boolean;
  accepting: boolean;
  /** The courier's status: the empty list only asks to go online when offline. */
  availability: "offline" | "available" | "busy";
  onAccept: (offerId: number) => Promise<unknown>;
  onDecline: (offerId: number) => Promise<unknown>;
}) {
  const { theme } = useAppPreferences();
  const [now, setNow] = useState(() => Date.now());
  const [tracks, setTracks] = useState<TrackedOffer<CourierOffer>[]>(() =>
    trackOffers([], offers, Date.now()),
  );
  const [acceptingId, setAcceptingId] = useState<number | null>(null);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const declineRef = useRef(onDecline);
  declineRef.current = onDecline;

  // Every poll of the offers query.
  useEffect(() => {
    setTracks((current) => trackOffers(current, offers, Date.now()));
  }, [offers]);

  const ticking = tracks.length > 0;
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  const sendDecline = useCallback((offerId: number) => {
    void declineRef.current(offerId).catch(() => {
      setTracks((current) => restoreOffer(current, offerId));
    });
  }, []);

  // Each second: offers at 0:00 end, refusals past their undo window go out.
  useEffect(() => {
    const due = dueDeclines(tracksRef.current, now);
    setTracks((current) => {
      const next = trackOffers(current, undefined, now);
      return due.length ? markDeclined(next, due) : next;
    });
    due.forEach(sendDecline);
  }, [now, sendDecline]);

  // Leaving the tab does not cancel a refusal: it goes out right away.
  useEffect(
    () => () => {
      dueDeclines(tracksRef.current, Number.POSITIVE_INFINITY).forEach((offerId) => {
        void declineRef.current(offerId).catch(() => undefined);
      });
    },
    [],
  );

  const accept = (offerId: number) => {
    setAcceptingId(offerId);
    void onAccept(offerId)
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : undefined;
        if (acceptRefusalEndsOffer(message)) {
          setTracks((current) => endOffer(current, offerId, Date.now(), message));
        }
      })
      .finally(() => setAcceptingId(null));
  };

  const visible = visibleOffers(tracks, now);
  if (loading && !visible.length) {
    return (
      <OpsCard>
        <ActivityIndicator color={theme.primary} />
      </OpsCard>
    );
  }
  if (!visible.length) {
    return (
      <OpsCard>
        <Text style={s.muted}>
          {availability === "available"
            ? "Nenhuma corrida agora. Você está online: as ofertas aparecem aqui assim que uma loja perto de você chamar."
            : availability === "busy"
              ? "Termine a corrida em andamento para receber novas ofertas."
              : "Nenhuma corrida agora. Fique online, com a localização ligada, para receber ofertas perto de você."}
        </Text>
      </OpsCard>
    );
  }
  return (
    <>
      {visible.map((track) => {
        const offer = track.offer;
        const state = offerCardState(track, now);
        if (state.kind === "declining") {
          return (
            <OpsCard key={offer.id}>
              <Text
                accessibilityLiveRegion="polite"
                style={{ fontFamily: "Fredoka", fontSize: 18, fontWeight: "700", color: theme.ink }}
              >
                Oferta recusada · {offer.storeName}
              </Text>
              <OpsButton
                title={`Desfazer (${state.secondsToUndo} s)`}
                variant="outline"
                onPress={() => setTracks((current) => undoDecline(current, offer.id))}
              />
            </OpsCard>
          );
        }
        const earning =
          offer.payoutAmount != null
            ? Number(offer.payoutAmount)
            : courierEarning(offer.deliveryFee, offer.tipAmount);
        const ended = state.kind === "ended";
        return (
          <OpsCard
            key={offer.id}
            style={{ borderColor: ended ? theme.line : theme.primary, borderWidth: 1.5 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, opacity: ended ? 0.6 : 1 }}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontFamily: "Fredoka", fontSize: 23, fontWeight: "900", color: theme.ink }}>
                  {offer.storeName}
                </Text>
                {/* Both ends labelled: the line under the store name used to be the customer's address, unlabelled. */}
                {offer.storeAddress ? (
                  <Text style={{ fontFamily: "Fredoka", fontWeight: "400", fontSize: 16, color: theme.muted }}>
                    Retirada: {offer.storeAddress}
                  </Text>
                ) : null}
                <Text style={{ fontFamily: "Fredoka", fontWeight: "400", fontSize: 16, color: theme.muted }}>
                  Entrega: {offer.deliveryAddress ?? "informada após o aceite"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                {offer.storeKind === "market" ? <OpsBadge tone="success">MERCADO</OpsBadge> : null}
                {offer.isFlash === 1 ? <OpsBadge tone="accent">FLASH</OpsBadge> : null}
                <OpsBadge tone="muted">{countdownLabel(offer.expiresAt, new Date(now))}</OpsBadge>
              </View>
            </View>
            <View style={{ gap: 10, opacity: ended ? 0.6 : 1 }}>
              <Text style={{ fontFamily: "Fredoka", fontSize: 22, fontWeight: "900", color: theme.ink }}>
                Você recebe {formatMoney(earning)}
              </Text>
              <OpsOrderLines
                lines={[
                  `Até a loja: ${formatKm(Number(offer.pickupDistanceKm))}`,
                  `Até o cliente: ${formatKm(Number(offer.dropoffDistanceKm))}`,
                  offerPaymentLine(offer),
                ]}
              />
            </View>
            {state.kind === "ended" ? (
              <View
                accessibilityLiveRegion="polite"
                style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 54 }}
              >
                <MaterialIcons name="timer-off" size={22} color={theme.danger} />
                <Text style={{ flex: 1, fontFamily: "Fredoka", fontSize: 18, fontWeight: "700", color: theme.ink }}>
                  {state.text}
                </Text>
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <OpsButton
                  title={acceptingId === offer.id ? "Aceitando..." : "Aceitar"}
                  onPress={() => accept(offer.id)}
                  disabled={accepting || !state.canAccept}
                  style={{ flex: 1 }}
                />
                <OpsButton
                  title="Recusar"
                  variant="outline"
                  onPress={() => setTracks((current) => declineOffer(current, offer.id, Date.now()))}
                  disabled={acceptingId === offer.id}
                  style={{ flex: 1 }}
                />
              </View>
            )}
          </OpsCard>
        );
      })}
    </>
  );
}

/**
 * Opens the Profile (Sair, Excluir conta, Termos). Pushed, not "back": the app
 * often opens right on this screen with no history, and going back to the home
 * tab would only send a courier here again.
 */
/** A row of choices (categoria, sim ou não) read out as a radio group. */
function ChoiceGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <Text style={s.label}>{label}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {options.map((option) => (
          <OutlineButton
            key={option.value}
            title={option.label}
            accessibilityRole="radio"
            selected={value === option.value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
    </>
  );
}

function backToProfile() {
  router.push("/account/profile");
}

/** "Quanto você ganha": the rule the code applies to every delivery. */
function PayRuleText() {
  return (
    <>
      <Text style={s.muted}>{COURIER_PAY_RULE}</Text>
      <Text style={s.muted}>{COURIER_PAY_WHERE}</Text>
    </>
  );
}

function formatEarningDate(value: Date | string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Data indisponível";
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

function isSameDay(value: Date | string, today: Date) {
  const date = new Date(value);
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function pointOf(latitude: unknown, longitude: unknown) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { latitude: lat, longitude: lng };
}

/** True once `active` stayed on for `ms`: tells a slow request from a quick one. */
function useSlowFlag(active: boolean, ms = 10_000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(timer);
  }, [active, ms]);
  return slow;
}

function successGreen(colorScheme: "light" | "dark") {
  return colorScheme === "dark" ? "#5EE0A8" : "#0B8A5C";
}

/** Progress, "Sem internet" or the refusal of a ride step, right under its button. */
function RequestNotice({ notice }: { notice: CourierRequestNotice | null }) {
  const { theme } = useAppPreferences();
  if (!notice) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
    >
      {notice.tone === "progress" ? (
        <ActivityIndicator size="small" color={theme.primary} />
      ) : (
        <MaterialIcons
          name={notice.tone === "offline" ? "wifi-off" : "error-outline"}
          size={20}
          color={theme.primary}
        />
      )}
      <Text
        style={{
          flex: 1,
          color: notice.tone === "progress" ? theme.ink : theme.primary,
          fontFamily: "Fredoka",
          fontWeight: "700",
          fontSize: 15,
        }}
      >
        {notice.text}
      </Text>
    </View>
  );
}

/** One step of the delivery checklist, ticked when done. */
function ChecklistItem({ done, label }: { done: boolean; label: string }) {
  const { theme, colorScheme } = useAppPreferences();
  return (
    <View
      accessible
      accessibilityLabel={`${label}. ${done ? "Feito" : "Falta fazer"}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
    >
      <MaterialIcons
        name={done ? "check-circle" : "radio-button-unchecked"}
        size={22}
        color={done ? successGreen(colorScheme) : theme.muted}
      />
      <Text
        style={{
          flex: 1,
          color: theme.ink,
          fontFamily: "Fredoka",
          fontWeight: done ? "700" : "400",
          fontSize: 16,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export default function CourierHomePage() {
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, colorScheme } = useAppPreferences();
  const [vehicleType, setVehicleType] = useState<VehicleType>("bike");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [phone, setPhone] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [documentPhoto, setDocumentPhoto] = useState<string>();
  const [vehiclePhoto, setVehiclePhoto] = useState<string>();
  const [selfiePhoto, setSelfiePhoto] = useState<string>();
  const [vehicleDocumentPhoto, setVehicleDocumentPhoto] = useState<string>();
  const [cpf, setCpf] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [cnhCategory, setCnhCategory] = useState("");
  const [cnhExpiresAt, setCnhExpiresAt] = useState("");
  const [cnhFirstLicenseAt, setCnhFirstLicenseAt] = useState("");
  const [cnhEar, setCnhEar] = useState("");
  const [motoCategoryTwoYears, setMotoCategoryTwoYears] = useState("");
  const [renavam, setRenavam] = useState("");
  const [vehicleLicenseYear, setVehicleLicenseYear] = useState("");
  const [ownVehicle, setOwnVehicle] = useState("");
  const [vehicleOwnerName, setVehicleOwnerName] = useState("");
  // An approved courier sends the new documents (new checks, or a CNH that expired).
  const [updatingDocuments, setUpdatingDocuments] = useState(false);
  const [pixKey, setPixKey] = useState("");
  const [workArea, setWorkArea] = useState("");
  const [workHours, setWorkHours] = useState("");
  // Said under the CNH field when letters, symbols or a 12th digit were typed and left out.
  const [cnhNotice, setCnhNotice] = useState("");
  // Account tab: the edit form, and what the last save did.
  const [editingProfile, setEditingProfile] = useState(false);
  const [accountNotice, setAccountNotice] = useState("");
  // Why "Ficar online" did not go out (e.g. no connection).
  const [availabilityRefusal, setAvailabilityRefusal] = useState("");
  const online = useIsOnline();
  const [tracking, setTracking] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [explainLocation, setExplainLocation] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [deliveryCode, setDeliveryCode] = useState("");
  const [cashReceived, setCashReceived] = useState(false);
  const [deliveryPhoto, setDeliveryPhoto] = useState<string>();
  // Set by a tap on "Confirmar entrega", so what is missing shows under it.
  const [confirmAttempted, setConfirmAttempted] = useState(false);
  // The ride just delivered, kept on screen after it leaves the active list.
  const [lastDelivery, setLastDelivery] = useState<{
    orderId: number;
    storeName: string;
    earning: number | null;
  } | null>(null);
  const deliveringRide = useRef<{
    orderId: number;
    storeName: string;
    earning: number;
  } | null>(null);
  const codeInput = useRef<TextInput>(null);
  // Why the last accept/decline did not go through (e.g. another courier took the ride).
  const [offerNotice, setOfferNotice] = useState("");
  const [tab, setTab] = useState<"offers" | "ride" | "earnings" | "account">("offers");
  const [assistantOpen, setAssistantOpen] = useState(false);
  // The ride map ignores touches until asked, so a swipe over it scrolls the screen.
  const [mapUnlocked, setMapUnlocked] = useState(false);
  const viewport = useWindowDimensions();
  // A phone held sideways: slimmer header and bar so the ride stays in view.
  const compact = viewport.width > viewport.height && viewport.height < 560;
  // Large text: the full header, both buttons and the two metric cards filled
  // the first screen, so Ofertas and Conta started under the tab bar (R3-03).
  // The header shrinks to one line and the metrics (also in the section count
  // and in Ganhos) step aside.
  // Display Zoom keeps fontScale at 1 and shrinks the width instead (QA R4-12).
  const largeText =
    viewport.fontScale > 1.3 || (viewport.width > 0 && viewport.width < LARGE_TEXT_MAX_WIDTH);
  const slimHeader = compact || largeText;
  const watcher = useRef<Location.LocationSubscription | null>(null);
  const lastLocationAt = useRef(0);
  const locationSequence = useRef(0);

  // The phone typed when creating the account fills the form, so nobody types it twice.
  const account = trpc.pediu.account.profile.mine.useQuery(undefined, { enabled: isAuthenticated });
  const accountPhone = account.data?.phone ?? "";
  useEffect(() => {
    if (accountPhone) setPhone((current) => current || accountPhone);
  }, [accountPhone]);
  const profile = trpc.pediu.courier.profile.mine.useQuery(undefined, {
    enabled: isAuthenticated,
    refetchInterval: (query) => (query.state.data ? 15_000 : false),
  });

  // The sign-up form survives closing the app (photos excepted: they are asked again).
  const signupOpen =
    profile.isSuccess &&
    (!profile.data || profile.data.status === "rejected" || updatingDocuments);
  const photosPicked: CourierSignupPhoto[] = [
    ...(documentPhoto ? (["document"] as const) : []),
    ...(vehicleDocumentPhoto ? (["vehicleDocument"] as const) : []),
    ...(vehiclePhoto ? (["vehicle"] as const) : []),
    ...(selfiePhoto ? (["selfie"] as const) : []),
  ];
  const signupDraft = useCourierSignupDraft({
    userId: user?.id,
    enabled: signupOpen,
    fields: {
      vehicleType,
      phone,
      documentNumber,
      vehiclePlate,
      pixKey,
      workArea,
      workHours,
      cpf,
      birthDate,
      cnhCategory,
      cnhExpiresAt,
      cnhFirstLicenseAt,
      cnhEar,
      motoCategoryTwoYears,
      renavam,
      vehicleLicenseYear,
      ownVehicle,
      vehicleOwnerName,
    },
    photosPicked,
    accountPhone,
    onRestore: (draft: CourierSignupDraft) => {
      const saved = draft.fields;
      setVehicleType(saved.vehicleType);
      if (saved.phone) setPhone(saved.phone);
      setDocumentNumber(cnhInput(saved.documentNumber));
      setVehiclePlate(plateInput(saved.vehiclePlate));
      setPixKey(saved.pixKey);
      setWorkArea(saved.workArea);
      setWorkHours(saved.workHours);
      setCpf(cpfInput(saved.cpf));
      setBirthDate(brDateInput(saved.birthDate));
      setCnhCategory(saved.cnhCategory);
      setCnhExpiresAt(brDateInput(saved.cnhExpiresAt));
      setCnhFirstLicenseAt(brDateInput(saved.cnhFirstLicenseAt));
      setCnhEar(saved.cnhEar);
      setMotoCategoryTwoYears(saved.motoCategoryTwoYears);
      setRenavam(renavamInput(saved.renavam));
      setVehicleLicenseYear(saved.vehicleLicenseYear.replace(/\D/g, "").slice(0, 4));
      setOwnVehicle(saved.ownVehicle);
      setVehicleOwnerName(saved.vehicleOwnerName);
    },
  });
  const photoNotice = courierSignupPhotoNotice(signupDraft.photosToRepeat);
  const pickSignupPhoto =
    (photo: CourierSignupPhoto, set: (data: string) => void) => (data: string) => {
      set(data);
      signupDraft.photoPicked(photo);
    };
  const offers = trpc.pediu.courier.offers.useQuery(undefined, {
    enabled: profile.data?.status === "approved",
    refetchInterval: 8_000,
  });
  const active = trpc.pediu.courier.active.useQuery(undefined, {
    enabled: profile.data?.status === "approved",
    refetchInterval: 8_000,
  });
  const earnings = trpc.pediu.courier.earnings.useQuery(undefined, {
    enabled: profile.data?.status === "approved",
  });
  // Reopening the app mid-delivery should land on the ride, not on an empty offers list.
  const openedOnRide = useRef(false);
  useEffect(() => {
    if (openedOnRide.current || !active.isSuccess) return;
    openedOnRide.current = true;
    if ((active.data?.length ?? 0) > 0) setTab("ride");
  }, [active.isSuccess, active.data]);
  const apply = trpc.pediu.courier.profile.register.useMutation({
    onSuccess: async () => {
      setUpdatingDocuments(false);
      if (user?.id) await clearCourierSignupDraft(user.id);
      void profile.refetch();
    },
  });
  const consent = trpc.pediu.courier.profile.locationConsent.useMutation({
    onSuccess: () => void profile.refetch(),
  });
  const availability = trpc.pediu.courier.profile.availability.useMutation({
    onSuccess: () => {
      setLocationError("");
      void profile.refetch();
    },
  });
  const availabilitySlow = useSlowFlag(availability.isPending && !availability.isPaused);
  const accept = trpc.pediu.courier.acceptOffer.useMutation({
    onMutate: () => setOfferNotice(""),
    onSuccess: async () => {
      setLastDelivery(null);
      setTab("ride");
      await offers.refetch();
      await active.refetch();
      await profile.refetch();
    },
    onError: (error) => {
      // An expired or taken offer says so on its own card instead.
      if (!acceptRefusalEndsOffer(error.message)) setOfferNotice(error.message);
      void offers.refetch();
    },
  });
  const reject = trpc.pediu.courier.rejectOffer.useMutation({
    onMutate: () => setOfferNotice(""),
    onSuccess: () => void offers.refetch(),
    onError: (error) => {
      setOfferNotice(error.message);
      void offers.refetch();
    },
  });
  const sendLocation = trpc.pediu.experience.delivery.location.useMutation({
    onSuccess: async () => {
      await active.refetch();
    },
  });
  const arrive = trpc.pediu.experience.delivery.arrive.useMutation({
    onSuccess: () => void active.refetch(),
  });
  const pickup = trpc.pediu.experience.delivery.pickup.useMutation({
    onSuccess: async () => {
      await active.refetch();
    },
  });

  const stopTracking = useCallback(() => {
    const currentWatcher = watcher.current;
    watcher.current = null;
    try {
      currentWatcher?.remove();
    } catch {
      // No navegador a inscrição de localização nem sempre pode ser removida.
    }
    setTracking(false);
  }, []);

  const complete = trpc.pediu.experience.delivery.complete.useMutation({
    // Also reached when an earlier tap already delivered the order and only
    // its answer got lost: the server then replies as a duplicate.
    onSuccess: async (_result, variables) => {
      stopTracking();
      setDeliveryCode("");
      setCashReceived(false);
      setDeliveryPhoto(undefined);
      setConfirmAttempted(false);
      const ride = deliveringRide.current;
      setLastDelivery(
        ride?.orderId === variables.orderId
          ? ride
          : { orderId: variables.orderId, storeName: "", earning: null },
      );
      await active.refetch();
      await profile.refetch();
      await earnings.refetch();
    },
  });
  const arriveSlow = useSlowFlag(arrive.isPending && !arrive.isPaused);
  const pickupSlow = useSlowFlag(pickup.isPending && !pickup.isPaused);
  const completeSlow = useSlowFlag(complete.isPending && !complete.isPaused);

  useEffect(() => () => stopTracking(), [stopTracking]);
  useEffect(() => {
    if (online) setAvailabilityRefusal("");
  }, [online]);
  useEffect(() => {
    if (profile.data?.availability === "available") setLocationError("");
  }, [profile.data?.availability]);

  const startTracking = async (orderId: number, etaMinutes?: number | null) => {
    setLocationError("");
    if (!profile.data?.locationConsentAt)
      await consent.mutateAsync({ accepted: true });
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      setLocationError(
        "Permita a localização durante a entrega para o cliente acompanhar você no mapa.",
      );
      return;
    }
    try {
      watcher.current?.remove();
    } catch {
      watcher.current = null;
    }
    watcher.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 25,
        timeInterval: 8_000,
      },
      (position) => {
        const sentAt = Date.now();
        if (sentAt - lastLocationAt.current < 7_000 || sendLocation.isPending)
          return;
        lastLocationAt.current = sentAt;
        locationSequence.current += 1;
        sendLocation.mutate({
          orderId,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          etaMinutes: etaMinutes ?? undefined,
          idempotencyKey: `courier-${orderId}-${sentAt}-${locationSequence.current}`,
        });
      },
    );
    setTracking(true);
  };

  const goOnline = () => {
    setLocationError("");
    if (!online) {
      setAvailabilityRefusal("Sem internet. Conecte-se para ficar online e receber corridas.");
      return;
    }
    setAvailabilityRefusal("");
    setExplainLocation(true);
  };

  const confirmGoOnline = async () => {
    setExplainLocation(false);
    setLocationError("");
    const current = await Location.getForegroundPermissionsAsync();
    const permission =
      current.status === "granted" ? current : await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      setLocationDenied(true);
      setLocationError(
        permission.canAskAgain === false
          ? "A localização está bloqueada. Abra os ajustes do celular e permita o Pediu."
          : "Para receber corridas perto de você, permita a localização.",
      );
      return;
    }
    setLocationDenied(false);
    const position = await readPositionWithFallback({
      lastKnown: async () => {
        const last = await Location.getLastKnownPositionAsync();
        return last
          ? { latitude: last.coords.latitude, longitude: last.coords.longitude }
          : null;
      },
      current: async (accuracy) => {
        const reading = await Location.getCurrentPositionAsync({
          accuracy: accuracy === "low" ? Location.Accuracy.Low : Location.Accuracy.Balanced,
        });
        return { latitude: reading.coords.latitude, longitude: reading.coords.longitude };
      },
    });
    if (!position) {
      setLocationError("Não conseguimos ler sua localização. Tente de novo em um lugar aberto, ou abra os ajustes se a permissão estiver desligada.");
      setLocationDenied(true);
      return;
    }
    availability.mutate({
      value: "available",
      latitude: position.latitude,
      longitude: position.longitude,
    });
  };

  const missingDocuments = missingCourierDocuments({
    vehicleType,
    phone,
    vehiclePlate,
    documentNumber,
    documentPhoto,
    vehiclePhoto,
    selfiePhoto,
    vehicleDocumentPhoto,
    pixKey,
    workArea,
    workHours,
  });
  const today = todayInBrazil();
  const motorized = vehicleType !== "bike";
  const identity = {
    vehicleType,
    cpf,
    birthDate: parseBrDate(birthDate),
    documentNumber,
    cnhCategory,
    cnhExpiresAt: parseBrDate(cnhExpiresAt),
    cnhFirstLicenseAt: parseBrDate(cnhFirstLicenseAt),
    cnhEar: cnhEar === "sim" ? true : cnhEar === "nao" ? false : null,
    motoCategoryTwoYears: motoCategoryTwoYears === "sim",
    renavam,
    vehicleLicenseYear: Number(vehicleLicenseYear) || null,
    vehicleOwnerName: ownVehicle === "nao" ? vehicleOwnerName : null,
  };
  // Shown one at a time, after what is still blank, in the server's own words.
  const identityProblems = [
    ...(motorized && !ownVehicle ? ["Diga se o veículo está no seu nome."] : []),
    ...(motorized && ownVehicle === "nao" && vehicleOwnerName.trim().length < 3
      ? ["Escreva o nome completo do dono do veículo."]
      : []),
    ...(cnhEar ? [] : ["Diga se a CNH tem EAR (exerce atividade remunerada)."]),
    ...courierIdentityProblems(identity, today),
  ];
  const documentsReady = missingDocuments.length === 0 && identityProblems.length === 0;

  const submitApplication = () => {
    if (!documentsReady) return;
    apply.mutate({
      vehicleType,
      vehiclePlate: motorized ? vehiclePlate.trim() || undefined : undefined,
      phone: phone.trim() || undefined,
      documentNumber: documentNumber.trim(),
      documentPhoto,
      vehiclePhoto,
      selfiePhoto,
      vehicleDocumentPhoto: motorized ? vehicleDocumentPhoto : undefined,
      pixKey: pixKey.trim(),
      workArea: workArea.trim(),
      workHours: workHours.trim(),
      cpf,
      birthDate: identity.birthDate ?? undefined,
      cnhCategory: CNH_CATEGORIES.find((category) => category === cnhCategory),
      cnhExpiresAt: identity.cnhExpiresAt ?? undefined,
      cnhFirstLicenseAt: identity.cnhFirstLicenseAt ?? undefined,
      cnhEar: identity.cnhEar ?? undefined,
      motoCategoryTwoYears: vehicleType === "moto" ? identity.motoCategoryTwoYears : undefined,
      renavam: motorized ? renavam : undefined,
      vehicleLicenseYear: motorized ? identity.vehicleLicenseYear ?? undefined : undefined,
      vehicleOwnerName: motorized ? identity.vehicleOwnerName : undefined,
    });
  };

  const openNavigation = (latitude: number, longitude: number, app: "maps" | "waze") => {
    const url =
      app === "maps"
        ? mapsNavigationUrl(latitude, longitude)
        : wazeNavigationUrl(latitude, longitude);
    void Linking.openURL(url);
  };

  if (!isAuthenticated) {
    const leave = () =>
      router.canGoBack() ? router.back() : router.replace("/(tabs)" as never);
    return (
      <Page title="Entregar com o Pediu" eyebrow="CENTRAL DO ENTREGADOR" onBack={leave}>
        <Card>
          <Text style={s.sectionTitle}>Faça entregas do seu jeito</Text>
          <Text style={s.muted}>
            Crie seu perfil, envie os documentos e aguarde a aprovação. As corridas
            chegam quando você estiver online perto das lojas.
          </Text>
          <PrimaryButton
            title="Criar conta ou entrar"
            onPress={() =>
              askToJoin({
                action: "courier",
                role: "courier",
                returnTo: "/courier",
              })
            }
          />
          <OutlineButton title="Voltar" onPress={leave} />
        </Card>
      </Page>
    );
  }

  if (profile.isLoading)
    return (
      <Page title="Central do entregador" eyebrow="ENTREGAS" onBack={backToProfile}>
        <ActivityIndicator color={PEDIU.coral} />
      </Page>
    );

  const applicationForm = (
    <Card>
      <Text style={s.sectionTitle}>Seus documentos</Text>
      <Text style={s.muted}>
        Envie seus dados, a CNH, o documento do veículo, uma foto do veículo e uma selfie. A equipe confere
        tudo antes de liberar as corridas da cidade.
      </Text>
      {signupDraft.restored ? (
        <View
          accessibilityLiveRegion="polite"
          style={{ gap: 6, borderWidth: 1.5, borderColor: PEDIU.coral, borderRadius: 16, padding: 12 }}
        >
          <Text style={{ color: PEDIU.ink, fontWeight: "900", fontSize: 16 }}>
            Continuamos de onde você parou
          </Text>
          <Text style={{ color: PEDIU.ink, lineHeight: 21 }}>
            O que você já tinha digitado ficou guardado neste celular.
          </Text>
          {photoNotice ? (
            <Text style={{ color: PEDIU.coral, fontWeight: "700", lineHeight: 21 }}>{photoNotice}</Text>
          ) : null}
        </View>
      ) : null}
      <VehicleChoice value={vehicleType} onChange={setVehicleType} />
      <Field
        label="TELEFONE"
        value={phone}
        onChangeText={setPhone}
        placeholder="(00) 00000-0000"
        keyboardType="phone-pad"
      />
      <Field
        label="CPF"
        value={cpf}
        onChangeText={(value) => setCpf(cpfInput(value))}
        placeholder="Somente números (11)"
        keyboardType="number-pad"
      />
      <Field
        label="DATA DE NASCIMENTO"
        value={birthDate}
        onChangeText={(value) => setBirthDate(brDateInput(value))}
        placeholder="dd/mm/aaaa"
        keyboardType="number-pad"
      />
      <Text style={s.sectionTitle}>Sua CNH</Text>
      <Field
        label="NÚMERO DE REGISTRO DA CNH"
        value={documentNumber}
        onChangeText={(value) => {
          const digits = cnhInput(value);
          setDocumentNumber(digits);
          // Stays until the number is whole (or erased), so it is not gone by the next digit;
          // a 12th digit is left out with a word, not in silence (R3-05).
          const notice = cnhInputNotice(value);
          if (notice) setCnhNotice(notice);
          else if (!digits || digits.length === CNH_DIGITS) setCnhNotice("");
        }}
        placeholder="Somente números (11)"
        keyboardType="number-pad"
        error={cnhNotice || undefined}
      />
      <ChoiceGroup
        label="CATEGORIA DA CNH"
        options={CNH_CATEGORIES.map((category) => ({ value: category, label: category }))}
        value={cnhCategory}
        onChange={setCnhCategory}
      />
      <Field
        label="VALIDADE DA CNH"
        value={cnhExpiresAt}
        onChangeText={(value) => setCnhExpiresAt(brDateInput(value))}
        placeholder="dd/mm/aaaa"
        keyboardType="number-pad"
      />
      <Field
        label="DATA DA 1ª HABILITAÇÃO"
        value={cnhFirstLicenseAt}
        onChangeText={(value) => setCnhFirstLicenseAt(brDateInput(value))}
        placeholder="dd/mm/aaaa"
        keyboardType="number-pad"
      />
      <ChoiceGroup
        label="A CNH TEM EAR (EXERCE ATIVIDADE REMUNERADA)?"
        options={[
          { value: "sim", label: "Sim" },
          { value: "nao", label: "Não" },
        ]}
        value={cnhEar}
        onChange={setCnhEar}
      />
      {vehicleType === "moto" ? (
        <ChoiceGroup
          label="TEM A CATEGORIA A HÁ 2 ANOS OU MAIS? (LEI DO MOTOFRETE)"
          options={[{ value: "sim", label: "Sim, há 2 anos ou mais" }]}
          value={motoCategoryTwoYears}
          onChange={(value) => setMotoCategoryTwoYears(value === motoCategoryTwoYears ? "" : value)}
        />
      ) : null}
      {motorized ? (
        <>
          <Text style={s.sectionTitle}>Seu veículo</Text>
          <Field
            label="PLACA DO VEÍCULO"
            value={vehiclePlate}
            onChangeText={(value) => setVehiclePlate(plateInput(value))}
            placeholder="ABC1D23"
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Field
            label="RENAVAM"
            value={renavam}
            onChangeText={(value) => setRenavam(renavamInput(value))}
            placeholder="11 números, no documento do veículo"
            keyboardType="number-pad"
          />
          <Field
            label="ANO DO LICENCIAMENTO (NO DOCUMENTO DO VEÍCULO)"
            value={vehicleLicenseYear}
            onChangeText={(value) => setVehicleLicenseYear(value.replace(/\D/g, "").slice(0, 4))}
            placeholder={today.slice(0, 4)}
            keyboardType="number-pad"
          />
          <ChoiceGroup
            label="O VEÍCULO ESTÁ NO SEU NOME?"
            options={[
              { value: "sim", label: "Sim" },
              { value: "nao", label: "Não" },
            ]}
            value={ownVehicle}
            onChange={setOwnVehicle}
          />
          {ownVehicle === "nao" ? (
            <Field
              label="NOME DO DONO DO VEÍCULO"
              value={vehicleOwnerName}
              onChangeText={setVehicleOwnerName}
              placeholder="Como está no documento"
            />
          ) : null}
        </>
      ) : null}
      <Field label="CHAVE PIX" value={pixKey} onChangeText={setPixKey} autoCapitalize="none" />
      <Field label="CIDADE OU BAIRROS" value={workArea} onChangeText={setWorkArea} />
      <Field label="DIAS E HORÁRIOS" value={workHours} onChangeText={setWorkHours} placeholder="Seg a sex, 11h às 23h" />
      <PhotoButton
        title="Foto da CNH"
        hint="A CNH aberta, legível e sem cortes. Na CNH digital, mande o print com o QR Code à vista."
        value={documentPhoto}
        onPick={pickSignupPhoto("document", setDocumentPhoto)}
      />
      {motorized ? (
        <PhotoButton
          title="Foto do documento do veículo"
          hint="O CRLV impresso ou o print do CRLV digital, com o QR Code à vista."
          value={vehicleDocumentPhoto}
          onPick={pickSignupPhoto("vehicleDocument", setVehicleDocumentPhoto)}
        />
      ) : null}
      <PhotoButton
        title="Foto do veículo"
        hint={motorized ? "O veículo inteiro, com a placa aparecendo." : undefined}
        value={vehiclePhoto}
        onPick={pickSignupPhoto("vehicle", setVehiclePhoto)}
      />
      <PhotoButton
        title="Selfie"
        source="camera"
        hint="Abre a câmera. Tire na hora, de frente, sem boné e sem óculos escuros."
        value={selfiePhoto}
        onPick={pickSignupPhoto("selfie", setSelfiePhoto)}
      />
      {missingDocuments.length ? (
        <Text style={s.muted}>{missingDocumentsHint(missingDocuments)}</Text>
      ) : identityProblems.length ? (
        <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{identityProblems[0]}</Text>
      ) : null}
      <Text style={s.muted}>
        Usamos esses dados só para conferir quem vai buscar os pedidos e o veículo. A placa é consultada
        num serviço de consulta de placa; nada mais sai do Pediu.
      </Text>
      {apply.error ? <Text style={{ color: PEDIU.danger }}>{apply.error.message}</Text> : null}
      <PrimaryButton
        title={apply.isPending ? "Enviando cadastro..." : "Enviar para análise"}
        onPress={submitApplication}
        disabled={apply.isPending || !documentsReady}
      />
    </Card>
  );

  const roles = new Set(user?.roles ?? []);
  const canDeliver =
    user?.role === "courier" ||
    user?.role === "admin" ||
    roles.has("courier") ||
    roles.has("admin");
  if (!canDeliver) {
    return (
      <Page title="Entregas" eyebrow="SUA CONTA" onBack={backToProfile}>
        <Card>
          <Text style={s.sectionTitle}>Esta conta não é de motoboy</Text>
          <Text style={s.muted}>
            Para fazer entregas, crie uma conta de motoboy. Cada conta tem um papel só.
          </Text>
        </Card>
      </Page>
    );
  }

  if (!profile.data) {
    return (
      <Page title="Cadastro de motoboy" eyebrow="PRIMEIRO PASSO" onBack={backToProfile}>
        {applicationForm}
        <Card>
          <Text style={s.sectionTitle}>O que acontece depois?</Text>
          <Row icon="verified-user" title="Análise da plataforma" subtitle="O cadastro fica pendente até a aprovação." />
          <Row icon="schedule" title="Ficar online" subtitle="Com a localização ligada, as lojas perto de você enviam corridas." />
          <Row icon="route" title="Retirada e entrega" subtitle="Você confirma a retirada na loja e a entrega com o código do cliente." />
        </Card>
        <Card>
          <Text style={s.sectionTitle}>Quanto você ganha</Text>
          <PayRuleText />
        </Card>
      </Page>
    );
  }

  const signOut = () =>
    void confirmSignOut().then((confirmed) => {
      if (confirmed) void logout();
    });

  if (profile.data.status !== "approved") {
    const statusText =
      profile.data.status === "pending"
        ? "Seu cadastro está em análise."
        : profile.data.status === "rejected" && profile.data.correctionRequestedAt
          ? "Falta corrigir algo no seu cadastro."
          : profile.data.status === "rejected"
            ? "Seu cadastro não foi aprovado nesta análise."
          : "Seu perfil está suspenso e não recebe novas ofertas.";
    return (
      <Page title="Central do entregador" eyebrow="STATUS DO CADASTRO" onBack={backToProfile}>
        <Card>
          <Text style={s.sectionTitle}>{statusText}</Text>
          <Text style={s.muted}>
            {profile.data.statusReason ??
              "Quando a análise terminar, as corridas aparecem aqui assim que você ficar online."}
          </Text>
          <Text style={s.muted}>
            {profile.data.documentPhoto
              ? "Documentos enviados. Aguarde a conferência."
              : "Envie CNH, veículo e foto para concluir a análise."}
          </Text>
          <Text style={s.muted}>
            A aprovação não é automática. Esta tela atualiza sozinha e o botão abaixo busca a situação agora.
          </Text>
          <PrimaryButton
            title={profile.isFetching ? "Atualizando..." : "Atualizar situação"}
            onPress={() => void profile.refetch()}
          />
        </Card>
        {profile.data.status === "rejected" ? applicationForm : null}
        <Card>
          <Text style={s.sectionTitle}>Quanto você ganha</Text>
          <PayRuleText />
        </Card>
        {/* Profile has Sair, Excluir conta and Termos; the app may have opened right here, with no history. */}
        <OutlineButton title="Voltar ao perfil" onPress={backToProfile} />
        <OutlineButton title="Sair da conta" onPress={signOut} />
      </Page>
    );
  }

  const approvedProfile = profile.data;
  const onlineBlock = courierOnlineBlock(approvedProfile, todayInBrazil());
  const documentsUpdate = needsDocumentUpdate(approvedProfile);
  if (updatingDocuments) {
    return (
      <Page title="Atualizar documentos" eyebrow="CENTRAL DO ENTREGADOR" onBack={() => setUpdatingDocuments(false)}>
        <Card>
          <Text style={s.sectionTitle}>Antes de enviar</Text>
          <Text style={s.muted}>
            Ao enviar, seu cadastro volta para a conferência da equipe e você fica offline até a nova
            aprovação. Envie quando não estiver no meio de uma corrida.
          </Text>
        </Card>
        {applicationForm}
        <OutlineButton title="Cancelar" onPress={() => setUpdatingDocuments(false)} />
      </Page>
    );
  }
  const current = active.data?.[0];
  // No connection: the browser says so, or the status refresh failed for lack of network.
  const connectionLost =
    !online || isNetworkFailure(profile.failureReason?.message ?? profile.error?.message);
  const availabilityLabel = connectionLost
    ? "Sem internet"
    : approvedProfile.availability === "available"
      ? "Online"
      : approvedProfile.availability === "busy"
        ? "Em rota"
        : "Offline";
  const availabilityTone = connectionLost
    ? "neutral"
    : approvedProfile.availability === "available"
      ? "accent"
      : approvedProfile.availability === "busy"
        ? "success"
        : "neutral";
  const goingOffline = availability.isPending && availability.variables?.value === "offline";
  const availabilityNotice: CourierRequestNotice | null = availabilityRefusal
    ? { tone: "offline", text: availabilityRefusal }
    : availability.isPending && availability.isPaused
      ? {
          tone: "offline",
          text: goingOffline
            ? "Sem internet. Você fica offline assim que a conexão voltar."
            : "Sem internet. Você fica online assim que a conexão voltar.",
        }
      : courierRequestNotice({
          pending: availability.isPending,
          paused: false,
          slow: availabilitySlow,
          errorMessage: availability.error?.message,
          progressText: goingOffline ? "Ficando offline..." : "Ficando online...",
          offlineText: "Sem internet. Confira a conexão e toque de novo.",
        });
  const earned = (earnings.data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
  const earnedToday = (earnings.data ?? [])
    .filter((row) => isSameDay(row.createdAt, new Date()))
    .reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
  const storePoint = current ? pointOf(current.store.latitude, current.store.longitude) : null;
  const destinationPoint = current
    ? pointOf(current.order.destinationLatitude, current.order.destinationLongitude)
    : null;
  const headingToCustomer =
    current?.assignment.status === "in_transit" || current?.order.status === "A caminho";
  const navigationPoint = headingToCustomer ? destinationPoint ?? storePoint : storePoint;
  const cashOrder = current?.paymentMethod === "cash";
  const cardOnDelivery =
    current?.paymentMethod === "card_credit" || current?.paymentMethod === "card_debit";
  const collectOnDelivery = collectsOnDelivery(current?.paymentMethod);
  const collectCopy = current
    ? collectOnDeliveryCopy({
        paymentMethod: current.paymentMethod,
        total: current.order.total,
        changeFor: current.order.changeFor,
      })
    : null;
  const paymentLine = collectCopy
    ? collectCopy.offer
    : cashOrder
    ? `Dinheiro${current?.order.changeFor ? ` · troco para ${formatMoney(current.order.changeFor)}` : ""}`
    : current?.paymentMethod === "card_credit"
      ? "Crédito na entrega · maquininha"
      : current?.paymentMethod === "card_debit"
        ? "Débito na entrega · maquininha"
        : current?.paymentMethod === "pix"
          ? "PIX"
          : current?.paymentMethod === "fiado"
            ? fiadoCourierLine({
                deliveryFee: current.order.deliveryFeeSnapshot,
                tipAmount: current.order.tipAmount,
              })
            : "Pagamento já combinado com a loja";

  const codeReady = /^\d{4}$/.test(deliveryCode);
  const confirmGap = current
    ? deliveryConfirmationGap({
        code: deliveryCode,
        paymentMethod: current.paymentMethod,
        paymentReceived: cashReceived,
      })
    : null;
  const arriveNotice = courierRequestNotice({
    pending: arrive.isPending,
    paused: arrive.isPaused,
    slow: arriveSlow,
    errorMessage: arrive.error?.message,
    progressText: "Avisando a loja que você chegou...",
  });
  const pickupNotice = courierRequestNotice({
    pending: pickup.isPending,
    paused: pickup.isPaused,
    slow: pickupSlow,
    errorMessage: pickup.error?.message,
    progressText: "Confirmando a retirada...",
  });
  // Position updates go out on their own; only a failure is worth a line.
  const locationNotice = courierRequestNotice({
    pending: false,
    paused: false,
    slow: false,
    errorMessage: sendLocation.error?.message,
    progressText: "",
    offlineText: "Sem internet. Sua posição volta a ser enviada quando a conexão voltar.",
  });
  // Under "Confirmar entrega": the request first, then what is still missing.
  const confirmNotice: CourierRequestNotice | null =
    courierRequestNotice({
      pending: complete.isPending,
      paused: complete.isPaused,
      slow: completeSlow,
      errorMessage: complete.error?.message,
      progressText: "Confirmando a entrega...",
    }) ??
    (confirmAttempted && confirmGap ? { tone: "error", text: confirmGap.message } : null);

  const confirmDelivery = () => {
    if (!current || complete.isPending) return;
    setConfirmAttempted(true);
    if (confirmGap) {
      complete.reset();
      if (confirmGap.step === "code") codeInput.current?.focus();
      return;
    }
    deliveringRide.current = {
      orderId: current.order.id,
      storeName: current.store.name,
      earning: courierEarning(current.order.deliveryFeeSnapshot, current.order.tipAmount),
    };
    complete.mutate({
      orderId: current.order.id,
      code: deliveryCode,
      photo: deliveryPhoto,
      cashReceived: collectOnDelivery ? cashReceived : undefined,
    });
  };

  return (
    <OpsShell
      dock={
        <OpsDock
          compact={compact}
          items={[
            {
              label: "Ofertas",
              icon: "radar",
              to: "/courier",
              active: tab === "offers",
              onPress: () => setTab("offers"),
            },
            {
              label: "Corrida",
              icon: "two-wheeler",
              to: "/courier",
              active: tab === "ride",
              onPress: () => setTab("ride"),
            },
            {
              label: "Ganhos",
              icon: "payments",
              to: "/courier",
              active: tab === "earnings",
              onPress: () => setTab("earnings"),
            },
            {
              label: "Conta",
              icon: "person",
              to: "/courier",
              active: tab === "account",
              onPress: () => setTab("account"),
            },
          ]}
        />
      }
    >
      {slimHeader ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <Text
            accessibilityRole="header"
            numberOfLines={compact ? 1 : 2}
            style={{ flex: 1, minWidth: 160, fontFamily: "Fredoka", fontSize: 20, fontWeight: "900", color: theme.ink }}
          >
            {user?.name ?? "Entregador"} · {vehicleLabels[approvedProfile.vehicleType] ?? "Veículo"}
          </Text>
          <OpsBadge tone={availabilityTone === "neutral" ? "muted" : availabilityTone}>
            {availabilityLabel}
          </OpsBadge>
        </View>
      ) : (
        <OpsHeader
          eyebrow="MOTOBOY"
          title={user?.name ?? "Entregador"}
          subtitle={`${vehicleLabels[approvedProfile.vehicleType] ?? "Veículo"} · corridas na cidade`}
          status={availabilityLabel}
          statusTone={availabilityTone}
          statusIcon="two-wheeler"
        />
      )}
      {connectionLost ? (
        <OpsCard style={{ borderColor: theme.primary, borderWidth: 1.5 }}>
          <View
            accessibilityLiveRegion="polite"
            style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
          >
            <MaterialIcons name="wifi-off" size={24} color={theme.primary} />
            <Text style={{ flex: 1, fontFamily: "Fredoka", fontSize: 16, fontWeight: "700", color: theme.ink }}>
              Sem internet. Seu status e as ofertas não atualizam até a conexão voltar.
            </Text>
          </View>
        </OpsCard>
      ) : null}
      {onlineBlock || documentsUpdate ? (
        <OpsCard style={{ borderColor: theme.primary, borderWidth: 1.5 }}>
          <Text
            accessibilityLiveRegion="polite"
            style={{ fontFamily: "Fredoka", fontSize: 16, fontWeight: "700", color: theme.ink }}
          >
            {onlineBlock ??
              `O Pediu passou a conferir CPF, CNH e documento do veículo. Envie seus dados até ${formatBrDate(LEGACY_COURIER_DOCUMENTS_DEADLINE)} para continuar recebendo corridas depois dessa data.`}
          </Text>
          <OpsButton
            title="Atualizar documentos"
            onPress={() => {
              // Starts from what is on file, so only the new data has to be typed.
              setVehicleType(approvedProfile.vehicleType);
              setVehiclePlate(approvedProfile.vehiclePlate ?? "");
              setDocumentNumber(cnhInput(approvedProfile.documentNumber ?? ""));
              setPixKey((current) => current || approvedProfile.pixKey || "");
              setWorkArea((current) => current || approvedProfile.workArea || "");
              setWorkHours((current) => current || approvedProfile.workHours || "");
              setUpdatingDocuments(true);
            }}
          />
        </OpsCard>
      ) : null}
      <View style={compact ? { flexDirection: "row", gap: 10 } : { gap: 12 }}>
      <OpsButton
        title={
          goingOffline
            ? "Ficando offline..."
            : approvedProfile.availability === "available"
              ? "Ficar offline"
              : approvedProfile.availability === "busy"
                ? "Você está em rota"
                : "Ficar online"
        }
        onPress={() => {
          if (availability.isPending) return;
          if (approvedProfile.availability === "available") {
            setAvailabilityRefusal("");
            // Offline, the request waits and goes out when the connection returns; the notice says so.
            availability.mutate({ value: "offline" });
            return;
          }
          if (approvedProfile.availability === "busy") return;
          goOnline();
        }}
        style={compact ? { flex: 1 } : undefined}
      />
      <OpsButton
        title="Fale com o Pediu"
        variant="outline"
        onPress={() => setAssistantOpen(true)}
        style={compact ? { flex: 1 } : undefined}
      />
      </View>
      <RequestNotice notice={availabilityNotice} />
      {locationError ? (
        <Text style={{ color: PEDIU.danger, fontFamily: "Fredoka", fontWeight: "400" }}>{locationError}</Text>
      ) : null}
      {locationDenied ? (
        <OpsButton
          title="Abrir ajustes do celular"
          variant="outline"
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
      {/* Offers tab only: on Conta they pushed "Minha conta" under the tab bar.
          Hidden while an offer is on screen: they pushed its "Aceitar" under the
          tab bar at 360x740 (QA R3-14); the count is in "Ofertas", the total in Ganhos. */}
      {tab === "offers" && !largeText && !offers.data?.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          <OpsMetric value={offers.data?.length ?? 0} label="no radar" dark />
          <OpsMetric value={formatMoney(earned)} label="no total" />
        </View>
      ) : null}
      {tab === "offers" ? (
      <>
      <OpsSectionTitle title="Ofertas" count={offers.data?.length ?? 0} />
      {offerNotice ? (
        <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.coral, fontFamily: "Fredoka", fontWeight: "400" }}>
          {offerNotice}
        </Text>
      ) : null}
      <OfferList
        offers={offers.data}
        loading={offers.isLoading}
        accepting={accept.isPending}
        onAccept={(offerId) => accept.mutateAsync({ offerId })}
        onDecline={(offerId) => reject.mutateAsync({ offerId })}
        availability={approvedProfile.availability}
      />
      {offers.isError ? (
        <Text style={{ color: PEDIU.danger, fontFamily: "Fredoka", fontWeight: "400" }}>{offers.error.message}</Text>
      ) : null}
      </>
      ) : null}

      {tab === "ride" ? (
      <>
      <OpsSectionTitle title="Corrida" count={active.data?.length ?? 0} />
      {lastDelivery ? (
        <OpsCard style={{ borderColor: successGreen(colorScheme), borderWidth: 1.5 }}>
          <View
            accessibilityLiveRegion="polite"
            style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
          >
            <MaterialIcons name="check-circle" size={30} color={successGreen(colorScheme)} />
            <Text
              style={{ flex: 1, fontFamily: "Fredoka", fontSize: 22, fontWeight: "900", color: theme.ink }}
            >
              {lastDelivery.earning != null
                ? `Entrega concluída · +${formatMoney(lastDelivery.earning)}`
                : "Entrega concluída"}
            </Text>
          </View>
          <Text style={{ fontFamily: "Fredoka", fontSize: 15, color: theme.muted }}>
            Pedido #{lastDelivery.orderId}
            {lastDelivery.storeName ? ` · ${lastDelivery.storeName}` : ""}. O valor entrou nos seus ganhos.
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <OpsButton
              title="Ver ganhos"
              variant="outline"
              onPress={() => setTab("earnings")}
              style={{ flex: 1 }}
            />
            <OpsButton
              title="Novas ofertas"
              onPress={() => {
                setLastDelivery(null);
                setTab("offers");
              }}
              style={{ flex: 1 }}
            />
          </View>
        </OpsCard>
      ) : null}
      {current ? (
        <OpsCard>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
            <Text style={{ fontFamily: "Fredoka", fontSize: 22, fontWeight: "900", color: PEDIU.ink }}>
              {current.store.name}
            </Text>
            {current.order.isFlash === 1 ? <OpsBadge tone="primary">FLASH</OpsBadge> : null}
          </View>
          {/* The step's main button comes before the map: below it, "Cheguei na
              loja" sat under the tab bar right after accepting (QA R3-62). */}
          {current.assignment.status === "assigned" ? (
            <>
              <OpsButton
                title={
                  arrive.isPending
                    ? arrive.isPaused
                      ? "Sem internet · aguardando"
                      : "Avisando a loja..."
                    : "Cheguei na loja"
                }
                onPress={() => arrive.mutate({ orderId: current.order.id })}
                disabled={arrive.isPending}
              />
              <RequestNotice notice={arriveNotice} />
            </>
          ) : null}
          {current.assignment.status === "arrived" ? (
            <>
              <OpsButton
                title={
                  pickup.isPending
                    ? pickup.isPaused
                      ? "Sem internet · aguardando"
                      : "Confirmando..."
                    : "Pedido retirado"
                }
                onPress={() => {
                  pickup.mutate({ orderId: current.order.id });
                  void startTracking(current.order.id, current.assignment.etaMinutes);
                }}
                disabled={pickup.isPending}
              />
              <RequestNotice notice={pickupNotice} />
            </>
          ) : null}
          <View>
            <RouteMap
              interactive={mapUnlocked}
              height={compact ? 160 : 240}
              markers={[
                ...(storePoint
                  ? [{ ...storePoint, label: current.store.name, color: theme.primary }]
                  : []),
                ...(destinationPoint
                  ? [{ ...destinationPoint, label: "Entrega", color: theme.success }]
                  : []),
              ]}
            />
            {storePoint || destinationPoint ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={mapUnlocked ? "Travar o mapa e voltar a rolar a tela" : "Mover o mapa"}
                accessibilityState={{ selected: mapUnlocked }}
                hitSlop={6}
                onPress={() => setMapUnlocked((value) => !value)}
                style={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  // 48 dp like the other buttons (QA R3-64).
                  minHeight: 48,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderWidth: 1,
                  borderColor: mapUnlocked ? theme.primary : theme.line,
                  backgroundColor: mapUnlocked ? theme.primary : theme.card,
                }}
              >
                <MaterialIcons
                  name={mapUnlocked ? "lock" : "open-with"}
                  size={18}
                  color={mapUnlocked ? theme.onPrimary : theme.ink}
                />
                <Text
                  style={{
                    fontFamily: "Fredoka",
                    fontWeight: "700",
                    fontSize: 15,
                    color: mapUnlocked ? theme.onPrimary : theme.ink,
                  }}
                >
                  {mapUnlocked ? "Travar mapa" : "Mover mapa"}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <OpsOrderLines
            lines={[
              `Retirada: ${current.store.address ?? "Endereço da loja"}`,
              `Destino: ${current.order.deliveryAddress ?? "Endereço do cliente"}`,
              paymentLine,
            ]}
          />
          {navigationPoint ? (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <OpsButton
                title="Google Maps"
                variant="outline"
                onPress={() =>
                  openNavigation(navigationPoint.latitude, navigationPoint.longitude, "maps")
                }
                style={{ flex: 1 }}
              />
              <OpsButton
                title="Waze"
                variant="outline"
                onPress={() =>
                  openNavigation(navigationPoint.latitude, navigationPoint.longitude, "waze")
                }
                style={{ flex: 1 }}
              />
            </View>
          ) : null}
          {headingToCustomer ? (
            <View style={{ gap: 10 }}>
              <Text style={s.label}>NA PORTA DO CLIENTE</Text>
              <ChecklistItem
                done={codeReady}
                label="1. Digite o código que o cliente mostrar no app"
              />
              <TextInput
                ref={codeInput}
                value={deliveryCode}
                onChangeText={(value) => {
                  setDeliveryCode(value.replace(/\D/g, "").slice(0, 4));
                  // A new code makes the last refusal ("não confere") stale.
                  if (complete.isError) complete.reset();
                }}
                placeholder="4 dígitos"
                placeholderTextColor={PEDIU.placeholder}
                keyboardType="number-pad"
                accessibilityLabel="Código de entrega, 4 números"
                style={{
                  borderWidth: 1,
                  borderColor: confirmAttempted && confirmGap?.step === "code" ? theme.primary : theme.line,
                  borderRadius: 12,
                  padding: 12,
                  fontSize: 22,
                  fontWeight: "900",
                  letterSpacing: 4,
                  color: theme.ink,
                }}
              />
              {collectOnDelivery ? (
                <>
                  <ChecklistItem
                    done={cashReceived}
                    label={
                      collectCopy
                        ? collectCopy.door
                        : cardOnDelivery
                        ? "2. Passe o cartão na maquininha e marque abaixo"
                        : `2. Receba o dinheiro${current.order.changeFor ? ` (troco para ${formatMoney(current.order.changeFor)})` : ""} e marque abaixo`
                    }
                  />
                  <OpsButton
                    title={
                      cashReceived
                        ? cardOnDelivery
                          ? "Cartão recebido"
                          : "Dinheiro recebido"
                        : cardOnDelivery
                          ? "Recebi no cartão"
                          : "Recebi o dinheiro"
                    }
                    variant={cashReceived ? "accent" : "outline"}
                    onPress={() => {
                      setCashReceived((value) => !value);
                      if (complete.isError) complete.reset();
                    }}
                  />
                </>
              ) : null}
              <PhotoButton title="Foto da entrega (opcional)" value={deliveryPhoto} onPick={setDeliveryPhoto} />
              <OpsButton
                title={
                  complete.isPending
                    ? complete.isPaused
                      ? "Sem internet · aguardando"
                      : "Confirmando..."
                    : "Confirmar entrega"
                }
                onPress={confirmDelivery}
                disabled={complete.isPending}
              />
              <RequestNotice notice={confirmNotice} />
            </View>
          ) : null}
          {!tracking && headingToCustomer ? (
            <OpsButton
              title="Compartilhar minha posição"
              variant="outline"
              onPress={() => void startTracking(current.order.id, current.assignment.etaMinutes)}
            />
          ) : null}
          {tracking ? (
            <OpsButton title="Posição compartilhada nesta entrega" variant="accent" onPress={stopTracking} />
          ) : null}
          {locationError ? <Text style={{ color: PEDIU.danger, fontFamily: "Fredoka", fontWeight: "400" }}>{locationError}</Text> : null}
          <RequestNotice notice={locationNotice} />
        </OpsCard>
      ) : (
        <OpsCard>
          <Text style={s.muted}>Quando você aceitar uma corrida, a retirada e a entrega aparecem aqui.</Text>
        </OpsCard>
      )}
      </>
      ) : null}

      {tab === "earnings" ? (
        <>
          {/* No count: a bare "0" beside the title read as zero reais (R3-05). */}
          <OpsSectionTitle title="Ganhos" />
          <OpsCard>
            <Text style={{ fontFamily: "Fredoka", fontSize: 28, fontWeight: "900", color: PEDIU.ink }}>
              {formatMoney(earnedToday)}
            </Text>
            <Text style={s.muted}>Entregas concluídas hoje. No total, {formatMoney(earned)}.</Text>
          </OpsCard>
          {(earnings.data ?? []).map((row) => (
            <OpsCard key={row.id}>
              <Text style={{ fontFamily: "Fredoka", fontSize: 20, fontWeight: "900", color: PEDIU.ink }}>
                {formatMoney(row.amount)}
              </Text>
              <Text style={s.muted}>
                {formatEarningDate(row.createdAt)} · Pedido {row.orderId}
              </Text>
            </OpsCard>
          ))}
          {!earnings.data?.length ? (
            <OpsCard>
              <Text style={s.muted}>Ainda não há ganho registrado.</Text>
            </OpsCard>
          ) : null}
          <OpsCard>
            <OpsSectionTitle title="Como você ganha" />
            <PayRuleText />
          </OpsCard>
        </>
      ) : null}

      {tab === "account" ? (
        editingProfile ? (
          <CourierProfileEditor
            profile={approvedProfile}
            onClose={() => setEditingProfile(false)}
            onSaved={({ reReview }) => {
              setEditingProfile(false);
              // A new vehicle sends the profile back to review: the status screen explains it.
              setAccountNotice(reReview ? "" : "Dados salvos.");
              void profile.refetch();
            }}
          />
        ) : (
          <OpsCard>
            <OpsSectionTitle title="Conta" />
            {accountNotice ? (
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: successGreen(colorScheme), fontFamily: "Fredoka", fontWeight: "700", fontSize: 16 }}
              >
                {accountNotice}
              </Text>
            ) : null}
            {/* All five lines: OpsOrderLines shows only four, which hid the hours. */}
            <View style={{ gap: 4 }}>
              {[
                `Veículo: ${vehicleLabels[approvedProfile.vehicleType]}`,
                approvedProfile.vehiclePlate ? `Placa: ${approvedProfile.vehiclePlate}` : "Sem placa",
                `PIX: ${approvedProfile.pixKey || "Ainda não informado"}`,
                `Área: ${approvedProfile.workArea || "Ainda não informado"}`,
                `Horário: ${approvedProfile.workHours || "Ainda não informado"}`,
              ].map((line) => (
                <Text key={line} style={{ fontFamily: "Fredoka", fontWeight: "400", fontSize: 15, color: theme.ink }}>
                  {line}
                </Text>
              ))}
            </View>
            <OpsButton
              title="Editar dados de entrega"
              onPress={() => {
                setAccountNotice("");
                setEditingProfile(true);
              }}
            />
            <OpsButton title="Minha conta" variant="outline" onPress={() => router.push("/account/profile")} />
            <OpsButton title="Sair da conta" variant="ghost" onPress={signOut} />
          </OpsCard>
        )
      ) : null}
      <Modal visible={explainLocation} transparent animationType="fade" onRequestClose={() => setExplainLocation(false)} {...edgeModalProps}>
        <View style={{ flex: 1, backgroundColor: "rgba(17,17,17,0.45)", justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: PEDIU.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, gap: 12 }}>
            <Text style={{ fontFamily: "Fredoka", fontSize: 24, fontWeight: "900", color: PEDIU.ink }}>
              Para ficar online
            </Text>
            <Text style={{ fontFamily: "Fredoka", fontWeight: "400", fontSize: 16, lineHeight: 22, color: PEDIU.ink }}>
              O Pediu usa sua localização só para mostrar corridas perto de você. O celular vai pedir essa permissão agora.
            </Text>
            <OpsButton title="Continuar" onPress={() => void confirmGoOnline()} />
            <OpsButton title="Agora não" variant="outline" onPress={() => setExplainLocation(false)} />
          </View>
        </View>
      </Modal>
      <Modal visible={assistantOpen} transparent animationType="slide" onRequestClose={() => setAssistantOpen(false)} {...edgeModalProps}>
        <AssistantChat audience="courier" onClose={() => setAssistantOpen(false)} />
      </Modal>
    </OpsShell>
  );
}

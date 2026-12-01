import { MaterialIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Modal, Text, TextInput, View } from "react-native";
import { AssistantChat } from "@/components/assistant-chat";
import { edgeModalProps } from "@/components/edge-modal";
import { askToJoin } from "@/components/auth-prompt";
import { useAuth } from "@/hooks/use-auth";
import { useAppPreferences } from "@/lib/app-preferences";
import {
  collectsOnDelivery,
  courierRequestNotice,
  deliveryConfirmationGap,
  type CourierRequestNotice,
} from "@/lib/courier-delivery";
import { pickPhotoDataUrl } from "@/lib/pick-photo";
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
import { missingCourierDocuments, missingDocumentsHint } from "@/lib/courier-documents";
import {
  countdownLabel,
  courierEarning,
  formatKm,
  formatMoney,
  mapsNavigationUrl,
  wazeNavigationUrl,
} from "@/shared/pilot-ops";

type VehicleType = "bike" | "moto" | "car";
function OfferCountdown({ expiresAt }: { expiresAt: Date | string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <OpsBadge tone="muted">{countdownLabel(expiresAt, now)}</OpsBadge>;
}

const vehicleLabels: Record<VehicleType, string> = {
  bike: "Bicicleta",
  moto: "Moto",
  car: "Carro",
};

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

function PhotoButton({
  title,
  value,
  onPick,
}: {
  title: string;
  value?: string;
  onPick: (data: string) => void;
}) {
  const [message, setMessage] = useState("");
  return (
    <View style={{ gap: 6 }}>
      <OutlineButton
        title={value ? `${title} adicionada` : title}
        onPress={() => {
          setMessage("");
          void pickPhotoDataUrl()
            .then((data) => {
              if (data) onPick(data);
            })
            .catch((error: unknown) => {
              setMessage(
                error instanceof Error
                  ? error.message
                  : "Não foi possível usar essa foto.",
              );
            });
        }}
      />
      {value ? (
        <Image source={{ uri: value }} style={{ width: 72, height: 72, borderRadius: 12 }} />
      ) : null}
      {message ? <Text style={{ color: PEDIU.coral }}>{message}</Text> : null}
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
  const [pixKey, setPixKey] = useState("");
  const [workArea, setWorkArea] = useState("");
  const [workHours, setWorkHours] = useState("");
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
    onSuccess: () => void profile.refetch(),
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
      setOfferNotice(error.message);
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
    pixKey,
    workArea,
    workHours,
  });
  const documentsReady = missingDocuments.length === 0;

  const submitApplication = () => {
    if (!documentsReady) return;
    apply.mutate({
      vehicleType,
      vehiclePlate: vehiclePlate.trim() || undefined,
      phone: phone.trim() || undefined,
      documentNumber: documentNumber.trim(),
      documentPhoto,
      vehiclePhoto,
      selfiePhoto,
      pixKey: pixKey.trim(),
      workArea: workArea.trim(),
      workHours: workHours.trim(),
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
    return (
      <Page title="Entregar com o Pediu" eyebrow="CENTRAL DO ENTREGADOR">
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
          <OutlineButton title="Voltar" onPress={() => router.back()} />
        </Card>
      </Page>
    );
  }

  if (profile.isLoading)
    return (
      <Page title="Central do entregador" eyebrow="ENTREGAS">
        <ActivityIndicator color={PEDIU.coral} />
      </Page>
    );

  const applicationForm = (
    <Card>
      <Text style={s.sectionTitle}>Seus documentos</Text>
      <Text style={s.muted}>
        Envie a CNH, a placa, uma foto do veículo e uma foto sua. A análise libera as corridas da cidade.
      </Text>
      <Text style={s.label}>COMO VOCÊ ENTREGA</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(Object.keys(vehicleLabels) as VehicleType[]).map((type) => (
          <OutlineButton
            key={type}
            title={vehicleLabels[type]}
            onPress={() => setVehicleType(type)}
            style={{
              borderColor: vehicleType === type ? PEDIU.coral : PEDIU.line,
              backgroundColor: vehicleType === type ? PEDIU.coralSoft : PEDIU.white,
            }}
          />
        ))}
      </View>
      <Field
        label="TELEFONE"
        value={phone}
        onChangeText={setPhone}
        placeholder="(00) 00000-0000"
        keyboardType="phone-pad"
      />
      <Field
        label="NÚMERO DA CNH"
        value={documentNumber}
        onChangeText={setDocumentNumber}
        placeholder="Somente números"
        keyboardType="number-pad"
      />
      {vehicleType !== "bike" ? (
        <Field
          label="PLACA DO VEÍCULO"
          value={vehiclePlate}
          onChangeText={setVehiclePlate}
          placeholder="ABC1D23"
          autoCapitalize="characters"
        />
      ) : null}
      <Field label="CHAVE PIX" value={pixKey} onChangeText={setPixKey} autoCapitalize="none" />
      <Field label="CIDADE OU BAIRROS" value={workArea} onChangeText={setWorkArea} />
      <Field label="DIAS E HORÁRIOS" value={workHours} onChangeText={setWorkHours} placeholder="Seg a sex, 11h às 23h" />
      <PhotoButton title="Foto da CNH" value={documentPhoto} onPick={setDocumentPhoto} />
      <PhotoButton title="Foto do veículo" value={vehiclePhoto} onPick={setVehiclePhoto} />
      <PhotoButton title="Sua foto" value={selfiePhoto} onPick={setSelfiePhoto} />
      {!documentsReady ? (
        <Text style={s.muted}>{missingDocumentsHint(missingDocuments)}</Text>
      ) : null}
      {apply.error ? <Text style={{ color: PEDIU.coral }}>{apply.error.message}</Text> : null}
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
      <Page title="Entregas" eyebrow="SUA CONTA">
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
      <Page title="Cadastro de motoboy" eyebrow="PRIMEIRO PASSO">
        {applicationForm}
        <Card>
          <Text style={s.sectionTitle}>O que acontece depois?</Text>
          <Row icon="verified-user" title="Análise da plataforma" subtitle="O cadastro fica pendente até a aprovação." />
          <Row icon="schedule" title="Ficar online" subtitle="Com a localização ligada, as lojas perto de você enviam corridas." />
          <Row icon="route" title="Retirada e entrega" subtitle="Você confirma a retirada na loja e a entrega com o código do cliente." />
        </Card>
      </Page>
    );
  }

  if (profile.data.status !== "approved") {
    const statusText =
      profile.data.status === "pending"
        ? "Seu cadastro está em análise."
        : profile.data.status === "rejected"
          ? "Seu cadastro não foi aprovado nesta análise."
          : "Seu perfil está suspenso e não recebe novas ofertas.";
    return (
      <Page title="Central do entregador" eyebrow="STATUS DO CADASTRO">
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
        <OutlineButton title="Voltar ao perfil" onPress={() => router.back()} />
      </Page>
    );
  }

  const approvedProfile = profile.data;
  const current = active.data?.[0];
  const availabilityLabel =
    approvedProfile.availability === "available"
      ? "Online"
      : approvedProfile.availability === "busy"
        ? "Em rota"
        : "Offline";
  const availabilityTone =
    approvedProfile.availability === "available"
      ? "accent"
      : approvedProfile.availability === "busy"
        ? "success"
        : "neutral";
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
  const paymentLine = cashOrder
    ? `Dinheiro${current?.order.changeFor ? ` · troco para ${formatMoney(current.order.changeFor)}` : ""}`
    : current?.paymentMethod === "card_credit"
      ? "Crédito na entrega · maquininha"
      : current?.paymentMethod === "card_debit"
        ? "Débito na entrega · maquininha"
        : current?.paymentMethod === "pix"
          ? "PIX"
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
      <OpsHeader
        eyebrow="MOTOBOY"
        title={user?.name ?? "Entregador"}
        subtitle={`${vehicleLabels[approvedProfile.vehicleType] ?? "Veículo"} · corridas na cidade`}
        status={availabilityLabel}
        statusTone={availabilityTone}
        statusIcon="two-wheeler"
      />
      <OpsButton
        title={
          approvedProfile.availability === "available"
            ? "Ficar offline"
            : approvedProfile.availability === "busy"
              ? "Você está em rota"
              : "Ficar online"
        }
        onPress={() => {
          if (approvedProfile.availability === "available") {
            availability.mutate({ value: "offline" });
            return;
          }
          if (approvedProfile.availability === "busy") return;
          goOnline();
        }}
      />
      {locationError ? (
        <Text style={{ color: PEDIU.coral, fontFamily: "Fredoka", fontWeight: "400" }}>{locationError}</Text>
      ) : null}
      {locationDenied ? (
        <OpsButton
          title="Abrir ajustes do celular"
          variant="outline"
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
      <OpsButton title="Fale com o Pediu" variant="outline" onPress={() => setAssistantOpen(true)} />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <OpsMetric value={offers.data?.length ?? 0} label="no radar" dark />
        <OpsMetric value={formatMoney(earned)} label="no total" />
      </View>
      {tab === "offers" ? (
      <>
      <OpsSectionTitle title="Ofertas" count={offers.data?.length ?? 0} />
      {offerNotice ? (
        <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.coral, fontFamily: "Fredoka", fontWeight: "400" }}>
          {offerNotice}
        </Text>
      ) : null}
      {offers.isLoading ? (
        <OpsCard>
          <ActivityIndicator color={PEDIU.coral} />
        </OpsCard>
      ) : null}
      {offers.data?.map((offer) => {
        const earning =
          offer.payoutAmount != null
            ? Number(offer.payoutAmount)
            : courierEarning(offer.deliveryFee, offer.tipAmount);
        return (
          <OpsCard key={offer.id} style={{ borderColor: "#E20D2A", borderWidth: 1.5 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontFamily: "Fredoka", fontSize: 23, fontWeight: "900", color: "#111111" }}>
                  {offer.storeName}
                </Text>
                <Text style={{ fontFamily: "Fredoka", fontWeight: "400", fontSize: 17, color: "#5F6368" }}>
                  {offer.deliveryAddress ?? "Destino informado após o aceite"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                {offer.storeKind === "market" ? <OpsBadge tone="success">MERCADO</OpsBadge> : null}
                {offer.isFlash === 1 ? <OpsBadge tone="accent">FLASH</OpsBadge> : null}
                <OfferCountdown expiresAt={offer.expiresAt} />
              </View>
            </View>
            <Text style={{ fontFamily: "Fredoka", fontSize: 22, fontWeight: "900", color: "#111111" }}>
              Você recebe {formatMoney(earning)}
            </Text>
            <OpsOrderLines
              lines={[
                `Até a loja: ${formatKm(Number(offer.pickupDistanceKm))}`,
                `Até o cliente: ${formatKm(Number(offer.dropoffDistanceKm))}`,
                offer.paymentMethod === "card_credit"
                  ? "Crédito na entrega · maquininha"
                  : offer.paymentMethod === "card_debit"
                    ? "Débito na entrega · maquininha"
                    : offer.paymentMethod === "cash"
                      ? "Dinheiro na entrega"
                      : offer.paymentMethod === "pix"
                        ? "PIX"
                        : offer.storeKind === "market"
                          ? "Sacola separada · retire no mercado e entregue no endereço"
                          : (offer.message ?? "Nova corrida perto de você"),
              ]}
            />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <OpsButton
                title={accept.isPending ? "Aceitando..." : "Aceitar"}
                onPress={() => accept.mutate({ offerId: offer.id })}
                disabled={accept.isPending || reject.isPending}
                style={{ flex: 1 }}
              />
              <OpsButton
                title="Recusar"
                variant="outline"
                onPress={() => reject.mutate({ offerId: offer.id })}
                disabled={accept.isPending || reject.isPending}
                style={{ flex: 1 }}
              />
            </View>
          </OpsCard>
        );
      })}
      {!offers.isLoading && !offers.data?.length ? (
        <OpsCard>
          <Text style={s.muted}>
            Nenhuma corrida agora. Fique online, com a localização ligada, para receber ofertas perto de você.
          </Text>
        </OpsCard>
      ) : null}
      {offers.isError ? (
        <Text style={{ color: PEDIU.coral, fontFamily: "Fredoka", fontWeight: "400" }}>{offers.error.message}</Text>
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
            <Text style={{ fontFamily: "Fredoka", fontSize: 22, fontWeight: "900", color: "#111111" }}>
              {current.store.name}
            </Text>
            {current.order.isFlash === 1 ? <OpsBadge tone="primary">FLASH</OpsBadge> : null}
          </View>
          <RouteMap
            markers={[
              ...(storePoint
                ? [{ ...storePoint, label: current.store.name, color: "#E20D2A" }]
                : []),
              ...(destinationPoint
                ? [{ ...destinationPoint, label: "Entrega", color: "#0E7A45" }]
                : []),
            ]}
          />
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
                placeholderTextColor={theme.muted}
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
                      cardOnDelivery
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
          {locationError ? <Text style={{ color: PEDIU.coral, fontFamily: "Fredoka", fontWeight: "400" }}>{locationError}</Text> : null}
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
          <OpsSectionTitle title="Ganhos" count={earnings.data?.length ?? 0} />
          <OpsCard>
            <Text style={{ fontFamily: "Fredoka", fontSize: 28, fontWeight: "900", color: "#111111" }}>
              {formatMoney(earnedToday)}
            </Text>
            <Text style={s.muted}>Entregas concluídas hoje. No total, {formatMoney(earned)}.</Text>
          </OpsCard>
          {(earnings.data ?? []).map((row) => (
            <OpsCard key={row.id}>
              <Text style={{ fontFamily: "Fredoka", fontSize: 20, fontWeight: "900", color: "#111111" }}>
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
        </>
      ) : null}

      {tab === "account" ? (
        <OpsCard>
          <OpsSectionTitle title="Conta" />
          <OpsOrderLines
            lines={[
              `Veículo: ${vehicleLabels[approvedProfile.vehicleType]}`,
              approvedProfile.vehiclePlate ? `Placa: ${approvedProfile.vehiclePlate}` : "Sem placa",
              `PIX: ${approvedProfile.pixKey || "Ainda não informado"}`,
              `Área: ${approvedProfile.workArea || "Ainda não informado"}`,
              `Horário: ${approvedProfile.workHours || "Ainda não informado"}`,
            ]}
          />
          <OpsButton title="Minha conta" variant="outline" onPress={() => router.push("/account/profile")} />
          <OpsButton
            title="Sair da conta"
            variant="ghost"
            onPress={() =>
              Alert.alert("Sair da conta?", "Você volta para a tela de entrada.", [
                { text: "Continuar conectado", style: "cancel" },
                { text: "Sair", style: "destructive", onPress: () => void logout() },
              ])
            }
          />
        </OpsCard>
      ) : null}
      <Modal visible={explainLocation} transparent animationType="fade" onRequestClose={() => setExplainLocation(false)} {...edgeModalProps}>
        <View style={{ flex: 1, backgroundColor: "rgba(17,17,17,0.45)", justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: "#FFF4E8", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, gap: 12 }}>
            <Text style={{ fontFamily: "Fredoka", fontSize: 24, fontWeight: "900", color: "#111111" }}>
              Para ficar online
            </Text>
            <Text style={{ fontFamily: "Fredoka", fontWeight: "400", fontSize: 16, lineHeight: 22, color: "#3A2A22" }}>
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

import { useEffect, useRef, useState } from "react";
import { AppState, Image, Text, View } from "react-native";
import { PinMap } from "@/components/pin-map";
import { Card, Field, OutlineButton, PrimaryButton, PEDIU, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import {
  clearStoreSignupDraft,
  readStoreSignupDraft,
  writeStoreSignupDraft,
} from "@/hooks/use-store-signup-draft";
import { MAP_OFFLINE_MESSAGE, placeAddressOnMap } from "@/lib/address-lookup";
import { useAppPreferences } from "@/lib/app-preferences";
import { pickPhotoDataUrl } from "@/lib/pick-photo";
import {
  DRAFT_SAVE_DELAY_MS,
  EMPTY_STORE_SIGNUP,
  STORE_SIGNUP_STEPS,
  buildStoreSignupDraft,
  digitsOnly,
  storeSignupDraftHasProgress,
  storeSignupPhotoNotice,
  storeSignupResumeStep,
  storeSignupStepProblem,
  storeSignupStoppedAt,
  type StoreSignupFields,
  type StoreSignupStep,
} from "@/lib/store-signup-draft";
import { trpc } from "@/lib/trpc";
import { friendlyUserMessage } from "@/lib/user-message";

/** Writes the draft, or drops it when the form is back to untouched. */
async function persistDraft(
  userId: number,
  step: StoreSignupStep,
  fields: StoreSignupFields,
  photoMissing: boolean,
) {
  const draft = buildStoreSignupDraft(step, fields, { photoMissing });
  if (storeSignupDraftHasProgress(draft)) await writeStoreSignupDraft(userId, draft);
  else await clearStoreSignupDraft(userId);
}

export function StoreSignupForm({
  onCreated,
  onClose,
}: {
  onCreated: () => void;
  onClose?: () => void;
}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { theme } = useAppPreferences();
  const [step, setStep] = useState<StoreSignupStep>("identity");
  const [fields, setFields] = useState<StoreSignupFields>(EMPTY_STORE_SIGNUP);
  const [pinKey, setPinKey] = useState(0);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState("");
  // Step the form reopened on from a saved draft, to say so on top.
  const [resumedAt, setResumedAt] = useState<StoreSignupStep | null>(null);
  // The saved photo was too big to keep: ask for it again.
  const [photoMissing, setPhotoMissing] = useState(false);
  const [photoNotice, setPhotoNotice] = useState("");
  // Saving starts only after the stored draft was read, so the empty form
  // never overwrites it.
  const [hydratedFor, setHydratedFor] = useState<number | null>(null);
  const touched = useRef(false);
  const submitted = useRef(false);
  const latest = useRef({ step, fields, photoMissing });

  useEffect(() => {
    latest.current = { step, fields, photoMissing };
  }, [step, fields, photoMissing]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void readStoreSignupDraft(userId).then((draft) => {
      if (!active) return;
      // Whatever the merchant already typed in this session wins over the draft.
      if (draft && !touched.current && storeSignupDraftHasProgress(draft)) {
        const resume = storeSignupResumeStep(draft);
        setFields(draft.fields);
        setStep(resume);
        setResumedAt(resume);
        setPhotoMissing(draft.photoDropped);
        setPhotoNotice(storeSignupPhotoNotice(draft) ?? "");
      }
      setHydratedFor(userId);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  // Debounced save after each change.
  useEffect(() => {
    if (!userId || hydratedFor !== userId || submitted.current) return;
    const timer = setTimeout(() => {
      if (!submitted.current) void persistDraft(userId, step, fields, photoMissing);
    }, DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [userId, hydratedFor, step, fields, photoMissing]);

  // Save right away when the app goes to the background or the form closes,
  // so the last keystrokes are not lost to the debounce.
  useEffect(() => {
    if (!userId || hydratedFor !== userId) return;
    const flush = () => {
      if (submitted.current) return;
      const current = latest.current;
      void persistDraft(userId, current.step, current.fields, current.photoMissing);
    };
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") flush();
    });
    return () => {
      subscription.remove();
      flush();
    };
  }, [userId, hydratedFor]);

  const update = <K extends keyof StoreSignupFields>(key: K, value: StoreSignupFields[K]) => {
    touched.current = true;
    setFields((current) => ({ ...current, [key]: value }));
  };

  const createStore = trpc.pediu.stores.create.useMutation({
    onSuccess: () => {
      submitted.current = true;
      if (userId) void clearStoreSignupDraft(userId);
      onCreated();
    },
  });

  const index = STORE_SIGNUP_STEPS.indexOf(step);

  const locate = () => {
    setMessage("");
    setLocating(true);
    void placeAddressOnMap({ cep: fields.cep, number: fields.door, city: fields.city })
      .then((result) => {
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        touched.current = true;
        setFields((current) => ({
          ...current,
          address: result.placed.line,
          city: result.placed.cep.city,
          pin: result.placed.pin,
        }));
        setPinKey((value) => value + 1);
        // The pin fell back to the CEP: ask the merchant to drag it to the door.
        if (result.placed.notice) setMessage(result.placed.notice);
      })
      .catch(() => setMessage(MAP_OFFLINE_MESSAGE))
      .finally(() => setLocating(false));
  };

  const next = () => {
    setMessage("");
    const problem = storeSignupStepProblem(step, fields);
    if (problem) {
      setMessage(problem);
      return;
    }
    const following = STORE_SIGNUP_STEPS[index + 1];
    if (following) {
      setStep(following);
      // "Você parou no passo N" is old news once the merchant moves on.
      setResumedAt(null);
    }
  };

  const save = () => {
    setMessage("");
    // A restored draft could miss an answer from an earlier step: go back to it.
    const incomplete = STORE_SIGNUP_STEPS.find((item) => storeSignupStepProblem(item, fields));
    if (incomplete) {
      setStep(incomplete);
      setMessage(storeSignupStepProblem(incomplete, fields) ?? "");
      return;
    }
    createStore.mutate({
      name: fields.tradeName.trim(),
      legalName: fields.legalName.trim(),
      phone: fields.phone.trim(),
      address: fields.address.trim(),
      fiscalAddress: fields.address.trim(),
      storefrontAddress: fields.storefront.trim() || undefined,
      taxId: digitsOnly(fields.taxId),
      taxIdKind: fields.taxKind,
      latitude: fields.pin?.latitude,
      longitude: fields.pin?.longitude,
      responsibleName: fields.responsibleName.trim(),
      responsibleTaxId: digitsOnly(fields.responsibleTaxId),
      responsiblePhone: fields.responsiblePhone.trim(),
      courierMode: fields.courierMode,
      deliveryRadiusKm: Number(fields.radius.replace(",", ".")).toFixed(2),
      minOrder: Number(fields.minOrder.replace(",", ".") || "0").toFixed(2),
      deliveryFee: Number(fields.deliveryFee.replace(",", ".")).toFixed(2),
      prepMinutes: Number(fields.prepMinutes.trim()),
      pickupEnabled: fields.pickup,
      pixKey: fields.pixKey.trim(),
      logoData: fields.logo,
      stateRegistration: fields.stateRegistration.trim() || undefined,
      cityRegistration: fields.cityRegistration.trim() || undefined,
      taxRegime: fields.taxRegime.trim() || undefined,
      cnae: fields.cnae.trim() || undefined,
    });
  };

  const pickLogo = () =>
    void pickPhotoDataUrl()
      .then((data) => {
        if (!data) return;
        update("logo", data);
        setPhotoMissing(false);
        setPhotoNotice("");
      })
      .catch(() => setMessage("Não foi possível usar essa foto."));

  return (
    <Card>
      {resumedAt ? (
        <View
          accessibilityLiveRegion="polite"
          style={{ gap: 4, borderRadius: 16, padding: 12, backgroundColor: theme.primarySoft }}
        >
          <Text style={{ color: theme.ink, fontWeight: "900", fontSize: 16 }}>
            Continue o cadastro da sua loja
          </Text>
          <Text style={{ color: theme.ink }}>
            {storeSignupStoppedAt(resumedAt)} O que você já digitou ficou guardado neste celular.
          </Text>
        </View>
      ) : null}
      {photoNotice ? (
        <Text style={{ color: theme.primary, fontWeight: "700" }}>{photoNotice}</Text>
      ) : null}
      <Text style={s.label}>LOJA · PASSO {index + 1} DE {STORE_SIGNUP_STEPS.length}</Text>
      {step === "identity" ? (
        <>
          <Text style={s.sectionTitle}>Como a loja se chama</Text>
          <Field label="Nome fantasia" value={fields.tradeName} onChangeText={(value) => update("tradeName", value)} />
          <Field label="Razão social" value={fields.legalName} onChangeText={(value) => update("legalName", value)} />
          <Field label="Telefone da loja" value={fields.phone} onChangeText={(value) => update("phone", value)} keyboardType="phone-pad" />
        </>
      ) : null}
      {step === "document" ? (
        <>
          <Text style={s.sectionTitle}>Documento da loja</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <OutlineButton title="CNPJ" selected={fields.taxKind === "cnpj"} onPress={() => update("taxKind", "cnpj")} />
            <OutlineButton title="CPF (MEI)" selected={fields.taxKind === "cpf"} onPress={() => update("taxKind", "cpf")} />
          </View>
          <Field label={fields.taxKind === "cnpj" ? "CNPJ" : "CPF"} value={fields.taxId} onChangeText={(value) => update("taxId", value)} keyboardType="number-pad" />
        </>
      ) : null}
      {step === "address" ? (
        <>
          <Text style={s.sectionTitle}>Endereço fiscal</Text>
          <Field label="CEP" value={fields.cep} onChangeText={(value) => update("cep", value)} keyboardType="number-pad" placeholder="Ex.: 01310-100" />
          <Field label="Número" value={fields.door} onChangeText={(value) => update("door", value)} keyboardType="number-pad" />
          <Field label="Cidade" value={fields.city} onChangeText={(value) => update("city", value)} placeholder="Preenche com o CEP" />
          <OutlineButton title={locating ? "Procurando..." : "Ver no mapa"} onPress={locate} />
          <Text style={s.muted}>{fields.address || "Toque em “Ver no mapa” para ver o endereço completo."}</Text>
          {fields.pin ? (
            <PinMap
              latitude={fields.pin.latitude}
              longitude={fields.pin.longitude}
              anchorKey={pinKey}
              label="Loja"
              onChange={(pin) => update("pin", pin)}
            />
          ) : null}
          <Field label="Endereço do balcão, se for outro" value={fields.storefront} onChangeText={(value) => update("storefront", value)} />
        </>
      ) : null}
      {step === "responsible" ? (
        <>
          <Text style={s.sectionTitle}>Quem responde pela loja</Text>
          <Field label="Nome" value={fields.responsibleName} onChangeText={(value) => update("responsibleName", value)} />
          <Field label="CPF" value={fields.responsibleTaxId} onChangeText={(value) => update("responsibleTaxId", value)} keyboardType="number-pad" />
          <Field label="Celular" value={fields.responsiblePhone} onChangeText={(value) => update("responsiblePhone", value)} keyboardType="phone-pad" />
        </>
      ) : null}
      {step === "delivery" ? (
        <>
          <Text style={s.sectionTitle}>Como a entrega funciona</Text>
          <Field label="Raio em km" value={fields.radius} onChangeText={(value) => update("radius", value)} keyboardType="decimal-pad" />
          <Field label="Pedido mínimo (R$)" value={fields.minOrder} onChangeText={(value) => update("minOrder", value)} keyboardType="decimal-pad" placeholder="0,00" />
          <Field label="Taxa de entrega (R$)" value={fields.deliveryFee} onChangeText={(value) => update("deliveryFee", value)} keyboardType="decimal-pad" placeholder="Ex.: 5,00" />
          <Field label="Tempo de preparo (minutos)" value={fields.prepMinutes} onChangeText={(value) => update("prepMinutes", value)} keyboardType="number-pad" />
          <OutlineButton title={fields.courierMode === "pediu" ? "Motoboy do Pediu" : "Motoboy da própria loja"} onPress={() => update("courierMode", fields.courierMode === "pediu" ? "own" : "pediu")} />
          <OutlineButton title={fields.pickup ? "Retirada no balcão: sim" : "Retirada no balcão: não"} onPress={() => update("pickup", !fields.pickup)} />
        </>
      ) : null}
      {step === "pix" ? (
        <>
          <Text style={s.sectionTitle}>Para onde cai o dinheiro</Text>
          <Field label="Chave PIX" value={fields.pixKey} onChangeText={(value) => update("pixKey", value)} autoCapitalize="none" />
        </>
      ) : null}
      {step === "photo" ? (
        <>
          <Text style={s.sectionTitle}>Foto da loja</Text>
          <Text style={s.muted}>Opcional. Pode ser a fachada ou o logo.</Text>
          <OutlineButton title={fields.logo ? "Foto adicionada" : "Escolher foto"} onPress={pickLogo} />
          {fields.logo ? <Image source={{ uri: fields.logo }} style={{ width: 72, height: 72, borderRadius: 12 }} /> : null}
        </>
      ) : null}
      {step === "fiscal" ? (
        <>
          <Text style={s.sectionTitle}>Dados fiscais</Text>
          <Text style={s.muted}>Opcional. Guarde o que você já tiver.</Text>
          <Field label="Inscrição estadual" value={fields.stateRegistration} onChangeText={(value) => update("stateRegistration", value)} />
          <Field label="Inscrição municipal" value={fields.cityRegistration} onChangeText={(value) => update("cityRegistration", value)} />
          <Field label="Regime tributário" value={fields.taxRegime} onChangeText={(value) => update("taxRegime", value)} placeholder="Simples, MEI ou outro" />
          <Field label="CNAE" value={fields.cnae} onChangeText={(value) => update("cnae", value)} />
        </>
      ) : null}
      {message ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{message}</Text> : null}
      {createStore.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{friendlyUserMessage(createStore.error.message)}</Text> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {index > 0 ? <OutlineButton title="Voltar" onPress={() => setStep(STORE_SIGNUP_STEPS[index - 1])} /> : null}
        {step !== "fiscal" ? <PrimaryButton title={step === "photo" ? "Pular ou continuar" : "Continuar"} onPress={next} /> : (
          <PrimaryButton title={createStore.isPending ? "Salvando..." : "Abrir minha loja"} disabled={createStore.isPending} onPress={save} />
        )}
      </View>
      {onClose ? <OutlineButton title="Agora não" onPress={onClose} /> : null}
    </Card>
  );
}

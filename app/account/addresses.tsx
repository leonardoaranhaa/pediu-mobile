import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useRef, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { askToJoin } from "@/components/auth-prompt";
import { Page, Card, Field, OutlineButton, PrimaryButton, s } from "@/components/pediu-page";
import { router, useLocalSearchParams } from "expo-router";
import { confirmAction } from "@/lib/confirm";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/hooks/use-auth";
import { PinMap } from "@/components/pin-map";
import { lookupCep, placeAddressOnMap } from "@/lib/address-lookup";
import { useAppPreferences } from "@/lib/app-preferences";
import { addressFieldErrors, type AddressFieldErrors } from "@/lib/signup-validation";
import { userFacingError } from "@/lib/user-message";
import {
  addressDraftKey,
  addressFormChanged,
  applyCepPlace,
  type CepFields,
  EMPTY_ADDRESS_FORM as EMPTY_FORM,
  parseAddressDraft,
  type AddressForm,
} from "@/lib/address-draft";

function formatAddress(address: { street: string; number: string; complement: string | null }) {
  return `${address.street}, ${address.number}${address.complement ? ` · ${address.complement}` : ""}`;
}

export default function AddressesPage() {
  const { isAuthenticated, user } = useAuth();
  const { theme } = useAppPreferences();
  const { width, fontScale } = useWindowDimensions();
  // Narrow screen or large text: Rua/Número and Cidade/UF one under the other,
  // so the typed street and city are not cut ("Avenid", "São Pau") (R2-28).
  const stackFields = (width > 0 && width < 360) || fontScale > 1.15;
  const addresses = trpc.pediu.addresses.list.useQuery(undefined, { enabled: isAuthenticated });
  // Confirms the save in place: the form simply emptying looked like nothing happened.
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  // Opened from the checkout: once the address is saved, go back to the
  // order instead of staying here (QA R3-38).
  const { from } = useLocalSearchParams<{ from?: string }>();
  // Saving a new address or a correction both go back to the order (QA R4-26).
  const backToCheckout = () => {
    if (from !== "checkout") return false;
    if (router.canGoBack()) router.back();
    else router.replace("/checkout");
    return true;
  };
  const create = trpc.pediu.addresses.create.useMutation({
    onSuccess: () => {
      resetForm();
      void addresses.refetch();
      if (backToCheckout()) return;
      setSavedNotice("Endereço salvo. Ele já aparece em Endereços salvos.");
    },
  });
  const update = trpc.pediu.addresses.update.useMutation({
    onSuccess: () => {
      setEditingId(null);
      resetForm();
      void addresses.refetch();
      if (backToCheckout()) return;
      setSavedNotice("Endereço atualizado.");
    },
  });
  const remove = trpc.pediu.addresses.delete.useMutation({ onSuccess: () => void addresses.refetch() });
  const setDefault = trpc.pediu.addresses.setDefault.useMutation({ onSuccess: () => void addresses.refetch() });
  const [form, setForm] = useState<AddressForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [mapMessage, setMapMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(null);
  // CEP the point was placed for: a point only counts for that address, so a
  // new CEP (or the next address) never reuses the previous one (QA R3-24).
  const [pinCep, setPinCep] = useState<string | null>(null);
  const [pinKey, setPinKey] = useState(0);
  // Field messages show once a field was left or the save button was tapped.
  const [touched, setTouched] = useState<Partial<Record<keyof AddressFieldErrors, boolean>>>({});
  const [triedSave, setTriedSave] = useState(false);

  // Compared with the empty form, which starts with "Casa": counting that as a
  // change hid "Endereço salvo" right after every save (QA R3-26).
  const hasFormChanges = useMemo(() => addressFormChanged(form), [form]);

  // The address being typed is kept on the device, so closing and reopening
  // the app brings it back instead of an empty form (QA R3-31).
  const draftKey = user?.id ? addressDraftKey(user.id) : null;
  const draftLoaded = useRef<string | null>(null);
  useEffect(() => {
    if (!draftKey || draftLoaded.current === draftKey) return;
    let alive = true;
    void AsyncStorage.getItem(draftKey)
      .then((raw) => {
        if (!alive) return;
        draftLoaded.current = draftKey;
        const draft = parseAddressDraft(raw);
        if (!draft) return;
        setForm(draft.form);
        setEditingId(draft.editingId);
        if (draft.pin && draft.pinCep) {
          setPin(draft.pin);
          setPinCep(draft.pinCep);
          setPinKey((value) => value + 1);
        }
      })
      .catch(() => {
        draftLoaded.current = draftKey;
      });
    return () => {
      alive = false;
    };
  }, [draftKey]);
  useEffect(() => {
    if (!draftKey || draftLoaded.current !== draftKey) return;
    if (!hasFormChanges && editingId === null) {
      void AsyncStorage.removeItem(draftKey).catch(() => undefined);
      return;
    }
    void AsyncStorage.setItem(
      draftKey,
      JSON.stringify({ form, editingId, pin, pinCep, savedAt: Date.now() }),
    ).catch(() => undefined);
  }, [draftKey, form, editingId, pin, pinCep, hasFormChanges]);
  const isSaving = create.isPending || update.isPending;
  const error = create.error ?? update.error ?? remove.error ?? setDefault.error;

  const fieldErrors = addressFieldErrors(form);
  const shown = (field: keyof AddressFieldErrors) => (triedSave || touched[field] ? fieldErrors[field] : undefined);
  const leave = (field: keyof AddressFieldErrors) => () => setTouched((current) => ({ ...current, [field]: true }));
  const clearPin = () => { setPin(null); setPinCep(null); };
  const placePin = (point: { latitude: number; longitude: number }, cep: string) => {
    setPin(point);
    setPinCep(cep.replace(/\D/g, ""));
    setPinKey((value) => value + 1);
  };
  const resetForm = () => { cepFilled.current = null; setForm(EMPTY_FORM); setTouched({}); setTriedSave(false); clearPin(); setMapMessage(null); };
  const pinReady = pin != null && pinCep === form.postalCode.replace(/\D/g, "");

  const setField = (field: keyof AddressForm, value: string) => setForm((current) => ({ ...current, [field]: value }));
  // A full CEP fills street, neighborhood, city and UF that are still empty.
  // What the last CEP lookup (or the address being edited) filled, so a new CEP
  // replaces it instead of keeping the old city (QA R4-17).
  const cepFilled = useRef<Partial<CepFields> | null>(null);
  const changeCep = (value: string) => {
    const cep = value.replace(/\D/g, "").slice(0, 8);
    setField("postalCode", cep);
    if (pinCep !== null && cep !== pinCep) clearPin();
    if (cep.length !== 8) return;
    void lookupCep(cep)
      .then((place) => {
        if (!place) return;
        const previous = cepFilled.current;
        cepFilled.current = { street: place.street, neighborhood: place.neighborhood, city: place.city, state: place.state };
        setForm((current) => (current.postalCode !== cep ? current : applyCepPlace(current, place, previous)));
      })
      .catch(() => undefined);
  };
  const startEdit = (address: NonNullable<typeof addresses.data>[number]) => {
    setSavedNotice(null);
    setEditingId(address.id);
    setForm({
      label: address.label,
      recipientName: address.recipientName,
      street: address.street,
      number: address.number,
      complement: address.complement ?? "",
      neighborhood: address.neighborhood,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
    });
    cepFilled.current = { street: address.street, neighborhood: address.neighborhood, city: address.city, state: address.state };
    const latitude = address.latitude == null ? Number.NaN : Number(address.latitude);
    const longitude = address.longitude == null ? Number.NaN : Number(address.longitude);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      placePin({ latitude, longitude }, address.postalCode);
    } else {
      clearPin();
    }
  };

  const locate = async () => {
    setMapMessage(null);
    setLocating(true);
    const cep = form.postalCode;
    try {
      const placed = await placeAddressOnMap({
        cep: form.postalCode,
        number: form.number,
        city: form.city,
      });
      if (!placed.ok) {
        setMapMessage(placed.message);
        return;
      }
      setForm((current) => ({
        ...current,
        street: placed.placed.cep.street || current.street,
        neighborhood: placed.placed.cep.neighborhood || current.neighborhood,
        city: placed.placed.cep.city,
        state: placed.placed.cep.state,
      }));
      placePin(placed.placed.pin, cep);
      if (placed.placed.notice) setMapMessage(placed.placed.notice);
    } catch {
      setMapMessage("Não foi possível consultar o mapa agora. Tente de novo.");
    } finally {
      setLocating(false);
    }
  };

  const submit = async () => {
    setMapMessage(null);
    // The button stays tappable: a tap with something missing says what, under the field.
    setTriedSave(true);
    const payloadBase = {
      ...form,
      state: form.state.toUpperCase(),
      postalCode: form.postalCode.replace(/\D/g, ""),
      complement: form.complement.trim() || null,
    };
    if (Object.keys(fieldErrors).length > 0) {
      setMapMessage("Confira os campos marcados acima.");
      return;
    }
    if (!pin || !pinReady) {
      setMapMessage("Falta marcar o ponto no mapa. Toque em Ver no mapa e confira o ponto antes de salvar.");
      return;
    }
    const payload = {
      ...payloadBase,
      latitude: String(pin.latitude),
      longitude: String(pin.longitude),
    };
    if (editingId) update.mutate({ addressId: editingId, data: payload });
    else create.mutate({ ...payload, isDefault: (addresses.data?.length ?? 0) === 0 });
  };

  const confirmDelete = (addressId: number) =>
    void confirmAction({
      title: "Excluir endereço?",
      message: "Esse endereço será removido da sua conta.",
      confirmText: "Excluir",
      cancelText: "Cancelar",
      destructive: true,
    }).then((confirmed) => {
      if (confirmed) remove.mutate({ addressId });
    });

  if (!isAuthenticated) {
    return <Page title="Meus endereços" eyebrow="SUA CONTA" back><Card><Text style={s.sectionTitle}>Entre para salvar seus endereços</Text><Text style={s.muted}>Os endereços ficam na sua conta e aparecem na hora de pedir.</Text><PrimaryButton title="Criar conta ou entrar" onPress={() => askToJoin({ action: "account", returnTo: "/account/addresses" })} /></Card></Page>;
  }

  return <Page title="Meus endereços" eyebrow="SUA CONTA" back>
    <Card>
      <Text style={s.sectionTitle}>{editingId ? "Editar endereço" : "Adicionar endereço"}</Text>
      <Field label="CEP" value={form.postalCode} onChangeText={changeCep} onBlur={leave("postalCode")} error={form.postalCode ? shown("postalCode") : triedSave ? fieldErrors.postalCode : undefined} placeholder="Ex.: 01310-100" keyboardType="number-pad" />
      <Text style={s.muted}>Com o CEP, preenchemos rua, bairro e cidade. Os textos em cinza são só exemplos.</Text>
      <Field label="Identificação" value={form.label} onChangeText={(value) => setField("label", value)} placeholder="Ex.: Casa ou Trabalho" />
      <Field label="DESTINATÁRIO" value={form.recipientName} onChangeText={(value) => setField("recipientName", value)} onBlur={leave("recipientName")} error={shown("recipientName")} placeholder="Ex.: Maria Souza" autoComplete="name" />
      <View style={{ flexDirection: stackFields ? "column" : "row", gap: 10 }}>
        <View style={{ flex: stackFields ? undefined : 1 }}><Field label="RUA" value={form.street} onChangeText={(value) => setField("street", value)} onBlur={leave("street")} error={shown("street")} placeholder="Ex.: Rua das Flores" /></View>
        <View style={{ width: stackFields ? undefined : 96 }}><Field label="NÚMERO" value={form.number} onChangeText={(value) => setField("number", value)} onBlur={leave("number")} error={shown("number")} placeholder="Ex.: 100" /></View>
      </View>
      <Field label="COMPLEMENTO (SE TIVER)" value={form.complement} onChangeText={(value) => setField("complement", value)} placeholder="Ex.: Apto 12, bloco B" />
      <Field label="BAIRRO" value={form.neighborhood} onChangeText={(value) => setField("neighborhood", value)} onBlur={leave("neighborhood")} error={shown("neighborhood")} placeholder="Ex.: Centro" />
      <View style={{ flexDirection: stackFields ? "column" : "row", gap: 10 }}>
        <View style={{ flex: stackFields ? undefined : 1 }}><Field label="CIDADE" value={form.city} onChangeText={(value) => setField("city", value)} onBlur={leave("city")} error={shown("city")} placeholder="Ex.: São Paulo" /></View>
        <View style={{ width: stackFields ? undefined : 90 }}><Field label="UF" value={form.state} onChangeText={(value) => setField("state", value.slice(0, 2))} onBlur={leave("state")} error={shown("state")} placeholder="Ex.: SP" autoCapitalize="characters" /></View>
      </View>
      <Text style={s.muted}>Toque em ver no mapa. Se o ponto não ficar no lugar certo, arraste ele antes de salvar.</Text>
      {pin && pinReady ? (
        <PinMap
          latitude={pin.latitude}
          longitude={pin.longitude}
          anchorKey={pinKey}
          label="Entrega"
          onChange={setPin}
        />
      ) : null}
      {mapMessage ? <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontSize: 13, fontWeight: "700" }}>{mapMessage}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={{ color: theme.danger, fontSize: 13, fontWeight: "700" }}>{userFacingError(error)}</Text> : null}
      {savedNotice && !hasFormChanges ? (
        <Text accessibilityLiveRegion="polite" style={{ color: theme.success, fontSize: 13, fontWeight: "800" }}>
          {savedNotice}
        </Text>
      ) : null}
      {/* Says what is still missing before the tap, not only after it (R2-27). */}
      {!pinReady && !mapMessage && Object.keys(fieldErrors).length === 0 ? (
        <Text style={s.muted}>Falta só marcar o ponto no mapa: toque em Ver no mapa.</Text>
      ) : null}
      <OutlineButton title={locating ? "Procurando no mapa..." : "Ver no mapa"} onPress={() => void locate()} />
      <PrimaryButton title={isSaving ? "Salvando..." : editingId ? "Salvar endereço" : "Adicionar endereço"} onPress={() => void submit()} disabled={isSaving || locating} />
      <OutlineButton title="Usar minha localização" onPress={() => router.push("/location")} />
      {editingId ? <OutlineButton title="Cancelar edição" onPress={() => { setEditingId(null); resetForm(); }} /> : null}
    </Card>

    <Card>
      <Text style={s.sectionTitle}>Endereços salvos</Text>
      {addresses.isLoading ? <Text style={s.muted}>Carregando seus endereços...</Text> : null}
      {!addresses.isLoading && !addresses.data?.length ? <Text style={s.muted}>Você ainda não salvou um endereço.</Text> : null}
      {(addresses.data ?? []).map((address) => <View key={address.id} style={{ gap: 9, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: theme.line }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ flex: 1, color: theme.ink, fontWeight: "900" }}>{address.label}</Text>
          {address.isDefault ? <Text style={{ color: theme.primary, fontSize: 11, fontWeight: "900" }}>PADRÃO</Text> : null}
        </View>
        <Text style={s.muted}>{address.recipientName}</Text>
        <Text style={s.muted}>{formatAddress(address)}</Text>
        <Text style={s.muted}>{address.neighborhood} · {address.city}/{address.state} · {address.postalCode}</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <OutlineButton title="Editar" onPress={() => startEdit(address)} />
          {!address.isDefault ? <Pressable onPress={() => setDefault.mutate({ addressId: address.id })} accessibilityLabel={`Definir ${address.label} como padrão`} style={{ minHeight: 48, justifyContent: "center" }}><Text style={{ color: theme.ink, fontWeight: "900", paddingHorizontal: 12 }}>Definir padrão</Text></Pressable> : null}
          <Pressable onPress={() => confirmDelete(address.id)} accessibilityLabel={`Excluir ${address.label}`} style={{ minHeight: 48, justifyContent: "center" }}><Text style={{ color: theme.primary, fontWeight: "900", paddingHorizontal: 12 }}>Excluir</Text></Pressable>
        </View>
      </View>)}
    </Card>
  </Page>;
}

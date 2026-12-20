import type { inferRouterOutputs } from "@trpc/server";
import { useState } from "react";
import { Image, Text, View } from "react-native";
import { Field, OutlineButton, PEDIU, s } from "@/components/pediu-page";
import { OpsButton, OpsCard, OpsSectionTitle } from "@/components/pediu-ops-ui";
import { confirmAction } from "@/lib/confirm";
import { isValidPlate, plateInput } from "@/lib/courier-documents";
import { pickPhotoDataUrl } from "@/lib/pick-photo";
import { trpc } from "@/lib/trpc";
import type { AppRouter } from "@/server/routers";

type VehicleType = "bike" | "moto" | "car";
type CourierProfile = NonNullable<
  inferRouterOutputs<AppRouter>["pediu"]["courier"]["profile"]["mine"]
>;

export const vehicleLabels: Record<VehicleType, string> = {
  bike: "Bicicleta",
  moto: "Moto",
  car: "Carro",
};

/** Picks a photo; says why when the file cannot be used. */
export function PhotoButton({
  title,
  value,
  onPick,
  source = "library",
  hint,
}: {
  title: string;
  value?: string;
  onPick: (data: string) => void;
  /** "camera": only a photo taken now (the selfie), never one from the gallery. */
  source?: "library" | "camera";
  hint?: string;
}) {
  const [message, setMessage] = useState("");
  return (
    <View style={{ gap: 6 }}>
      <OutlineButton
        title={value ? `${title} adicionada` : title}
        onPress={() => {
          setMessage("");
          void pickPhotoDataUrl(source)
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
      {hint ? <Text style={s.muted}>{hint}</Text> : null}
      {value ? (
        <Image source={{ uri: value }} style={{ width: 72, height: 72, borderRadius: 12 }} />
      ) : null}
      {message ? (
        <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontWeight: "700" }}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

/** "Como você entrega": bicycle, motorbike or car. */
export function VehicleChoice({
  value,
  onChange,
  disabled,
}: {
  value: VehicleType;
  onChange: (value: VehicleType) => void;
  disabled?: boolean;
}) {
  return (
    <>
      <Text style={s.label}>COMO VOCÊ ENTREGA</Text>
      {/* A radio group, so the screen reader says which vehicle is chosen (R3-02). */}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Como você entrega"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {(Object.keys(vehicleLabels) as VehicleType[]).map((type) => (
          <OutlineButton
            key={type}
            title={vehicleLabels[type]}
            accessibilityRole="radio"
            selected={value === type}
            disabled={disabled}
            onPress={() => onChange(type)}
          />
        ))}
      </View>
    </>
  );
}

/**
 * The approved courier changes vehicle, plate, PIX key, area, hours and phone.
 * PIX, area, hours and phone save at once. A new vehicle or plate needs a new
 * photo and goes back to the team's review, which the courier confirms first.
 */
export function CourierProfileEditor({
  profile,
  onClose,
  onSaved,
}: {
  profile: CourierProfile;
  onClose: () => void;
  onSaved: (result: { reReview: boolean }) => void;
}) {
  const [vehicleType, setVehicleType] = useState<VehicleType>(profile.vehicleType);
  const [plate, setPlate] = useState(profile.vehiclePlate ?? "");
  const [vehiclePhoto, setVehiclePhoto] = useState<string>();
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [pixKey, setPixKey] = useState(profile.pixKey ?? "");
  const [workArea, setWorkArea] = useState(profile.workArea ?? "");
  const [workHours, setWorkHours] = useState(profile.workHours ?? "");
  const [problem, setProblem] = useState("");
  const save = trpc.pediu.courier.profile.update.useMutation();
  const busy = profile.availability === "busy";
  const vehicleChanged =
    vehicleType !== profile.vehicleType ||
    (vehicleType !== "bike" && plateInput(plate) !== plateInput(profile.vehiclePlate ?? ""));

  const firstProblem = () => {
    if (vehicleType !== "bike" && !plateInput(plate)) return "Informe a placa do veículo.";
    if (vehicleChanged && vehicleType !== "bike" && !isValidPlate(plate))
      return "A placa precisa estar no formato ABC1D23 ou ABC1234.";
    if (vehicleChanged && !vehiclePhoto) return "Envie uma foto do novo veículo para a análise.";
    if (phone.trim().replace(/\D/g, "").length < 8) return "Informe o telefone com DDD.";
    if (pixKey.trim().length < 3) return "Informe a chave PIX.";
    if (workArea.trim().length < 2) return "Informe a cidade ou os bairros.";
    if (workHours.trim().length < 2) return "Informe os dias e horários.";
    return "";
  };

  const submit = async () => {
    const found = firstProblem();
    setProblem(found);
    if (found) return;
    const edit: Parameters<typeof save.mutateAsync>[0] = {};
    if (phone.trim() !== (profile.phone ?? "")) edit.phone = phone.trim();
    if (pixKey.trim() !== (profile.pixKey ?? "")) edit.pixKey = pixKey.trim();
    if (workArea.trim() !== (profile.workArea ?? "")) edit.workArea = workArea.trim();
    if (workHours.trim() !== (profile.workHours ?? "")) edit.workHours = workHours.trim();
    if (vehicleChanged) {
      edit.vehicleType = vehicleType;
      edit.vehiclePlate = vehicleType === "bike" ? null : plateInput(plate);
      edit.vehiclePhoto = vehiclePhoto;
    }
    if (!Object.keys(edit).length) {
      onClose();
      return;
    }
    if (vehicleChanged) {
      const confirmed = await confirmAction({
        title: "Enviar o novo veículo para análise?",
        message:
          "Até a equipe aprovar, você fica offline e não recebe corridas. A chave PIX, a área e os horários são salvos na hora.",
        confirmText: "Enviar para análise",
        cancelText: "Voltar",
      });
      if (!confirmed) return;
    }
    try {
      const result = await save.mutateAsync(edit);
      onSaved({ reReview: vehicleChanged && result.status !== "approved" });
    } catch {
      // The message shows under the buttons.
    }
  };

  return (
    <OpsCard>
      <OpsSectionTitle title="Editar dados de entrega" />
      <VehicleChoice
        value={vehicleType}
        onChange={(value) => {
          setVehicleType(value);
          setProblem("");
        }}
        disabled={busy}
      />
      {busy ? (
        <Text style={s.muted}>Termine a corrida em andamento para trocar o veículo.</Text>
      ) : null}
      {vehicleType !== "bike" ? (
        <Field
          label="PLACA DO VEÍCULO"
          value={plate}
          onChangeText={(value) => setPlate(plateInput(value))}
          placeholder="ABC1D23"
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!busy}
        />
      ) : null}
      {vehicleChanged ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: PEDIU.ink, fontWeight: "700", lineHeight: 21 }}>
            Trocar o veículo ou a placa manda seu cadastro para uma nova análise. Até a aprovação, você
            fica offline e não recebe corridas.
          </Text>
          <PhotoButton title="Foto do novo veículo" value={vehiclePhoto} onPick={setVehiclePhoto} />
        </View>
      ) : null}
      <Field
        label="TELEFONE"
        value={phone}
        onChangeText={setPhone}
        placeholder="(00) 00000-0000"
        keyboardType="phone-pad"
      />
      <Field label="CHAVE PIX" value={pixKey} onChangeText={setPixKey} autoCapitalize="none" />
      <Field label="CIDADE OU BAIRROS" value={workArea} onChangeText={setWorkArea} />
      <Field
        label="DIAS E HORÁRIOS"
        value={workHours}
        onChangeText={setWorkHours}
        placeholder="Seg a sex, 11h às 23h"
      />
      {problem || save.error ? (
        <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontWeight: "700" }}>
          {problem || save.error?.message}
        </Text>
      ) : null}
      <OpsButton
        title={
          save.isPending
            ? "Salvando..."
            : vehicleChanged
              ? "Salvar e enviar para análise"
              : "Salvar"
        }
        onPress={() => void submit()}
        disabled={save.isPending}
      />
      <OpsButton title="Cancelar" variant="outline" onPress={onClose} disabled={save.isPending} />
    </OpsCard>
  );
}

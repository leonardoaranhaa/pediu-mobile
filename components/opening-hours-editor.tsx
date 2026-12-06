import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Pressable } from "@/components/pressable";
import {
  defaultOpeningHours,
  isValidClock,
  openingHoursProblem,
  parseOpeningHours,
  type OpeningHours,
  type WeekdayHours,
} from "@/shared/pilot-ops";
import { PEDIU } from "@/components/pediu-page";

const LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function initialHours(raw: string | null | undefined): OpeningHours | null {
  return parseOpeningHours(raw);
}

export function OpeningHoursEditor({
  initial,
  onChange,
}: {
  initial?: string | null;
  onChange: (json: string | null) => void;
}) {
  const parsed = initialHours(initial);
  const [defined, setDefined] = useState(parsed !== null);
  const [hours, setHours] = useState<OpeningHours>(
    () => parsed ?? defaultOpeningHours(),
  );
  // The suggested 11:00 to 23:00 was filled in for the merchant: say so.
  const [suggested, setSuggested] = useState(false);

  const commit = (next: OpeningHours) => {
    setHours(next);
    onChange(JSON.stringify(next));
  };

  const start = () => {
    const next = defaultOpeningHours();
    setDefined(true);
    setSuggested(true);
    commit(next);
  };

  if (!defined) {
    return (
      <View style={{ gap: 8 }}>
        <Text style={{ color: PEDIU.muted, fontSize: 12, fontWeight: "800" }}>
          HORÁRIO POR DIA
        </Text>
        <Text style={{ color: PEDIU.ink, fontWeight: "800" }}>
          Sem horário definido
        </Text>
        <Text style={{ color: PEDIU.muted, fontSize: 13, lineHeight: 18 }}>
          A loja fica aberta sempre que “Loja aberta” estiver ligado. Nada é salvo até você definir os dias.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={start}
          style={{
            minHeight: 48,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: PEDIU.coral,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: PEDIU.coral, fontWeight: "900" }}>Definir horário</Text>
        </Pressable>
      </View>
    );
  }

  const patch = (day: string, value: Partial<WeekdayHours>) => {
    const current = hours[day as keyof OpeningHours] ?? {
      open: "11:00",
      close: "23:00",
      closed: false,
    };
    commit({ ...hours, [day]: { ...current, ...value } });
  };

  const problem = openingHoursProblem(JSON.stringify(hours));

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: PEDIU.muted, fontSize: 12, fontWeight: "800" }}>
        HORÁRIO POR DIA
      </Text>
      {suggested ? (
        <Text style={{ color: PEDIU.muted, fontSize: 13, lineHeight: 18 }}>
          Preenchemos uma sugestão de horário, com domingo fechado. Confira cada dia e troque pelos horários da sua loja antes de salvar.
        </Text>
      ) : null}
      {LABELS.map((label, index) => {
        const key = String(index);
        const day = hours[key as keyof OpeningHours] ?? {
          open: "11:00",
          close: "23:00",
          closed: false,
        };
        const closed = Boolean(day.closed);
        const badOpen = !closed && !isValidClock(day.open);
        const badClose = !closed && !isValidClock(day.close);
        return (
          <View key={key} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <Pressable
              onPress={() => patch(key, { closed: !closed })}
              accessibilityRole="switch"
              accessibilityLabel={`${label}: loja aberta`}
              accessibilityState={{ checked: !closed }}
              style={{ minWidth: 54, minHeight: 48, justifyContent: "center" }}
            >
              <Text style={{ color: closed ? PEDIU.coral : PEDIU.ink, fontWeight: "900" }}>
                {label}
              </Text>
            </Pressable>
            {closed ? (
              <Text style={{ color: PEDIU.muted }}>Fechado</Text>
            ) : (
              <>
                <TextInput
                  value={day.open}
                  onChangeText={(open) => patch(key, { open })}
                  placeholder="11:00"
                  placeholderTextColor={PEDIU.placeholder}
                  accessibilityLabel={`${label}: abre às`}
                  style={{
                    flexGrow: 1,
                    flexBasis: 64,
                    minWidth: 64,
                    maxWidth: 96,
                    minHeight: 48,
                    borderWidth: 1,
                    borderColor: badOpen ? PEDIU.danger : PEDIU.line,
                    borderRadius: 10,
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                    color: PEDIU.ink,
                  }}
                />
                <Text style={{ color: PEDIU.muted }}>às</Text>
                <TextInput
                  value={day.close}
                  onChangeText={(close) => patch(key, { close })}
                  placeholder="23:00"
                  placeholderTextColor={PEDIU.placeholder}
                  accessibilityLabel={`${label}: fecha às`}
                  style={{
                    flexGrow: 1,
                    flexBasis: 64,
                    minWidth: 64,
                    maxWidth: 96,
                    minHeight: 48,
                    borderWidth: 1,
                    borderColor: badClose ? PEDIU.danger : PEDIU.line,
                    borderRadius: 10,
                    paddingHorizontal: 8,
                    paddingVertical: 6,
                    color: PEDIU.ink,
                  }}
                />
              </>
            )}
          </View>
        );
      })}
      {problem ? (
        <Text accessibilityLiveRegion="polite" style={{ color: PEDIU.danger, fontSize: 12, fontWeight: "700" }}>
          {problem}
        </Text>
      ) : null}
      <Text style={{ color: PEDIU.muted, fontSize: 12 }}>
        Toque no dia para marcar como fechado. A loja continua aparecendo, com o próximo horário.
      </Text>
    </View>
  );
}

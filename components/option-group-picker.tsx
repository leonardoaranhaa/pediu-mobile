import { Text, View, type TextStyle } from "react-native";
import { Pressable } from "@/components/pressable";
import { MaterialIcons } from "@expo/vector-icons";
import { optionGroupHint, optionGroupLimits, type OptionGroupRule, type OptionSelection } from "@/lib/option-selection";

type Choice = { id: number; name: string; priceDelta: string | number };

type Palette = { accent: string; accentSoft: string; line: string; surface: string; ink: string; muted: string };

/**
 * One add-on group. Radio buttons when the group allows one choice,
 * checkboxes when it allows several. Nothing starts selected.
 */
export function OptionGroupPicker({
  group,
  selection,
  onToggle,
  palette,
  titleStyle,
}: {
  group: Omit<OptionGroupRule, "choices"> & { choices: Choice[] };
  selection: OptionSelection;
  onToggle: (choiceId: number) => void;
  palette: Palette;
  titleStyle?: TextStyle;
}) {
  const { max } = optionGroupLimits(group);
  const multiple = max > 1;
  const chosen = selection[group.id] ?? [];
  return (
    // The group is named after its title, as in the checkout (QA R3-71).
    <View style={{ gap: 8 }} accessibilityRole={multiple ? undefined : "radiogroup"} aria-label={group.name}>
      <View style={{ gap: 2 }}>
        <Text style={titleStyle}>{group.name}</Text>
        <Text style={{ color: palette.muted, fontSize: 13, fontWeight: "700" }}>
          {optionGroupHint(group)}
          {multiple ? ` · ${chosen.length} de ${max}` : ""}
        </Text>
      </View>
      {group.choices.map((choice) => {
        const on = chosen.includes(choice.id);
        const delta = Number(choice.priceDelta);
        // No-break spaces keep "+ R$ 3,00" on one line with large text (QA R3-70).
        const price = delta > 0 ? ` · +\u00a0R$\u00a0${delta.toFixed(2).replace(".", ",")}` : "";
        const icon = multiple
          ? on ? "check-box" : "check-box-outline-blank"
          : on ? "radio-button-checked" : "radio-button-unchecked";
        return (
          <Pressable
            key={choice.id}
            onPress={() => onToggle(choice.id)}
            accessibilityRole={multiple ? "checkbox" : "radio"}
            // "checked" for radios too: that is what TalkBack and the web read (R2-24).
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${choice.name}${price}`}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 48,
              borderWidth: 1,
              borderColor: on ? palette.accent : palette.line,
              backgroundColor: on ? palette.accentSoft : palette.surface,
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 10,
            }}
          >
            <MaterialIcons name={icon} size={22} color={on ? palette.accent : palette.muted} />
            <Text style={{ flex: 1, color: palette.ink, fontWeight: "800" }}>
              {choice.name}
              {price}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

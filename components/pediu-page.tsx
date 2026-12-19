import { MaterialIcons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";
import { useEffect, useId, useState, type ComponentProps, type ReactNode, type Ref, type RefObject } from "react";
import {
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PediuPressable } from "@/components/pediu-motion";
import { rowAccessibilityLabel } from "@/lib/accessible-state";
import { useAppPreferences } from "@/lib/app-preferences";
import { PEDIU_TOKENS } from "@/lib/pediu-tokens";
import { bottomSafeInset } from "@/lib/screen-space";
import { activeThemeVersion, getActiveTheme } from "@/lib/active-theme";
import { placeholderColor, type AppTheme } from "@/lib/app-preferences-core";
import { pageMaxWidth } from "@/lib/content-width";

export { themedStyleSheet } from "@/lib/themed-style-sheet";

const PEDIU_BASE = {
  /** The theme accent (red in Clássico, teal in Onda, pink in Pôr do sol). */
  coral: "#DA0C28",
  /** Text and icons on `coral`/primary backgrounds. */
  onPrimary: "#FFFFFF",
  /** Cards and raised surfaces. */
  card: "#FFFFFF",
  /** Hint text inside empty inputs: fainter than `muted`, so it never reads as a typed value. */
  placeholder: placeholderColor({ muted: "#5F6368", canvas: "#FFF4E8", card: "#FFFFFF" }),
  /** Text on `deep` surfaces. */
  onDeep: "#FFFDF9",
  /** Errors and destructive actions; stays red in every theme. */
  danger: "#C81E1E",
  coralSoft: "#FFE7E7",
  orange: "#FF8A3D",
  ink: "#111111",
  /** A dark surface in both light and dark mode (hero cards with light text). */
  deep: "#111111",
  text: "#1A120C",
  muted: "#5F6368",
  canvas: "#FFF4E8",
  white: "#FFFDF9",
  line: "#E9DED3",
  green: "#0B8A5C",
  yellow: "#FFC400",
  peach: "#FFF0D7",
};

/**
 * App colors that follow the active theme: the accent (`coral`, `coralSoft`),
 * neutrals (ink, text, muted, canvas, line, card, deep) and status colors.
 * `white`, `yellow`, `orange` and `peach` are fixed; use `onPrimary` for text
 * on the accent and `card` for surfaces, never `white`.
 */
export const PEDIU: typeof PEDIU_BASE = new Proxy(PEDIU_BASE, {
  get(base, key: string) {
    const theme = getActiveTheme();
    if (theme) {
      switch (key) {
        case "ink":
        case "text":
          return theme.text;
        case "muted":
          return theme.muted;
        case "placeholder":
          return placeholderColor(theme);
        case "canvas":
          return theme.canvas;
        case "line":
          return theme.line;
        case "deep":
          return theme.deep;
        case "onDeep":
          return theme.onDeep;
        case "coral":
          return theme.primary;
        case "coralSoft":
          return theme.primarySoft;
        case "onPrimary":
          return theme.onPrimary;
        case "card":
          return theme.card;
        case "danger":
          return theme.danger;
        case "green":
          return theme.success;
        case "peach":
          return theme.tint;
      }
    }
    return base[key as keyof typeof PEDIU_BASE];
  },
});

export function Page({
  children,
  title,
  eyebrow,
  back = true,
  action,
  onBack,
  dock,
  scrollRef,
}: {
  children: ReactNode;
  title: string;
  eyebrow?: string;
  back?: boolean;
  action?: ReactNode;
  onBack?: () => void;
  dock?: ReactNode;
  /** Lets a screen scroll its content, e.g. to a field that needs attention. */
  scrollRef?: RefObject<ScrollView | null>;
}) {
  const { theme } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (event) => {
      setKeyboard(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener(hideEvent, () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const systemBottom = bottomSafeInset(insets.bottom, Platform.OS);
  // Tablets and computers: one centered column, docks included (QA R2-79).
  const windowSize = useWindowDimensions();
  const pathname = usePathname();
  const columnWidth = pageMaxWidth(windowSize, pathname);
  return (
    <View style={{ flex: 1, backgroundColor: theme.canvas }}>
      {/* Clipped in their own layer so the orbs never widen the screen. They sit on the
          whole window, not the column, so a wide screen does not cut them in a straight
          line at the column edge (QA R3-77). */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
        <View style={[s.backgroundOrb, s.backgroundOrbOne, { backgroundColor: theme.primarySoft }]} />
        <View
          style={[s.backgroundOrb, s.backgroundOrbTwo, { backgroundColor: theme.iconBackground, opacity: 0.35 }]}
        />
      </View>
    <View
      style={[
        s.root,
        {
          // See-through: the canvas and the orbs are drawn by the window layer above.
          backgroundColor: "transparent",
          paddingTop: insets.top,
          paddingBottom: systemBottom,
        },
        columnWidth ? { width: "100%", maxWidth: columnWidth, alignSelf: "center" } : null,
      ]}
    >
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          s.content,
          {
            paddingBottom: (dock ? 150 : 28) + keyboard,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.header}>
          {back ? (
            <PediuPressable
              accessibilityRole="button"
              accessibilityLabel="Voltar"
              onPress={() => (onBack ? onBack() : router.back())}
              style={[s.back, { backgroundColor: theme.card, borderColor: theme.line }]}
            >
              <MaterialIcons name="arrow-back" size={21} color={theme.ink} />
            </PediuPressable>
          ) : (
            <View style={s.backPlaceholder} />
          )}
          <View style={{ flex: 1 }}>
            {eyebrow ? (
              <Text style={[s.eyebrow, { color: theme.primary }]}>
                {eyebrow}
              </Text>
            ) : null}
            <Text style={[s.title, { color: theme.ink }]}>{title}</Text>
          </View>
          {action}
        </View>
        {children}
      </ScrollView>
      {dock}
    </View>
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: object;
}) {
  const { theme } = useAppPreferences();
  return (
    <View
      style={[
        s.card,
        { backgroundColor: theme.card, borderColor: theme.line },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { theme } = useAppPreferences();
  return (
    <View style={s.section}>
      <Text style={[s.sectionTitle, { color: theme.ink }]}>{title}</Text>
      {children}
    </View>
  );
}

export function Field({
  label,
  error,
  hint,
  inputRef,
  ...props
}: TextInputProps & {
  label: string;
  /** Shown under the field, in the danger color. */
  error?: string;
  /** Instruction shown under the label, so it is not lost in a placeholder that large text cuts (QA R3-70). */
  hint?: string;
  /** To move the focus here, e.g. on Enter in the field above. */
  inputRef?: Ref<TextInput>;
}) {
  const { theme } = useAppPreferences();
  const fieldId = useId().replace(/:/g, "");
  const errorId = `field-error-${fieldId}`;
  const hintId = `field-hint-${fieldId}`;
  // Passwords can be shown, so people who see poorly can check what they typed (QA R3-73).
  const [passwordShown, setPasswordShown] = useState(false);
  const password = Boolean(props.secureTextEntry);
  // Web: the field says it is invalid and points at its message, so coming back to it
  // reads what is wrong (QA R3-71). Native reads the hint.
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");
  const webErrorProps =
    Platform.OS === "web" ? { "aria-invalid": Boolean(error), "aria-describedby": describedBy || undefined } : {};
  return (
    <View style={{ gap: 7 }}>
      <Text style={s.label}>{label}</Text>
      {hint ? (
        <Text nativeID={hintId} style={{ color: theme.muted, fontSize: 13, marginTop: -3 }}>
          {hint}
        </Text>
      ) : null}
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        {...webErrorProps}
        {...props}
        secureTextEntry={password && !passwordShown}
        placeholderTextColor={placeholderColor(theme)}
        style={[
          s.input,
          { backgroundColor: theme.canvas, borderColor: error ? theme.danger : theme.line, color: theme.ink },
          props.multiline && { minHeight: 86, textAlignVertical: "top" },
        ]}
      />
      {error ? (
        <Text nativeID={errorId} accessibilityLiveRegion="polite" style={{ color: theme.danger, fontSize: 13, fontWeight: "700" }}>
          {error}
        </Text>
      ) : null}
      {password ? (
        <PediuPressable
          accessibilityRole="switch"
          accessibilityState={{ checked: passwordShown }}
          accessibilityLabel="Mostrar senha"
          onPress={() => setPasswordShown((shown) => !shown)}
          style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-end", marginTop: -6 }}
        >
          <MaterialIcons name={passwordShown ? "visibility-off" : "visibility"} size={20} color={theme.primary} />
          <Text style={{ color: theme.primary, fontSize: 14, fontWeight: "800" }}>
            {passwordShown ? "Ocultar senha" : "Mostrar senha"}
          </Text>
        </PediuPressable>
      ) : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled,
  style,
  icon = "arrow-forward",
}: {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: object;
  /** Trailing icon; null for none (e.g. a state such as "Esgotado" that leads nowhere). */
  icon?: ComponentProps<typeof MaterialIcons>["name"] | null;
}) {
  const { theme } = useAppPreferences();
  return (
    <PediuPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        s.primary,
        { backgroundColor: theme.primary, shadowColor: theme.primary },
        disabled
          ? {
              opacity: 0.5,
              shadowOpacity: 0,
              elevation: 0,
            }
          : null,
        style,
      ]}
    >
      <Text style={[s.primaryText, { color: theme.onPrimary }]}>{title}</Text>
      {icon ? <MaterialIcons name={icon} size={18} color={theme.onPrimary} /> : null}
    </PediuPressable>
  );
}

export function OutlineButton({
  title,
  onPress,
  disabled,
  style,
  selected,
  accessibilityRole = "button",
}: {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: object;
  selected?: boolean;
  /** "radio" when the button is one choice of a group (inside a radiogroup), so the chosen one is read as checked. */
  accessibilityRole?: "button" | "radio";
}) {
  const { theme } = useAppPreferences();
  const radio = accessibilityRole === "radio";
  return (
    <PediuPressable
      accessibilityRole={accessibilityRole}
      accessibilityState={radio ? { disabled: !!disabled, selected: !!selected, checked: !!selected } : { disabled: !!disabled, selected: !!selected }}
      disabled={disabled}
      onPress={onPress}
      style={[
        s.outline,
        { borderColor: theme.primary },
        selected ? { backgroundColor: theme.primary, borderColor: theme.primary } : null,
        style,
      ]}
    >
      <Text style={[s.outlineText, { color: selected ? theme.onPrimary : theme.primary }]}>{title}</Text>
    </PediuPressable>
  );
}

export function Row({
  icon,
  title,
  subtitle,
  onPress,
  right,
  actions,
  bare = false,
  accessibility,
}: {
  icon: ComponentProps<typeof MaterialIcons>["name"];
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: ReactNode;
  /**
   * Buttons of their own (e.g. "Arquivar"): drawn beside the row's button, never
   * inside it, so each one is reachable by TalkBack and by touch.
   */
  actions?: ReactNode;
  /** Internal: the button part of a row with actions (no frame of its own). */
  bare?: boolean;
  /** Overrides the default "button named by the title" (e.g. a switch row). */
  accessibility?: Pick<
    ComponentProps<typeof PediuPressable>,
    "accessibilityRole" | "accessibilityLabel" | "accessibilityHint" | "accessibilityState" | "aria-checked"
  >;
}) {
  const { theme } = useAppPreferences();
  const { width, fontScale } = useWindowDimensions();
  // Narrow screen or large text: the decorative icon gives its room to the
  // text, so words such as "Disponível" are not broken in the middle (R2-28).
  const compact = (width > 0 && width < 340) || fontScale > 1.3;
  if (actions) {
    return (
      <View style={[s.row, s.rowWithActions, { backgroundColor: theme.card, borderColor: theme.line }]}>
        <Row icon={icon} title={title} subtitle={subtitle} onPress={onPress} right={right ?? <View />} accessibility={accessibility} bare />
        <View style={s.rowActions}>{actions}</View>
      </View>
    );
  }
  const Container = onPress ? PediuPressable : View;
  return (
    <Container
      onPress={onPress}
      accessibilityRole={onPress ? "button" : undefined}
      // Title and explanation read with a pause between them (not "Meus pedidosAcompanhe…").
      accessibilityLabel={onPress ? rowAccessibilityLabel(title, subtitle) : undefined}
      {...accessibility}
      style={[s.row, { backgroundColor: theme.card, borderColor: theme.line }, bare ? s.rowBare : null, compact ? { gap: 8, paddingHorizontal: 12 } : null]}
    >
      {compact ? null : (
        <View style={[s.icon, { backgroundColor: theme.primarySoft }]}>
          <MaterialIcons name={icon} size={20} color={theme.ink} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[s.rowTitle, { color: theme.ink }]}>{title}</Text>
        {subtitle ? <Text style={[s.muted, { color: theme.muted }]}>{subtitle}</Text> : null}
      </View>
      {right ?? (
        <MaterialIcons name="chevron-right" size={21} color={theme.muted} />
      )}
    </Container>
  );
}

export function ToggleRow({
  icon,
  title,
  subtitle,
  value,
  onChange,
}: {
  icon: ComponentProps<typeof MaterialIcons>["name"];
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { theme } = useAppPreferences();
  // The whole row is the switch: a named, full-height target instead of a 42x25 pill.
  return (
    <Row
      icon={icon}
      title={title}
      subtitle={subtitle}
      onPress={() => onChange(!value)}
      accessibility={{
        accessibilityRole: "switch",
        accessibilityLabel: title,
        accessibilityHint: subtitle,
        accessibilityState: { checked: value },
        // react-native-web drops accessibilityState: aria-checked is what the web reads.
        "aria-checked": value,
      }}
      right={
        <View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[s.toggle, value && { backgroundColor: theme.primary }]}
        >
          <View style={[s.knob, value && s.knobOn, { backgroundColor: theme.card }]} />
        </View>
      }
    />
  );
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PEDIU.canvas, overflow: "hidden" },
  backgroundOrb: { position: "absolute", borderRadius: 999, opacity: 0.55 },
  backgroundOrbOne: {
    width: 230,
    height: 230,
    backgroundColor: "#FFE4D5",
    top: -85,
    right: -95,
  },
  backgroundOrbTwo: {
    width: 180,
    height: 180,
    backgroundColor: "#E0F2EA",
    bottom: 70,
    left: -115,
  },
  content: { padding: 20, paddingTop: 24, paddingBottom: 44, gap: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  back: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.88)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: PEDIU.line,
    shadowColor: PEDIU.ink,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  backPlaceholder: { width: 48 },
  eyebrow: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.3,
    color: PEDIU.coral,
    fontFamily: PEDIU_TOKENS.fontBody,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    color: PEDIU.ink,
    letterSpacing: -0.8,
    marginTop: 2,
    fontFamily: PEDIU_TOKENS.fontDisplay,
  },
  card: {
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 28,
    padding: 17,
    borderWidth: 1,
    borderColor: "rgba(240,233,227,0.9)",
    gap: 13,
    shadowColor: PEDIU.ink,
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  section: { gap: 10 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: PEDIU.ink,
    fontFamily: PEDIU_TOKENS.fontDisplay,
  },
  body: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "400",
    color: "#5F6368",
    fontFamily: PEDIU_TOKENS.fontDisplay,
  },
  label: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: "#5F6368",
    fontFamily: PEDIU_TOKENS.fontDisplay,
  },
  input: {
    backgroundColor: PEDIU.canvas,
    borderWidth: 1,
    borderColor: PEDIU.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    color: PEDIU.ink,
    fontSize: 14,
  },
  primary: {
    minHeight: 54,
    borderRadius: 20,
    backgroundColor: PEDIU.coral,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 18,
    shadowColor: PEDIU.coral,
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  primaryText: {
    color: PEDIU.white,
    flexShrink: 1,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "900",
    fontFamily: PEDIU_TOKENS.fontDisplay,
  },
  outline: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PEDIU.coral,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 15,
  },
  outlineText: {
    color: PEDIU.coral,
    fontSize: 12,
    fontWeight: "900",
    fontFamily: PEDIU_TOKENS.fontDisplay,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: PEDIU.line,
    paddingHorizontal: 14,
    shadowColor: PEDIU.ink,
    shadowOpacity: 0.025,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  rowPressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: PEDIU.coralSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: PEDIU.ink,
    fontFamily: PEDIU_TOKENS.fontDisplay,
  },
  muted: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400",
    color: "#5F6368",
    fontFamily: PEDIU_TOKENS.fontDisplay,
  },
  rowWithActions: { paddingVertical: 0, paddingHorizontal: 0, paddingRight: 8, gap: 0 },
  rowBare: { flex: 1, borderWidth: 0, backgroundColor: "transparent" },
  rowActions: { alignItems: "flex-end", justifyContent: "center" },
  toggle: {
    width: 42,
    height: 25,
    borderRadius: 13,
    backgroundColor: PEDIU.line,
    justifyContent: "center",
    padding: 3,
  },
  toggleOn: { backgroundColor: PEDIU.green },
  knob: {
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: PEDIU.white,
  },
  knobOn: { alignSelf: "flex-end" },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  disabled: { opacity: 0.45 },
});

type PageStyles = typeof baseStyles;

/** The shared styles with the active theme's colors (text, surfaces, lines). */
function themedStyles(theme: AppTheme): PageStyles {
  return {
    ...baseStyles,
    root: { ...baseStyles.root, backgroundColor: theme.canvas },
    back: { ...baseStyles.back, backgroundColor: theme.card, borderColor: theme.line },
    title: { ...baseStyles.title, color: theme.text },
    card: { ...baseStyles.card, backgroundColor: theme.card, borderColor: theme.line },
    sectionTitle: { ...baseStyles.sectionTitle, color: theme.text },
    body: { ...baseStyles.body, color: theme.muted },
    label: { ...baseStyles.label, color: theme.muted },
    input: { ...baseStyles.input, backgroundColor: theme.canvas, borderColor: theme.line, color: theme.text },
    primary: { ...baseStyles.primary, backgroundColor: theme.primary, shadowColor: theme.primary },
    primaryText: { ...baseStyles.primaryText, color: theme.onPrimary },
    eyebrow: { ...baseStyles.eyebrow, color: theme.primary },
    outline: { ...baseStyles.outline, borderColor: theme.primary },
    outlineText: { ...baseStyles.outlineText, color: theme.primary },
    row: { ...baseStyles.row, backgroundColor: theme.card, borderColor: theme.line },
    icon: { ...baseStyles.icon, backgroundColor: theme.primarySoft },
    rowTitle: { ...baseStyles.rowTitle, color: theme.text },
    muted: { ...baseStyles.muted, color: theme.muted },
    toggle: { ...baseStyles.toggle, backgroundColor: theme.line },
    knob: { ...baseStyles.knob, backgroundColor: theme.card },
  };
}

let cached: { version: number; styles: PageStyles } | null = null;

/**
 * Shared page styles. Screens read `s.muted`, `s.sectionTitle`… directly, so
 * this follows the active theme instead of fixing light-mode colors.
 */
export const s: PageStyles = new Proxy(baseStyles, {
  get(base, key: string) {
    const theme = getActiveTheme();
    if (!theme) return base[key as keyof PageStyles];
    const version = activeThemeVersion();
    if (!cached || cached.version !== version) cached = { version, styles: themedStyles(theme) };
    return cached.styles[key as keyof PageStyles];
  },
});

import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Keyboard, Platform, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { DOCK_LABEL_MAX_SCALE, bottomSafeInset, dockLayout, scrollPaddingForFloatingBar } from "@/lib/screen-space";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppPreferences } from "@/lib/app-preferences";
import { PediuPressable, PediuReveal } from "@/components/pediu-motion";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";
import { PEDIU } from "@/components/pediu-page";

const INK = "#111111";
const WHITE = "#FFFDF9";
const MUTED = "#6E635A";
const LINE = "#E9DED3";
const CANVAS = "#FFF4E8";
const GREEN = "#0B8A5C";
const YELLOW = "#FFC400";
const RED = PEDIU.coral;

type IconName = ComponentProps<typeof MaterialIcons>["name"];

export function OpsShell({
  children,
  dock,
  overlay,
}: {
  children: ReactNode;
  dock: ReactNode;
  overlay?: ReactNode;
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
  return (
    <View style={[styles.root, { backgroundColor: theme.canvas, paddingTop: insets.top, overflow: "hidden" }]}>
      {/* Clipped in their own layer: orbs hanging past the edge made the screen
          wider than the window, so focusing a control could shift it sideways. */}
      <View pointerEvents="none" style={styles.orbLayer}>
        <View
          style={[
            styles.orb,
            styles.orbOne,
            { backgroundColor: theme.primarySoft },
          ]}
        />
        <View
          style={[
            styles.orb,
            styles.orbTwo,
            { backgroundColor: `${theme.highlight}42` },
          ]}
        />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: 16,
            paddingBottom:
              scrollPaddingForFloatingBar(insets.bottom, Platform.OS) + keyboard,
          },
        ]}
      >
        {children}
      </ScrollView>
      {overlay}
      {dock}
    </View>
  );
}

export function OpsHeader({
  eyebrow,
  title,
  subtitle,
  status,
  statusTone = "success",
  onStatusPress,
  statusSwitch,
  statusIcon = "storefront",
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  status?: string;
  statusTone?: "success" | "accent" | "neutral";
  onStatusPress?: () => void;
  /**
   * The status pill is an on/off switch (e.g. "Loja aberta"): announced with
   * that name and its checked state instead of as a plain button.
   */
  statusSwitch?: { label: string; checked: boolean };
  statusIcon?: IconName;
}) {
  const { theme } = useAppPreferences();
  const { width, fontScale } = useWindowDimensions();
  // Narrow screen or large text: the status pill goes under the title instead
  // of squeezing it into a column that breaks words letter by letter.
  const stacked = Boolean(status) && (width - 40) * Math.min(1, 1.15 / fontScale) < 300;
  return (
    <View style={[styles.header, stacked ? styles.headerStacked : null]}>
      <PediuReveal style={[styles.headerCopy, stacked ? { flex: 0 } : null]}>
        <Text style={[styles.eyebrow, { color: theme.primary }]}>
          {eyebrow}
        </Text>
        <Text style={[styles.title, { color: theme.ink }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: theme.muted }]}>
          {subtitle}
        </Text>
      </PediuReveal>
      {status ? (
        <PediuPressable
          onPress={onStatusPress}
          disabled={!onStatusPress}
          accessibilityLabel={statusSwitch && onStatusPress ? statusSwitch.label : status}
          {...(statusSwitch && onStatusPress
            ? {
                accessibilityRole: "switch" as const,
                accessibilityHint: status,
                accessibilityState: { checked: statusSwitch.checked },
                "aria-checked": statusSwitch.checked,
              }
            : null)}
          style={[
            styles.statusButton,
            stacked ? styles.statusButtonStacked : null,
            statusTone === "success"
              ? { backgroundColor: theme.success }
              : statusTone === "accent"
                ? { backgroundColor: theme.highlight }
                : { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line },
          ]}
        >
          <MaterialIcons
            name={statusIcon}
            size={20}
            color={statusTone === "neutral" ? theme.ink : statusTone === "success" ? theme.onPrimary : theme.highlightText}
          />
          <Text
            style={[
              styles.statusText,
              { color: statusTone === "neutral" ? theme.ink : statusTone === "success" ? theme.onPrimary : theme.highlightText },
            ]}
          >
            {status}
          </Text>
        </PediuPressable>
      ) : null}
    </View>
  );
}

export function OpsMetric({
  value,
  label,
  dark = false,
}: {
  value: string | number;
  label: string;
  dark?: boolean;
}) {
  const { theme } = useAppPreferences();
  return (
    <PediuReveal
      style={[
        styles.metric,
        dark ? { backgroundColor: INK, borderColor: INK } : null,
      ]}
    >
      <Text
        style={[
          styles.metricValue,
          // Money values are long: a smaller size keeps "R$ 1.234,56" on one line.
          String(value).length > 6 ? { fontSize: 22 } : null,
          { color: dark ? WHITE : theme.ink },
        ]}
      >
        {value}
      </Text>
      <Text
        style={[styles.metricLabel, { color: dark ? "#C9BDB0" : theme.muted }]}
      >
        {label}
      </Text>
    </PediuReveal>
  );
}

export function OpsCard({
  children,
  style,
  delay = 0,
}: {
  children: ReactNode;
  style?: object;
  delay?: number;
}) {
  const { theme } = useAppPreferences();
  return (
    <PediuReveal delay={delay}>
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.line },
          style,
        ]}
      >
        {children}
      </View>
    </PediuReveal>
  );
}

export function OpsSectionTitle({
  title,
  count,
  action,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
}) {
  const { theme } = useAppPreferences();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: theme.ink }]}>
        {title}
        {count == null ? "" : `  ${count}`}
      </Text>
      {action}
    </View>
  );
}

export function OpsBadge({
  children,
  tone = "primary",
}: {
  children: ReactNode;
  tone?: "primary" | "accent" | "success" | "muted";
}) {
  const { theme } = useAppPreferences();
  const backgroundColor =
    tone === "accent"
      ? theme.highlight
      : tone === "success"
        ? theme.success
        : tone === "muted"
          ? theme.iconBackground
          : theme.primary;
  const color =
    tone === "primary" || tone === "success"
      ? theme.onPrimary
      : tone === "accent"
        ? theme.highlightText
        : theme.text;
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={[styles.badgeText, { color }]}>{children}</Text>
    </View>
  );
}

export function OpsButton({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "accent" | "outline" | "ghost";
  disabled?: boolean;
  style?: object;
}) {
  const { theme } = useAppPreferences();
  const backgroundColor =
    variant === "primary"
      ? theme.primary
      : variant === "accent"
        ? theme.highlight
        : variant === "outline"
          ? theme.card
          : "transparent";
  const color =
    variant === "primary" ? theme.onPrimary : variant === "accent" ? theme.highlightText : theme.ink;
  return (
    <PediuPressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        {
          backgroundColor,
          borderColor: variant === "outline" ? theme.line : backgroundColor,
        },
        style,
      ]}
    >
      <Text style={[styles.buttonText, { color }]}>{title}</Text>
    </PediuPressable>
  );
}

export type OpsDockItem = {
  label: string;
  icon: IconName;
  to: string;
  active?: boolean;
  onPress?: () => void;
};

/** `compact`: a slimmer bar with icon and label side by side, for a phone held sideways. */
export function OpsDock({ items, compact = false }: { items: OpsDockItem[]; compact?: boolean }) {
  const { theme } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  // Large text / display zoom: labels shrink, then the bar goes icon-only
  // (each tab keeps its spoken name) instead of cutting "Ajustes".
  const { edge, labelSize } = dockLayout({
    width,
    fontScale,
    labels: items.map((item) => item.label),
    sideSpace: compact ? 40 : 56,
    itemPadding: 4,
    charWidth: 0.58,
  });
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dockWrap,
        { bottom: bottomSafeInset(insets.bottom, Platform.OS) },
        compact ? styles.dockWrapCompact : null,
        edge ? styles.dockWrapEdge : null,
      ]}
    >
      <View style={[styles.dock, compact ? styles.dockCompact : null, edge ? styles.dockEdge : null]}>
        {items.map((item) => (
          <PediuPressable
            key={item.label}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: !!item.active }}
            onPress={() => {
              if (item.onPress) {
                item.onPress();
                return;
              }
              router.push(item.to as never);
            }}
            style={[
              styles.dockItem,
              compact ? styles.dockItemCompact : null,
              item.active ? { backgroundColor: theme.highlight } : null,
            ]}
          >
            <MaterialIcons
              name={item.icon}
              size={24}
              color={item.active ? theme.highlightText : "#B7ADA5"}
            />
            {labelSize ? (
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={DOCK_LABEL_MAX_SCALE}
                style={[
                  styles.dockLabel,
                  { fontSize: labelSize, color: item.active ? theme.highlightText : "#B7ADA5" },
                ]}
              >
                {item.label}
              </Text>
            ) : null}
          </PediuPressable>
        ))}
      </View>
    </View>
  );
}

export function OpsOrderLines({ lines }: { lines: string[] }) {
  const { theme } = useAppPreferences();
  return (
    <View style={styles.lines}>
      {lines.slice(0, 4).map((line) => (
        <Text key={line} style={[styles.orderLine, { color: theme.ink }]}>
          {line}
        </Text>
      ))}
    </View>
  );
}

export const OPS_COLORS = {
  INK,
  WHITE,
  MUTED,
  LINE,
  CANVAS,
  GREEN,
  YELLOW,
  RED,
} as const;

const styles = themedStyleSheet(() => ({
  root: { flex: 1, overflow: "hidden" },
  content: {
    paddingHorizontal: 28,
    paddingTop: 30,
    paddingBottom: 126,
    gap: 18,
  },
  orbLayer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" },
  orb: { position: "absolute", borderRadius: 999, opacity: 0.48 },
  orbOne: { width: 220, height: 220, right: -118, top: -104 },
  orbTwo: { width: 190, height: 190, left: -128, bottom: 82 },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14,
  },
  headerCopy: { flex: 1, minWidth: 0 },
  headerStacked: { flexDirection: "column", alignItems: "stretch", gap: 12 },
  statusButtonStacked: { marginTop: 0, alignSelf: "flex-start" },
  eyebrow: {
    fontFamily: THEMED_TOKENS.fontBody,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.25,
    marginBottom: 6,
  },
  title: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 33,
    fontWeight: "900",
    letterSpacing: -1.1,
  },
  subtitle: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontWeight: "400",
    fontSize: 16,
    marginTop: 5,
    lineHeight: 22,
    color: PEDIU.muted,
  },
  statusButton: {
    marginTop: 31,
    minWidth: 128,
    minHeight: 55,
    borderRadius: 999,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  statusSuccess: { backgroundColor: GREEN },
  statusNeutral: { backgroundColor: "#F0E7DE" },
  statusText: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 15,
    fontWeight: "900",
  },
  metricRow: { flexDirection: "row", gap: 12 },
  metric: {
    flex: 1,
    // Rows of metrics wrap (flexWrap) instead of squeezing values with large text.
    minWidth: 92,
    minHeight: 108,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: PEDIU.line,
    backgroundColor: PEDIU.card,
    paddingHorizontal: 20,
    paddingVertical: 18,
    justifyContent: "center",
    shadowColor: INK,
    shadowOpacity: 0.045,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  metricValue: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.6,
  },
  metricLabel: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 13,
    fontWeight: "400",
    marginTop: 4,
    textTransform: "uppercase",
    letterSpacing: 0.2,
    color: PEDIU.muted,
  },
  card: {
    borderRadius: 28,
    borderWidth: 1,
    padding: 21,
    gap: 13,
    shadowColor: INK,
    shadowOpacity: 0.065,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.45,
  },
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeText: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  button: {
    minHeight: 54,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 15,
    fontWeight: "900",
  },
  lines: { gap: 4 },
  orderLine: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontWeight: "400",
    fontSize: 15,
    lineHeight: 22,
    color: PEDIU.muted,
  },
  dockWrap: { position: "absolute", left: 20, right: 20, bottom: 18 },
  dock: {
    minHeight: 84,
    overflow: "hidden",
    borderRadius: 38,
    backgroundColor: INK,
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    shadowColor: INK,
    shadowOpacity: 0.28,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  dockItem: {
    flex: 1,
    minWidth: 0,
    minHeight: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 2,
  },
  dockWrapCompact: { left: 12, right: 12 },
  // Edge to edge when the side margins would make a tab narrower than 48dp.
  dockWrapEdge: { left: 0, right: 0 },
  dockEdge: { borderRadius: 0, paddingHorizontal: 0 },
  dockCompact: { minHeight: 56, paddingVertical: 4, borderRadius: 28 },
  dockItemCompact: { minHeight: 48, flexDirection: "row", gap: 6, borderRadius: 24 },
  dockLabel: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 12,
    fontWeight: "900",
  },
}));

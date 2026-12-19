import { Image, Text, View, type ViewStyle } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { PediuMascot } from "@/components/pediu-mascot";
import { Pop } from "@/components/pediu-motion";
import { APP_THEMES, type AppCustomization, type AppTheme } from "@/lib/app-preferences";
import { contrastRatio, isDarkTheme, themeForMode } from "@/lib/app-preferences-core";
import type { MascotReaction } from "@/lib/mascot-scenes";
import { FOOD_THUMBS } from "@/lib/pediu-tokens";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

export type StageId = "peca" | "acompanhe" | "venda" | "seu-pediu";

export type StagePalette = {
  background: string;
  /** Text and marks drawn straight on the stage (progress bars, "Pular"). */
  fg: string;
  /** Status bar icons over the stage. */
  onStage: "light" | "dark";
  /** The story's eyebrow, readable on the canvas under the stage. */
  accent: string;
};

/** First candidate with 4.5:1 on the background, else the fallback. */
function readableOn(background: string, candidates: string[], fallback: string) {
  return candidates.find((color) => contrastRatio(color, background) >= 4.5) ?? fallback;
}

/**
 * Background and text colours of each story in the active palette and mode.
 * It used to be a constant read once at import, before any theme was known,
 * so every palette got the Clássico red top and dark mode kept light-mode
 * colours (R2-13, R2-64).
 */
export function stagePalette(id: StageId, theme: AppTheme): StagePalette {
  const [background, fg] =
    id === "peca"
      ? [theme.primary, theme.onPrimary]
      : id === "acompanhe"
        ? [theme.deep, theme.onDeep]
        : id === "venda"
          ? [theme.highlight, theme.highlightText]
          : [theme.iconBackground, theme.text];
  const accent =
    id === "acompanhe"
      ? theme.text
      : id === "venda"
        ? readableOn(theme.canvas, ["#8A5300", theme.highlight], theme.text)
        : // "PEÇA" / "SEU PEDIU" in the palette colour only when it reads on the page (R2-25).
          readableOn(theme.canvas, [theme.primary], theme.text);
  return {
    background,
    fg,
    onStage: contrastRatio(background, "#FFFFFF") >= contrastRatio(background, "#000000") ? "light" : "dark",
    accent,
  };
}


function Photo({ source, size, ring = "#FFF7F5" }: { source: number; size: number; ring?: string }) {
  return (
    <View
      style={[
        styles.photo,
        { width: size, height: size, borderRadius: size / 2, borderColor: ring, borderWidth: Math.max(3, size * 0.035) },
      ]}
    >
      <Image source={source} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
    </View>
  );
}

function Bubble({ text, style, tail = "left" }: { text: string; style?: ViewStyle; tail?: "left" | "right" }) {
  return (
    <View style={[styles.bubble, style]}>
      <Text style={styles.bubbleText} numberOfLines={3}>
        {text}
      </Text>
      <View style={[styles.bubbleTail, tail === "left" ? { left: 18 } : { right: 18 }]} />
    </View>
  );
}

function Chip({
  icon,
  label,
  tint,
  iconColor,
  style,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  tint: string;
  iconColor: string;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.chip, style]}>
      <View style={[styles.chipIcon, { backgroundColor: tint }]}>
        <MaterialIcons name={icon} size={14} color={iconColor} />
      </View>
      <Text style={styles.chipText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Mascot({
  theme,
  customization,
  reaction,
  size,
}: {
  theme: AppTheme;
  customization: AppCustomization;
  reaction: MascotReaction;
  size: number;
}) {
  return (
    <PediuMascot
      theme={theme}
      styleId={customization.mascotStyle}
      reaction={reaction}
      motionEnabled={customization.motionEnabled}
      size={size}
    />
  );
}

type StageProps = {
  id: StageId;
  width: number;
  height: number;
  speech: string;
  reaction: MascotReaction;
  theme: AppTheme;
  customization: AppCustomization;
};

/** Illustration for one onboarding story, drawn from real food photos, app cards and the mascot. */
export function OnboardingStage(props: StageProps) {
  const { id, width, height, theme } = props;
  const palette = stagePalette(id, theme);
  return (
    <View
      // Decorative: the story's own title and text carry the message, so screen
      // readers skip the cards, chips and speech bubble drawn here.
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.stage, { width, height, backgroundColor: palette.background }]}
    >
      <View pointerEvents="none" style={[styles.glow, { width: width * 0.9, height: width * 0.9, borderRadius: width, right: -width * 0.35, top: -width * 0.3 }]} />
      <View pointerEvents="none" style={[styles.glow, { width: width * 0.6, height: width * 0.6, borderRadius: width, left: -width * 0.25, bottom: -width * 0.2 }]} />
      {id === "peca" ? <OrderStage {...props} /> : null}
      {id === "acompanhe" ? <TrackStage {...props} /> : null}
      {id === "venda" ? <SellStage {...props} /> : null}
      {id === "seu-pediu" ? <YoursStage {...props} /> : null}
    </View>
  );
}

function OrderStage({ width, height, speech, reaction, theme, customization }: StageProps) {
  const main = Math.min(width * 0.5, height * 0.48);
  return (
    <>
      <Pop delay={60} style={{ position: "absolute", left: width * 0.4, top: height * 0.17 }}>
        <Photo source={FOOD_THUMBS.burger} size={main} />
      </Pop>
      <Pop delay={140} style={{ position: "absolute", left: width * 0.08, top: height * 0.15 }}>
        <Photo source={FOOD_THUMBS.pizza} size={main * 0.5} />
      </Pop>
      <Pop delay={200} style={{ position: "absolute", left: width * 0.78, top: height * 0.1 }}>
        <Photo source={FOOD_THUMBS.sushi} size={main * 0.36} />
      </Pop>
      <Pop delay={260} style={{ position: "absolute", left: width * 0.3, top: height * 0.44 }}>
        <Photo source={FOOD_THUMBS.acai} size={main * 0.4} />
      </Pop>
      <Pop delay={320} from={0.9} style={{ position: "absolute", right: width * 0.05, bottom: height * 0.07 }}>
        <Chip icon="delivery-dining" label="Perto de você" tint={theme.primary} iconColor={theme.onPrimary} />
      </Pop>
      <Pop delay={340} from={0.5} style={{ position: "absolute", left: -width * 0.08, bottom: -height * 0.1 }}>
        {/* Canvas spotlight so the mascot, in the stage colour, still reads on it. */}
        <View style={{ width: width * 0.5, height: width * 0.5, borderRadius: width, backgroundColor: theme.canvas, opacity: 0.95 }} />
      </Pop>
      <Pop delay={380} from={0.8} style={{ position: "absolute", left: width * 0.04, bottom: 6 }}>
        <Mascot theme={theme} customization={customization} reaction={reaction} size={Math.min(132, height * 0.33)} />
      </Pop>
      <Pop delay={520} from={0.9} style={{ position: "absolute", left: width * 0.3, bottom: height * 0.21, maxWidth: width * 0.42 }}>
        <Bubble text={speech} />
      </Pop>
    </>
  );
}

const ROUTE = Array.from({ length: 13 }, (_, i) => i / 12);

function TrackStage({ width, height, speech, reaction, theme, customization }: StageProps) {
  // A dotted route over a faint street grid, ending at the customer's door.
  const start = { x: width * 0.12, y: height * 0.86 };
  const control = { x: width * 0.2, y: height * 0.12 };
  const end = { x: width * 0.86, y: height * 0.16 };
  const at = (t: number) => ({
    x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * control.x + t ** 2 * end.x,
    y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * control.y + t ** 2 * end.y,
  });
  const moto = at(0.55);
  const cardWidth = Math.min(width * 0.64, 260);
  const steps: { label: string; state: "done" | "now" | "next"; note?: string }[] = [
    { label: "Pedido aceito", state: "done" },
    { label: "Em preparo", state: "done" },
    { label: "A caminho", state: "now", note: "chega em poucos minutos" },
    { label: "Entregue", state: "next" },
  ];
  return (
    <>
      {[0.22, 0.5, 0.78].map((f) => (
        <View key={`h${f}`} pointerEvents="none" style={[styles.street, { backgroundColor: theme.onDeep, top: height * f, left: 0, right: 0, height: 10 }]} />
      ))}
      {[0.3, 0.66].map((f) => (
        <View key={`v${f}`} pointerEvents="none" style={[styles.street, { backgroundColor: theme.onDeep, left: width * f, top: 0, bottom: 0, width: 10 }]} />
      ))}
      {ROUTE.map((t) => {
        const p = at(t);
        return <View key={t} pointerEvents="none" style={[styles.routeDot, { backgroundColor: theme.onDeep, left: p.x - 3, top: p.y - 3 }]} />;
      })}
      <Pop delay={80} style={{ position: "absolute", left: end.x - 20, top: end.y - 20 }}>
        <View style={[styles.pin, { backgroundColor: theme.card }]}>
          <MaterialIcons name="home" size={20} color={theme.text} />
        </View>
      </Pop>
      <Pop delay={160} style={{ position: "absolute", left: moto.x - 22, top: moto.y - 22 }}>
        <View style={[styles.pin, { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.primary }]}>
          <MaterialIcons name="delivery-dining" size={24} color={theme.onPrimary} />
        </View>
      </Pop>
      <Pop delay={240} from={0.92} style={{ position: "absolute", left: width * 0.06, bottom: height * 0.07, width: cardWidth }}>
        <View style={styles.card}>
          <Text style={styles.cardKicker}>SEU PEDIDO</Text>
          {steps.map((step) => (
            <View key={step.label} style={styles.stepRow}>
              <MaterialIcons
                name={step.state === "done" ? "check-circle" : step.state === "now" ? "radio-button-checked" : "radio-button-unchecked"}
                size={18}
                color={step.state === "done" ? theme.success : step.state === "now" ? theme.primary : theme.muted}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.stepLabel, step.state === "next" && { color: theme.muted }, step.state === "now" && { color: theme.primary }]}>
                  {step.label}
                </Text>
                {step.note ? <Text style={styles.stepNote}>{step.note}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      </Pop>
      <Pop delay={380} from={0.8} style={{ position: "absolute", right: width * 0.02, bottom: 4 }}>
        <Mascot theme={theme} customization={customization} reaction={reaction} size={Math.min(118, height * 0.3)} />
      </Pop>
      <Pop delay={520} from={0.9} style={{ position: "absolute", right: width * 0.05, bottom: height * 0.36, maxWidth: width * 0.4 }}>
        <Bubble text={speech} tail="right" />
      </Pop>
    </>
  );
}

function SellStage({ width, height, speech, reaction, theme, customization }: StageProps) {
  const rows = [
    { photo: FOOD_THUMBS.burger, name: "Hambúrguer da Casa", price: "R$ 29,90" },
    { photo: FOOD_THUMBS.pizza, name: "Pizza margherita", price: "R$ 49,00" },
  ];
  return (
    <>
      <Pop delay={60} from={0.9} style={{ position: "absolute", left: width * 0.06, right: width * 0.06, top: height * 0.13 }}>
        <View style={[styles.card, styles.notice]}>
          <View style={[styles.pin, { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.primary }]}>
            <MaterialIcons name="notifications-active" size={20} color={theme.onPrimary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.noticeTitle}>Novo pedido!</Text>
            <Text style={styles.stepNote} numberOfLines={1}>
              2× Hambúrguer da Casa · R$ 59,80
            </Text>
          </View>
          <View style={styles.acceptPill}>
            <Text style={styles.acceptText}>Aceitar</Text>
          </View>
        </View>
      </Pop>
      <Pop delay={180} from={0.9} style={{ position: "absolute", left: width * 0.06, top: height * 0.37, width: Math.min(width * 0.64, 260) }}>
        <View style={styles.card}>
          <Text style={styles.cardKicker}>CARDÁPIO</Text>
          {rows.map((row) => (
            <View key={row.name} style={styles.menuRow}>
              <Image source={row.photo} style={styles.menuThumb} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.stepLabel} numberOfLines={1}>
                  {row.name}
                </Text>
                <Text style={styles.stepNote}>{row.price}</Text>
              </View>
              <View style={styles.toggle}>
                <View style={styles.toggleKnob} />
              </View>
            </View>
          ))}
        </View>
      </Pop>
      <Pop delay={360} from={0.8} style={{ position: "absolute", right: width * 0.02, bottom: 4 }}>
        <Mascot theme={theme} customization={customization} reaction={reaction} size={Math.min(124, height * 0.31)} />
      </Pop>
      <Pop delay={500} from={0.9} style={{ position: "absolute", right: width * 0.32, bottom: height * 0.05, maxWidth: width * 0.5 }}>
        <Bubble text={speech} tail="right" />
      </Pop>
    </>
  );
}

// [x, y, colour slot, size]: slots 0-3 are the palette's primary, highlight, success and text.
const CONFETTI = [
  [0.08, 0.2, 0, 10], [0.2, 0.08, 1, 8], [0.33, 0.24, 2, 7], [0.62, 0.07, 0, 9],
  [0.82, 0.2, 1, 11], [0.9, 0.42, 0, 7], [0.12, 0.55, 2, 8], [0.78, 0.62, 3, 10],
  [0.06, 0.8, 1, 9], [0.92, 0.84, 0, 8], [0.45, 0.04, 3, 6], [0.55, 0.3, 1, 6],
] as const;

function YoursStage({ width, height, speech, reaction, theme, customization }: StageProps) {
  const size = Math.min(150, height * 0.38);
  const confetti = [theme.primary, theme.highlight, theme.success, theme.text];
  // The three palettes in the current mode, with the check on the one in use.
  const mode = isDarkTheme(theme) ? "dark" : "light";
  const swatches = APP_THEMES.map((item) => (item.id === theme.id ? theme : themeForMode(item, mode)));
  return (
    <>
      {CONFETTI.map(([x, y, slot, s], i) => (
        <Pop key={i} delay={40 + i * 30} style={{ position: "absolute", left: width * x, top: height * y }}>
          <View style={{ width: s, height: i % 3 === 0 ? s * 1.8 : s, borderRadius: s, backgroundColor: confetti[slot], transform: [{ rotate: `${i * 37}deg` }] }} />
        </Pop>
      ))}
      <Pop delay={120} from={0.9} style={{ position: "absolute", left: width * 0.06, top: height * 0.1 }}>
        <Chip icon="star" label="Clube Pediu: pontos em cada pedido" tint={theme.highlight} iconColor={theme.highlightText} />
      </Pop>
      <View style={{ position: "absolute", left: 0, right: 0, top: height * 0.3, flexDirection: "row", justifyContent: "center", gap: 14 }}>
        {swatches.map((item, i) => (
          <Pop key={item.id} delay={220 + i * 90}>
            <View style={[styles.swatch, { backgroundColor: item.primary, borderColor: theme.card }]}>
              {item.id === theme.id ? <MaterialIcons name="check" size={20} color={item.onPrimary} /> : null}
            </View>
          </Pop>
        ))}
      </View>
      <Pop delay={420} from={0.7} style={{ position: "absolute", left: (width - size * 0.85) / 2, bottom: 4 }}>
        <Mascot theme={theme} customization={customization} reaction={reaction} size={size} />
      </Pop>
      <Pop delay={600} from={0.9} style={{ position: "absolute", left: width * 0.56, bottom: height * 0.3, maxWidth: width * 0.4 }}>
        <Bubble text={speech} />
      </Pop>
    </>
  );
}

const styles = themedStyleSheet(() => ({
  stage: {
    overflow: "hidden",
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  glow: {
    position: "absolute",
    backgroundColor: "#FFFFFF",
    opacity: 0.08,
  },
  photo: {
    overflow: "hidden",
    backgroundColor: "#F3E6D8",
    shadowColor: "#1A120C",
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  bubble: {
    backgroundColor: THEMED_TOKENS.surface,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: "#1A120C",
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  bubbleText: {
    fontFamily: THEMED_TOKENS.fontBody,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "800",
    color: THEMED_TOKENS.text,
  },
  bubbleTail: {
    position: "absolute",
    bottom: -6,
    width: 12,
    height: 12,
    backgroundColor: THEMED_TOKENS.surface,
    transform: [{ rotate: "45deg" }],
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: THEMED_TOKENS.surface,
    borderRadius: 999,
    paddingLeft: 6,
    paddingRight: 12,
    paddingVertical: 6,
    shadowColor: "#1A120C",
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  chipIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: {
    fontFamily: THEMED_TOKENS.fontBody,
    fontSize: 13,
    fontWeight: "800",
    color: THEMED_TOKENS.text,
  },
  street: {
    position: "absolute",
    opacity: 0.06,
    borderRadius: 5,
  },
  routeDot: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.55,
  },
  pin: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  card: {
    backgroundColor: THEMED_TOKENS.surface,
    borderRadius: 20,
    padding: 14,
    gap: 8,
    shadowColor: "#1A120C",
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  cardKicker: {
    fontFamily: THEMED_TOKENS.fontBody,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
    color: THEMED_TOKENS.muted,
  },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  stepLabel: {
    fontFamily: THEMED_TOKENS.fontBody,
    fontSize: 14,
    fontWeight: "800",
    color: THEMED_TOKENS.text,
  },
  stepNote: {
    fontFamily: THEMED_TOKENS.fontBody,
    fontSize: 12,
    color: THEMED_TOKENS.muted,
  },
  notice: { flexDirection: "row", alignItems: "center", gap: 10 },
  noticeTitle: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 17,
    fontWeight: "600",
    color: THEMED_TOKENS.text,
  },
  acceptPill: {
    backgroundColor: THEMED_TOKENS.success,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  acceptText: { color: THEMED_TOKENS.primaryFg, fontWeight: "900", fontSize: 12, fontFamily: THEMED_TOKENS.fontBody },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  menuThumb: { width: 40, height: 40, borderRadius: 10 },
  toggle: {
    width: 34,
    height: 20,
    borderRadius: 10,
    backgroundColor: THEMED_TOKENS.success,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: 2,
  },
  toggleKnob: { width: 16, height: 16, borderRadius: 8, backgroundColor: THEMED_TOKENS.surface },
  swatch: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1A120C",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
}));

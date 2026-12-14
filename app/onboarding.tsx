import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
} from "react-native";
import { Pressable } from "@/components/pressable";
import { MaterialIcons } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OnboardingStage, stagePalette, type StageId } from "@/components/onboarding-stages";
import { Pop } from "@/components/pediu-motion";
import { PediuMascot } from "@/components/pediu-mascot";
import { PrimaryButton } from "@/components/pediu-page";
import { useAppPreferences } from "@/lib/app-preferences";
import { routeAfterWelcome, setAuthIntent } from "@/lib/guest-access";
import {
  ONBOARDING_COMPLETE_VALUE,
  ONBOARDING_PAGE_KEY,
  ONBOARDING_STORAGE_KEY,
  parseOnboardingPage,
  rememberOnboardingComplete,
  serializeOnboardingPage,
} from "@/lib/onboarding-gate";
import { ONBOARDING_SLIDES, type OnboardingSlide } from "@/lib/onboarding-content";
import { isDarkTheme, withAlpha } from "@/lib/app-preferences-core";
import { contentMaxWidth } from "@/lib/content-width";
import { THEMED_TOKENS } from "@/lib/themed-tokens";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

const SLIDES = ONBOARDING_SLIDES;

function Segment({
  state,
  color,
  onPress,
  label,
  interactive,
}: {
  state: "done" | "active" | "next";
  /** The stage's foreground colour: the bar is a faint track of it, filled solid. */
  color: string;
  onPress: () => void;
  label: string;
  /** False when the bar is too narrow for a 48dp target: it is then only a progress mark. */
  interactive: boolean;
}) {
  const reduced = useReducedMotion();
  const fill = useAnimatedStyle(() => ({
    width: withTiming(state === "next" ? "0%" : "100%", { duration: reduced ? 0 : 320 }),
  }));
  const bar = (
    <View style={[styles.segment, { backgroundColor: withAlpha(color, 0.3) }]}>
      <Animated.View style={[styles.segmentFill, { backgroundColor: color }, fill]} />
    </View>
  );
  if (!interactive) return <View style={styles.segmentTarget}>{bar}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.segmentTarget}>
      {bar}
    </Pressable>
  );
}

export default function OnboardingScreen() {
  const { theme, customization, updateCustomization } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight, fontScale } = useWindowDimensions();
  // Tablets and computers: the same centered column as the rest of the app, so the
  // drawings keep their proportions instead of stretching across a wide window (QA R3-74).
  const column = contentMaxWidth({ width: windowWidth, height: windowHeight });
  // Fallbacks cover the first static web paint, before the window is measured.
  const width = Math.min(windowWidth || 375, column ?? Infinity);
  // Top bar: 36dp of margins, about 76dp for "Pular" and its gap, 6dp between bars.
  const segmentWidth = (width - 36 - 76 - 6 * (SLIDES.length - 1)) / SLIDES.length;
  const height = windowHeight || 812;
  // The illustration takes what the copy and buttons leave. Large text needs
  // more room for the copy, so the drawing shrinks (down to 200 dp); tablets
  // let it grow so no big empty band sits between the text and the buttons.
  const textScale = Math.min(Math.max(fontScale || 1, 1), 2);
  const tablet = width >= 600 && height >= 900;
  const stageHeight = Math.round(
    Math.min(
      Math.max(height - 400 * textScale, textScale > 1.15 || height < 640 ? 200 : 280),
      tablet ? height * 0.58 : 470,
    ),
  );
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"stories" | "where">("stories");
  const [asking, setAsking] = useState(false);
  // The saved page is read before the stories show, so they open where the
  // person stopped instead of on page 1 (R2-78).
  const [restored, setRestored] = useState(false);
  const [pageHeight, setPageHeight] = useState(0);
  const listRef = useRef<FlatList<OnboardingSlide>>(null);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(ONBOARDING_PAGE_KEY)
      .catch(() => null)
      .then((value) => {
        if (!active) return;
        const saved = parseOnboardingPage(value, SLIDES.length);
        if (saved === "where") {
          setIndex(SLIDES.length - 1);
          setPhase("where");
        } else if (saved != null) {
          setIndex(saved);
        }
        setRestored(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!restored) return;
    void AsyncStorage.setItem(ONBOARDING_PAGE_KEY, serializeOnboardingPage(phase === "where" ? "where" : index)).catch(
      () => undefined,
    );
  }, [index, phase, restored]);

  const slide = SLIDES[index];
  const palette = stagePalette(slide.id as StageId, theme);
  const isLast = index === SLIDES.length - 1;

  const goTo = useCallback((next: number) => {
    if (next < 0 || next >= SLIDES.length) return;
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  }, []);

  // A quick second tap on "Pular" used to land on the bell that takes its place on the
  // home (QA R3-49): later taps are ignored and the next screen opens once a double tap is over.
  const leaving = useRef(false);
  // `then` opens one more screen on top, so going back returns to `target` (QA R4-15).
  const finish = useCallback(async (target: string = routeAfterWelcome(), then?: string) => {
    if (leaving.current) return;
    leaving.current = true;
    rememberOnboardingComplete();
    await Promise.all([
      AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, ONBOARDING_COMPLETE_VALUE).catch(() => undefined),
      AsyncStorage.removeItem(ONBOARDING_PAGE_KEY).catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 300)),
    ]);
    router.replace(target as never);
    // After the replace settles; pushed at once it landed on top of the intro instead.
    if (then) setTimeout(() => router.push(then as never), 100);
  }, []);

  const goNext = useCallback(() => {
    if (isLast) {
      setPhase("where");
      return;
    }
    goTo(index + 1);
  }, [goTo, index, isLast]);

  const startSelling = useCallback(() => {
    setAuthIntent({ action: "seller", role: "merchant", returnTo: "/seller" });
    // The form opens on the chosen role; back still shows the role list.
    void finish("/register", "/register?role=merchant");
  }, [finish]);

  const startDelivering = useCallback(() => {
    setAuthIntent({ action: "courier", role: "courier", returnTo: "/courier" });
    void finish("/register", "/register?role=courier");
  }, [finish]);

  const askForLocation = useCallback(async () => {
    setAsking(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      // The home resolves the address on its own once location is allowed.
      if (permission.granted) updateCustomization({ locationEnabled: true });
    } catch {
      // A refusal or an unavailable GPS just leaves the address for later.
    } finally {
      setAsking(false);
      void finish();
    }
  }, [finish, updateCustomization]);

  const onMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.round(event.nativeEvent.contentOffset.x / width);
      if (next !== index && next >= 0 && next < SLIDES.length) setIndex(next);
    },
    [index, width],
  );

  const renderItem = useCallback(
    ({ item, index: itemIndex }: ListRenderItemInfo<OnboardingSlide>) => (
      // Each page scrolls on its own: with large text the explanation stays
      // reachable above the buttons instead of hidden under them (R2-25).
      <ScrollView
        style={{ width, height: pageHeight || undefined }}
        contentContainerStyle={{ paddingBottom: 12 }}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        <OnboardingStage
          // Remount when the story becomes visible so its pieces pop in again.
          key={itemIndex === index ? `on-${item.id}` : `off-${item.id}`}
          id={item.id as StageId}
          width={width}
          height={stageHeight}
          speech={item.speech}
          reaction={item.reaction}
          theme={theme}
          customization={customization}
        />
        <View style={styles.copy}>
          <Text style={[styles.eyebrow, { color: stagePalette(item.id as StageId, theme).accent }]}>{item.eyebrow}</Text>
          <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
            {item.title}
          </Text>
          <Text style={[styles.body, { color: theme.muted }]}>{item.body}</Text>
        </View>
      </ScrollView>
    ),
    [customization, index, pageHeight, stageHeight, theme, width],
  );

  if (!restored) return <View style={[styles.root, { backgroundColor: theme.canvas }]} />;

  if (phase === "where") {
    const web = Platform.OS === "web";
    return (
      // Scrolls when large text makes the page taller than the screen.
      <ScrollView
        style={[styles.root, { backgroundColor: theme.canvas }]}
        contentContainerStyle={[styles.where, { flexGrow: 1, width: "100%", maxWidth: column, alignSelf: "center", backgroundColor: theme.canvas, paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
      >
        <StatusBar style={isDarkTheme(theme) ? "light" : "dark"} />
        <Pressable
          onPress={() => setPhase("stories")}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          style={[styles.back, { backgroundColor: theme.card, borderColor: theme.line }]}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.text} />
        </Pressable>
        <View style={styles.whereArt}>
          <Pop delay={40} from={0.7}>
            <View style={[styles.whereCircle, { backgroundColor: theme.iconBackground }]}>
              {[0.25, 0.5, 0.75].map((f) => (
                <View key={`h${f}`} style={[styles.whereStreet, { backgroundColor: theme.card, top: `${f * 100}%`, left: 0, right: 0, height: 8 }]} />
              ))}
              {[0.33, 0.66].map((f) => (
                <View key={`v${f}`} style={[styles.whereStreet, { backgroundColor: theme.card, left: `${f * 100}%`, top: 0, bottom: 0, width: 8 }]} />
              ))}
              <View style={styles.whereHalo} />
              <MaterialIcons name="location-on" size={72} color={THEMED_TOKENS.primary} />
            </View>
          </Pop>
          <Pop delay={220} from={0.8} style={styles.whereMascot}>
            <PediuMascot
              theme={theme}
              styleId={customization.mascotStyle}
              reaction="curious"
              motionEnabled={customization.motionEnabled}
              size={112}
            />
          </Pop>
        </View>
        <View style={{ gap: 12 }}>
          <Text style={[styles.eyebrow, { color: theme.primary }]}>QUASE LÁ</Text>
          <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
            Onde você quer receber?
          </Text>
          <Text style={[styles.body, { color: theme.muted }]}>
            {web
              ? "No celular, o Pediu usa a sua localização para mostrar as lojas que entregam aí, com o tempo e a taxa certos."
              : "Com a sua localização, mostramos as lojas que entregam aí, com o tempo e a taxa certos. Dá para trocar o endereço quando quiser."}
          </Text>
        </View>
        <View style={{ gap: 6 }}>
          <PrimaryButton
            title={web ? "Continuar" : asking ? "Aguardando permissão…" : "Usar minha localização"}
            onPress={web ? () => void finish() : () => void askForLocation()}
            disabled={asking}
          />
          {!web ? (
            <Pressable onPress={() => void finish()} style={styles.secondary} accessibilityRole="button">
              <Text style={[styles.secondaryText, { color: theme.muted }]}>Agora não</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.canvas }]}>
    <View style={{ flex: 1, width, alignSelf: "center" }}>
      <StatusBar style={palette.onStage === "light" ? "light" : "dark"} />
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        extraData={index}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        decelerationRate="fast"
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        // Opens on the saved page, and on the last story when coming back from "Onde você quer receber?".
        initialScrollIndex={index}
        onLayout={(event) => setPageHeight(Math.round(event.nativeEvent.layout.height))}
        style={{ flex: 1 }}
      />

      <View
        style={[styles.topBar, { top: insets.top + 10 }]}
        accessibilityLabel={`Etapa ${index + 1} de ${SLIDES.length}`}
      >
        <View style={styles.segments}>
          {SLIDES.map((item, i) => (
            <Segment
              key={item.id}
              state={i < index ? "done" : i === index ? "active" : "next"}
              color={palette.fg}
              onPress={() => goTo(i)}
              label={`Ir para etapa ${i + 1}`}
              interactive={segmentWidth >= 48}
            />
          ))}
        </View>
        {!isLast ? (
          <Pressable onPress={() => void finish()} accessibilityRole="button" accessibilityLabel="Pular apresentação" style={styles.skip}>
            {/* On a pill in the stage colour: with large text the photos reach up here (QA R3-68). */}
            <View style={[styles.skipPill, { backgroundColor: palette.background }]}>
              <Text style={[styles.skipText, { color: palette.fg }]}>Pular</Text>
            </View>
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <PrimaryButton title={isLast ? "Começar" : "Continuar"} onPress={goNext} />
        {slide.id === "venda" ? (
          // Side by side, so this page is as tall as the others.
          <View style={styles.secondaryRow}>
            <Pressable
              onPress={startSelling}
              style={[styles.secondary, { flex: 1 }]}
              accessibilityRole="button"
              accessibilityLabel="Quero vender no Pediu"
            >
              <Text style={[styles.secondaryText, { color: theme.primary, textAlign: "center" }]}>Quero vender</Text>
            </Pressable>
            <Pressable
              onPress={startDelivering}
              style={[styles.secondary, { flex: 1 }]}
              accessibilityRole="button"
              accessibilityLabel="Quero entregar com o Pediu"
            >
              <Text style={[styles.secondaryText, { color: theme.primary, textAlign: "center" }]}>Quero entregar</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.secondary} />
        )}
      </View>
    </View>
    </View>
  );
}

const styles = themedStyleSheet(() => ({
  root: { flex: 1, overflow: "hidden" },
  topBar: {
    position: "absolute",
    left: 20,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    zIndex: 2,
  },
  segments: { flex: 1, flexDirection: "row", gap: 6 },
  // A 48dp-tall target around each 4dp progress bar.
  segmentTarget: { flex: 1, height: 48, marginVertical: -22, justifyContent: "center" },
  segment: { height: 4, borderRadius: 2, overflow: "hidden" },
  segmentFill: { height: 4, borderRadius: 2 },
  skip: { minHeight: 48, minWidth: 48, marginVertical: -8, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  skipPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  skipText: { fontFamily: THEMED_TOKENS.fontBody, fontSize: 15, fontWeight: "800" },
  copy: { paddingHorizontal: 24, paddingTop: 24, gap: 10 },
  eyebrow: {
    fontFamily: THEMED_TOKENS.fontBody,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
  title: {
    fontFamily: THEMED_TOKENS.fontDisplay,
    fontSize: 30,
    lineHeight: 35,
    fontWeight: "600",
    letterSpacing: -0.4,
    color: THEMED_TOKENS.text,
  },
  body: {
    fontFamily: THEMED_TOKENS.fontBody,
    fontSize: 16,
    lineHeight: 24,
    color: THEMED_TOKENS.muted,
  },
  footer: { marginTop: "auto", paddingHorizontal: 24, gap: 4 },
  secondary: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  secondaryRow: { flexDirection: "row", gap: 8 },
  secondaryText: { fontFamily: THEMED_TOKENS.fontBody, fontSize: 15, fontWeight: "800", color: THEMED_TOKENS.muted },
  where: { paddingHorizontal: 24, justifyContent: "space-between", backgroundColor: THEMED_TOKENS.canvas },
  back: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: THEMED_TOKENS.surface,
    borderWidth: 1,
    borderColor: THEMED_TOKENS.line,
  },
  whereArt: { alignItems: "center", justifyContent: "center", marginTop: 8 },
  whereCircle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: THEMED_TOKENS.canvasDeep,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  whereStreet: { position: "absolute", backgroundColor: THEMED_TOKENS.surface, opacity: 0.7, borderRadius: 4 },
  whereMascot: { position: "absolute", left: "50%", marginLeft: 46, bottom: -22 },
  whereHalo: {
    position: "absolute",
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: THEMED_TOKENS.primary,
    opacity: 0.14,
    top: 52,
  },
}));

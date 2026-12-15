import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Pressable } from "@/components/pressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PediuMascot } from "@/components/pediu-mascot";
import { edgeModalProps } from "@/components/edge-modal";
import { bottomSafeInset } from "@/lib/screen-space";
import { s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import * as Auth from "@/lib/_core/auth";
import {
  APP_THEMES,
  useAppPreferences,
  type AppMascotStyle,
  type AppTheme,
} from "@/lib/app-preferences";
import { themeForMode } from "@/lib/app-preferences-core";
import { trpc } from "@/lib/trpc";
import { APPEARANCE_MODES, type AppearanceMode } from "@/lib/appearance-mode";
import { useReducedMotion } from "react-native-reanimated";
import { themedStyleSheet } from "@/lib/themed-style-sheet";

function ThemeOption({
  theme,
  selected,
  motionEnabled,
  onPress,
}: {
  theme: AppTheme;
  selected: boolean;
  motionEnabled: boolean;
  onPress: () => void;
}) {
  const progress = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    Animated.timing(progress, {
      toValue: selected ? 1 : 0,
      duration: motionEnabled && !reducedMotion ? 230 : 0,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [motionEnabled, progress, reducedMotion, selected]);

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [pressed && { opacity: 0.84 }]}
    >
      <Animated.View
        style={{
          width: "100%",
          minWidth: 0,
          borderRadius: 20,
          padding: 14,
          borderWidth: 1.5,
          borderColor: selected ? theme.primary : theme.line,
          backgroundColor: theme.canvas,
          gap: 11,
          transform: [
            {
              scale: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0.985, 1],
              }),
            },
          ],
        }}
      >
        <View
          style={{
            width: "100%",
            minWidth: 0,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              backgroundColor: theme.deep,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 25,
                height: 25,
                borderRadius: 13,
                backgroundColor: theme.primary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: theme.highlight,
                  fontSize: 16,
                  fontWeight: "900",
                }}
              >
                p
              </Text>
            </View>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{ color: theme.ink, fontSize: 14, fontWeight: "900" }}
            >
              {theme.label}
            </Text>
            <Text
              numberOfLines={2}
              ellipsizeMode="tail"
              style={{ color: theme.muted, fontSize: 11 }}
            >
              {theme.tagline}
            </Text>
          </View>
          <View
            style={{
              width: 25,
              height: 25,
              borderRadius: 13,
              borderWidth: 2,
              borderColor: selected ? theme.primary : theme.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {selected ? (
              <View
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 6,
                  backgroundColor: theme.primary,
                }}
              />
            ) : null}
          </View>
        </View>
        <View style={{ width: "100%", flexDirection: "row", gap: 7 }}>
          <View
            style={{
              flex: 1,
              height: 9,
              borderRadius: 5,
              backgroundColor: theme.primary,
            }}
          />
          <View
            style={{
              width: 42,
              height: 9,
              borderRadius: 5,
              backgroundColor: theme.highlight,
            }}
          />
          <View
            style={{
              width: 28,
              height: 9,
              borderRadius: 5,
              backgroundColor: theme.deep,
            }}
          />
        </View>
      </Animated.View>
    </Pressable>
  );
}

function MascotStyleOption({
  id,
  selected,
  theme,
  motionEnabled,
  onPress,
}: {
  id: AppMascotStyle;
  selected: boolean;
  theme: AppTheme;
  motionEnabled: boolean;
  onPress: () => void;
}) {
  const progress = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    Animated.timing(progress, {
      toValue: selected ? 1 : 0,
      duration: motionEnabled && !reducedMotion ? 220 : 0,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [motionEnabled, progress, reducedMotion, selected]);
  const labels: Record<
    AppMascotStyle,
    {
      title: string;
      subtitle: string;
      icon: "favorite" | "water-drop" | "wb-sunny";
    }
  > = {
    classic: {
      title: "Pediu original",
      subtitle: "Nas cores da sua paleta",
      icon: "favorite",
    },
    ocean: {
      title: "Pediu onda",
      subtitle: "Azul fresco e vibrante",
      icon: "water-drop",
    },
    sunset: {
      title: "Pediu pôr do sol",
      subtitle: "Rosa, doce e criativo",
      icon: "wb-sunny",
    },
  };
  const option = labels[id];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={{ width: "31%", flexGrow: 0, flexShrink: 1, minWidth: 0 }}
    >
      <Animated.View
        style={{
          width: "100%",
          minWidth: 0,
          borderWidth: 1.5,
          borderColor: selected ? theme.primary : theme.line,
          backgroundColor: selected ? theme.primarySoft : theme.card,
          borderRadius: 16,
          padding: 10,
          gap: 7,
          transform: [
            {
              scale: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0.985, 1],
              }),
            },
          ],
        }}
      >
        <MaterialIcons
          name={option.icon}
          size={18}
          color={selected ? theme.primary : theme.muted}
        />
        <Text
          numberOfLines={2}
          ellipsizeMode="tail"
          style={{ color: theme.ink, fontSize: 11, fontWeight: "900" }}
        >
          {option.title}
        </Text>
        <Text
          numberOfLines={2}
          ellipsizeMode="tail"
          style={{ color: theme.muted, fontSize: 10, lineHeight: 14 }}
        >
          {option.subtitle}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const APPEARANCE_COPY: Record<
  AppearanceMode,
  { icon: "brightness-auto" | "light-mode" | "dark-mode"; label: string; hint: string }
> = {
  system: { icon: "brightness-auto", label: "Sistema", hint: "Segue o celular" },
  light: { icon: "light-mode", label: "Claro", hint: "Leve e luminoso" },
  dark: { icon: "dark-mode", label: "Escuro", hint: "Mais confortável à noite" },
};

function AppearanceOption({
  mode,
  selected,
  theme,
  motionEnabled,
  onPress,
}: {
  mode: AppearanceMode;
  selected: boolean;
  theme: AppTheme;
  motionEnabled: boolean;
  onPress: () => void;
}) {
  const progress = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    Animated.timing(progress, {
      toValue: selected ? 1 : 0,
      duration: motionEnabled && !reducedMotion ? 220 : 0,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [motionEnabled, progress, reducedMotion, selected]);
  const copy = APPEARANCE_COPY[mode];

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={{ flex: 1, minWidth: 0 }}
    >
      <Animated.View
        style={{
          minHeight: 74,
          borderRadius: 16,
          padding: 11,
          gap: 5,
          borderWidth: 1.5,
          borderColor: selected ? theme.primary : theme.line,
          backgroundColor: selected ? theme.primarySoft : theme.card,
          transform: [
            {
              scale: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0.985, 1],
              }),
            },
          ],
        }}
      >
        <MaterialIcons
          name={copy.icon}
          size={19}
          color={selected ? theme.primary : theme.muted}
        />
        <Text style={{ color: theme.ink, fontSize: 12, fontWeight: "900" }}>
          {copy.label}
        </Text>
        <Text style={{ color: theme.muted, fontSize: 10 }}>
          {copy.hint}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function PreferenceToggle({
  icon,
  title,
  subtitle,
  value,
  theme,
  onChange,
}: {
  icon: "auto-awesome" | "animation" | "lightbulb";
  title: string;
  subtitle: string;
  value: boolean;
  theme: AppTheme;
  onChange: (value: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={({ pressed }) => [
        {
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          flexDirection: "row",
          alignItems: "center",
          gap: 11,
          paddingVertical: 11,
        },
        pressed && { opacity: 0.78 },
      ]}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 12,
          backgroundColor: value ? theme.primarySoft : theme.canvas,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialIcons
          name={icon}
          size={19}
          color={value ? theme.primary : theme.muted}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ color: theme.ink, fontSize: 13, fontWeight: "900" }}>
          {title}
        </Text>
        <Text style={{ color: theme.muted, fontSize: 11, lineHeight: 15 }}>
          {subtitle}
        </Text>
      </View>
      <View
        style={{
          width: 45,
          height: 27,
          borderRadius: 15,
          backgroundColor: value ? theme.primary : theme.line,
          padding: 3,
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 21,
            height: 21,
            borderRadius: 11,
            backgroundColor: theme.card,
            alignSelf: value ? "flex-end" : "flex-start",
          }}
        />
      </View>
    </Pressable>
  );
}

export function ThemePicker({
  title = "Personalize sua experiência",
  description = "Escolha cores, movimento e o jeitinho do mascote Pediu.",
  inline = false,
}: {
  title?: string;
  description?: string;
  /** Show light/dark and the palette on the page; the button then opens the rest (mascot, motion). */
  inline?: boolean;
}) {
  const { user, isAuthenticated } = useAuth();
  const {
    themeId,
    theme,
    colorScheme,
    appearanceMode,
    setAppearanceMode,
    setTheme,
    setThemeForUser,
    customization,
    updateCustomization,
    resetCustomization,
  } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const profileQuery = trpc.pediu.account.profile.mine.useQuery(undefined, {
    enabled: isAuthenticated,
    staleTime: 60_000,
  });
  const updateTheme = trpc.pediu.account.profile.theme.update.useMutation();
  const utils = trpc.useUtils();
  const [visible, setVisible] = useState(false);
  const [restored, setRestored] = useState(false);
  const modalProgress = useRef(new Animated.Value(0)).current;
  const { width: windowWidth } = useWindowDimensions();
  const modalHorizontalPadding = windowWidth
    ? Math.min(20, Math.max(14, windowWidth * 0.05))
    : 20;

  useEffect(() => {
    const remoteTheme = profileQuery.data?.themePreference;
    if (
      remoteTheme === "classic" ||
      remoteTheme === "ocean" ||
      remoteTheme === "sunset"
    ) {
      if (user?.id) setThemeForUser(user.id, remoteTheme);
      else setTheme(remoteTheme);
    }
  }, [profileQuery.data?.themePreference, setTheme, setThemeForUser, user?.id]);

  useEffect(() => {
    if (!visible) return;
    modalProgress.setValue(0);
    Animated.timing(modalProgress, {
      toValue: 1,
      duration: 290,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [modalProgress, visible]);

  const chooseTheme = (nextTheme: AppTheme["id"]) => {
    if (user?.id) setThemeForUser(user.id, nextTheme);
    else setTheme(nextTheme);
    // Keep every cached copy of the preference in step. Otherwise the next app
    // start applies the old theme from the cached user until the API answers,
    // and reopening this screen re-applies the old one from the query cache.
    utils.pediu.account.profile.mine.setData(undefined, (old) =>
      old ? { ...old, themePreference: nextTheme } : old,
    );
    if (user?.id) {
      void Auth.getUserInfo().then((cached) => {
        if (cached?.id === user.id) void Auth.setUserInfo({ ...cached, themePreference: nextTheme });
      });
    }
    if (isAuthenticated) updateTheme.mutate({ themeId: nextTheme });
  };

  const close = () => {
    Animated.timing(modalProgress, {
      toValue: 0,
      duration: 190,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => setVisible(false));
  };

  // Light/dark and the palette: in the Studio and, on the Aparência screen,
  // right on the page instead of behind "Personalizar" (QA R2-60).
  const colorChoices = (
    <>
    <View style={{ width: "100%", gap: 9 }}>
      <Text style={[s.sectionTitle, { color: theme.ink }]}>Modo de aparência</Text>
      <Text style={[s.muted, { color: theme.muted }]}>Siga o claro/escuro do celular ou fixe um dos dois.</Text>
      <View style={{ width: "100%", flexDirection: "row", gap: 8 }}>
        {APPEARANCE_MODES.map((mode) => (
          <AppearanceOption
            key={mode}
            mode={mode}
            theme={theme}
            motionEnabled={customization.motionEnabled}
            selected={appearanceMode === mode}
            onPress={() => {
              setRestored(false);
              setAppearanceMode(mode);
            }}
          />
        ))}
      </View>
    </View>
    <View style={{ width: "100%", gap: 9 }}>
      <Text style={[s.sectionTitle, { color: theme.ink }]}>Paleta do aplicativo</Text>
      {APP_THEMES.map((item) => (
        <ThemeOption
          key={item.id}
          // Each palette as it looks in the current mode: the light
          // versions glared in dark mode (R2-59).
          theme={themeForMode(item, colorScheme)}
          selected={item.id === themeId}
          motionEnabled={customization.motionEnabled}
          onPress={() => chooseTheme(item.id)}
        />
      ))}
    </View>
    </>
  );

  return (
    <View style={styles.root}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 15,
            backgroundColor: theme.primarySoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialIcons name="tune" size={22} color={theme.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[s.sectionTitle, { color: theme.ink }]}>{title}</Text>
          <Text style={[s.muted, { color: theme.muted }]}>{description}</Text>
        </View>
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: theme.primary,
          }}
        />
      </View>
      {inline ? colorChoices : null}
      {/* The whole preview opens the Studio: only the small "Abrir" chip did (R2-60). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir personalização: cores, modo claro ou escuro e mascote"
        onPress={() => setVisible(true)}
        style={({ pressed }) => [
          {
            width: "100%",
            minWidth: 0,
            minHeight: 64,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: theme.canvas,
            borderRadius: 16,
            padding: 10,
          },
          pressed && { opacity: 0.85 },
        ]}
      >
        <PediuMascot
          theme={theme}
          styleId={customization.mascotStyle}
          motionEnabled={customization.motionEnabled}
          compact
        />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={{ color: theme.ink, fontSize: 13, fontWeight: "900" }}>
            {theme.label}
          </Text>
          <Text style={[s.muted, { color: theme.muted }]} numberOfLines={2} ellipsizeMode="tail">
            {customization.mascotEnabled ? "Mascote ativo" : "Mascote discreto"}{" "}
            · toque para ajustar
          </Text>
        </View>
        <View
          style={{
            backgroundColor: theme.primary,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 9,
          }}
        >
          <Text style={{ color: theme.onPrimary, fontSize: 12, fontWeight: "900" }}>
            {inline ? "Mais opções" : "Personalizar"}
          </Text>
        </View>
      </Pressable>
      <Modal
        visible={visible}
        transparent
        animationType="none"
        onRequestClose={close}
        {...edgeModalProps}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "rgba(11,28,34,0.58)",
          }}
        >
          <Animated.View
            style={{
              width: "100%",
              maxHeight: "92%",
              flexShrink: 1,
              overflow: "hidden",
              backgroundColor: theme.card,
              borderTopLeftRadius: 30,
              borderTopRightRadius: 30,
              paddingHorizontal: modalHorizontalPadding,
              paddingTop: 11,
              paddingBottom: bottomSafeInset(insets.bottom, Platform.OS),
              transform: [
                {
                  translateY: modalProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [520, 0],
                  }),
                },
              ],
            }}
          >
            <View style={{ alignItems: "center", paddingBottom: 9 }}>
              <View
                style={{
                  width: 48,
                  height: 5,
                  borderRadius: 4,
                  backgroundColor: theme.line,
                }}
              />
            </View>
            <View
              style={{
                width: "100%",
                minWidth: 0,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 4,
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{
                    color: theme.primary,
                    fontSize: 10,
                    fontWeight: "900",
                    letterSpacing: 1.2,
                  }}
                >
                  ESTÚDIO DO PEDIU
                </Text>
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: 23,
                    fontWeight: "900",
                    marginTop: 2,
                  }}
                >
                  Do seu jeito.
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Fechar"
                onPress={close}
                style={{ width: 48, height: 48, margin: -5, alignItems: "center", justifyContent: "center" }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 14,
                    backgroundColor: theme.canvas,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <MaterialIcons name="close" size={20} color={theme.ink} />
                </View>
              </Pressable>
            </View>
            <ScrollView
              style={{ width: "100%", minWidth: 0, flexShrink: 1 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                width: "100%",
                alignItems: "stretch",
                gap: 15,
                paddingTop: 10,
                paddingBottom: 8,
              }}
            >
              <View
                style={{
                  width: "100%",
                  minWidth: 0,
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: theme.deep,
                  borderRadius: 21,
                  padding: 13,
                  gap: 10,
                  minHeight: 136,
                  overflow: "visible",
                }}
              >
                <PediuMascot
                  theme={theme}
                  styleId={customization.mascotStyle}
                  reaction={customization.mascotEnabled ? "happy" : "idle"}
                  motionEnabled={customization.motionEnabled}
                  speechText={
                    customization.mascotEnabled
                      ? "Obaaa! Escolha sua vibe."
                      : "Fico quietinho por aqui."
                  }
                />
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text
                    style={{
                      color: theme.highlight,
                      fontSize: 10,
                      fontWeight: "900",
                      letterSpacing: 1,
                    }}
                  >
                    PREVIEW VIVO
                  </Text>
                  <Text
                    numberOfLines={3}
                    style={{
                      color: theme.onDeep,
                      fontSize: 16,
                      lineHeight: 20,
                      fontWeight: "900",
                      flexShrink: 1,
                    }}
                  >
                    {customization.mascotEnabled
                      ? "Seu Pediu está pronto para acompanhar você."
                      : "O Pediu fica mais discreto, mas continua funcionando."}
                  </Text>
                  {/* Solid onDeep: the faded colour fell to 2.11:1 on the light palettes (R2-18). */}
                  <Text style={{ color: theme.onDeep, fontSize: 12, lineHeight: 17, fontWeight: "600" }}>
                    {customization.mascotEnabled
                      ? "Ele reage quando você escolhe seus itens."
                      : "Você pode reativar o mascote quando quiser."}
                  </Text>
                </View>
              </View>
              {colorChoices}
              <View style={{ width: "100%", gap: 9 }}>
                <Text style={[s.sectionTitle, { color: theme.ink }]}>Personalidade do mascote</Text>
                <View
                  style={{
                    width: "100%",
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  {(["classic", "ocean", "sunset"] as AppMascotStyle[]).map(
                    (id) => (
                      <MascotStyleOption
                        key={id}
                        id={id}
                        theme={theme}
                        motionEnabled={customization.motionEnabled}
                        selected={customization.mascotStyle === id}
                        onPress={() => updateCustomization({ mascotStyle: id })}
                      />
                    ),
                  )}
                </View>
              </View>
              <View
                style={{
                  width: "100%",
                  borderTopWidth: 1,
                  borderTopColor: theme.line,
                  paddingTop: 5,
                }}
              >
                <PreferenceToggle
                  icon="auto-awesome"
                  title="Mascote do Pediu"
                  subtitle="Uma carinha que acompanha suas escolhas."
                  value={customization.mascotEnabled}
                  theme={theme}
                  onChange={(value) =>
                    updateCustomization({ mascotEnabled: value })
                  }
                />
                <PreferenceToggle
                  icon="animation"
                  title="Movimento suave"
                  subtitle="Flutuação e reações animadas, sem exagero."
                  value={customization.motionEnabled}
                  theme={theme}
                  onChange={(value) =>
                    updateCustomization({ motionEnabled: value })
                  }
                />
                <PreferenceToggle
                  icon="lightbulb"
                  title="Dicas contextuais"
                  subtitle="Pequenos lembretes para aproveitar melhor o app."
                  value={customization.showHints}
                  theme={theme}
                  onChange={(value) =>
                    updateCustomization({ showHints: value })
                  }
                />
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  resetCustomization();
                  setRestored(true);
                }}
                style={{
                  width: "100%",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  minHeight: 48,
                  paddingVertical: 10,
                }}
              >
                <MaterialIcons
                  name="restart-alt"
                  size={17}
                  color={theme.primary}
                />
                <Text
                  style={{
                    color: theme.primary,
                    fontSize: 12,
                    fontWeight: "900",
                  }}
                >
                  Restaurar personalização do Pediu
                </Text>
              </Pressable>
              {restored ? (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ color: theme.muted, fontSize: 12, textAlign: "center" }}
                >
                  Pronto: mascote e opções voltaram ao padrão, e o claro/escuro segue o celular.
                </Text>
              ) : null}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = themedStyleSheet(() => ({
  root: {
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    gap: 11,
  },
}));

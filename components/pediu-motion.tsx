import { useEffect, type PropsWithChildren, type ReactNode, type Ref } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  type View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { accessibleStateProps, type AccessibleStateInput } from "@/lib/accessible-state";

export type PediuMotionVariant = "fadeUp" | "scaleIn" | "slideUp";

type MotionProps = PropsWithChildren<{
  delay?: number;
  duration?: number;
  enabled?: boolean;
  variant?: PediuMotionVariant;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * Entrada curta inspirada no fade-up/stagger do Pediu3, mas executada no
 * thread nativo e desativável pelas preferências de movimento do Pediu.
 */
export function PediuReveal({
  children,
  delay = 0,
  duration = 420,
  enabled = true,
  variant = "fadeUp",
  style,
}: MotionProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion || !enabled ? 1 : 0);

  useEffect(() => {
    progress.value =
      reducedMotion || !enabled
        ? 1
        : withDelay(
            delay,
            withTiming(1, {
              duration,
              easing: Easing.out(Easing.cubic),
            }),
          );
  }, [delay, duration, enabled, progress, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY =
      variant === "scaleIn" ? 0 : variant === "slideUp" ? 16 : 12;
    return {
      opacity: progress.value,
      transform: [
        { translateY: (1 - progress.value) * translateY },
        { scale: variant === "scaleIn" ? 0.96 + progress.value * 0.04 : 1 },
      ],
    };
  });

  return (
    <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
  );
}

type PressableMotionProps = Omit<PressableProps, "style"> & {
  children: ReactNode;
  disabled?: boolean;
  pressedScale?: number;
  style?: StyleProp<ViewStyle>;
  /** Outer view, e.g. for a guided-tour highlight. */
  ref?: Ref<View>;
};

/** Press state único para botões, cards, chips e linhas operacionais. */
export function PediuPressable({
  children,
  disabled,
  onPressIn,
  onPressOut,
  pressedScale = 0.975,
  style,
  ref,
  ...props
}: PressableMotionProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const flat = StyleSheet.flatten(style);
  const hasFlex = flat?.flex != null || flat?.flexGrow != null;
  return (
    <Animated.View
      ref={ref}
      style={[
        animatedStyle,
        hasFlex
          ? {
              flexGrow: flat?.flexGrow ?? (typeof flat?.flex === "number" ? flat.flex : undefined),
              flexShrink: flat?.flexShrink ?? 1,
              // An explicit basis (equal tabs in a bar) must reach the wrapper too (QA R3-69).
              flexBasis: flat?.flexBasis,
              alignSelf: "stretch",
              minWidth: 0,
            }
          : null,
      ]}
    >
      <AnimatedPressable
        {...defaultButtonRole(props)}
        {...props}
        {...accessibleState(props)}
        disabled={disabled}
        onPressIn={(event) => {
          if (!reducedMotion && !disabled) {
            scale.value = withTiming(pressedScale, { duration: 90 });
          }
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          if (!reducedMotion) scale.value = withTiming(1, { duration: 180 });
          onPressOut?.(event);
        }}
        style={[
          style,
          disabled ? { elevation: 0, shadowOpacity: 0 } : null,
        ]}
      >
        {children}
      </AnimatedPressable>
    </Animated.View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A tappable control with no role is announced by TalkBack/VoiceOver as plain
 * text (and on the web as a bare focusable div). Default it to "button"; a
 * caller's own role (switch, radio, tab, link...) always wins.
 */
export function defaultButtonRole(props: Pick<PressableProps, "accessibilityRole" | "role" | "onPress" | "onLongPress">) {
  if (props.accessibilityRole || props.role || !(props.onPress || props.onLongPress)) return null;
  return { accessibilityRole: "button" as const };
}

/**
 * A chosen option announced as selected/checked, also on the web, where
 * react-native-web ignores accessibilityState (see lib/accessible-state.ts).
 */
export function accessibleState(props: Pick<PressableProps, "accessibilityRole" | "role" | "accessibilityState" | "aria-checked" | "aria-selected" | "aria-disabled" | "aria-expanded" | "aria-busy">) {
  return accessibleStateProps(props as AccessibleStateInput, Platform.OS);
}

/** Movimento ambiente discreto para radar, badges e elementos decorativos. */
export function PediuFloating({
  children,
  enabled = true,
  distance = 6,
  duration = 1800,
  style,
}: PropsWithChildren<{
  enabled?: boolean;
  distance?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}>) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || !enabled) {
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(
      withSequence(
        withTiming(-distance, {
          duration,
          easing: Easing.inOut(Easing.quad),
        }),
        withTiming(0, {
          duration,
          easing: Easing.inOut(Easing.quad),
        }),
      ),
      -1,
      false,
    );
  }, [distance, duration, enabled, progress, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: progress.value }],
  }));
  return (
    <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
  );
}

/** Pulso controlado para contadores, badges e pontos de disponibilidade. */
export function PediuPulse({
  children,
  enabled = true,
  style,
}: PropsWithChildren<{
  enabled?: boolean;
  style?: StyleProp<ViewStyle>;
}>) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion || !enabled) {
      progress.value = 1;
      return;
    }
    progress.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 850, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 850, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [enabled, progress, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: progress.value }],
  }));
  return (
    <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
  );
}

/**
 * Pops an element in with a small overshoot (illustrations, tooltips).
 * Remount it to play again; reduced motion shows it at once.
 */
export function Pop({
  delay = 0,
  from = 0.6,
  style,
  children,
}: {
  delay?: number;
  from?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    progress.value = withDelay(delay, withTiming(1, { duration: 420, easing: Easing.out(Easing.back(1.6)) }));
  }, [delay, progress, reduced]);
  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 1.6),
    transform: [{ scale: from + (1 - from) * progress.value }, { translateY: (1 - progress.value) * 10 }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

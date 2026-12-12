import type { ComponentProps } from "react";
import { Pressable as NativePressable } from "react-native";
import { accessibleState, defaultButtonRole } from "@/components/pediu-motion";

/**
 * React Native's Pressable, announced as a button when it is tappable and the
 * caller gave it no role. Screens import this instead of the bare Pressable so
 * TalkBack/VoiceOver say "button" on cards, chips and icon buttons, and a
 * chosen option is announced as selected or checked (on the web too).
 */
export function Pressable(props: ComponentProps<typeof NativePressable>) {
  return <NativePressable {...defaultButtonRole(props)} {...props} {...accessibleState(props)} />;
}

import { MaterialIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, Modal, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { edgeModalProps } from "@/components/edge-modal";
import { Pressable } from "@/components/pressable";
import { PEDIU, themedStyleSheet } from "@/components/pediu-page";
import { useDismissOnBack } from "@/hooks/use-dismiss-on-back";

export type DocumentPhoto = { label: string; uri: string };

/** Lets back (Android button, browser back, Escape) close only the viewer. */
function CloseOnBack({ onClose }: { onClose: () => void }) {
  useDismissOnBack(onClose);
  return null;
}

/**
 * The photos a courier sent (CNH, vehicle, selfie), each with its name. A tap
 * opens it full screen so the team can read the CNH before approving.
 */
export function DocumentPhotos({ owner, photos }: { owner: string; photos: DocumentPhoto[] }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<number | null>(null);
  const current = open === null ? null : photos[open] ?? null;
  const close = () => setOpen(null);
  if (!photos.length) return null;
  return (
    <>
      <View style={styles.row}>
        {photos.map((photo, index) => (
          <Pressable
            key={`${photo.label}-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`${photo.label} de ${owner}`}
            accessibilityHint="Abre a foto em tamanho grande"
            onPress={() => setOpen(index)}
            style={styles.thumb}
          >
            <Image source={{ uri: photo.uri }} style={styles.thumbImage} accessibilityIgnoresInvertColors />
            <Text style={styles.caption} numberOfLines={1}>
              {photo.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Modal visible={Boolean(current)} transparent animationType="fade" onRequestClose={close} {...edgeModalProps}>
        {current ? <CloseOnBack onClose={close} /> : null}
        {current ? (
          <View style={[styles.viewer, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
            <View style={styles.viewerHeader}>
              <Text style={styles.viewerTitle} accessibilityRole="header">
                {`${current.label} · ${owner}`}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar foto" onPress={close} style={styles.close}>
                <MaterialIcons name="close" size={24} color="#FFFFFF" />
              </Pressable>
            </View>
            <Image
              source={{ uri: current.uri }}
              style={styles.viewerImage}
              resizeMode="contain"
              accessibilityLabel={`${current.label} de ${owner}`}
            />
            {photos.length > 1 ? (
              <View style={styles.viewerTabs}>
                {photos.map((photo, index) => (
                  <Pressable
                    key={`${photo.label}-tab-${index}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: index === open }}
                    onPress={() => setOpen(index)}
                    style={[styles.tab, index === open && styles.tabOn]}
                  >
                    <Text style={[styles.tabText, index === open && styles.tabTextOn]}>{photo.label}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = themedStyleSheet(() => ({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  thumb: { width: 104, gap: 4, alignItems: "center" },
  thumbImage: { width: 104, height: 104, borderRadius: 12, backgroundColor: PEDIU.canvas },
  caption: { color: PEDIU.ink, fontSize: 12, fontWeight: "800" },
  viewer: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", paddingHorizontal: 12, gap: 12 },
  viewerHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  viewerTitle: { flex: 1, color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  close: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  viewerImage: { flex: 1, width: "100%" },
  viewerTabs: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  tab: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  tabOn: { backgroundColor: "#FFFFFF", borderColor: "#FFFFFF" },
  tabText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  tabTextOn: { color: "#111111" },
}));

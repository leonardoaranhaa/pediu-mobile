import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Modal, Platform, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pressable } from "@/components/pressable";
import { edgeModalProps } from "@/components/edge-modal";
import { useAppPreferences } from "@/lib/app-preferences";
import { CONTENT_MAX_WIDTH, isWideWindow } from "@/lib/content-width";
import { bottomSafeInset } from "@/lib/screen-space";
import { trpc } from "@/lib/trpc";

export type PickerAddress = {
  id: number;
  label: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
  state: string;
  isDefault: number | boolean;
};

/**
 * "Entregar em" on the web (QA R2-32, R1-38): the browser has no GPS for the
 * app, so the header opens this instead of a dead-end notice. It lists the
 * saved addresses (the one picked becomes the default) and leads to the
 * typed address form, which starts with the CEP.
 */
export function AddressPickerSheet({
  visible,
  onClose,
  addresses,
  signedIn,
}: {
  visible: boolean;
  onClose: () => void;
  addresses: readonly PickerAddress[];
  signedIn: boolean;
}) {
  const { theme } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const dialog = isWideWindow(useWindowDimensions());
  const utils = trpc.useUtils();
  const setDefault = trpc.pediu.addresses.setDefault.useMutation({
    onSuccess: () => void utils.pediu.addresses.list.invalidate(),
  });

  const choose = (address: PickerAddress) => {
    if (!address.isDefault) setDefault.mutate({ addressId: address.id });
    onClose();
  };
  const typeAddress = () => {
    onClose();
    router.push("/account/addresses");
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} {...edgeModalProps}>
      <View
        style={{
          flex: 1,
          backgroundColor: dialog ? "rgba(18, 38, 44, 0.55)" : "rgba(18, 38, 44, 0.36)",
          justifyContent: dialog ? "center" : "flex-end",
          alignItems: "center",
          padding: dialog ? 24 : 0,
        }}
      >
        {/* Tapping outside the sheet closes it. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar escolha de endereço"
          onPress={onClose}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
        <View
          accessibilityViewIsModal
          style={{
            width: "100%",
            maxWidth: dialog ? CONTENT_MAX_WIDTH : undefined,
            maxHeight: dialog ? "88%" : "92%",
            backgroundColor: theme.card,
            borderRadius: dialog ? 32 : 0,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            padding: 22,
            paddingBottom: 22 + (dialog ? 0 : bottomSafeInset(insets.bottom, Platform.OS)),
            gap: 14,
          }}
        >
          <Text accessibilityRole="header" style={{ color: theme.text, fontSize: 22, fontWeight: "900" }}>
            Onde entregar?
          </Text>
          {/* Neutral, not a success mark: GPS is simply not available here. */}
          <View
            style={{
              flexDirection: "row",
              gap: 10,
              alignItems: "flex-start",
              backgroundColor: theme.canvas,
              borderColor: theme.line,
              borderWidth: 1,
              borderRadius: 14,
              padding: 12,
            }}
          >
            <MaterialIcons name="info-outline" size={20} color={theme.muted} />
            <Text style={{ flex: 1, color: theme.text, fontSize: 14, lineHeight: 20 }}>
              Pelo navegador não usamos o GPS. Escolha um endereço salvo ou digite um novo, começando pelo CEP.
            </Text>
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>
            {signedIn && addresses.length ? (
              addresses.map((address) => {
                const selected = Boolean(address.isDefault);
                return (
                  <Pressable
                    key={address.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, checked: selected }}
                    accessibilityLabel={`${address.label}: ${address.street}, ${address.number}, ${address.neighborhood}, ${address.city}`}
                    onPress={() => choose(address)}
                    style={{
                      minHeight: 56,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      borderWidth: 1,
                      borderColor: selected ? theme.primary : theme.line,
                      backgroundColor: selected ? theme.primarySoft : theme.card,
                      borderRadius: 16,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                    }}
                  >
                    <MaterialIcons
                      name={selected ? "radio-button-checked" : "radio-button-unchecked"}
                      size={22}
                      color={selected ? theme.primary : theme.muted}
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: theme.text, fontWeight: "900", fontSize: 15 }}>{address.label}</Text>
                      <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
                        {`${address.street}, ${address.number}${address.complement ? ` · ${address.complement}` : ""}`}
                      </Text>
                      <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 18 }}>
                        {`${address.neighborhood} · ${address.city}/${address.state}`}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            ) : (
              <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20 }}>
                {signedIn
                  ? "Você ainda não salvou um endereço."
                  : "Entre na sua conta para salvar o endereço e usá-lo nos pedidos."}
              </Text>
            )}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            onPress={typeAddress}
            style={{
              minHeight: 52,
              borderRadius: 18,
              backgroundColor: theme.primary,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              paddingHorizontal: 18,
            }}
          >
            <MaterialIcons name="edit-location-alt" size={20} color={theme.onPrimary} />
            <Text style={{ color: theme.onPrimary, fontWeight: "900", fontSize: 15 }}>
              {signedIn ? "Digitar um endereço" : "Entrar e digitar o endereço"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: theme.primary, fontWeight: "800", fontSize: 14 }}>Fechar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

import { MaterialIcons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { PrimaryButton } from "@/components/pediu-page";
import { useStoreSignupDraft } from "@/hooks/use-store-signup-draft";
import { useAppPreferences } from "@/lib/app-preferences";
import {
  STORE_SIGNUP_STEPS,
  storeSignupDraftHasProgress,
  storeSignupPhotoNotice,
  storeSignupResumeStep,
  storeSignupStepNumber,
  storeSignupStoppedAt,
} from "@/lib/store-signup-draft";

/**
 * Shown to a merchant account that has no store yet (for example after
 * closing the app in the middle of the sign-up). Leads back to the form,
 * which reopens on the saved step.
 */
export function StoreSignupResumeCard({
  userId,
  onContinue,
}: {
  userId?: number | null;
  onContinue: () => void;
}) {
  const { theme } = useAppPreferences();
  const draft = useStoreSignupDraft(userId);
  const saved = draft && storeSignupDraftHasProgress(draft) ? draft : null;
  const resumeStep = saved ? storeSignupResumeStep(saved) : null;
  const photoNotice = saved ? storeSignupPhotoNotice(saved) : null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        gap: 10,
        borderRadius: 24,
        borderWidth: 1.5,
        borderColor: theme.primary,
        backgroundColor: theme.card,
        padding: 18,
        marginBottom: 16,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <MaterialIcons name="storefront" size={22} color={theme.primary} />
        <Text style={{ color: theme.primary, fontWeight: "900", fontSize: 12, letterSpacing: 1 }}>
          SUA LOJA AINDA NÃO ESTÁ NO AR
        </Text>
      </View>
      <Text style={{ color: theme.ink, fontSize: 22, fontWeight: "900" }}>
        Continue o cadastro da sua loja
      </Text>
      <Text style={{ color: theme.ink, fontSize: 15, lineHeight: 21 }}>
        {resumeStep
          ? `${storeSignupStoppedAt(resumeStep)} O que você já digitou ficou guardado neste celular.`
          : `Sua conta de lojista está pronta, mas a loja ainda não foi cadastrada. São ${STORE_SIGNUP_STEPS.length} passos rápidos.`}
      </Text>
      <Text style={{ color: theme.muted, fontSize: 14 }}>
        Sem o cadastro, a loja não aparece para os clientes nem recebe pedidos.
      </Text>
      {photoNotice ? (
        <Text style={{ color: theme.primary, fontWeight: "700" }}>{photoNotice}</Text>
      ) : null}
      <PrimaryButton
        title={
          resumeStep
            ? `Continuar do passo ${storeSignupStepNumber(resumeStep)}`
            : "Cadastrar minha loja"
        }
        onPress={onContinue}
      />
    </View>
  );
}

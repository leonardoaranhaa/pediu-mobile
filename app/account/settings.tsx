import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { Card, Page, Row, s } from "@/components/pediu-page";
import { ThemePicker } from "@/components/theme-picker";
import { useAuth } from "@/hooks/use-auth";
import { accountPreferenceSectionsFor } from "@/lib/account-preferences";
import { useAppPreferences } from "@/lib/app-preferences";

export default function SettingsPage() {
  const { theme, customization } = useAppPreferences();
  const { user } = useAuth();
  // A visitor only gets the colors: the other links need an account.
  const sections = user ? accountPreferenceSectionsFor(user) : [];

  return (
    // Opened from Perfil > "Aparência": same name, with the colors on the page (QA R2-60).
    <Page title="Aparência" eyebrow="PREFERÊNCIAS">
      <View
        style={{
          backgroundColor: theme.deep,
          borderRadius: 26,
          padding: 19,
          gap: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <MaterialIcons
            name="auto-awesome"
            size={18}
            color={theme.highlight}
          />
          <Text
            style={{
              color: theme.highlight,
              fontSize: 10,
              fontWeight: "900",
              letterSpacing: 1.1,
            }}
          >
            O PEDIU É SEU
          </Text>
        </View>
        <Text
          style={{
            color: theme.onDeep,
            fontSize: 22,
            lineHeight: 27,
            fontWeight: "900",
            letterSpacing: -0.5,
          }}
        >
          O app de delivery de sempre, só que do seu jeito.
        </Text>
        <Text style={{ color: theme.onDeep, opacity: 0.85, fontSize: 12, lineHeight: 18 }}>
          Escolha uma identidade, ajuste seus avisos e deixe o Pediu entender
          melhor o seu momento.
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            marginTop: 4,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: theme.highlight,
            }}
          />
          <Text style={{ color: theme.onDeep, fontSize: 11, fontWeight: "800" }}>
            {theme.label} · {customization.mascotEnabled ? "mascote na tela" : "visual mais limpo"}
          </Text>
        </View>
      </View>

      <Card>
        <ThemePicker
          inline
          title="Cores e modo escuro"
          description="Escolha a paleta e o claro ou escuro. Em Mais opções: mascote e movimento."
        />
      </Card>

      <Card>
        {/* Theme color like the other section labels: the fixed one faded in light mode (QA R3-42). */}
        <Text style={[s.label, { color: theme.muted }]}>IDENTIDADE DO APLICATIVO</Text>
        <Row
          icon="language"
          title="Idioma"
          subtitle="Português (Brasil)"
          right={
            <Text style={[s.muted, { color: theme.primary, fontWeight: "900" }]}>
              PT-BR
            </Text>
          }
        />
      </Card>

      {sections.map((section) => (
        <Card key={section.key}>
          <Text style={[s.label, { color: theme.muted }]}>{section.label}</Text>
          {section.links.map((link) => (
            <Row
              key={link.key}
              icon={link.icon}
              title={link.title}
              subtitle={link.subtitle}
              onPress={() => router.push(link.path as never)}
            />
          ))}
        </Card>
      ))}

      <Text style={s.muted}>
        Com conta, a paleta de cores fica salva nela e vale em outro celular. O mascote e as demais escolhas ficam salvos neste celular.
      </Text>
    </Page>
  );
}

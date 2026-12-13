import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { Text, View } from "react-native";
import { useLargeText } from "@/lib/large-text";
import { Card, Page, s } from "@/components/pediu-page";
import { PediuPressable } from "@/components/pediu-motion";
import { useAppPreferences } from "@/lib/app-preferences";
import {
  LEGAL_CONSENT_LABEL,
  LEGAL_DOCUMENTS,
  LEGAL_ROUTES,
  legalVersionLine,
  type LegalPage,
  type LegalParagraph,
} from "@/shared/legal";

type LegalRoute = (typeof LEGAL_ROUTES)[keyof typeof LEGAL_ROUTES];

export function openLegalPage(route: LegalRoute) {
  router.push(route as never);
}

// The legal pages are also public web addresses, so a visitor may land on one
// with nothing behind it to go back to.
function leaveLegalPage() {
  if (router.canGoBack()) router.back();
  else router.replace("/(tabs)" as never);
}

function Paragraph({ value }: { value: LegalParagraph }) {
  const { theme } = useAppPreferences();
  if (typeof value === "string") {
    return (
      <Text selectable style={[s.body, { color: theme.text }]}>
        {value}
      </Text>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      {value.map((item) => (
        <View key={item} style={{ flexDirection: "row", gap: 8 }}>
          <Text style={[s.body, { color: theme.primary, fontWeight: "900" }]}>•</Text>
          <Text selectable style={[s.body, { color: theme.text, flex: 1 }]}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Reading screen for a legal text: version and date first, then each section. */
export function LegalPageView({
  page,
  versionLine,
  numbered = true,
  children,
}: {
  page: LegalPage;
  versionLine?: string;
  numbered?: boolean;
  children?: ReactNode;
}) {
  const { theme } = useAppPreferences();
  return (
    <Page title={page.title} eyebrow="PEDIU" onBack={leaveLegalPage}>
      <Card>
        {versionLine ? (
          <Text style={[s.muted, { color: theme.muted, fontSize: 12, fontWeight: "700" }]}>
            {versionLine}
          </Text>
        ) : null}
        <Text selectable style={[s.body, { color: theme.text, fontWeight: "700" }]}>
          {page.summary}
        </Text>
      </Card>
      {page.sections.map((section, index) => (
        <Card key={section.title}>
          <Text accessibilityRole="header" style={[s.sectionTitle, { color: theme.ink }]}>
            {numbered ? `${index + 1}. ${section.title}` : section.title}
          </Text>
          {section.paragraphs.map((paragraph, position) => (
            <Paragraph key={`${section.title}-${position}`} value={paragraph} />
          ))}
        </Card>
      ))}
      {children}
    </Page>
  );
}

/** A tappable row that opens one of the legal pages. */
export function LegalLinkRow({
  icon,
  title,
  subtitle,
  route,
  right,
  status,
  accessibilityLabel,
}: {
  icon: ComponentProps<typeof MaterialIcons>["name"];
  title: string;
  subtitle?: string;
  route: LegalRoute;
  right?: ReactNode;
  /** A short state ("Aceito", "Pendente") under the title, where it never squeezes it. */
  status?: ReactNode;
  accessibilityLabel?: string;
}) {
  const { theme } = useAppPreferences();
  // Large text: the decorative icon gives its room to the text, so the date does not
  // break in the middle ("30/11/202" + "6") (QA R3-70).
  const largeText = useLargeText();
  return (
    <PediuPressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}. ${subtitle}` : title)}
      onPress={() => openLegalPage(route)}
      style={[s.row, { backgroundColor: theme.card, borderColor: theme.line, minHeight: 56 }]}
    >
      {largeText ? null : (
        <View style={[s.icon, { backgroundColor: theme.primarySoft }]}>
          <MaterialIcons name={icon} size={20} color={theme.ink} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[s.rowTitle, { color: theme.ink }]}>{title}</Text>
        {status}
        {subtitle ? <Text style={[s.muted, { color: theme.muted }]}>{subtitle}</Text> : null}
      </View>
      {right ?? <MaterialIcons name="chevron-right" size={21} color={theme.muted} />}
    </PediuPressable>
  );
}

/** Short underlined link, used next to the consent checkbox. */
export function LegalTextLink({ label, route }: { label: string; route: LegalRoute }) {
  const { theme } = useAppPreferences();
  return (
    <PediuPressable
      accessibilityRole="link"
      onPress={() => openLegalPage(route)}
      style={{ minHeight: 48, justifyContent: "center", alignSelf: "flex-start", maxWidth: "100%" }}
    >
      <Text style={[s.body, { color: theme.ink, fontWeight: "800", textDecorationLine: "underline", flexShrink: 1 }]}>
        {label}
      </Text>
    </PediuPressable>
  );
}

/** Links to the other legal pages, shown at the end of each one. */
export function LegalSeeAlso({ current }: { current: keyof typeof LEGAL_ROUTES }) {
  const { theme } = useAppPreferences();
  return (
    <Card>
      <Text style={[s.sectionTitle, { color: theme.ink }]}>Veja também</Text>
      {current !== "terms" ? (
        <LegalLinkRow
          icon="description"
          title={LEGAL_DOCUMENTS.terms.title}
          subtitle={legalVersionLine(LEGAL_DOCUMENTS.terms)}
          route={LEGAL_ROUTES.terms}
        />
      ) : null}
      {current !== "privacy" ? (
        <LegalLinkRow
          icon="privacy-tip"
          title={LEGAL_DOCUMENTS.privacy.title}
          subtitle={legalVersionLine(LEGAL_DOCUMENTS.privacy)}
          route={LEGAL_ROUTES.privacy}
        />
      ) : null}
      {current !== "deleteAccount" ? (
        <LegalLinkRow
          icon="person-remove"
          title="Como excluir sua conta"
          subtitle="Pelo app ou por e-mail"
          route={LEGAL_ROUTES.deleteAccount}
        />
      ) : null}
    </Card>
  );
}

/** Required sign-up consent: one checkbox for both texts, with a link to each. */
export function LegalConsentCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { theme } = useAppPreferences();
  return (
    <View style={{ gap: 2 }}>
      <PediuPressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        aria-checked={checked}
        accessibilityLabel={LEGAL_CONSENT_LABEL}
        onPress={() => onChange(!checked)}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 }}
      >
        <MaterialIcons
          name={checked ? "check-box" : "check-box-outline-blank"}
          size={26}
          color={checked ? theme.primary : theme.muted}
        />
        <Text style={[s.body, { color: theme.text, fontWeight: "700", flex: 1 }]}>
          {LEGAL_CONSENT_LABEL}
        </Text>
      </PediuPressable>
      {/* One link per line: with large text the second link no longer runs past the card (R2-75). */}
      <View style={{ paddingLeft: 36 }}>
        <LegalTextLink label="Ler os Termos de uso" route={LEGAL_ROUTES.terms} />
        <LegalTextLink label="Ler a Política de privacidade" route={LEGAL_ROUTES.privacy} />
      </View>
    </View>
  );
}

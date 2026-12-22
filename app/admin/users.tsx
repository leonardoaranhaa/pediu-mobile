import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AdminGate, AdminListState } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Field, Page, PEDIU, PrimaryButton, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { confirmAction } from "@/lib/confirm";
import { trpc } from "@/lib/trpc";

const roleLabel: Record<string, string> = {
  user: "Cliente",
  merchant: "Lojista",
  courier: "Motoboy",
  admin: "Equipe Pediu",
};

export default function AdminUsersPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  // Waits for a pause in typing so each letter does not hit the server.
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);
  const query = trpc.admin.users.useQuery(
    { limit: 50, offset: 0, search: term || undefined },
    { enabled: allowed },
  );
  const [email, setEmail] = useState("");
  const utils = trpc.useUtils();
  const reset = trpc.admin.issuePasswordReset.useMutation({
    onSuccess: () => void utils.admin.audit.invalidate(),
  });
  // A code gives access to someone else's account: say for whom, and ask to
  // check who is asking before making it (QA R3-18).
  const issueCode = async () => {
    const account = email.trim();
    const confirmed = await confirmAction({
      title: `Gerar código para ${account}?`,
      message:
        "Quem tiver o código entra nesta conta. Confira antes que o pedido veio do dono: responda só para o e-mail cadastrado desta conta, nunca para outro e-mail, telefone ou rede social. O código fica registrado na Auditoria com o seu nome.",
      confirmText: "Gerar código",
      cancelText: "Voltar",
    });
    if (confirmed) reset.mutate({ email: account });
  };
  const changeEmail = (value: string) => {
    setEmail(value);
    // A code on screen always matches the e-mail typed above it.
    if (reset.data || reset.error) reset.reset();
  };

  return (
    <AdminGate title="Usuários" loading={loading} allowed={allowed}>
      <Page title="Usuários" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Contas da plataforma</Text>
          <Text style={s.muted}>Toque numa conta para ver o perfil. Não dá para entrar na conta de outra pessoa por aqui.</Text>
          <Field
            label="BUSCAR POR NOME, E-MAIL OU NÚMERO"
            value={search}
            onChangeText={setSearch}
            placeholder="Ex.: maria ou #12"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Card>
        <Card>
          <Text style={s.sectionTitle}>Código de nova senha</Text>
          <Text style={s.muted}>
            O código aparece só aqui e vale 30 minutos. Antes de gerar, confira que quem pediu é o dono da conta e mande o código só para o e-mail cadastrado nela. Cada código fica na Auditoria.
          </Text>
          <Field label="E-mail da conta" value={email} onChangeText={changeEmail} autoCapitalize="none" keyboardType="email-address" />
          {reset.data ? (
            <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
              <Text style={s.label}>
                {`CÓDIGO PARA ${reset.data.email.toUpperCase()} · VALE ATÉ ${new Date(reset.data.expiresAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`}
              </Text>
              <Text selectable style={{ color: PEDIU.ink, fontSize: 28, fontWeight: "900", letterSpacing: 4 }}>{reset.data.code}</Text>
              <Text style={s.muted}>Mande só para {reset.data.email}. Gerar outro código anula este.</Text>
            </View>
          ) : null}
          {reset.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{reset.error.message}</Text> : null}
          <PrimaryButton
            title={reset.isPending ? "Gerando..." : "Gerar código"}
            disabled={reset.isPending || !email.includes("@")}
            onPress={() => void issueCode()}
          />
        </Card>
        <AdminListState
          query={query}
          what="as contas"
          empty={
            term ? (
              <EmptyState icon="search-off" title="Nenhuma conta encontrada" body={`Nada com "${term}". Confira o nome ou o e-mail.`} />
            ) : (
              <EmptyState icon="people-outline" title="Nenhum usuário ainda" body="Quando houver cadastros, eles aparecem aqui." />
            )
          }
        />
        {query.data?.map((entry) => (
          <Row
            key={entry.id}
            icon="person-outline"
            title={entry.name?.trim() || entry.email || `Conta #${entry.id}`}
            subtitle={`${roleLabel[entry.role] ?? entry.role} · ${entry.email ?? "sem e-mail"} · #${entry.id}`}
            onPress={() => router.push({ pathname: "/admin/user/[id]", params: { id: String(entry.id) } })}
            right={<MaterialIcons name="chevron-right" size={22} color={PEDIU.muted} />}
          />
        ))}
      </Page>
    </AdminGate>
  );
}

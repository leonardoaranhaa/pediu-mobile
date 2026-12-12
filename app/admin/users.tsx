import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { AdminGate } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/pediu/empty-state";
import { Card, Field, Page, PEDIU, PrimaryButton, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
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
  const reset = trpc.admin.issuePasswordReset.useMutation();

  return (
    <AdminGate title="Usuários" loading={loading} allowed={allowed}>
      <Page title="Usuários" eyebrow="PAINEL DO PEDIU">
        <Card>
          <Text style={s.sectionTitle}>Contas da plataforma</Text>
          <Text style={s.muted}>Lista de contas. Não dá para entrar na conta de outra pessoa por aqui.</Text>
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
          <Text style={s.muted}>O Pediu não envia e-mail. O código aparece só aqui, vale 30 minutos e deve ser passado para a pessoa.</Text>
          <Field label="E-mail da conta" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          {reset.data ? (
            <Text style={{ color: PEDIU.ink, fontSize: 28, fontWeight: "900", letterSpacing: 4 }}>{reset.data.code}</Text>
          ) : null}
          {reset.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>{reset.error.message}</Text> : null}
          <PrimaryButton
            title={reset.isPending ? "Gerando..." : "Gerar código"}
            disabled={reset.isPending || !email.includes("@")}
            onPress={() => reset.mutate({ email: email.trim() })}
          />
        </Card>
        {query.isLoading ? <ActivityIndicator color={PEDIU.coral} /> : null}
        {query.error ? <Text style={{ color: PEDIU.danger, fontWeight: "700" }}>Não foi possível carregar as contas.</Text> : null}
        {!query.isLoading && !query.error && !(query.data?.length ?? 0) ? (
          term ? (
            <EmptyState icon="search-off" title="Nenhuma conta encontrada" body={`Nada com "${term}". Confira o nome ou o e-mail.`} />
          ) : (
            <EmptyState icon="people-outline" title="Nenhum usuário ainda" body="Quando houver cadastros, eles aparecem aqui." />
          )
        ) : null}
        {query.data?.map((entry) => (
          <Row
            key={entry.id}
            icon="person-outline"
            title={entry.name?.trim() || entry.email || `Conta #${entry.id}`}
            subtitle={`${roleLabel[entry.role] ?? entry.role} · ${entry.email ?? "sem e-mail"} · #${entry.id}`}
            right={<View />}
          />
        ))}
      </Page>
    </AdminGate>
  );
}

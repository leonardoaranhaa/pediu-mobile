import { MaterialIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Pressable } from "@/components/pressable";
import { AdminChip, AdminGate, AdminListState } from "@/components/admin/admin-ui";
import { Card, Field, Page, PrimaryButton, PEDIU, Row, s } from "@/components/pediu-page";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { parseSupportReplyDraft, serializeSupportReplyDraft, supportReplyDraftKey } from "@/lib/support-reply-draft";

const labels: Record<string, string> = { open: "Aberto", in_progress: "Em atendimento", resolved: "Resolvido", closed: "Encerrado" };
const statuses = ["open", "in_progress", "resolved", "closed"] as const;

export default function AdminSupportPage() {
  const { user, loading } = useAuth();
  const allowed = user?.role === "admin";
  // Opened from a profile: that ticket comes up first.
  const params = useLocalSearchParams<{ ticket?: string }>();
  const ticketFromProfile = Number(params.ticket);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(
    Number.isInteger(ticketFromProfile) && ticketFromProfile > 0 ? ticketFromProfile : null,
  );
  const [body, setBody] = useState("");
  const [messageKey, setMessageKey] = useState("");
  const utils = trpc.useUtils();
  const tickets = trpc.admin.support.useQuery({ limit: 50, offset: 0 }, { enabled: allowed });
  const messages = trpc.pediu.experience.support.messages.list.useQuery({ ticketId: selectedTicketId ?? 0 }, { enabled: allowed && selectedTicketId !== null, refetchInterval: selectedTicketId ? 5000 : false });
  const status = trpc.admin.supportStatus.useMutation({ onSuccess: () => { void tickets.refetch(); void utils.admin.overview.invalidate(); } });
  // A reply moves an open ticket to "Em atendimento" on the server; show it.
  const send = trpc.pediu.experience.support.messages.send.useMutation({ onSuccess: async () => { setBody(""); setMessageKey(""); await Promise.all([messages.refetch(), tickets.refetch(), utils.admin.overview.invalidate()]); } });

  useEffect(() => {
    if (selectedTicketId === null && tickets.data?.[0]) setSelectedTicketId(tickets.data[0].id);
  }, [selectedTicketId, tickets.data]);

  // The unsent reply survives going to the background and reopening (QA R2-102).
  const draftKey = user?.id ? supportReplyDraftKey(user.id) : null;
  const [draftLoaded, setDraftLoaded] = useState(false);
  useEffect(() => {
    if (!draftKey) return;
    let active = true;
    AsyncStorage.getItem(draftKey)
      .then((raw) => {
        const draft = parseSupportReplyDraft(raw);
        if (!active || !draft) return;
        setSelectedTicketId(draft.ticketId);
        setBody((current) => current || draft.body);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setDraftLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [draftKey]);
  useEffect(() => {
    if (!draftKey || !draftLoaded) return;
    const timer = setTimeout(() => {
      const write = selectedTicketId && body.trim()
        ? AsyncStorage.setItem(draftKey, serializeSupportReplyDraft({ ticketId: selectedTicketId, body }))
        : AsyncStorage.removeItem(draftKey);
      void write.catch(() => undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [draftKey, draftLoaded, selectedTicketId, body]);

  if (loading || !allowed) return <AdminGate title="Suporte" loading={loading} allowed={allowed}>{null}</AdminGate>;

  const selected = tickets.data?.find((ticket) => ticket.id === selectedTicketId);
  const sendMessage = async () => {
    if (!selectedTicketId || body.trim().length < 1) return;
    const key = messageKey || `admin-support-${selectedTicketId}-${Date.now()}`;
    setMessageKey(key);
    await send.mutateAsync({ ticketId: selectedTicketId, body: body.trim(), idempotencyKey: key });
  };

  return <Page title="Suporte" eyebrow="PAINEL DO PEDIU">
    <Card>
      <Text style={s.sectionTitle}>Chamados</Text>
      <AdminListState query={tickets} what="os chamados" empty={<Text style={s.muted}>Nenhum chamado ainda.</Text>} />
      {tickets.data?.map((ticket) => <Pressable key={ticket.id} accessibilityRole="button" accessibilityState={{ selected: ticket.id === selectedTicketId }} accessibilityHint="Mostra o chamado e as mensagens" onPress={() => setSelectedTicketId(ticket.id)}><Row icon="support-agent" title={`#${ticket.id} · ${ticket.subject}`} subtitle={`${labels[ticket.status] ?? ticket.status} · ${ticket.userName ?? `conta #${ticket.userId}`}`} right={ticket.id === selectedTicketId ? <Text style={{ color: PEDIU.ink, fontWeight: "900", fontSize: 12 }}>Aberto abaixo</Text> : <MaterialIcons name="chevron-right" size={22} color={PEDIU.muted} />} /></Pressable>)}
    </Card>
    {selected ? <Card>
      <Text style={s.sectionTitle}>Chamado #{selected.id}</Text>
      <Text style={s.body}>{selected.body}</Text>
      <Text style={s.label}>SITUAÇÃO</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{statuses.map((value) => <AdminChip key={value} label={labels[value]} tone={selected.status === value ? "selected" : "neutral"} disabled={status.isPending} onPress={() => status.mutate({ ticketId: selected.id, status: value })} />)}</View>
      {status.error ? <Text style={{ color: PEDIU.danger }}>{status.error.message}</Text> : null}
      {messages.data?.map((item) => <View key={item.id} style={{ gap: 3, alignSelf: item.role === "admin" ? "flex-end" : "flex-start", maxWidth: "92%", backgroundColor: item.role === "admin" ? PEDIU.coralSoft : PEDIU.canvas, borderRadius: 14, padding: 11 }}><Text style={{ color: PEDIU.ink, fontWeight: "900", fontSize: 11 }}>{item.role === "admin" ? "Equipe Pediu" : selected.userName ?? "Cliente"}</Text><Text style={s.body}>{item.body}</Text><Text style={s.muted}>{new Date(item.createdAt).toLocaleString("pt-BR")}</Text></View>)}
      <Field label="RESPOSTA" value={body} onChangeText={setBody} placeholder="Responder ao cliente" multiline />
      {selected.status === "open" ? <Text style={s.muted}>Ao responder, o chamado passa para Em atendimento. Marque Resolvido quando terminar.</Text> : null}
      {send.error ? <Text style={{ color: PEDIU.danger }}>{send.error.message}</Text> : null}
      <PrimaryButton title={send.isPending ? "Enviando..." : "Enviar resposta"} onPress={() => void sendMessage()} disabled={send.isPending || body.trim().length < 1} />
    </Card> : null}
  </Page>;
}

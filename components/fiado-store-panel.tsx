import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { OutlineButton, PEDIU, s } from "@/components/pediu-page";
import { trpc } from "@/lib/trpc";
import { friendlyUserMessage } from "@/lib/user-message";
import { fiadoMoney, fiadoShortDate } from "@/lib/fiado-copy";

export type StoreFiadoCustomer = {
  id: number;
  name: string;
  dueDay: number;
  linked: boolean;
  inviteCode: string | null;
  suggestedLimit: string;
  fiado: {
    overdue: boolean;
    overdueSince: string | null;
    daysOverdue: number;
    nextDueDate: string | null;
    amountDue: string;
    onTimeCycles: number;
  };
};

/** One line under a client's name: due date, overdue, or app link status. */
export function fiadoStatusLine(customer: StoreFiadoCustomer) {
  if (customer.fiado.overdue && customer.fiado.overdueSince)
    return `Venceu em ${fiadoShortDate(customer.fiado.overdueSince)} · fiado pausado`;
  if (customer.fiado.nextDueDate && Number(customer.fiado.amountDue) > 0)
    return `${fiadoMoney(customer.fiado.amountDue)} vence em ${fiadoShortDate(customer.fiado.nextDueDate)}`;
  return customer.linked ? "Usa o fiado pelo app" : "Ainda não usa o fiado pelo app";
}

/**
 * Store-side controls of one fiado account: the invite code that links it to
 * the customer's app, and the due day.
 */
export function FiadoAccountPanel({
  customer,
  onChanged,
}: {
  customer: StoreFiadoCustomer;
  onChanged: () => void;
}) {
  const [dueDay, setDueDay] = useState(String(customer.dueDay));
  const invite = trpc.pediu.clients.invite.useMutation({ onSuccess: onChanged });
  const saveDueDay = trpc.pediu.credit.setDueDay.useMutation({ onSuccess: onChanged });
  const code = invite.data?.code ?? customer.inviteCode;
  const error = invite.error ?? saveDueDay.error;

  return (
    <View style={{ gap: 8 }}>
      {customer.linked ? (
        <Text style={s.muted}>
          {customer.name} aceitou as regras no app e pode comprar fiado pelos pedidos.
        </Text>
      ) : (
        <>
          <Text style={s.muted}>
            Para comprar fiado pelo app, a pessoa entra em Conta › Pagamentos › Fiado e digita este código. Ela lê o limite, o vencimento e as regras antes de aceitar.
          </Text>
          {code ? (
            <Text selectable accessibilityLabel={`Código do convite ${code.split("").join(" ")}`} style={{ color: PEDIU.ink, fontSize: 24, fontWeight: "900", letterSpacing: 4 }}>
              {code}
            </Text>
          ) : null}
          <OutlineButton
            title={invite.isPending ? "Gerando..." : code ? "Gerar outro código" : "Gerar código de convite"}
            disabled={invite.isPending}
            onPress={() => invite.mutate({ customerId: customer.id })}
          />
          {code ? <Text style={s.muted}>O código vale por 7 dias e só serve para esta conta.</Text> : null}
        </>
      )}
      <Text style={s.muted}>
        Dia do vencimento: as compras de um mês vencem neste dia do mês seguinte (1 a 28).
      </Text>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <TextInput
          accessibilityLabel="Dia do vencimento"
          value={dueDay}
          onChangeText={(value) => setDueDay(value.replace(/\D/g, "").slice(0, 2))}
          keyboardType="number-pad"
          style={{
            minWidth: 64,
            minHeight: 48,
            borderWidth: 1,
            borderColor: PEDIU.line,
            borderRadius: 12,
            paddingHorizontal: 12,
            color: PEDIU.ink,
          }}
        />
        <OutlineButton
          title={saveDueDay.isPending ? "Salvando..." : "Salvar vencimento"}
          disabled={saveDueDay.isPending || !(Number(dueDay) >= 1 && Number(dueDay) <= 28)}
          onPress={() => saveDueDay.mutate({ customerId: customer.id, dueDay: Number(dueDay) })}
        />
      </View>
      <Text style={s.muted}>
        Limite sugerido para esta conta: {fiadoMoney(customer.suggestedLimit)}. Ele cresce a cada dois vencimentos pagos em dia.
      </Text>
      {error ? <Text style={{ color: PEDIU.danger, fontSize: 12 }}>{friendlyUserMessage(error.message)}</Text> : null}
    </View>
  );
}

/** The store's late fee: none, or up to 2%, charged once per passed due date. */
export function FiadoLateFeeSetting() {
  const fee = trpc.pediu.credit.lateFee.useQuery();
  const save = trpc.pediu.credit.setLateFee.useMutation({ onSuccess: () => void fee.refetch() });
  const current = fee.data?.percent ?? 0;
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.sectionTitle}>Regras do seu fiado</Text>
      <Text style={s.muted}>
        Conta vencida pausa sozinha as novas compras fiadas até o pagamento. O cliente recebe um lembrete 3 dias antes e no dia, só no celular dele.
      </Text>
      <Text style={s.muted}>
        Multa por atraso, cobrada uma vez por vencimento. A lei limita a 2% e o app não cobra juros.
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Multa por atraso" style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {[0, 1, 2].map((percent) => (
          <OutlineButton
            key={percent}
            accessibilityRole="radio"
            selected={current === percent}
            title={percent === 0 ? "Sem multa" : `${percent}%`}
            disabled={save.isPending}
            onPress={() => save.mutate({ percent })}
          />
        ))}
      </View>
      {save.error ? <Text style={{ color: PEDIU.danger, fontSize: 12 }}>{friendlyUserMessage(save.error.message)}</Text> : null}
    </View>
  );
}

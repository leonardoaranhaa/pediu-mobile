/**
 * How the admin audit trail reads for a person: what was decided, about what,
 * by whom and why. The log stores short codes ("store_reviewed") and a JSON
 * metadata blob; this turns them into plain Portuguese.
 */

export type AuditEntryInput = {
  action: string;
  entityType: string;
  entityId: number | null;
  metadata: string | null;
  actorName?: string | null;
  entityName?: string | null;
};

export type AuditEntryView = {
  title: string;
  detail: string;
};

const ENTITY_LABELS: Record<string, string> = {
  store: "Loja",
  courier_profile: "Entregador",
  support_ticket: "Chamado",
  refund: "Estorno",
  payment_reconciliation_run: "Conferência de pagamentos",
  platform_settings: "Configuração de IA",
  generated_ad: "Anúncio",
  review: "Avaliação",
  user: "Conta",
};

const TICKET_STATUS: Record<string, string> = {
  open: "aberto",
  in_progress: "em atendimento",
  resolved: "resolvido",
  closed: "encerrado",
};

const STORE_KIND: Record<string, string> = {
  restaurant: "Restaurante",
  market: "Mercado",
  service: "Serviço",
};

function parseMetadata(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function subject(entry: AuditEntryInput, metadata: Record<string, unknown>) {
  const label = ENTITY_LABELS[entry.entityType] ?? "Registro";
  // There is one platform configuration: "#1" says nothing.
  if (entry.entityType === "platform_settings") return label;
  const name = text(entry.entityName) ?? text(metadata.storeName) ?? text(metadata.courierName);
  // "Loja Simulada 5" stays as is, not "Loja Loja Simulada 5".
  if (name) return name.toLowerCase().startsWith(`${label.toLowerCase()} `) ? name : `${label} ${name}`;
  return entry.entityId ? `${label} #${entry.entityId}` : label;
}

function storeChanges(metadata: Record<string, unknown>) {
  const parts: string[] = [];
  if (typeof metadata.isOpen === "boolean") parts.push(metadata.isOpen ? "aberta" : "fechada");
  if (typeof metadata.flashEnabled === "boolean")
    parts.push(metadata.flashEnabled ? "Flash ligado" : "Flash desligado");
  if (typeof metadata.kind === "string") parts.push(`tipo ${STORE_KIND[metadata.kind] ?? metadata.kind}`);
  if (typeof metadata.flashEtaMaxMinutes === "number")
    parts.push(`Flash em até ${metadata.flashEtaMaxMinutes} min`);
  return parts.join(", ");
}

const AI_SETTING_LABELS: Record<string, string> = {
  textModel: "modelo de texto",
  imageModel: "modelo de imagem",
  imageQuality: "qualidade das imagens",
  speechModel: "modelo de voz",
  creditPrice: "preço do crédito",
  dailyCap: "limite diário",
};

const IMAGE_QUALITY: Record<string, string> = { low: "baixa", medium: "média", high: "alta" };

function aiSettingValue(key: string, value: unknown) {
  const raw = typeof value === "string" || typeof value === "number" ? String(value) : "";
  if (key === "creditPrice") return raw ? formatBrl(raw) : "sem valor";
  if (key === "imageQuality") return IMAGE_QUALITY[raw] ?? (raw || "sem valor");
  return raw || "sem valor";
}

/** "preço do crédito de R$ 1,00 para R$ 0,50; limite diário de 40 para 20". */
function aiSettingChanges(metadata: Record<string, unknown>) {
  const changes = metadata.changes;
  if (!changes || typeof changes !== "object") return null;
  const parts = Object.entries(changes as Record<string, { from?: unknown; to?: unknown }>)
    .filter(([key, change]) => AI_SETTING_LABELS[key] && change && typeof change === "object")
    .map(
      ([key, change]) =>
        `${AI_SETTING_LABELS[key]} de ${aiSettingValue(key, change.from)} para ${aiSettingValue(key, change.to)}`,
    );
  return parts.length ? parts.join("; ") : "salva sem mudanças";
}

const CONTACT_LABELS: Record<string, string> = { name: "nome", phone: "telefone" };

/** "nome de Ana para Ana Lima; telefone de (vazio) para (14) 99999-0000". */
function contactChangeText(metadata: Record<string, unknown>) {
  const changes = metadata.changes;
  if (!changes || typeof changes !== "object") return null;
  const parts = Object.entries(changes as Record<string, { from?: unknown; to?: unknown }>)
    .filter(([key, change]) => CONTACT_LABELS[key] && change && typeof change === "object")
    .map(
      ([key, change]) =>
        `${CONTACT_LABELS[key]} de ${text(change.from) ?? "(vazio)"} para ${text(change.to) ?? "(vazio)"}`,
    );
  return parts.length ? parts.join("; ") : null;
}

function headline(entry: AuditEntryInput, metadata: Record<string, unknown>) {
  const who = subject(entry, metadata);
  switch (entry.action) {
    case "store_reviewed":
      return metadata.decision === "rejected"
        ? `${who} recusada`
        : metadata.decision === "approved"
          ? `${who} aprovada`
          : `${who} revisada`;
    case "store_updated": {
      const changes = storeChanges(metadata);
      return changes ? `${who}: ${changes}` : `${who} alterada`;
    }
    case "courier_approved":
      return metadata.missingDocuments
        ? `${who} aprovado sem documentos`
        : `${who} aprovado`;
    case "courier_rejected":
      return `${who} recusado`;
    case "courier_suspended":
      return `${who} suspenso`;
    case "courier_pending":
      return `${who} voltou para análise`;
    case "support_ticket_status_updated": {
      const status = TICKET_STATUS[String(metadata.status)];
      return status ? `${who} marcado como ${status}` : `${who} atualizado`;
    }
    case "payment_refund_requested":
      return `${who} pedido`;
    case "payment_reconciliation_completed": {
      const mismatches = Number(metadata.mismatches);
      return Number.isFinite(mismatches)
        ? `${who} concluída: ${mismatches} diferença(s)`
        : `${who} concluída`;
    }
    case "ai_settings_updated": {
      const changes = aiSettingChanges(metadata);
      return changes ? `${who}: ${changes}` : `${who} alterada`;
    }
    case "ad_publish":
      return `${who} publicado`;
    case "ad_archive":
      return `${who} tirado do ar`;
    case "review_removed":
      return `${who} retirada após denúncia`;
    case "review_kept":
      return `${who} mantida após denúncia`;
    case "review_removed_by_admin":
      return `${who} retirada pela equipe`;
    case "review_restored":
      return `${who} devolvida pela equipe`;
    case "user_updated":
    case "store_contact_updated": {
      const changes = contactChangeText(metadata);
      return changes ? `${who}: ${changes}` : `${who} alterada`;
    }
    case "password_reset_issued": {
      const email = text(metadata.email);
      const name = text(entry.entityName);
      const account = name && email && name !== email ? `${name} (${email})` : email ?? who;
      return `Código de nova senha gerado para ${account}`;
    }
    default:
      return `${who}: ação registrada`;
  }
}

/** Title (what happened) and detail (who, why, when) for one audit row. */
export function describeAuditEntry(
  entry: AuditEntryInput,
  createdAt?: Date | string,
): AuditEntryView {
  const metadata = parseMetadata(entry.metadata);
  const parts = [`Por ${text(entry.actorName) ?? "admin removido"}`];
  const reason = text(metadata.reason);
  if (reason) parts.push(`Motivo: ${reason}`);
  if (createdAt) parts.push(new Date(createdAt).toLocaleString("pt-BR"));
  return { title: headline(entry, metadata), detail: parts.join(" · ") };
}

/** Payment methods as the team says them. */
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  pix: "PIX",
  card: "Cartão na entrega",
  card_credit: "Cartão de crédito na entrega",
  card_debit: "Cartão de débito na entrega",
  cash: "Dinheiro",
  fiado: "Fiado",
};

export function paymentMethodLabel(method: string) {
  return PAYMENT_METHOD_LABELS[method] ?? "Outra forma";
}

/** "12.5" becomes "R$ 12,50". */
export function formatBrl(value: string | number | null | undefined) {
  const amount = Number(value ?? 0);
  return `R$ ${(Number.isFinite(amount) ? amount : 0).toFixed(2).replace(".", ",")}`;
}

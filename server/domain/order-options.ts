import {
  missingOptionChoice,
  optionGroupLimits,
  type OptionSelection,
} from "../../shared/option-rules";
export type PricedOptionChoice = {
  id: number;
  name: string;
  priceDelta: string | number;
};

export type PricedOptionGroup = {
  id: number;
  name: string;
  required: number | boolean;
  minChoices?: number | null;
  maxChoices?: number | null;
  choices: PricedOptionChoice[];
};

export type PricedOptions =
  | { ok: false; message: string }
  | { ok: true; unitPrice: string; label: string; optionIds: number[] };

export function priceSelectedOptions(
  basePrice: string | number,
  groups: PricedOptionGroup[],
  optionIds: number[] | undefined,
): PricedOptions {
  const ids = optionIds ?? [];
  if (new Set(ids).size !== ids.length) {
    return { ok: false, message: "Escolha cada opção uma vez só." };
  }

  const groupByChoice = new Map<number, PricedOptionGroup>();
  for (const group of groups) {
    for (const choice of group.choices) groupByChoice.set(choice.id, group);
  }

  const selection: OptionSelection = {};
  for (const id of ids) {
    const group = groupByChoice.get(id);
    if (!group) {
      return { ok: false, message: "Essa opção não faz parte deste produto." };
    }
    selection[group.id] = [...(selection[group.id] ?? []), id];
  }

  for (const group of groups) {
    const { max } = optionGroupLimits(group);
    const count = (selection[group.id] ?? []).length;
    if (count > max) {
      return {
        ok: false,
        message:
          max === 1
            ? `Escolha só uma opção em ${group.name}.`
            : `Escolha até ${max} opções em ${group.name}.`,
      };
    }
  }
  const missing = missingOptionChoice(groups, selection);
  if (missing) return { ok: false, message: missing.message };

  let extra = 0;
  const labels: string[] = [];
  const selected: number[] = [];
  for (const group of groups) {
    const chosen = group.choices.filter((choice) => (selection[group.id] ?? []).includes(choice.id));
    if (!chosen.length) continue;
    for (const choice of chosen) {
      const delta = Number(choice.priceDelta);
      extra += Number.isFinite(delta) ? delta : 0;
      selected.push(choice.id);
    }
    labels.push(`${group.name}: ${chosen.map((choice) => choice.name).join(", ")}`);
  }

  const base = Number(basePrice);
  const unit = (Number.isFinite(base) ? base : 0) + extra;
  return {
    ok: true,
    unitPrice: unit.toFixed(2),
    label: labels.join(" · "),
    optionIds: selected,
  };
}

/**
 * The choices of a past order line, read back from its note. Order items keep
 * only the label composeItemNote wrote ("Ponto da carne: Bem passado · Adicionais:
 * Bacon. sem cebola"), so repeating an order matches it against the product's
 * current options; what is left is the person's own note (assistant "Repetir
 * último pedido" asked for "Ponto da carne" again). Unknown names are skipped:
 * priceSelectedOptions then asks for what is still missing.
 */
export function optionsFromItemNote(
  note: string | null | undefined,
  groups: Pick<PricedOptionGroup, "name" | "choices">[],
): { optionIds: number[]; customerNote?: string } {
  let rest = (note ?? "").trim();
  const optionIds: number[] = [];
  let reading = true;
  while (reading && rest) {
    reading = false;
    for (const group of groups) {
      const prefix = `${group.name}: `;
      if (!rest.startsWith(prefix)) continue;
      let tail = rest.slice(prefix.length);
      const choices = [...group.choices].sort((a, b) => b.name.length - a.name.length);
      let matched = false;
      for (;;) {
        const choice = choices.find((item) => tail.startsWith(item.name) && !optionIds.includes(item.id));
        if (!choice) break;
        optionIds.push(choice.id);
        matched = true;
        tail = tail.slice(choice.name.length);
        if (!tail.startsWith(", ")) break;
        tail = tail.slice(2);
      }
      if (!matched) break;
      if (tail.startsWith(" · ")) {
        rest = tail.slice(3);
        reading = true;
      } else if (tail.startsWith(". ")) {
        rest = tail.slice(2);
      } else {
        rest = tail;
      }
      break;
    }
  }
  const customerNote = rest.trim();
  return { optionIds, customerNote: customerNote || undefined };
}

export function composeItemNote(label: string, customerNote?: string | null) {
  const note = (customerNote ?? "").trim();
  const cleanLabel = label.trim();
  if (!cleanLabel) return note.slice(0, 500) || undefined;
  if (!note || note === cleanLabel || note.startsWith(cleanLabel)) {
    return (note || cleanLabel).slice(0, 500);
  }
  return `${cleanLabel}. ${note}`.slice(0, 500);
}

export type OrderPaymentMethod =
  | "pix"
  | "card"
  | "cash"
  | "fiado"
  | "card_credit"
  | "card_debit";

export function paymentMethodLabel(method: string | null | undefined) {
  if (method === "cash") return "Dinheiro";
  if (method === "pix") return "PIX";
  if (method === "card_credit") return "Crédito na entrega";
  if (method === "card_debit") return "Débito na entrega";
  if (method === "card") return "Cartão";
  if (method === "fiado") return "Fiado";
  return "Pagamento a confirmar";
}

export function paymentLabelWithChange(
  method: string | null | undefined,
  changeFor: string | number | null | undefined,
  /** Fiado: what the store pays the courier at pickup (delivery fee + tip). */
  courierDue?: number,
) {
  const label = paymentMethodLabel(method);
  if (method === "fiado" && courierDue && courierDue > 0) {
    return `${label} · pague R$ ${courierDue.toFixed(2).replace(".", ",")} ao motoboy na retirada`;
  }
  const amount = Number(changeFor);
  if (method === "cash" && Number.isFinite(amount) && amount > 0) {
    return `${label} · troco para R$ ${amount.toFixed(2).replace(".", ",")}`;
  }
  return label;
}

export function collectsPaymentOnDelivery(method: string | null | undefined) {
  return method === "cash" || method === "card_credit" || method === "card_debit";
}

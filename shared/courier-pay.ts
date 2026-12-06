/**
 * How a courier is paid, in the words the app uses everywhere (sign-up,
 * Ganhos, assistant). The rule is the one the code applies: each delivery pays
 * the order's delivery fee plus the customer's tip (`courierEarning` in
 * shared/pilot-ops.ts), and the terms say the courier keeps 100% of both.
 */
export const COURIER_PAY_RULE =
  "Em cada corrida você fica com 100% da taxa de entrega do pedido e com a gorjeta, quando o cliente dá. O Pediu não desconta taxa do seu ganho.";

export const COURIER_PAY_WHERE =
  "A taxa de entrega é definida por cada loja, por isso o valor muda de uma corrida para outra. Cada oferta mostra quanto você recebe antes de você aceitar.";

/** A courier asking how the pay works ("Quanto eu ganho por corrida?", "O Pediu cobra taxa?"). */
export function asksCourierPayRule(text: string): boolean {
  const plain = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /\b(por (corrida|entrega)|taxas?|comissao|comissoes|desconta|repasses?|porcentagem|quanto (eu )?(ganho|recebo)|como (eu )?(ganho|recebo)|gorjetas?)\b/.test(
    plain,
  );
}

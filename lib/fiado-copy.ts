/** Words for store credit (fiado) screens, shared by the customer and the store. */

export function fiadoMoney(value: string | number) {
  return `R$ ${Number(value).toFixed(2).replace(".", ",")}`;
}

/** "2027-01-10" → "10/01". */
export function fiadoShortDate(date: string) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export function fiadoEntryLabel(type: string) {
  switch (type) {
    case "credit":
      return "Compra";
    case "late_fee":
      return "Multa do atraso";
    case "payment":
      return "Pagamento";
    case "reversal":
      return "Pedido cancelado";
    case "adjustment":
      return "Ajuste da loja";
    default:
      return "Lançamento";
  }
}

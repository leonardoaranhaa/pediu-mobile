import type {
  AssistantAudience,
  AssistantCard,
  AssistantCartLine,
  AssistantNavigation,
  AssistantTurn,
} from "../shared/assistant";
import { performAssistantTool, type AssistantActor, type AssistantContext } from "./assistant-actions";
import { saveAssistantConfirmation } from "./assistant-confirmations";
import * as db from "./db";
import { resolveStoreAvailability, todayHoursLabel } from "../shared/pilot-ops";

/**
 * The assistant without the AI model ("modo simples", QA R2-16). It answers
 * the suggestions and short questions from what the app already knows —
 * open stores, a search, the person's orders, the bag, coupons — the same
 * way the courier's "Quanto ganhei hoje?" is answered from the earnings.
 * Nothing here changes data on its own: repeating an order still waits for
 * the person to tap Confirmar.
 */
export type SimpleIntent =
  | { kind: "greeting" }
  | { kind: "thanks" }
  | { kind: "store_hours"; query: string; number?: string }
  | { kind: "nearby" }
  | { kind: "search"; query: string }
  | { kind: "orders" }
  | { kind: "repeat" }
  | { kind: "cart" }
  | { kind: "coupons" }
  | { kind: "help" }
  | { kind: "sales" }
  | { kind: "store_switch" }
  | { kind: "deliveries" }
  | { kind: "availability" }
  | { kind: "unknown" };

/** Lowercase, without accents or punctuation: "Cadê o pedido?" -> "cade o pedido". */
export function plainText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Words that carry no item or store name ("Quero uma pizza perto de mim").
const FILLER = new Set(
  `a o as os um uma uns umas de da do das dos e em no na nos nas com sem por para pra pro pros pras
  me mim eu meu minha voce vc ce tu nos aqui ai la isso esse essa este esta
  quero queria gostaria desejo preciso vou vamos pode poderia consegue consigo
  buscar busca busque procurar procura procuro achar acha ache encontrar encontre
  ver veja mostrar mostra mostre listar lista tem tens ter tenha tinha existe existem
  algum alguma alguns algumas qualquer coisa coisas algo opcao opcoes tipo
  perto proximo proxima proximos proximas redor regiao bairro
  aberto aberta abertos abertas agora hoje ja
  loja lojas restaurante restaurantes lugar lugares
  comer comida pedir pedido fazer faco
  que qual quais quanto onde como quando porque
  oi ola opa bom boa dia tarde noite tudo bem obrigado obrigada valeu por favor pf pfv
  so mais muito pouco bem ta to sim nao pediu assistente robo`
    .split(/\s+/)
    .filter(Boolean),
);

function keywords(plain: string) {
  return plain.split(" ").filter((word) => word.length > 1 && !FILLER.has(word));
}

const GREETING = /^(oi|ola|opa|eai|e ai|bom dia|boa tarde|boa noite|tudo bem|alo|hey|ta ai|esta ai|tem alguem ai)\b/;

export function simpleIntent(text: string, audience: AssistantAudience): SimpleIntent {
  const plain = plainText(text);
  if (!plain) return { kind: "unknown" };
  if (/\b(ajuda|suporte|atendente|atendimento|reclamar|reclamacao|falar com (alguem|uma pessoa|humano))\b/.test(plain)) {
    return { kind: "help" };
  }
  if (audience === "merchant") {
    if (/\b(vend\w*|faturo\w*|faturamento|caixa)\b/.test(plain)) return { kind: "sales" };
    if (/\bpedidos?\b/.test(plain)) return { kind: "orders" };
    if (/\b(paus\w*|fech\w*|abr\w*|reabr\w*)\b/.test(plain)) return { kind: "store_switch" };
    return GREETING.test(plain) ? { kind: "greeting" } : { kind: "unknown" };
  }
  if (audience === "courier") {
    if (/\b(entregas?|corridas?|ofertas?)\b/.test(plain)) return { kind: "deliveries" };
    if (/\b(disponivel|indisponivel|online|offline|ficar)\b/.test(plain)) return { kind: "availability" };
    return GREETING.test(plain) ? { kind: "greeting" } : { kind: "unknown" };
  }
  if (/\b(repet\w*|mesmo pedido|pedir (de novo|outra vez|o mesmo|igual)|pedido (de novo|outra vez))\b/.test(plain)) {
    return { kind: "repeat" };
  }
  // "Quanto tempo falta pra chegar?" is about the order, not a search (QA R3-55).
  if (
    /\b(quanto tempo|quanto falta|falta muito|demora|previsao|quando chega|vai chegar|ja chega)\b/.test(plain) &&
    !/\b(horario|abre|fecha)\b/.test(plain)
  ) {
    return { kind: "orders" };
  }
  if (/^(muito )?(obrigad[oa]|brigad[oa]|valeu|agradeco|grat[oa])\b/.test(plain)) return { kind: "thanks" };
  if (/\b(horario|horarios|abre|fecha|funciona|funcionamento|expediente)\b/.test(plain)) {
    const name = keywords(plain).filter(
      (word) => !/^(horarios?|abre|fecha|funciona|funcionamento|expediente|hora|horas)$/.test(word),
    );
    if (name.length) {
      const number = plain.match(/\b(\d+)\b/)?.[1];
      return { kind: "store_hours", query: name.join(" "), ...(number ? { number } : {}) };
    }
    return { kind: "nearby" };
  }
  if (
    /\bpedidos\b/.test(plain) ||
    /\b(meu|ultimo|status|acompanhar|historico)\b.*\bpedido\b/.test(plain) ||
    /\bpedido\b.*\b(chegou|chega|chegando|atrasado|demorando|esta|ta)\b/.test(plain) ||
    /\b(cade|onde (esta|ta))\b.*\b(pedido|entrega|comida)\b/.test(plain)
  ) {
    return { kind: "orders" };
  }
  if (/\b(sacola|carrinho)\b/.test(plain)) return { kind: "cart" };
  if (/\b(cupom|cupons|cupao|desconto|descontos|promocao|promocoes|vantagens?|ofertas?)\b/.test(plain)) {
    return { kind: "coupons" };
  }
  const words = keywords(plain);
  if (words.length) return { kind: "search", query: words.join(" ") };
  if (GREETING.test(plain)) return { kind: "greeting" };
  if (/\b(perto|aberta|abertas|aberto|abertos|lojas?|restaurantes?|o que tem)\b/.test(plain)) {
    return { kind: "nearby" };
  }
  return { kind: "unknown" };
}

const WHAT_I_DO: Record<AssistantAudience, string> = {
  guest: "Eu entendo o nome de um prato ou de uma loja e mostro as lojas abertas. Para pedir, entre na sua conta.",
  customer:
    "Eu entendo o nome de um prato ou de uma loja, e também: o que tem perto, meus pedidos, repetir o último pedido, sacola e cupons.",
  merchant: "Eu mostro os pedidos de agora e as vendas de hoje.",
  courier: "Eu mostro as entregas para você e o que você ganhou hoje.",
};

/** Said when the question is beyond the simple mode. */
export function simpleModeHelp(audience: AssistantAudience) {
  return `Sem o assistente inteligente, respondo só o básico. ${WHAT_I_DO[audience]}`;
}

function turn(
  reply: string,
  extra: { cards?: AssistantCard[]; navigation?: AssistantNavigation } = {},
): AssistantTurn {
  return {
    reply,
    cards: extra.cards ?? [],
    clientActions: [],
    navigation: extra.navigation,
    simple: true,
  };
}

async function tool(name: string, args: Record<string, unknown>, ctx: AssistantContext) {
  return performAssistantTool(name, args, ctx);
}

/** Tries the whole phrase, then each word (longest first), then without a plural "s". */
function searchAttempts(query: string) {
  const words = query.split(" ").filter(Boolean);
  const tries = [query, ...[...words].sort((a, b) => b.length - a.length)];
  const singular = tries.filter((word) => word.length > 3 && word.endsWith("s")).map((word) => word.slice(0, -1));
  return [...new Set([...tries, ...singular])].slice(0, 4);
}

async function searchFor(query: string, ctx: AssistantContext): Promise<AssistantTurn> {
  const navigation: AssistantNavigation = { screen: "search", query, label: "Ver na busca" };
  // The catalog search also matches the category and the store's name.
  for (const attempt of searchAttempts(query)) {
    const products = await tool("search_catalog", { query: attempt }, ctx);
    if (products.cards.length) return turn(products.text, { cards: products.cards, navigation });
  }
  return turn(`Não encontrei “${query}” nas lojas agora. ${WHAT_I_DO[ctx.audience]}`, { navigation });
}

/**
 * "Qual o horário da Loja X?": the store named, open or closed now, with a
 * card that opens it (where the hours are), instead of a product search
 * (QA R3-55).
 */
async function storeHours(query: string, number: string | undefined, ctx: AssistantContext): Promise<AssistantTurn> {
  const navigation: AssistantNavigation = { screen: "search", query, label: "Ver na busca" };
  const found = await tool("search_stores", { query }, ctx);
  const words = query.split(" ").filter(Boolean);
  const named = found.cards.filter((card) => {
    const name = plainText(card.title);
    return (
      words.every((word) => name.includes(word)) &&
      (!number || new RegExp(`\\b${number}\\b`).test(name))
    );
  });
  if (named.length === 1) {
    const store = named[0];
    // Say the hours themselves, not only open or closed (QA R3-55).
    const full = store.storeId ? await db.getStoreById(store.storeId) : null;
    const availability = full
      ? resolveStoreAvailability({ isOpen: full.isOpen, openingHours: full.openingHours })
      : null;
    const today = full ? todayHoursLabel(full.openingHours) : null;
    const open = availability ? availability.open : store.badge === "Aberta";
    const parts = [`${store.title} está ${open ? "aberta" : "fechada"} agora.`];
    if (today) parts.push(`Funciona ${today}.`);
    if (!open && availability?.nextOpenLabel) parts.push(`${availability.nextOpenLabel}.`);
    // No hours saved: the store page has none to show either (QA R5-02).
    if (!today && !availability?.nextOpenLabel) parts.push("A loja ainda não informou os horários no Pediu.");
    return turn(parts.join(" "), { cards: named });
  }
  if (named.length > 1) return turn("Encontrei mais de uma loja. Qual delas?", { cards: named });
  return turn("Não encontrei essa loja. Confira o nome ou procure na busca.", { navigation });
}

async function nearby(ctx: AssistantContext): Promise<AssistantTurn> {
  const navigation: AssistantNavigation = { screen: "search", label: "Ver todas as lojas" };
  const open = await tool("search_stores", { openNow: true }, ctx);
  if (open.cards.length) {
    return turn(open.cards.length === 1 ? open.text : "Estas lojas estão abertas agora.", { cards: open.cards, navigation });
  }
  const all = await tool("search_stores", {}, ctx);
  if (all.cards.length) {
    return turn("Nenhuma loja está aberta agora. Estas atendem pelo Pediu:", { cards: all.cards, navigation });
  }
  return turn("Ainda não há lojas para mostrar.", { navigation });
}

function couponTitle(coupon: { type: string; value: string; maxDiscount: string | null }) {
  const brl = (value: string) => `R$ ${Number(value).toFixed(2).replace(".", ",")}`;
  if (coupon.type === "percentage") {
    return `${Number(coupon.value).toFixed(0)}% de desconto${coupon.maxDiscount ? ` até ${brl(coupon.maxDiscount)}` : ""}`;
  }
  return `${brl(coupon.value)} de desconto`;
}

async function coupons(ctx: AssistantContext): Promise<AssistantTurn> {
  const navigation: AssistantNavigation = { screen: "coupons", label: "Ver cupons" };
  const list = await db.listActiveCoupons(6, ctx.user?.id).catch(() => []);
  if (!list.length) return turn("Não há cupons ativos agora.", { navigation });
  return turn(
    list.length === 1 ? "Tem 1 cupom valendo agora." : `Tem ${list.length} cupons valendo agora.`,
    {
      cards: list.map((coupon) => ({
        title: couponTitle(coupon),
        subtitle: `Código ${coupon.code}`,
        badge:
          Number(coupon.minSubtotal) > 0
            ? `A partir de R$ ${Number(coupon.minSubtotal).toFixed(2).replace(".", ",")}`
            : undefined,
      })),
      navigation,
    },
  );
}

function guestCart(cart: AssistantCartLine[]): AssistantTurn {
  const navigation: AssistantNavigation = { screen: "cart", label: "Abrir a sacola" };
  if (!cart.length) return turn("Sua sacola está vazia.");
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  return turn(
    `Sua sacola tem ${count === 1 ? "1 item" : `${count} itens`}. Para pedir, entre na sua conta.`,
    {
      cards: cart.slice(0, 8).map((line) => ({
        title: `${line.quantity}× ${line.name?.trim() || "Item"}`,
        subtitle: line.storeName?.trim() || undefined,
      })),
      navigation,
    },
  );
}

const LOGIN: AssistantNavigation = { screen: "login", label: "Entrar na conta" };

export async function runSimpleAssistant(input: {
  user: AssistantActor | null;
  audience: AssistantAudience;
  text: string;
  cart: AssistantCartLine[];
  req?: unknown;
  res?: unknown;
}): Promise<AssistantTurn> {
  const ctx: AssistantContext = {
    user: input.user,
    audience: input.audience,
    cart: input.cart,
    req: input.req,
    res: input.res,
  };
  const signedIn = Boolean(input.user) && input.audience !== "guest";
  const intent = simpleIntent(input.text, input.audience);
  switch (intent.kind) {
    case "greeting":
      return turn(`Oi! ${simpleModeHelp(input.audience)}`);
    case "help":
      return turn("Para falar com uma pessoa do Pediu, abra Ajuda e suporte.", {
        navigation: { screen: "help", label: "Abrir Ajuda e suporte" },
      });
    case "thanks":
      return turn("De nada! Se precisar, é só chamar.");
    case "store_hours":
      return storeHours(intent.query, intent.number, ctx);
    case "nearby":
      return nearby(ctx);
    case "search":
      return searchFor(intent.query, ctx);
    case "coupons":
      return coupons(ctx);
    case "cart": {
      if (!signedIn) return guestCart(input.cart);
      const effect = await tool("view_cart", {}, ctx);
      return turn(effect.text, {
        cards: effect.cards,
        navigation: input.cart.length ? { screen: "cart", label: "Abrir a sacola" } : undefined,
      });
    }
    case "orders": {
      if (input.audience === "merchant") {
        const effect = await tool("list_store_orders", {}, ctx);
        return turn(effect.text, {
          cards: effect.cards,
          navigation: effect.navigation ?? { screen: "store_orders", label: "Abrir pedidos" },
        });
      }
      if (!signedIn) return turn("Entre na sua conta para ver seus pedidos.", { navigation: LOGIN });
      const effect = await tool("list_my_orders", {}, ctx);
      return turn(effect.text, {
        cards: effect.cards,
        navigation: effect.navigation ?? { screen: "orders", label: "Abrir pedidos" },
      });
    }
    case "repeat": {
      if (!signedIn || !input.user) {
        return turn("Entre na sua conta para repetir um pedido.", { navigation: LOGIN });
      }
      const effect = await tool("repeat_last_order", {}, ctx);
      if (!effect.pending) return turn(effect.text, { cards: effect.cards });
      const saved = await saveAssistantConfirmation({
        userId: input.user.id,
        tool: effect.pending.tool,
        payload: effect.pending.payload,
        summary: effect.pending.summary,
      });
      return { ...turn(effect.text, { cards: effect.cards }), pendingConfirmation: saved };
    }
    case "sales": {
      const effect = await tool("sales_today", {}, ctx);
      return turn(effect.text, { cards: effect.cards });
    }
    case "store_switch":
      return turn(
        "Para abrir, fechar ou pausar a loja, use o interruptor Loja aberta no painel ou em Ajustes. Ele vale na hora.",
      );
    case "deliveries": {
      const effect = await tool("list_deliveries", {}, ctx);
      return turn(effect.text, {
        cards: effect.cards,
        navigation: effect.navigation ?? { screen: "courier", label: "Abrir entregas" },
      });
    }
    case "availability":
      return turn("Para ficar disponível ou sair, use o botão no topo da Central do entregador.", {
        navigation: { screen: "courier", label: "Abrir a Central" },
      });
    default:
      return turn(simpleModeHelp(input.audience));
  }
}

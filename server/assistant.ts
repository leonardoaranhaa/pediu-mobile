import { DEFAULT_TEXT_MODEL } from "../shared/ai-models";
import type { AssistantAudience, AssistantCartLine, AssistantCard, AssistantTurn } from "../shared/assistant";
import { assistantTextForUser, stripAssistantTokens } from "../shared/assistant";
import { COURIER_PAY_RULE, COURIER_PAY_WHERE, asksCourierPayRule } from "../shared/courier-pay";
import { openAiConfigured, openAiToolStep } from "./_core/openai";
import {
  commitAssistantAction,
  performAssistantTool,
  type AssistantActor,
  type AssistantContext,
} from "./assistant-actions";
import {
  saveAssistantConfirmation,
  takeAssistantConfirmation,
} from "./assistant-confirmations";
import { runSimpleAssistant } from "./assistant-simple";
import { toolsForAudience } from "./assistant-tools";
import * as db from "./db";
import { isAdminEmail } from "./_core/env";

const ROLE_LABEL: Record<AssistantAudience, string> = {
  guest: "visitante",
  customer: "cliente",
  merchant: "lojista",
  courier: "motoboy",
};

function systemPrompt(audience: AssistantAudience, cart: AssistantCartLine[]) {
  const bag = cart.length
    ? cart
        .map((line) => {
          const name = line.name?.trim() || "item";
          const store = line.storeName?.trim();
          return store ? `${line.quantity} ${name} da ${store}` : `${line.quantity} ${name}`;
        })
        .join(", ")
    : "vazia";
  return [
    "Você é o assistente do Pediu. Fale pouco, em português simples do Brasil.",
    `A pessoa está como ${ROLE_LABEL[audience]}. Só faça o que esse papel pode fazer.`,
    "Não invente loja, preço, pedido, saldo ou entrega. Use só o que as ferramentas devolverem.",
    "Fale o nome da loja e do produto. Nunca escreva código interno e nunca peça um número de loja ou de produto.",
    "Se pedirem lojas ou lojas abertas, use search_stores. O resultado são lojas, não produtos.",
    "Se a frase já traz o produto e a loja, chame add_to_cart na hora com productName, storeName, quantity e optionNames, por exemplo Grande. Não abra o cardápio inteiro nesse caso.",
    "Se pedirem para colocar algo na sacola sem dizer o item, chame view_menu ou add_to_cart com o nome da loja e pergunte o nome do item.",
    "Na conta da loja, não pergunte o nome da loja. Se só um produto combinar com o que foi dito, use esse. Pergunte só quando houver mais de um.",
    "Se faltar um detalhe, faça uma pergunta curta.",
    "Quando a ferramenta já fez a ação, fale no passado, como fato. Exemplo: Coloquei 1 pizza na sacola. Não pergunte Confirmo? para algo que já foi feito.",
    "Nunca peça número de cartão, validade ou código de segurança.",
    "Quando uma ferramenta disser que está aguardando confirmação, avise a pessoa para tocar em Confirmar. Não diga que a ação já foi feita e não confirme no lugar dela.",
    "Se a pessoa escrever que confirma, peça para tocar no botão. Não chame a ferramenta de novo.",
    ...(audience === "courier" ? [`Como o motoboy ganha: ${COURIER_PAY_RULE} ${COURIER_PAY_WHERE}`] : []),
    `Sacola atual: ${bag}.`,
  ].join(" ");
}

export async function resolveAssistantAudience(user: AssistantActor | null): Promise<AssistantAudience> {
  if (!user) return "guest";
  if (user.role === "admin" || isAdminEmail(user.email ?? "")) {
    const roles = await db.listAccountRoles(user.id, user.role);
    if (roles.includes("merchant")) return "merchant";
    if (roles.includes("courier")) return "courier";
    if (roles.includes("customer")) return "customer";
    return "guest";
  }
  const roles = await db.listAccountRoles(user.id, user.role);
  if (roles.includes("merchant")) return "merchant";
  if (roles.includes("courier")) return "courier";
  if (roles.includes("customer")) return "customer";
  return "guest";
}

function modelPayload(text: string, cards: AssistantCard[], refs: Array<Record<string, unknown>> | undefined) {
  const itens = (refs ?? [])
    .map((ref) => {
      const item: Record<string, unknown> = {};
      if (ref.name) item.nome = ref.name;
      if (ref.storeName) item.loja = ref.storeName;
      if (ref.options) item.opcoes = ref.options;
      if (typeof ref.open === "boolean") item.aberta = ref.open;
      if (typeof ref.available === "boolean") item.disponivel = ref.available;
      if (ref.orderId) item.pedido = ref.orderId;
      if (ref.offerId) item.oferta = ref.offerId;
      return item;
    })
    .filter((item) => Object.keys(item).length > 0);
  return JSON.stringify({
    text,
    cards: cards.map((card) => ({
      title: card.title,
      subtitle: card.subtitle,
      amount: card.amount,
      badge: card.badge,
    })),
    ...(itens.length ? { itens } : {}),
  }).slice(0, 4000);
}

function presentTurn(turn: AssistantTurn): AssistantTurn {
  return {
    reply: assistantTextForUser(turn.reply),
    cards: turn.cards
      .map((card) => ({
        ...card,
        title: stripAssistantTokens(card.title),
        subtitle: card.subtitle ? stripAssistantTokens(card.subtitle) : undefined,
        amount: card.amount ? stripAssistantTokens(card.amount) : undefined,
        badge: card.badge ? stripAssistantTokens(card.badge) : undefined,
      }))
      .filter((card) => card.title),
    clientActions: turn.clientActions,
    navigation: turn.navigation
      ? { ...turn.navigation, label: assistantTextForUser(turn.navigation.label) }
      : undefined,
    pendingConfirmation: turn.pendingConfirmation
      ? { ...turn.pendingConfirmation, summary: assistantTextForUser(turn.pendingConfirmation.summary) }
      : turn.pendingConfirmation,
    ...(turn.simple ? { simple: true } : {}),
  };
}

function blankTurn(reply: string): AssistantTurn {
  return { reply, cards: [], clientActions: [] };
}

/**
 * A courier asking what they earned ("Quanto ganhei hoje?"). Answered straight
 * from the earnings, with or without the AI model, so it is never "indisponível".
 */
export function asksCourierEarnings(text: string): boolean {
  const plain = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /\b(ganhei|ganhos?|ganhando|faturei|faturamento|recebi hoje)\b/.test(plain);
}

export async function runAssistantChat(input: {
  user: AssistantActor | null;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  cart: AssistantCartLine[];
  req?: unknown;
  res?: unknown;
}): Promise<AssistantTurn> {
  const audience = await resolveAssistantAudience(input.user);
  const lastAsk = [...input.messages].reverse().find((message) => message.role === "user");
  // "Quanto eu ganho por corrida? O Pediu cobra taxa?" gets the pay rule first,
  // then today's earnings, with or without the AI model.
  const asksRule = Boolean(lastAsk && asksCourierPayRule(lastAsk.content));
  if (
    audience === "courier" &&
    input.user &&
    lastAsk &&
    (asksRule || asksCourierEarnings(lastAsk.content))
  ) {
    const effect = await performAssistantTool("earnings_today", {}, {
      user: input.user,
      audience,
      cart: input.cart,
      req: input.req,
      res: input.res,
    });
    const rule = asksRule ? `${COURIER_PAY_RULE} ${COURIER_PAY_WHERE} ` : "";
    return presentTurn({
      reply: `${rule}${effect.text} O histórico completo fica na aba Ganhos.`,
      cards: effect.cards,
      clientActions: [],
    });
  }
  // Without the AI model the suggestions and simple questions are still
  // answered from the app's data, marked as the simple mode (QA R2-16).
  const simple = async () =>
    presentTurn(
      await runSimpleAssistant({
        user: input.user,
        audience,
        text: lastAsk?.content ?? "",
        cart: input.cart,
        req: input.req,
        res: input.res,
      }),
    );
  if (!openAiConfigured()) return simple();
  const progress = { acted: false };
  try {
    return await runModelChat(input, audience, progress);
  } catch (error) {
    // The model failed before doing anything: answer from the app's data
    // instead of an error. After a tool ran, the error is the honest answer.
    if (progress.acted) throw error;
    console.warn("[assistant] model unavailable, using the simple mode", error);
    return simple();
  }
}

async function runModelChat(
  input: Parameters<typeof runAssistantChat>[0],
  audience: AssistantAudience,
  progress: { acted: boolean },
): Promise<AssistantTurn> {
  const settings = await db.getPlatformSettings().catch(() => null);
  const model = settings?.textModel?.trim() || DEFAULT_TEXT_MODEL;
  const tools = toolsForAudience(audience).map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
  const history = input.messages
    .filter((message) => message.role === "user" || message.role === "assistant")
    .slice(-12)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 1000),
    }));
  if (!history.length || history[history.length - 1]?.role !== "user") {
    return presentTurn(blankTurn("Escreva o que você precisa."));
  }
  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: systemPrompt(audience, input.cart) },
    ...history,
  ];
  const ctx: AssistantContext = {
    user: input.user,
    audience,
    cart: input.cart,
    req: input.req,
    res: input.res,
  };
  const turn = blankTurn("");
  let spoken = "";
  for (let step = 0; step < 6; step += 1) {
    const usage = { feature: "assistente" as const, userId: input.user?.id ?? null };
    let response = await openAiToolStep({ model, messages, tools, usage });
    let calls = response.toolCalls ?? [];
    let content = response.content?.trim() ?? "";
    if (!calls.length && !content) {
      response = await openAiToolStep({ model, messages, tools, usage });
      calls = response.toolCalls ?? [];
      content = response.content?.trim() ?? "";
    }
    if (!calls.length) {
      turn.reply = content || spoken || "Pode repetir de outro jeito?";
      return presentTurn(turn);
    }
    messages.push({
      role: "assistant",
      content: response.content,
      tool_calls: calls.map((call) => ({
        id: call.id,
        type: "function",
        function: { name: call.name, arguments: call.arguments },
      })),
    });
    progress.acted = true;
    for (const call of calls) {
      let parsed: unknown = {};
      try {
        parsed = call.arguments ? JSON.parse(call.arguments) : {};
      } catch {
        parsed = {};
      }
      const effect = await performAssistantTool(call.name, parsed, ctx);
      if (effect.cards.length) turn.cards = effect.cards;
      if (effect.clientActions.length) turn.clientActions.push(...effect.clientActions);
      if (effect.navigation) turn.navigation = effect.navigation;
      if (effect.text.trim()) spoken = effect.text.trim();
      let toolText = effect.text;
      if (effect.pending && input.user) {
        const saved = await saveAssistantConfirmation({
          userId: input.user.id,
          tool: effect.pending.tool,
          payload: effect.pending.payload,
          summary: effect.pending.summary,
        });
        turn.pendingConfirmation = saved;
        toolText = `${effect.text} Aguardando a pessoa tocar em Confirmar. Não diga que já foi feito.`;
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: modelPayload(toolText, effect.cards, effect.refs),
      });
      if (effect.pending) {
        turn.reply = effect.text;
        return presentTurn(turn);
      }
    }
  }
  turn.reply = spoken || "Pode repetir em uma frase mais curta?";
  return presentTurn(turn);
}

export async function confirmAssistantTurn(input: {
  user: AssistantActor;
  token: string;
  audience?: AssistantAudience;
  cart: AssistantCartLine[];
  req?: unknown;
  res?: unknown;
  consume?: boolean;
}): Promise<AssistantTurn> {
  const audience = input.audience ?? (await resolveAssistantAudience(input.user));
  const taken = await takeAssistantConfirmation({
    token: input.token,
    userId: input.user.id,
    consume: input.consume !== false,
  });
  if (!taken.ok) {
    const reply =
      taken.reason === "expired"
        ? "Essa confirmação venceu. Peça de novo."
        : taken.reason === "used"
          ? "Essa confirmação já foi usada."
          : "Não encontrei essa confirmação.";
    return presentTurn(blankTurn(reply));
  }
  if (input.consume === false) return presentTurn(blankTurn(taken.confirmation.summary));
  const effect = await commitAssistantAction(taken.confirmation.tool, taken.confirmation.payload, {
    user: input.user,
    audience,
    cart: input.cart,
    req: input.req,
    res: input.res,
  });
  return presentTurn({
    reply: effect.text,
    cards: effect.cards,
    clientActions: effect.clientActions,
    navigation: effect.navigation,
  });
}

export async function cancelAssistantTurn(input: { user: AssistantActor; token: string }) {
  const taken = await takeAssistantConfirmation({
    token: input.token,
    userId: input.user.id,
  });
  if (!taken.ok && taken.reason !== "used") {
    return presentTurn(blankTurn("Nada foi alterado."));
  }
  return presentTurn(blankTurn("Cancelei. Nada foi alterado."));
}

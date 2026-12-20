/**
 * Usage simulation: virtual people use the Pediu API the way the app does,
 * starting from account creation, in three scenarios at the same time.
 *
 * 1. Customer: signs up, browses, saves an address, quotes and places orders,
 *    follows the order, hands the delivery code to the courier and reviews it.
 * 2. Merchant: signs up, opens a store, enables card on delivery, adds a menu
 *    (with add-on groups and a stock-tracked item), waits for approval and then
 *    accepts, prepares and readies the orders that arrive.
 * 3. Courier: signs up, sends the profile, waits for approval, goes online near
 *    the stores, accepts ride offers, picks up, sends GPS and completes with the
 *    customer's code.
 *
 * An admin account approves stores and couriers as they arrive.
 *
 * It only talks HTTP to a running API, so it exercises the same middleware,
 * validation, rate limits and transactions as production. At the end it checks
 * database invariants (no stuck orders, stock, one courier per order, unique
 * reviews, one earning per delivered order).
 *
 * Never point it at production: it creates many accounts and orders. It refuses
 * any non-local API unless SIM_ALLOW_REMOTE=1.
 *
 *   SIM_API_BASE_URL=http://127.0.0.1:3100 SIM_DATABASE_URL=postgresql://... \
 *   SIM_MERCHANTS=8 SIM_COURIERS=12 SIM_CUSTOMERS=60 pnpm simulate:usage
 */
import crypto from "node:crypto";
import fs from "node:fs";
import postgres from "postgres";
import { completeCnpj } from "../shared/br-documents";
import { courierSignupFixture, FULL_COURIER_CHECKLIST } from "./courier-fixture";
import { CONSENT_VERSION } from "../shared/legal";

// ---------------------------------------------------------------- settings

const API = (process.env.SIM_API_BASE_URL ?? "http://127.0.0.1:3100").replace(/\/$/, "");
if (
  process.env.SIM_ALLOW_REMOTE !== "1" &&
  !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API)
) {
  throw new Error(`Refusing to simulate against ${API}. Use a local API or set SIM_ALLOW_REMOTE=1.`);
}
const DATABASE_URL = process.env.SIM_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim() || "";

function intEnv(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
  return value;
}

const MERCHANTS = intEnv("SIM_MERCHANTS", 6);
const COURIERS = intEnv("SIM_COURIERS", 10);
const CUSTOMERS = intEnv("SIM_CUSTOMERS", 30);
const MAX_ORDERS_PER_CUSTOMER = Math.max(1, intEnv("SIM_MAX_ORDERS_PER_CUSTOMER", 2));
const SIGNUP_CONCURRENCY = Math.max(1, intEnv("SIM_SIGNUP_CONCURRENCY", 12));
const DEADLINE_MS = intEnv("SIM_DEADLINE_MS", 8 * 60_000);
const ADMIN_EMAIL = process.env.SIM_ADMIN_EMAIL ?? "admin@pediu.local";
const PASSWORD = process.env.SIM_PASSWORD ?? "Simulacao-Pediu-2026";
const SEED = intEnv("SIM_SEED", Date.now() % 2_147_483_647);
const REPORT_PATH = process.env.SIM_REPORT?.trim();
const STOCK_PER_TRACKED_ITEM = 40;
/** Share of ride offers a courier declines; raise it to stress accept/decline races. */
const REJECT_RATE = Number(process.env.SIM_REJECT_RATE ?? 0.05);

const runId = crypto.randomBytes(3).toString("hex");
const startedAt = Date.now();
const deadline = startedAt + DEADLINE_MS;

// Seeded PRNG so a run can be repeated with SIM_SEED.
let seedState = SEED >>> 0;
function rand() {
  seedState = (seedState + 0x6d2b79f5) >>> 0;
  let t = seedState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(items: readonly T[]) => items[Math.floor(rand() * items.length)];
const chance = (p: number) => rand() < p;
const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const think = (min = 150, max = 600) => sleep(between(min, max));
const money = (value: number) => (Math.round(value * 100) / 100).toFixed(2);
const timeLeft = () => deadline - Date.now();

// Avenida Paulista; every store and courier stays within a few km of it.
const CENTER = { latitude: -23.5614, longitude: -46.6559 };
function near(point: { latitude: number; longitude: number }, maxKm: number) {
  const distance = Math.sqrt(rand()) * maxKm;
  const angle = rand() * 2 * Math.PI;
  const dLat = (distance * Math.cos(angle)) / 111.32;
  const dLng = (distance * Math.sin(angle)) / (111.32 * Math.cos((point.latitude * Math.PI) / 180));
  return {
    latitude: Number((point.latitude + dLat).toFixed(6)),
    longitude: Number((point.longitude + dLng).toFixed(6)),
  };
}

// ---------------------------------------------------------------- metrics

type Outcome = { durations: number[]; errors: Map<string, number>; expected: Map<string, number> };
const metrics = new Map<string, Outcome>();
const findings = new Map<string, { count: number; example: string }>();
const counters = new Map<string, number>();

function outcome(path: string) {
  let entry = metrics.get(path);
  if (!entry) {
    entry = { durations: [], errors: new Map(), expected: new Map() };
    metrics.set(path, entry);
  }
  return entry;
}
function bump(name: string, by = 1) {
  counters.set(name, (counters.get(name) ?? 0) + by);
}
function finding(name: string, example: string) {
  const entry = findings.get(name);
  if (entry) entry.count += 1;
  else findings.set(name, { count: 1, example });
}

class ApiError extends Error {
  constructor(
    readonly path: string,
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

type CallOptions = {
  token?: string;
  mutation?: boolean;
  /** A refusal the scenario expects (lost race, expired offer). Not a failure. */
  expect?: (error: ApiError) => boolean;
};

async function call<T>(path: string, input: unknown, options: CallOptions = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const url = options.mutation
    ? `${API}/api/trpc/${path}`
    : input === undefined
      ? `${API}/api/trpc/${path}`
      : `${API}/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`;
  const began = performance.now();
  let status = 0;
  try {
    const response = await fetch(url, {
      method: options.mutation ? "POST" : "GET",
      headers,
      body: options.mutation ? JSON.stringify({ json: input ?? null }) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    status = response.status;
    const body: any = await response.json().catch(() => ({}));
    outcome(path).durations.push(performance.now() - began);
    if (!response.ok || body?.error) {
      const message = body?.error?.json?.message ?? body?.error?.message ?? `HTTP ${status}`;
      throw new ApiError(path, status, message, body?.error?.json?.data?.code);
    }
    return (body?.result?.data?.json ?? body?.result?.data) as T;
  } catch (raw) {
    const error =
      raw instanceof ApiError
        ? raw
        : new ApiError(path, status, raw instanceof Error ? `${raw.name}: ${raw.message}` : "network error");
    if (!(raw instanceof ApiError)) outcome(path).durations.push(performance.now() - began);
    const key = `${error.status} ${error.message}`.slice(0, 160);
    const bucket = options.expect?.(error) ? outcome(path).expected : outcome(path).errors;
    bucket.set(key, (bucket.get(key) ?? 0) + 1);
    throw error;
  }
}

async function pool<T>(items: T[], limit: number, worker: (item: T, index: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        await worker(items[index], index).catch(() => undefined);
      }
    }),
  );
}

// ---------------------------------------------------------------- shared state

type Product = {
  id: number;
  name: string;
  price: string;
  tracked: boolean;
  groups: Array<{ id: number; name: string; min: number; max: number; choices: Array<{ id: number; priceDelta: string }> }>;
};
type Store = { id: number; ownerToken: string; name: string; point: { latitude: number; longitude: number }; products: Product[] };
type PlacedOrder = {
  orderId: number;
  storeId: number;
  customerToken: string;
  paymentMethod: string;
  quotedTotal: string;
  trackedUnits: Map<number, number>;
  finalStatus?: string;
};

const approvedStores: Store[] = [];
const placedOrders = new Map<number, PlacedOrder>();
/** Code the customer tells the courier at the door. */
const deliveryCodes = new Map<number, string>();
const adminQueue: Array<() => Promise<void>> = [];
let adminToken = "";
let customersDone = false;

const emailFor = (role: string, index: number) => `sim-${runId}-${role}${index}@example.test`;
const phoneFor = (index: number) => `1199${String(1_000_000 + index).slice(-7)}`;
const notMine = (error: ApiError) =>
  error.status === 409 || /não está mais disponível|expirou|indisponível|já tem um motoboy|já foi aceito|já aceitou|recusou|não encontrada|primeiro/i.test(error.message);

async function signup(name: string, email: string, intent: "customer" | "merchant" | "courier", index: number) {
  const result = await call<{ token: string; user: { id: number } }>(
    "auth.signup",
    // The app's sign-up screen sends the accepted terms version; without it the
    // sample accounts showed the Terms and the Privacy Policy as "Pendente".
    { name, email, phone: phoneFor(index), password: PASSWORD, intent, acceptedLegalVersion: CONSENT_VERSION },
    { mutation: true },
  );
  bump(`signup:${intent}`);
  return result;
}

// ---------------------------------------------------------------- admin

async function adminLogin() {
  try {
    const created = await call<{ token: string }>(
      "auth.signup",
      { name: "Admin Simulação", email: ADMIN_EMAIL, password: PASSWORD },
      { mutation: true, expect: () => true },
    );
    adminToken = created.token;
  } catch {
    const logged = await call<{ token: string }>(
      "auth.login",
      { email: ADMIN_EMAIL, password: PASSWORD },
      { mutation: true },
    );
    adminToken = logged.token;
  }
  const me = await call<{ role?: string } | null>("auth.me", undefined, { token: adminToken });
  if (me?.role !== "admin") throw new Error(`${ADMIN_EMAIL} is not an admin (role ${me?.role}). Add it to ADMIN_EMAILS.`);
}

async function adminWorker(stop: () => boolean) {
  while (!stop() || adminQueue.length) {
    const task = adminQueue.shift();
    if (!task) {
      await sleep(250);
      continue;
    }
    await think(300, 900); // reading the documents
    await task().catch(() => undefined);
  }
}

// ---------------------------------------------------------------- merchant

async function runMerchant(index: number) {
  const name = `Loja Simulada ${index + 1}`;
  const market = index % 5 === 4;
  const { token } = await signup(`Lojista ${index + 1}`, emailFor("m", index), "merchant", index);
  const point = near(CENTER, 3);
  await think();
  await call(
    "pediu.stores.create",
    {
      name,
      phone: phoneFor(500 + index),
      address: `Rua Simulada, ${100 + index} - Bela Vista, São Paulo - SP`,
      pixKey: `${phoneFor(500 + index)}`,
      deliveryFee: money(between(3, 8)),
      deliveryRadiusKm: "8.00",
      latitude: point.latitude,
      longitude: point.longitude,
      kind: market ? "market" : "restaurant",
      legalName: `${name} LTDA`,
      taxIdKind: "cnpj",
      taxId: completeCnpj(`1234567800${String(index % 100).padStart(2, "0")}`),
      responsibleName: `Lojista ${index + 1}`,
      prepMinutes: between(10, 30),
    },
    { token, mutation: true },
  );
  const mine = await call<{ id: number; approvalStatus?: string } | null>("pediu.stores.mine", undefined, { token });
  if (!mine?.id) throw new Error("store not found after create");
  if (mine.approvalStatus && mine.approvalStatus !== "pending")
    finding("New store is not pending review", `store ${mine.id} started as ${mine.approvalStatus}`);
  await call("pediu.stores.deliverySettings", { cardCreditEnabled: true, cardDebitEnabled: true }, { token, mutation: true });

  // A market sells groceries by weight, by unit and by pack, so the sample
  // market store can be used to test those (R2-73); restaurants keep the
  // burger with required add-ons, and some also sell pizza.
  const marketMenu = [
    { name: "Banana prata", category: "Hortifruti", description: "Preço por kg; o peso final pode variar um pouco", price: "6.90", saleUnit: "kg" as const },
    { name: "Tomate italiano", category: "Hortifruti", description: "Preço por kg", price: money(between(8, 11)), saleUnit: "kg" as const },
    { name: "Arroz tipo 1 5 kg", category: "Mercearia", description: "Pacote de 5 kg", price: money(between(24, 30)) },
    { name: "Ovos brancos", category: "Mercearia", description: "Caixa com 12", price: "14.90", saleUnit: "pack" as const, packSize: "12" },
    { name: "Leite integral 1 L", category: "Frios e laticínios", description: "Caixinha de 1 litro", price: "5.49" },
    { name: `Refrigerante lata (${name})`, category: "Bebidas", description: "350 ml", price: "6.00", inventoryTracked: true, stockQuantity: STOCK_PER_TRACKED_ITEM },
  ];
  const restaurantMenu = [
    {
      name: `X-Burguer da ${name}`,
      category: "Lanches",
      description: "Pão, carne 160 g e queijo",
      price: money(between(22, 32) + 0.9),
      optionGroups: [
        { name: "Ponto da carne", required: true, minChoices: 1, maxChoices: 1, choices: [{ name: "Ao ponto", priceDelta: "0.00" }, { name: "Bem passado", priceDelta: "0.00" }] },
        { name: "Adicionais", required: false, minChoices: 0, maxChoices: 3, choices: [{ name: "Bacon", priceDelta: "4.00" }, { name: "Cheddar", priceDelta: "3.00" }, { name: "Ovo", priceDelta: "2.50" }, { name: "Cebola crispy", priceDelta: "2.00" }] },
      ],
    },
    { name: `Refrigerante lata (${name})`, category: "Bebidas", description: "350 ml", price: "6.00", inventoryTracked: true, stockQuantity: STOCK_PER_TRACKED_ITEM },
    { name: `Batata frita (${name})`, category: "Porções", description: "Porção média", price: money(between(12, 18)) },
    { name: `Açaí 500 ml (${name})`, category: "Doces", description: "Com granola e banana", price: money(between(16, 22)) },
    ...(index % 2 === 1
      ? [{ name: `Pizza margherita (${name})`, category: "Pizza", description: "Molho de tomate, muçarela e manjericão", price: money(between(38, 52)) }]
      : []),
  ];
  const menu: Array<Record<string, unknown>> = market ? marketMenu : restaurantMenu;
  for (const item of menu) {
    await think(100, 300);
    await call("pediu.products.create", { storeId: mine.id, ...item }, { token, mutation: true });
  }
  const products = await call<Array<{ id: number; name: string; price: string; inventoryTracked: number }>>(
    "pediu.products.mine",
    { storeId: mine.id },
    { token },
  );
  const detailed: Product[] = [];
  for (const product of products) {
    const detail = await call<{ options: Array<{ id: number; name: string; minChoices: number; maxChoices: number; choices: Array<{ id: number; priceDelta: string }> }> }>(
      "pediu.products.detail",
      { productId: product.id },
      { token },
    );
    detailed.push({
      id: product.id,
      name: product.name,
      price: product.price,
      tracked: Boolean(product.inventoryTracked),
      groups: detail.options.map((group) => ({ id: group.id, name: group.name, min: group.minChoices, max: group.maxChoices, choices: group.choices })),
    });
  }
  bump("merchant:onboarded");

  // A store under review must not be on sale yet.
  const early = await call<unknown>("pediu.marketplace.store", { storeId: mine.id }).catch(() => null);
  if (early && (early as any).store) finding("Pending store visible to customers", `store ${mine.id}`);

  const store: Store = { id: mine.id, ownerToken: token, name, point, products: detailed };
  await new Promise<void>((resolve) => {
    adminQueue.push(async () => {
      await call("admin.storeReview", { storeId: store.id, decision: "approved" }, { token: adminToken, mutation: true });
      bump("admin:storeApproved");
      resolve();
    });
  });
  approvedStores.push(store);
  await merchantOperate(store);
}

async function merchantOperate(store: Store) {
  const handled = new Map<number, string>();
  const readySince = new Map<number, number>();
  while (timeLeft() > 0) {
    const orders = await call<Array<{ id: number; status: string; paymentMethod?: string }>>(
      "pediu.orders.storeMine",
      { limit: 50, offset: 0 },
      { token: store.ownerToken },
    ).catch(() => []);
    let open = 0;
    for (const order of orders) {
      const placed = placedOrders.get(order.id);
      if (placed?.paymentMethod === "pix" && order.status === "Pendente")
        finding("Unpaid PIX order visible to the store", `order ${order.id}`);
      if (order.status === "Entregue" || order.status === "Cancelado") continue;
      open += 1;
      if (handled.get(order.id) === order.status) {
        // Ready but no courier yet: call one again, like the store's button.
        const since = readySince.get(order.id);
        if (order.status === "Pronto" && since && Date.now() - since > 12_000) {
          readySince.set(order.id, Date.now());
          await call("pediu.experience.delivery.broadcast", { orderId: order.id }, {
            token: store.ownerToken,
            mutation: true,
            expect: (error) => /já tem um motoboy|não está/i.test(error.message),
          }).then(() => bump("merchant:rebroadcast")).catch(() => undefined);
        }
        continue;
      }
      const next =
        order.status === "Pendente"
          ? chance(0.07) ? "Cancelado" : "Aceito"
          : order.status === "Aceito"
            ? "Preparando"
            : order.status === "Preparando"
              ? "Pronto"
              : null;
      handled.set(order.id, order.status);
      if (!next) continue;
      await think(200, 700);
      await call("pediu.orders.status", { orderId: order.id, status: next }, {
        token: store.ownerToken,
        mutation: true,
        // The customer may cancel at the same moment.
        expect: (error) => /Cancelado|transi|não pode|mudou durante/i.test(error.message),
      })
        .then(() => {
          bump(`merchant:${next}`);
          if (next === "Pronto") readySince.set(order.id, Date.now());
        })
        .catch(() => handled.delete(order.id));
    }
    if (customersDone && open === 0) return;
    await sleep(700);
  }
}

// ---------------------------------------------------------------- courier

async function runCourier(index: number) {
  const name = `Motoboy ${index + 1}`;
  const { token } = await signup(name, emailFor("c", index), "courier", 1000 + index);
  await think();
  const vehicleType = pick(["moto", "moto", "moto", "bike", "car"] as const);
  const profile = await call<{ id: number; status: string }>(
    "pediu.courier.profile.register",
    {
      ...courierSignupFixture(1000 + index, vehicleType),
      vehiclePlate: vehicleType === "bike" ? undefined : `SIM${String(index).padStart(4, "0")}`.slice(0, 7),
      phone: phoneFor(1000 + index),
      pixKey: emailFor("c", index),
      workArea: "Centro e Paulista",
      workHours: "Seg a sáb, 11h às 23h",
    },
    { token, mutation: true },
  );
  if (profile.status !== "pending") finding("New courier is not pending review", `profile ${profile.id} started as ${profile.status}`);

  // Offline couriers in review must not get rides.
  const early = await call<unknown[]>("pediu.courier.offers", undefined, { token }).catch(() => []);
  if (early.length) finding("Courier under review received offers", `profile ${profile.id}`);

  await new Promise<void>((resolve) => {
    adminQueue.push(async () => {
      // Simulated couriers send valid test documents; the admin ticks the whole checklist.
      await call("admin.courierReview", { profileId: profile.id, status: "approved", checklist: FULL_COURIER_CHECKLIST }, { token: adminToken, mutation: true });
      bump("admin:courierApproved");
      resolve();
    });
  });
  const approved = await call<{ status: string }>("pediu.courier.profile.mine", undefined, { token });
  if (approved.status !== "approved") finding("Approved courier does not see approval", `profile ${profile.id}: ${approved.status}`);
  await call("pediu.courier.profile.locationConsent", { accepted: true }, { token, mutation: true });
  let position = near(CENTER, 3);
  await call("pediu.courier.profile.availability", { value: "available", ...position }, { token, mutation: true });
  bump("courier:online");
  await courierOperate(token, index, () => position, (next) => (position = next));
}

async function courierOperate(
  token: string,
  index: number,
  where: () => { latitude: number; longitude: number },
  moveTo: (point: { latitude: number; longitude: number }) => void,
) {
  while (timeLeft() > 0) {
    const offers = await call<Array<{ id: number; orderId: number }>>("pediu.courier.offers", undefined, { token }).catch(() => []);
    if (!offers.length) {
      if (customersDone && [...placedOrders.values()].every((order) => order.finalStatus)) return;
      await sleep(between(500, 900));
      continue;
    }
    const offer = offers[0];
    await think(150, 500); // reading the ride
    if (chance(REJECT_RATE)) {
      await call("pediu.courier.rejectOffer", { offerId: offer.id }, { token, mutation: true, expect: notMine }).catch(() => undefined);
      bump("courier:rejected");
      continue;
    }
    try {
      const result = await call<{ offer: { status: string }; assignment?: { status: string } }>(
        "pediu.courier.acceptOffer",
        { offerId: offer.id },
        { token, mutation: true, expect: notMine },
      );
      if (result.offer.status !== "accepted" || !result.assignment) {
        // The app treats any success as "the ride is yours" and opens the ride tab.
        finding("Accept answered OK for a ride another courier won", `offer ${offer.id} came back ${result.offer.status} without assignment`);
        bump("courier:lostRace");
        continue;
      }
    } catch {
      bump("courier:lostRace");
      continue;
    }
    bump("courier:accepted");
    const orderId = offer.orderId;
    const delivered = await deliver(token, orderId, where, moveTo).catch(() => false);
    if (!delivered) {
      // Still holding the order: a real courier would not take new rides now.
      bump("courier:stoppedWithOpenDelivery");
      return;
    }
    const after = await call<{ availability: string }>("pediu.courier.profile.mine", undefined, { token }).catch(() => null);
    if (after && after.availability !== "available") {
      finding("Courier stays busy after finishing a delivery", `courier ${index + 1}: ${after.availability}; had to go online again`);
      await call("pediu.courier.profile.availability", { value: "available", ...where() }, { token, mutation: true }).catch(() => undefined);
    }
  }
}

async function deliver(
  token: string,
  orderId: number,
  where: () => { latitude: number; longitude: number },
  moveTo: (point: { latitude: number; longitude: number }) => void,
): Promise<boolean> {
  const store = approvedStores.find((item) => item.id === placedOrders.get(orderId)?.storeId);
  await think(300, 900);
  await call("pediu.experience.delivery.arrive", { orderId }, { token, mutation: true });
  await think(200, 600);
  await call("pediu.experience.delivery.pickup", { orderId }, { token, mutation: true });
  for (let step = 0; step < 2; step += 1) {
    const next = near(store?.point ?? where(), 2);
    moveTo(next);
    await call(
      "pediu.experience.delivery.location",
      { orderId, ...next, etaMinutes: between(4, 20), idempotencyKey: `sim-loc-${runId}-${orderId}-${step}` },
      { token, mutation: true },
    ).catch(() => undefined);
    await think(200, 500);
  }
  let code = deliveryCodes.get(orderId);
  for (let wait = 0; !code && wait < 40 && timeLeft() > 0; wait += 1) {
    await sleep(500);
    code = deliveryCodes.get(orderId);
  }
  if (!code) {
    finding("Customer never saw the delivery code", `order ${orderId}`);
    return false;
  }
  const placed = placedOrders.get(orderId);
  // Cash and card are collected at the door: the app asks "Recebi o pagamento".
  const collectOnDelivery = ["cash", "card_credit", "card_debit"].includes(placed?.paymentMethod ?? "");
  const doubleTap = chance(0.1);
  const complete = () =>
    call<{ status: string }>(
      "pediu.experience.delivery.complete",
      { orderId, code, cashReceived: collectOnDelivery ? true : undefined },
      { token, mutation: true },
    );
  const results = await Promise.allSettled(doubleTap ? [complete(), complete()] : [complete()]);
  const delivered = results.some((result) => result.status === "fulfilled" && result.value.status === "Entregue");
  if (delivered) bump("courier:delivered");
  if (doubleTap && results.some((result) => result.status === "rejected"))
    finding("Double tap on 'Entregar' failed one of the requests", `order ${orderId}`);
  return delivered;
}

// ---------------------------------------------------------------- customer

async function runCustomer(index: number) {
  const { token } = await signup(`Cliente ${index + 1}`, emailFor("u", index), "customer", 2000 + index);
  await think();
  await call("pediu.marketplace.products", undefined).catch(() => []);
  await call("pediu.marketplace.search", { query: pick(["burguer", "açaí", "batata", "refrigerante"]) }).catch(() => undefined);
  const orders = between(1, MAX_ORDERS_PER_CUSTOMER);
  for (let n = 0; n < orders && timeLeft() > 60_000; n += 1) {
    const store = pick(approvedStores);
    await call("pediu.marketplace.store", { storeId: store.id }).catch(() => undefined);
    const home = near(store.point, 3);
    const addressId = await call<number>(
      "pediu.addresses.create",
      {
        label: n === 0 ? "Casa" : `Endereço ${n + 1}`,
        recipientName: `Cliente ${index + 1}`,
        street: "Rua da Simulação",
        number: String(between(1, 999)),
        neighborhood: "Bela Vista",
        city: "São Paulo",
        state: "SP",
        postalCode: "01310100",
        latitude: String(home.latitude),
        longitude: String(home.longitude),
        isDefault: n === 0,
      },
      { token, mutation: true },
    );
    await placeOrder(token, store, addressId, index);
  }
}

function buildCart(store: Store) {
  const count = between(1, 3);
  const chosen = new Map<number, Product>();
  while (chosen.size < count) {
    const product = pick(store.products);
    chosen.set(product.id, product);
  }
  return [...chosen.values()].map((product) => {
    const optionIds: number[] = [];
    let unit = Number(product.price);
    for (const group of product.groups) {
      const wanted = Math.min(group.max, Math.max(group.min, between(group.min, Math.min(group.max, 2))));
      const shuffled = [...group.choices].sort(() => rand() - 0.5).slice(0, wanted);
      for (const choice of shuffled) {
        optionIds.push(choice.id);
        unit += Number(choice.priceDelta);
      }
    }
    return {
      product,
      quantity: product.tracked ? between(1, 3) : between(1, 2),
      optionIds,
      unitPrice: money(unit),
    };
  });
}

async function placeOrder(token: string, store: Store, addressId: number, index: number) {
  const cart = buildCart(store);
  const items = cart.map((line) => ({ productId: line.product.id, quantity: line.quantity, optionIds: line.optionIds.length ? line.optionIds : undefined }));
  // Like the app, the tip goes into the quote, so its total already includes it.
  const tipAmount = chance(0.3) ? between(2, 6) : 0;
  await think(300, 900); // looking at the bag
  const quote = await call<{ total: string; subtotal?: string; deliveryFee?: string }>(
    "pediu.checkout.quote",
    { storeId: store.id, addressId, items, tipAmount },
    { token },
  );
  const expectedSubtotal = cart.reduce((sum, line) => sum + Number(line.unitPrice) * line.quantity, 0);
  if (quote.subtotal && Math.abs(Number(quote.subtotal) - expectedSubtotal) > 0.009)
    finding("Quote subtotal differs from menu prices", `store ${store.id}: quote ${quote.subtotal}, menu ${money(expectedSubtotal)}`);

  const paymentMethod = pick(["cash", "cash", "cash", "card_credit", "card_credit", "card_debit", "pix"] as const);
  const idempotencyKey = `sim-${runId}-u${index}-${crypto.randomBytes(4).toString("hex")}`;
  const body = {
    idempotencyKey,
    storeId: store.id,
    total: quote.total,
    paymentMethod,
    addressId,
    changeFor: paymentMethod === "cash" ? money(Math.ceil(Number(quote.total) / 50) * 50 + 50) : undefined,
    tipAmount: tipAmount || undefined,
    items: cart.map((line) => ({
      productId: line.product.id,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      optionIds: line.optionIds.length ? line.optionIds : undefined,
      note: chance(0.2) ? "Sem cebola, por favor" : undefined,
    })),
  };
  const create = () =>
    call<{ orderId: number; status: string }>("pediu.orders.create", body, {
      token,
      mutation: true,
      expect: (error) => /esgot|estoque|disponível/i.test(error.message),
    });
  const doubleTap = chance(0.1);
  const attempts = await Promise.allSettled(doubleTap ? [create(), create()] : [create()]);
  const created = attempts.find((attempt) => attempt.status === "fulfilled") as PromiseFulfilledResult<{ orderId: number; status: string }> | undefined;
  if (!created) {
    const reason = (attempts[0] as PromiseRejectedResult).reason as ApiError;
    if (/esgot|estoque|disponível/i.test(reason?.message ?? "")) bump("customer:outOfStock");
    return;
  }
  if (doubleTap) {
    const ids = attempts.filter((a) => a.status === "fulfilled").map((a) => (a as PromiseFulfilledResult<{ orderId: number }>).value.orderId);
    if (new Set(ids).size > 1) finding("Double tap on 'Fazer pedido' created two orders", `orders ${ids.join(", ")}`);
    if (attempts.some((a) => a.status === "rejected")) finding("Double tap on 'Fazer pedido' failed one of the requests", idempotencyKey);
  }
  const orderId = created.value.orderId;
  const trackedUnits = new Map<number, number>();
  for (const line of cart) if (line.product.tracked) trackedUnits.set(line.product.id, line.quantity);
  const placed: PlacedOrder = { orderId, storeId: store.id, customerToken: token, paymentMethod, quotedTotal: quote.total, trackedUnits };
  placedOrders.set(orderId, placed);
  bump(`customer:ordered:${paymentMethod}`);

  if (paymentMethod === "pix") {
    // Manual PIX is never confirmed here: the person gives up and cancels.
    await think(1000, 2500);
    await call("pediu.orders.status", { orderId, status: "Cancelado" }, { token, mutation: true }).catch(() => undefined);
  } else if (chance(0.05)) {
    await think(300, 1500);
    await call("pediu.orders.status", { orderId, status: "Cancelado" }, {
      token,
      mutation: true,
      expect: (error) => /transi|não pode|cancel/i.test(error.message),
    })
      .then(() => bump("customer:cancelled"))
      .catch(() => undefined);
  }
  await followOrder(placed);
}

async function followOrder(placed: PlacedOrder) {
  let lastStatus = "";
  while (timeLeft() > 0) {
    const order = await call<{ status: string; total: string; deliveryCode?: string | null }>(
      "pediu.orders.get",
      { orderId: placed.orderId },
      { token: placed.customerToken },
    ).catch(() => null);
    if (order) {
      if (order.total !== placed.quotedTotal) finding("Order total differs from the quote", `order ${placed.orderId}: ${order.total} vs ${placed.quotedTotal}`);
      if (order.status !== lastStatus) lastStatus = order.status;
      if (order.status === "A caminho" && order.deliveryCode) deliveryCodes.set(placed.orderId, order.deliveryCode);
      if (order.status === "Entregue" || order.status === "Cancelado") {
        placed.finalStatus = order.status;
        break;
      }
    }
    await sleep(900);
  }
  if (!placed.finalStatus) return;
  if (placed.finalStatus === "Entregue") {
    bump("customer:received");
    await think(300, 1200);
    const review = {
      orderId: placed.orderId,
      target: "store" as const,
      rating: between(3, 5),
      comment: pick(["Chegou quentinho", "Rápido!", "Muito bom", "Bem embalado"]),
      idempotencyKey: `sim-review-${runId}-${placed.orderId}`,
    };
    await call("pediu.experience.reviews.create", review, { token: placed.customerToken, mutation: true }).then(() => bump("customer:reviewed")).catch(() => undefined);
    // Second tap with a fresh key: must be refused, not duplicated.
    await call("pediu.experience.reviews.create", { ...review, idempotencyKey: `${review.idempotencyKey}-again` }, {
      token: placed.customerToken,
      mutation: true,
      expect: (error) => error.status === 409 || /já|avali/i.test(error.message),
    })
      .then(() => finding("Second review of the same order was accepted", `order ${placed.orderId}`))
      .catch(() => undefined);
  }
}

// ---------------------------------------------------------------- invariants

async function checkInvariants() {
  if (!DATABASE_URL) return [{ check: "database invariants", ok: false, detail: "SIM_DATABASE_URL not set; skipped" }];
  const sql = postgres(DATABASE_URL, { max: 2, onnotice: () => undefined });
  const ids = [...placedOrders.keys()];
  const results: Array<{ check: string; ok: boolean; detail: string }> = [];
  try {
    if (!ids.length) return [{ check: "orders placed", ok: false, detail: "no orders were placed" }];
    const statuses = await sql<{ status: string; count: number }[]>`
      select status, count(*)::int as count from pediu_orders where id in ${sql(ids)} group by status order by status`;
    const stuck = statuses.filter((row) => row.status !== "Entregue" && row.status !== "Cancelado");
    results.push({
      check: "every order ended delivered or cancelled",
      ok: stuck.length === 0,
      detail: statuses.map((row) => `${row.status}: ${row.count}`).join(", "),
    });

    const multiAccepted = await sql<{ orderId: number; count: number }[]>`
      select "orderId", count(*)::int as count from pediu_delivery_offers
      where "orderId" in ${sql(ids)} and status = 'accepted' group by "orderId" having count(*) > 1`;
    results.push({ check: "at most one accepted offer per order", ok: multiAccepted.length === 0, detail: `${multiAccepted.length} orders with more than one` });

    const assignments = await sql<{ orderId: number; count: number }[]>`
      select "orderId", count(*)::int as count from pediu_delivery_assignments
      where "orderId" in ${sql(ids)} group by "orderId" having count(*) > 1`;
    results.push({ check: "one courier assignment per order", ok: assignments.length === 0, detail: `${assignments.length} orders with more than one` });

    const deliveredNoAssignment = await sql<{ id: number }[]>`
      select o.id from pediu_orders o
      left join pediu_delivery_assignments a on a."orderId" = o.id
      where o.id in ${sql(ids)} and o.status = 'Entregue' and o."fulfillmentMode" = 'delivery' and a.id is null`;
    results.push({ check: "every delivered order had a courier", ok: deliveredNoAssignment.length === 0, detail: `${deliveredNoAssignment.length} without courier` });

    const events = await sql<{ orderId: number; seq: string }[]>`
      select "orderId", string_agg("eventType", '>' order by id) as seq from pediu_delivery_events
      where "orderId" in ${sql(ids)} group by "orderId"`;
    // "Motoboy na loja" is recorded when the courier taps "Cheguei na loja"; it is optional.
    const goodDelivered = new Set([
      "Pendente>Aceito>Preparando>Pronto>A caminho>Entregue",
      "Pendente>Aceito>Preparando>Pronto>Motoboy na loja>A caminho>Entregue",
    ]);
    const deliveredIds = new Set(
      (await sql<{ id: number }[]>`select id from pediu_orders where id in ${sql(ids)} and status = 'Entregue'`).map((row) => row.id),
    );
    const badSeq = events.filter((row) => deliveredIds.has(row.orderId) && !goodDelivered.has(row.seq));
    results.push({
      check: "delivered orders followed every status in order",
      ok: badSeq.length === 0,
      detail: badSeq.length ? `e.g. order ${badSeq[0].orderId}: ${badSeq[0].seq}` : `${deliveredIds.size} delivered orders checked`,
    });

    const tracked = await sql<{ id: number; stockQuantity: number; reservedQuantity: number }[]>`
      select p.id, p."stockQuantity", p."reservedQuantity" from pediu_products p
      where p."storeId" in ${sql(approvedStores.map((store) => store.id).concat([-1]))} and p."inventoryTracked" = 1`;
    const sold = new Map<number, number>();
    for (const order of placedOrders.values())
      if (order.finalStatus === "Entregue") for (const [productId, units] of order.trackedUnits) sold.set(productId, (sold.get(productId) ?? 0) + units);
    const stockProblems = tracked.filter(
      (row) => row.reservedQuantity !== 0 || row.stockQuantity !== STOCK_PER_TRACKED_ITEM - (sold.get(row.id) ?? 0),
    );
    results.push({
      check: "stock = initial − delivered units, nothing left reserved",
      ok: stockProblems.length === 0,
      detail: stockProblems.length
        ? stockProblems.slice(0, 3).map((row) => `product ${row.id}: stock ${row.stockQuantity}, reserved ${row.reservedQuantity}, expected ${STOCK_PER_TRACKED_ITEM - (sold.get(row.id) ?? 0)}`).join("; ")
        : `${tracked.length} tracked products`,
    });

    const reviewDupes = await sql<{ count: number }[]>`
      select count(*)::int as count from (
        select 1 from pediu_order_reviews where "orderId" in ${sql(ids)}
        group by "orderId", "userId", target, "productId" having count(*) > 1) d`;
    results.push({ check: "no duplicate reviews", ok: reviewDupes[0].count === 0, detail: `${reviewDupes[0].count} duplicates` });

    const earnings = await sql<{ delivered: number; earned: number; dupes: number }[]>`
      select
        (select count(*)::int from pediu_orders where id in ${sql(ids)} and status = 'Entregue' and "fulfillmentMode" = 'delivery') as delivered,
        (select count(distinct "orderId")::int from pediu_courier_earnings where "orderId" in ${sql(ids)}) as earned,
        (select count(*)::int from (select 1 from pediu_courier_earnings where "orderId" in ${sql(ids)} group by "orderId" having count(*) > 1) d) as dupes`;
    results.push({
      check: "one courier earning per delivered order",
      ok: earnings[0].delivered === earnings[0].earned && earnings[0].dupes === 0,
      detail: `${earnings[0].delivered} delivered, ${earnings[0].earned} with earnings, ${earnings[0].dupes} duplicated`,
    });

    const offerless = await sql<{ count: number }[]>`
      select count(*)::int as count from pediu_orders o where o.id in ${sql(ids)} and o.status = 'Pronto'`;
    results.push({ check: "no order left waiting for a courier", ok: offerless[0].count === 0, detail: `${offerless[0].count} still ready` });
  } finally {
    await sql.end({ timeout: 5 });
  }
  return results;
}

// ---------------------------------------------------------------- report

function percentile(values: number[], p: number) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

async function main() {
  console.log(`Simulation ${runId} against ${API}: ${MERCHANTS} merchants, ${COURIERS} couriers, ${CUSTOMERS} customers (seed ${SEED}).`);
  const ready = await fetch(`${API}/api/readyz`).then((response) => response.ok).catch(() => false);
  if (!ready) throw new Error(`${API} is not ready`);
  await adminLogin();

  let onboardingDone = false;
  const admin = adminWorker(() => onboardingDone);

  // Merchants and couriers start together; customers wait for a store on sale.
  const merchants = pool(Array.from({ length: MERCHANTS }, (_, i) => i), SIGNUP_CONCURRENCY, (i) => runMerchant(i));
  const couriers = pool(Array.from({ length: COURIERS }, (_, i) => i), SIGNUP_CONCURRENCY, (i) => runCourier(i));
  while (!approvedStores.length && timeLeft() > 0) await sleep(200);
  const customers = pool(Array.from({ length: CUSTOMERS }, (_, i) => i), SIGNUP_CONCURRENCY, (i) => runCustomer(i)).then(() => {
    customersDone = true;
  });

  // Stop the admin once everyone who asked for a review got one.
  const onboardWatch = (async () => {
    while (timeLeft() > 0) {
      const approvedCouriers = counters.get("admin:courierApproved") ?? 0;
      const approvedTotal = (counters.get("admin:storeApproved") ?? 0) + approvedCouriers;
      const asked = (counters.get("signup:merchant") ?? 0) + (counters.get("signup:courier") ?? 0);
      if (approvedTotal >= asked && asked >= MERCHANTS + COURIERS) break;
      await sleep(500);
    }
    onboardingDone = true;
  })();

  await Promise.all([merchants, couriers, customers, onboardWatch, admin]);
  const elapsed = (Date.now() - startedAt) / 1000;
  const invariants = await checkInvariants();

  const rows = [...metrics.entries()]
    .map(([path, entry]) => {
      const failed = [...entry.errors.values()].reduce((a, b) => a + b, 0);
      const expected = [...entry.expected.values()].reduce((a, b) => a + b, 0);
      return {
        path,
        calls: entry.durations.length,
        failed,
        expected,
        p50: Math.round(percentile(entry.durations, 50)),
        p95: Math.round(percentile(entry.durations, 95)),
        max: Math.round(Math.max(0, ...entry.durations)),
      };
    })
    .sort((a, b) => b.calls - a.calls);
  const totalCalls = rows.reduce((sum, row) => sum + row.calls, 0);
  const totalFailed = rows.reduce((sum, row) => sum + row.failed, 0);
  const orders = [...placedOrders.values()];
  const summary = {
    runId,
    seed: SEED,
    api: API,
    elapsedSeconds: Number(elapsed.toFixed(1)),
    people: { merchants: MERCHANTS, couriers: COURIERS, customers: CUSTOMERS },
    totals: {
      calls: totalCalls,
      failedCalls: totalFailed,
      requestsPerSecond: Number((totalCalls / elapsed).toFixed(1)),
      orders: orders.length,
      delivered: orders.filter((order) => order.finalStatus === "Entregue").length,
      cancelled: orders.filter((order) => order.finalStatus === "Cancelado").length,
      unfinished: orders.filter((order) => !order.finalStatus).length,
    },
    counters: Object.fromEntries([...counters.entries()].sort()),
    endpoints: rows,
    errors: Object.fromEntries(
      [...metrics.entries()].filter(([, entry]) => entry.errors.size).map(([path, entry]) => [path, Object.fromEntries(entry.errors)]),
    ),
    expectedRefusals: Object.fromEntries(
      [...metrics.entries()].filter(([, entry]) => entry.expected.size).map(([path, entry]) => [path, Object.fromEntries(entry.expected)]),
    ),
    findings: Object.fromEntries(findings),
    invariants,
  };

  console.log(`\nFinished in ${summary.elapsedSeconds}s: ${totalCalls} calls (${summary.totals.requestsPerSecond}/s), ${totalFailed} unexpected failures.`);
  console.log(`Orders: ${summary.totals.orders} placed, ${summary.totals.delivered} delivered, ${summary.totals.cancelled} cancelled, ${summary.totals.unfinished} unfinished.`);
  console.table(rows.slice(0, 30));
  if (Object.keys(summary.errors).length) console.log("Unexpected errors:", JSON.stringify(summary.errors, null, 2));
  if (findings.size) console.log("Findings:", JSON.stringify(summary.findings, null, 2));
  console.table(invariants);
  if (REPORT_PATH) fs.writeFileSync(REPORT_PATH, JSON.stringify(summary, null, 2));

  const broken = invariants.filter((row) => !row.ok).length;
  if (totalFailed || broken || summary.totals.unfinished) process.exitCode = 1;
}

void main().catch((error) => {
  console.error(`Simulation failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});

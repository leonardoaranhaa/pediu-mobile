// Browser helper for QA agents: drives the Pediu web build (http://localhost:8081)
// the way a person would, and keeps evidence (screenshots, console errors).
//
//   const { open } = require("./qa/agents/lib.cjs");
//   const me = await open("cliente-noturno", { scheme: "dark", theme: "sunset" });
//   await me.go("/");
//   console.log(await me.visible());          // what is on screen right now
//   await me.tap("Entrar");
//   await me.field("E-mail", "x@example.test");
//   await me.shot("login-preenchido");        // .qa/shots/<persona>/NN-login-preenchido.png
//   await me.close();
//
// Each call to open() is one person on one device. Open two at once to play
// customer and merchant side by side. Sessions are saved in .qa/state/<name>.json
// so the next script continues logged in (pass { fresh: true } to start over).
const fs = require("fs");
const path = require("path");
const { chromium, devices } = require("playwright");

const ROOT = path.resolve(__dirname, "../..");
const BASE = process.env.QA_APP_URL || "http://localhost:8081";
const DEVICES = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  "small-phone": { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 } },
};

let browserPromise;
function browser() {
  browserPromise ??= chromium.launch({ headless: true });
  return browserPromise;
}

/**
 * @param {string} name persona or role name, used for files
 * @param {{ device?: keyof typeof DEVICES, scheme?: "light"|"dark", theme?: "classic"|"ocean"|"sunset",
 *           fresh?: boolean, skipIntro?: boolean, geo?: {latitude:number, longitude:number},
 *           fontScale?: number }} options
 */
async function open(name, options = {}) {
  const { device = "phone", scheme, theme, fresh = false, skipIntro = false, geo, fontScale } = options;
  const shotsDir = path.join(ROOT, ".qa/shots", name);
  const stateDir = path.join(ROOT, ".qa/state");
  fs.mkdirSync(shotsDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  const statePath = path.join(stateDir, `${name}.json`);
  if (fresh && fs.existsSync(statePath)) fs.rmSync(statePath);

  // "Large text" is simulated like the phone's Display Zoom: fewer logical
  // pixels, drawn bigger. React Native web lays this out correctly (CSS zoom does not).
  const base = DEVICES[device];
  const viewport = fontScale
    ? { width: Math.round(base.viewport.width / fontScale), height: Math.round(base.viewport.height / fontScale) }
    : base.viewport;
  const ctx = await (await browser()).newContext({
    ...base,
    viewport,
    deviceScaleFactor: fontScale ?? 1,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    colorScheme: scheme ?? "light",
    ...(fs.existsSync(statePath) ? { storageState: statePath } : {}),
    ...(geo ? { geolocation: geo, permissions: ["geolocation"] } : {}),
  });
  await ctx.addInitScript(
    ([scheme, theme, skipIntro]) => {
      try {
        if (scheme) localStorage.setItem("pediu:appearance-mode", scheme);
        if (theme) {
          localStorage.setItem("pediu:app-theme:visitor", theme);
          for (const k of Object.keys(localStorage)) if (k.startsWith("pediu:app-theme")) localStorage.setItem(k, theme);
        }
        if (skipIntro) {
          localStorage.setItem("pediu:onboarding-complete", "1");
          localStorage.setItem("pediu:tour:customer-home:v1", "done");
        }
      } catch {}
    },
    [scheme, theme, skipIntro],
  );
  const page = await ctx.newPage();
  const errors = [];
  const failedRequests = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message.slice(0, 300)));
  page.on("response", (r) => {
    if (r.status() >= 500 && r.url().includes(":3000")) failedRequests.push(`${r.status()} ${r.url().slice(0, 160)}`);
  });
  let n = fs.readdirSync(shotsDir).length;

  const me = {
    page,
    context: ctx,
    errors,
    failedRequests,
    /** Open a route, e.g. "/", "/search", "/coupons", "/account/settings". */
    async go(route = "/") {
      await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 120_000 }).catch((e) => errors.push("goto: " + e.message));
      await page.waitForTimeout(1000);
    },
    /** Screenshot into .qa/shots/<name>/; returns the file path for the report. */
    async shot(label) {
      n += 1;
      const file = path.join(shotsDir, `${String(n).padStart(2, "0")}-${label.replace(/[^\w-]+/g, "-")}.png`);
      await page.waitForTimeout(400);
      await page.screenshot({ path: file });
      return path.relative(ROOT, file);
    },
    /** Tap the last visible element with this text (exact by default). */
    async tap(text, { exact = true } = {}) {
      const el = page.getByText(text, { exact }).last();
      await el.scrollIntoViewIfNeeded({ timeout: 10_000 });
      await el.click({ timeout: 10_000 });
      await page.waitForTimeout(800);
    },
    /** Tap a button by its accessibility label, e.g. "Abrir pedidos". */
    async press(label, { exact = true } = {}) {
      await page.getByRole("button", { name: label, exact }).first().click({ timeout: 10_000 });
      await page.waitForTimeout(800);
    },
    /** Fill the input that follows a visible label, or an input with that placeholder. */
    async field(label, value) {
      let input = page.getByPlaceholder(label, { exact: false }).first();
      if (!(await input.count())) {
        input = page.getByText(label, { exact: true }).last().locator("xpath=following::input[1] | following::textarea[1]").first();
      }
      await input.scrollIntoViewIfNeeded({ timeout: 10_000 });
      await input.fill("");
      await input.fill(value);
    },
    /** Choose a file in the picker that opens when this text is tapped. */
    async upload(text, file) {
      const [chooser] = await Promise.all([page.waitForEvent("filechooser", { timeout: 15_000 }), me.tap(text)]);
      await chooser.setFiles(file);
      await page.waitForTimeout(1500);
    },
    /** Texts a person can read on screen now, top to bottom (to decide the next step). */
    async visible() {
      return page.evaluate(() => {
        const out = [];
        const seen = new Set();
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const t = walker.currentNode.textContent.trim();
          const el = walker.currentNode.parentElement;
          if (!t || t.length > 120 || !el || seen.has(t)) continue;
          const r = el.getBoundingClientRect();
          if (r.width && r.height && r.bottom > 0 && r.top < innerHeight) {
            seen.add(t);
            out.push(t);
          }
        }
        return out.slice(0, 80);
      });
    },
    /** Buttons and links by accessibility label: the controls a screen reader would announce. */
    async controls() {
      return page.evaluate(() =>
        [...document.querySelectorAll('[role="button"],button,a,[role="link"],input,textarea')]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width && r.height && r.bottom > 0 && r.top < innerHeight;
          })
          .map((el) => ({
            label: el.getAttribute("aria-label") || el.textContent.trim().slice(0, 60) || el.getAttribute("placeholder") || "(sem rótulo)",
            size: `${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`,
          }))
          .slice(0, 80),
      );
    },
    /** Scroll every scrollable area by `dy` pixels (React Native web scrolls inner views, not the page). */
    async scroll(dy = 600) {
      await page.evaluate((dy) => {
        document.querySelectorAll("*").forEach((el) => {
          if (el.scrollHeight > el.clientHeight + 40 && getComputedStyle(el).overflowY !== "visible") el.scrollTop += dy;
        });
      }, dy);
      await page.waitForTimeout(600);
    },
    /** Log in with e-mail and password from the login screen. */
    async login(email, password) {
      await me.go("/login");
      await me.field("E-mail", email);
      await page.locator('input[type="password"]').first().fill(password);
      await me.tap("Entrar");
      await page.waitForTimeout(2500);
      await me.save();
    },
    async offline(on = true) {
      await ctx.setOffline(on);
    },
    async save() {
      await ctx.storageState({ path: statePath });
    },
    async close() {
      await me.save().catch(() => undefined);
      await ctx.close();
      if (errors.length) console.log(`[${name}] console errors:\n  ` + [...new Set(errors)].slice(0, 15).join("\n  "));
      if (failedRequests.length) console.log(`[${name}] API 5xx:\n  ` + [...new Set(failedRequests)].join("\n  "));
    },
  };
  return me;
}

async function done() {
  if (browserPromise) await (await browserPromise).close();
}

module.exports = { open, done, DEVICES, BASE, devices };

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
//   await me.swipe(500); await me.back();     // finger gestures, Android back
//   console.log(await me.playAudit("login")); // Google Play pre-launch style checks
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
/** The persona id the agent wrote to .qa/persona when it started (see RUNBOOK). */
function readPersona() {
  try {
    return fs.readFileSync(path.join(ROOT, ".qa/persona"), "utf8").trim();
  } catch {
    return "";
  }
}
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
        // Apply the persona's starting look only on the first open, like a person
        // choosing it once. Reapplying on every load would hide "the theme reverts
        // after reopening" bugs, which are exactly what these tests look for.
        if (localStorage.getItem("pediu:qa-prefs-applied")) return;
        localStorage.setItem("pediu:qa-prefs-applied", "1");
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

  // Real touch gestures go through the DevTools protocol, like a finger on the screen.
  const cdp = await ctx.newCDPSession(page);
  const human = (min = 350, max = 900) => page.waitForTimeout(min + Math.random() * (max - min));
  const auditPath = path.join(ROOT, ".qa/play-audit", `${name}.jsonl`);
  fs.mkdirSync(path.dirname(auditPath), { recursive: true });

  /** Find a visible element by its text, or failing that by its accessibility label. */
  async function locate(text, exact) {
    // Lists can keep hidden copies of a row (virtualized/offscreen): only visible ones count.
    const byText = page.getByText(text, { exact }).filter({ visible: true });
    if (await byText.count()) return byText.last();
    return page.getByRole("button", { name: text, exact }).filter({ visible: true }).first();
  }

  /** Finger tap at the element's center, with a few pixels of human imprecision. */
  async function touch(el) {
    await el.scrollIntoViewIfNeeded({ timeout: 10_000 });
    const box = await el.boundingBox();
    if (!box) throw new Error("element not on screen");
    const jitter = (size) => (Math.random() - 0.5) * Math.min(8, size / 3);
    const x = box.x + box.width / 2 + jitter(box.width);
    const y = box.y + box.height / 2 + jitter(box.height);
    // A computer has no touchscreen: tap with the mouse there (QA round 5, 1280×800).
    if (base.hasTouch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  }

  const me = {
    page,
    context: ctx,
    errors,
    failedRequests,
    /**
     * Open the app at a route. A real user only ever does this once (opening the
     * app or tapping a notification/link); after that, move with taps and back.
     */
    async go(route = "/") {
      const started = Date.now();
      await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 120_000 }).catch((e) => errors.push("goto: " + e.message));
      const ms = Date.now() - started;
      if (ms > 5000) errors.push(`slow-open: ${route} took ${ms} ms (Play flags slow starts)`);
      await human(800, 1200);
    },
    /** Screenshot into .qa/shots/<name>/; returns the file path for the report. */
    async shot(label) {
      n += 1;
      const file = path.join(shotsDir, `${String(n).padStart(2, "0")}-${label.replace(/[^\w-]+/g, "-")}.png`);
      await page.waitForTimeout(400);
      await page.screenshot({ path: file });
      return path.relative(ROOT, file);
    },
    /** Tap with a finger on the element showing this text (or with this accessibility label). */
    async tap(text, { exact = true } = {}) {
      await touch(await locate(text, exact));
      await human();
    },
    /** Tap a control by its accessibility label, e.g. "Abrir pedidos" (what TalkBack reads). */
    async press(label, { exact = true } = {}) {
      await touch(page.getByRole("button", { name: label, exact }).first());
      await human();
    },
    /** Long press (e.g. 600 ms) on the element with this text. */
    async longPress(text, ms = 600, { exact = true } = {}) {
      const el = await locate(text, exact);
      await el.scrollIntoViewIfNeeded({ timeout: 10_000 });
      const box = await el.boundingBox();
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await page.waitForTimeout(ms);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await human();
    },
    /** Tap the field under/after this label and type like a person (one key at a time). */
    async field(label, value, { delay = 60 } = {}) {
      let input = page.getByPlaceholder(label, { exact: false }).first();
      if (!(await input.count())) {
        input = page.getByText(label, { exact: true }).last().locator("xpath=following::input[1] | following::textarea[1]").first();
      }
      await touch(input);
      await page.keyboard.press("Control+A");
      await page.keyboard.press("Backspace");
      await page.keyboard.type(value, { delay });
      await human(200, 500);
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
    /**
     * Drag a finger across the screen: touch down, move in small steps, lift.
     * Positive dy swipes up (content scrolls down); positive dx swipes left.
     * (Chromium's synthesized scroll gesture is ignored by React Native web lists.)
     */
    async drag({ dx = 0, dy = 0, x, y } = {}) {
      const vp = page.viewportSize();
      const sx = x ?? Math.round(vp.width / 2);
      const sy = y ?? Math.round(vp.height * 0.7);
      const steps = 12;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: sx, y: sy }] });
      for (let i = 1; i <= steps; i++) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: Math.round(sx - (dx * i) / steps), y: Math.round(sy - (dy * i) / steps) }],
        });
        await page.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await human(400, 800);
    },
    /** Swipe up by `dy` pixels to scroll the screen down (negative scrolls back up). */
    async swipe(dy = 500, { x, y } = {}) {
      await me.drag({ dy, x, y });
    },
    /** Swipe sideways (carousels, category rows): positive dx moves content left. */
    async swipeSideways(dx = 250, { y } = {}) {
      const vp = page.viewportSize();
      await me.drag({ dx, x: Math.round(vp.width * 0.75), y: y ?? Math.round(vp.height / 2) });
    },
    /** Same as swipe(); kept for older scripts. */
    async scroll(dy = 600) {
      await me.swipe(dy);
    },
    /**
     * The Android back button / back gesture. On the app's first screen Android
     * closes the app; here that returns "closed" and the app is reopened, the way
     * a person would tap the icon again.
     */
    async back() {
      const before = page.url();
      await page.goBack({ waitUntil: "networkidle", timeout: 30_000 }).catch(() => undefined);
      if (!page.url().startsWith(BASE)) {
        await page.goto(before, { waitUntil: "networkidle", timeout: 120_000 }).catch((e) => errors.push("reopen: " + e.message));
        await human(1000, 1500);
        return "closed";
      }
      await human();
      return "back";
    },
    /** Rotate the phone (portrait <-> landscape). */
    async rotate() {
      const vp = page.viewportSize();
      await page.setViewportSize({ width: vp.height, height: vp.width });
      await human(700, 1200);
    },
    /** Send the app to the background (home button / another app) for `ms`, then return. */
    async background(ms = 5000) {
      await cdp.send("Page.setWebLifecycleState", { state: "frozen" }).catch(() => undefined);
      await page.waitForTimeout(ms);
      await cdp.send("Page.setWebLifecycleState", { state: "active" }).catch(() => undefined);
      await human(700, 1200);
    },
    /** Close the app and open it again (process death): state should come back. */
    async relaunch() {
      await page.reload({ waitUntil: "networkidle", timeout: 120_000 }).catch((e) => errors.push("relaunch: " + e.message));
      await human(1000, 1500);
    },
    /**
     * Check the current screen the way Google Play's pre-launch report does:
     * touch targets under 48dp, controls without an accessibility label, text
     * contrast under 4.5:1 (3:1 for large text), plus crashes and server errors
     * seen so far. Appends to .qa/play-audit/<name>.jsonl and returns the issues.
     */
    async playAudit(screen) {
      const issues = await page.evaluate(() => {
        const out = [];
        const onScreen = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
        const name = (el) =>
          (el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("placeholder") || el.textContent || "").trim();
        const ROLES = '[role="button"],button,a[href],[role="link"],[role="switch"],[role="checkbox"],[role="radio"],[role="tab"],input,textarea';
        // React Native web renders a Pressable with no accessibilityRole as a focusable div:
        // TalkBack does not announce it as a control at all.
        for (const el of document.querySelectorAll('[tabindex="0"]')) {
          if (el.matches(ROLES) || el.closest(ROLES)) continue;
          const r = el.getBoundingClientRect();
          if (!onScreen(r) || getComputedStyle(el).visibility === "hidden") continue;
          out.push({ check: "no-role", label: name(el).slice(0, 50) || "(sem rótulo)", size: `${Math.round(r.width)}x${Math.round(r.height)}`, at: `${Math.round(r.left)},${Math.round(r.top)}` });
        }
        for (const el of document.querySelectorAll(ROLES)) {
          const r = el.getBoundingClientRect();
          if (!onScreen(r) || getComputedStyle(el).visibility === "hidden") continue;
          const label = name(el).slice(0, 50);
          if (r.width < 48 || r.height < 48) {
            // Play measures the tappable area; inline text links inside a sentence are exempt.
            if (!(el.tagName === "A" && el.closest("p"))) out.push({ check: "touch-target", label: label || "(sem rótulo)", size: `${Math.round(r.width)}x${Math.round(r.height)}` });
          }
          if (!label) out.push({ check: "content-label", label: "(sem rótulo)", role: el.getAttribute("role") || el.tagName.toLowerCase(), at: `${Math.round(r.left)},${Math.round(r.top)}`, html: el.outerHTML.slice(0, 120) });
        }
        const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
        const lum = ([r, g, b]) => {
          const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const bgOf = (el) => {
          for (let n = el; n; n = n.parentElement) {
            const s = getComputedStyle(n);
            if (s.backgroundImage !== "none") return null; // text over an image or gradient: not measurable
            const c = rgb(s.backgroundColor);
            if (c.length >= 3 && (c[3] === undefined || c[3] > 0.9)) return c;
          }
          return [255, 255, 255];
        };
        const seen = new Set();
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const t = walker.currentNode.textContent.trim();
          const el = walker.currentNode.parentElement;
          if (!t || !el || seen.has(el)) continue;
          seen.add(el);
          // Icon fonts (private-use glyphs) and decorative art hidden from screen readers are not text.
          if (/^[\uE000-\uF8FF\s]+$/.test(t) || el.closest('[aria-hidden="true"]')) continue;
          const s = getComputedStyle(el);
          if (!onScreen(el.getBoundingClientRect()) || s.visibility === "hidden" || Number(s.opacity) === 0) continue;
          const fg = rgb(s.color);
          const bg = bgOf(el);
          if (!bg || fg.length < 3) continue;
          const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
          const ratio = (a + 0.05) / (b + 0.05);
          const px = parseFloat(s.fontSize);
          const large = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
          if (ratio < (large ? 3 : 4.5)) out.push({ check: "contrast", text: t.slice(0, 50), ratio: Math.round(ratio * 100) / 100, need: large ? 3 : 4.5 });
        }
        return out;
      });
      for (const e of errors.filter((e) => e.startsWith("pageerror"))) issues.push({ check: "crash", detail: e });
      for (const r of failedRequests) issues.push({ check: "server-error", detail: r });
      fs.appendFileSync(auditPath, JSON.stringify({ screen, at: new Date().toISOString(), issues }) + "\n");
      return issues;
    },
    /**
     * Say how the moment felt, in the persona's own words, right when it happens:
     *   await me.feedback("+", "Achei a pizza em dois toques", { screen: "home" });
     *   await me.feedback("-", "Não sei se o pedido foi enviado", { screen: "checkout", severity: "P1" });
     * Kind: "+" positive, "-" negative, "?" doubt. Saved to .qa/feedback/<name>.jsonl and
     * printed as a [[FEEDBACK]] line, which the orchestrator collects live.
     */
    async feedback(kind, text, { screen, severity, shot } = {}) {
      const kinds = { "+": "positivo", "-": "negativo", "?": "duvida" };
      const entry = {
        id: `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        persona: process.env.QA_PERSONA || readPersona() || name,
        actor: name,
        at: new Date().toISOString(),
        kind: kinds[kind] || kind,
        text: String(text).slice(0, 400),
        screen: screen || new URL(page.url()).pathname,
        ...(severity ? { severity } : {}),
        ...(shot ? { shot } : {}),
      };
      const dir = path.join(ROOT, ".qa/feedback");
      fs.mkdirSync(dir, { recursive: true });
      fs.appendFileSync(path.join(dir, `${name}.jsonl`), JSON.stringify(entry) + "\n");
      console.log("[[FEEDBACK]] " + JSON.stringify(entry));
      return entry;
    },
    /** Log in from the login screen, typing like a person. */
    async login(email, password) {
      await me.go("/login");
      await me.field("E-mail", email);
      await touch(page.locator('input[type="password"]').first());
      await page.keyboard.type(password, { delay: 50 });
      await me.tap("Entrar");
      await page.waitForTimeout(2500);
      await me.save();
    },
    /** Lose the connection (airplane mode, elevator) and get it back with offline(false). */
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

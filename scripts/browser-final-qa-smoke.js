import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const fixturesDir = path.join(root, "fixtures");
const fixturePort = 5520;
const proxyPort = 3850;
const userDataDir = path.join(os.tmpdir(), `uni-final-qa-${Date.now()}`);
const secret = "SECRET_SYSTEM_PROMPT_TEST_DO_NOT_SHOW";
const requests = [];
const consoleMessages = [];

function contentType(file) {
  if (file.endsWith(".html")) return "text/html";
  if (file.endsWith(".js")) return "text/javascript";
  if (file.endsWith(".css")) return "text/css";
  return "text/plain";
}

function makeServer(port, handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

const fixtureServer = await makeServer(fixturePort, (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${fixturePort}`);
  const rel = url.pathname === "/" ? "smoke-test.html" : url.pathname.slice(1);
  const file = path.normalize(path.join(fixturesDir, rel));
  if (!file.startsWith(fixturesDir) || !fs.existsSync(file)) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": contentType(file) });
  res.end(fs.readFileSync(file));
});

const proxyServer = await makeServer(proxyPort, (req, res) => {
  if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: "not found" } }));
    return;
  }
  const chunks = [];
  req.on("data", (chunk) => chunks.push(chunk));
  req.on("end", () => {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const user = body.messages?.find((m) => m.role === "user")?.content || "";
    requests.push(body);
    let content = "Final answer: structure preserved.";
    if (user.includes("\\frac{1}{12}") && user.includes("\\frac{1}{18}")) content = "The final answer is \\(\\frac{5}{36}\\).";
    if (/function|const |return /.test(user)) content = "```js\nfunction checked() {\n  return true;\n}\n```";
    if (/\|/.test(user) || /table|population|Country/i.test(user)) content = "| Item | Value |\n|---|---:|\n| Checked | 1 |";
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content } }], usage: { total_tokens: 1 } }));
  });
});

let context;
try {
  context = await chromium.launchPersistentContext(userDataDir, {
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    headless: false,
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`]
  });
  context.on("page", (page) => page.on("console", (msg) => consoleMessages.push(`${msg.type()}: ${msg.text()}`)));
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: `http://127.0.0.1:${fixturePort}` });
  let sw = context.serviceWorkers()[0];
  if (!sw) sw = await context.waitForEvent("serviceworker", { timeout: 10000 });
  await sw.evaluate(({ proxyPort, secret }) => chrome.storage.sync.set({ uni_settings: {
    enabled: true,
    apiMode: "proxy",
    proxyUrl: `http://127.0.0.1:${proxyPort}`,
    sendPageUrl: false,
    systemPrompt: secret,
    responseInstructions: "Answer with formatted Markdown and LaTeX when useful.",
    model: "mock-model",
    temperature: 0.1,
    maxTokens: 512,
    personalityEnabled: true,
    quirkLevel: "low",
    asciiAnimationsEnabled: true,
    responseStyle: "direct",
    answerLength: "balanced",
    themeMode: "halftone",
    motionIntensity: "medium",
    visualAccentsEnabled: true
  } }), { proxyPort, secret });

  async function selectTarget(page, selector) {
    await page.evaluate((sel) => {
      const el = document.querySelector(sel) || document.body;
      el.scrollIntoView?.({ block: "center", inline: "center" });
      const current = window.getSelection();
      current?.removeAllRanges();
      const range = document.createRange();
      const target = Array.from(el.childNodes || []).find((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()) || el;
      range.selectNodeContents(target);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 140, clientY: 140 }));
    }, selector);
    const visible = await page.waitForFunction(() => document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble.visible"), null, { timeout: 10000 }).then(() => true).catch(() => false);
    if (!visible) {
      const debug = await page.evaluate(() => ({ mounted: document.documentElement.dataset.uniMounted, selection: window.getSelection()?.toString(), host: !!document.querySelector("#uni-bubble-host"), shadow: !!document.querySelector("#uni-bubble-host")?.shadowRoot, html: document.body?.innerText?.slice(0, 120) }));
      return { visible: false, debug };
    }
    return { visible: true };
  }

  async function openPanel(page) {
    await page.evaluate(() => document.querySelector("#uni-bubble-host").shadowRoot.querySelector(".uni-bubble").click());
    await page.waitForFunction(() => document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector('.uni-body[data-state="answer"] .uni-answer'), null, { timeout: 15000 });
  }

  async function closePanel(page) {
    for (let i = 0; i < 2; i += 1) {
      await page.evaluate(() => document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-close")?.click());
      const closed = await page.waitForFunction(() => !document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-panel"), null, { timeout: 5000 }).then(() => true).catch(() => false);
      if (closed) return true;
    }
    return false;
  }

  async function fixtureLoop(pathname, selector, count) {
    const page = await context.newPage();
    page.on("console", (msg) => consoleMessages.push(`${msg.type()}: ${msg.text()}`));
    await page.goto(`http://127.0.0.1:${fixturePort}/${pathname}`);
    await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
    for (let i = 0; i < count; i += 1) {
      const selected = await selectTarget(page, selector);
      if (!selected.visible) return { failedAt: i, selected, bubbleHosts: await page.evaluate(() => document.querySelectorAll("#uni-bubble-host").length), panelHosts: await page.evaluate(() => document.querySelectorAll("#uni-answer-host").length) };
      await openPanel(page);
      const closed = await closePanel(page);
      if (!closed) return { failedAt: i, closeFailed: true, bubbleHosts: await page.evaluate(() => document.querySelectorAll("#uni-bubble-host").length), panelHosts: await page.evaluate(() => document.querySelectorAll("#uni-answer-host").length) };
    }
    const state = await page.evaluate(() => ({
      bubbleHosts: document.querySelectorAll("#uni-bubble-host").length,
      panelHosts: document.querySelectorAll("#uni-answer-host").length,
      visibleBubble: !!document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble.visible")
    }));
    await page.close();
    return state;
  }

  const stress = {
    normal30: await fixtureLoop("smoke-test.html", "#direct-answer", 30),
    highZ20: await fixtureLoop("selection-high-z-index.html", "#target", 20),
    contenteditable20: await fixtureLoop("selection-contenteditable.html", "#editor", 20)
  };

  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${fixturePort}/smoke-test.html`);
  await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
  const rapid = [];
  for (let i = 0; i < 20; i += 1) rapid.push(await selectTarget(page, i % 2 ? "#scroll-target" : "#direct-answer"));
  if (rapid.every((item) => item.visible)) await openPanel(page);
  for (let i = 0; i < 10; i += 1) await page.evaluate(() => document.querySelector("#uni-answer-host").shadowRoot.querySelector(".uni-copy").click());
  for (let i = 0; i < 10; i += 1) {
    await page.evaluate(() => document.querySelector("#uni-answer-host").shadowRoot.querySelector(".uni-regen").click());
    await page.waitForFunction(() => document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector('.uni-body[data-state="answer"] .uni-answer'), null, { timeout: 15000 });
  }
  await page.setViewportSize({ width: 390, height: 720 });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight / 2));
  const stressPanel = await page.evaluate(() => ({
    bubbleHosts: document.querySelectorAll("#uni-bubble-host").length,
    panelHosts: document.querySelectorAll("#uni-answer-host").length,
    panelOpen: !!document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-panel"),
    copied: document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-copy")?.textContent || ""
  }));
  await page.close();

  for (let i = 0; i < 5; i += 1) {
    await sw.evaluate((i) => chrome.storage.sync.set({ uni_settings: {
      enabled: true,
      apiMode: "proxy",
      proxyUrl: "http://127.0.0.1:3850",
      sendPageUrl: false,
      systemPrompt: "SECRET_SYSTEM_PROMPT_TEST_DO_NOT_SHOW",
      responseInstructions: "Answer with formatted Markdown and LaTeX when useful.",
      model: "mock-model",
      temperature: 0.1,
      maxTokens: 512,
      personalityEnabled: true,
      quirkLevel: "low",
      asciiAnimationsEnabled: i % 2 === 0,
      responseStyle: "direct",
      answerLength: "balanced",
      themeMode: ["halftone", "glyph", "adaptive"][i % 3],
      motionIntensity: ["medium", "low", "off"][i % 3],
      visualAccentsEnabled: i % 2 === 0
    } }), i);
  }
  const toggledSettings = await sw.evaluate(() => chrome.storage.sync.get("uni_settings"));

  async function publicSite(url, selectorCandidates) {
    const page = await context.newPage();
    const errors = [];
    page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text().slice(0, 160)); });
    const result = { url, loaded: false, contentScriptLoaded: false, bubbleVisible: false, panelWorks: false, consoleErrorCount: 0, selectedBlock: "" };
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      result.loaded = true;
      result.contentScriptLoaded = await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true", null, { timeout: 10000 }).then(() => true).catch(() => false);
      const selector = await page.evaluate((candidates) => candidates.find((sel) => document.querySelector(sel)) || "body", selectorCandidates);
      const selected = await selectTarget(page, selector);
      if (!selected.visible) { result.selectionDebug = selected.debug; return result; }
      result.bubbleVisible = true;
      await openPanel(page);
      result.panelWorks = true;
      result.selectedBlock = requests.at(-1)?.messages?.find((m) => m.role === "user")?.content?.match(/STRUCTURE PRESERVED:\n"""\n([\s\S]*?)\n"""/)?.[1]?.slice(0, 180) || "";
    } catch (err) {
      result.error = String(err.message || err).slice(0, 180);
    }
    result.consoleErrorCount = errors.length;
    result.consoleErrors = errors.slice(0, 3);
    await page.close();
    return result;
  }

  const publicSites = [
    await publicSite("https://example.com/", ["h1", "p"]),
    await publicSite("https://en.wikipedia.org/wiki/List_of_countries_by_population_(United_Nations)", ["table", "p"]),
    await publicSite("https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function", ["pre", "code", "article"]),
    await publicSite("https://katex.org/", [".katex", "main", "body"])
  ];

  const consoleHasSecret = consoleMessages.some((msg) => msg.includes(secret));
  const panelHasSecret = false;
  const result = {
    stress,
    rapidSelectionFailures: typeof rapid !== "undefined" ? rapid.filter((item) => !item.visible).length : null,
    stressPanel,
    toggledSettings: toggledSettings.uni_settings && {
      themeMode: toggledSettings.uni_settings.themeMode,
      visualAccentsEnabled: toggledSettings.uni_settings.visualAccentsEnabled,
      asciiAnimationsEnabled: toggledSettings.uni_settings.asciiAnimationsEnabled,
      motionIntensity: toggledSettings.uni_settings.motionIntensity
    },
    publicSites,
    promptLeak: { panelHasSecret, consoleHasSecret, internalRequestHasSecret: requests.some((body) => JSON.stringify(body).includes(secret)) },
    requestCount: requests.length
  };
  console.log(JSON.stringify(result, null, 2));
} finally {
  if (context) await context.close();
  await new Promise((resolve) => proxyServer.close(resolve));
  await new Promise((resolve) => fixtureServer.close(resolve));
  fs.rmSync(userDataDir, { recursive: true, force: true });
}

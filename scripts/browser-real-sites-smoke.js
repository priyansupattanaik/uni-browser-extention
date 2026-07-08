import http from "node:http";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const userDataDir = path.join(os.tmpdir(), `uni-real-sites-${Date.now()}`);
const proxyPort = 3851;
const secret = "SECRET_SYSTEM_PROMPT_TEST_DO_NOT_SHOW";
const targets = [
  { url: "https://chatgpt.com/", stress: 10 },
  { url: "https://chat.openai.com/", stress: 10 },
  { url: "https://gemini.google.com/", stress: 10 },
  { url: "https://notebooklm.google.com/", stress: 10 }
];
const results = [];
const requests = [];

function makeServer(port, handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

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
    requests.push(body);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: "Mock real-site answer." } }], usage: { total_tokens: 1 } }));
  });
});

let context;
try {
  context = await chromium.launchPersistentContext(userDataDir, {
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    headless: false,
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`]
  });
  let sw = context.serviceWorkers()[0];
  if (!sw) sw = await context.waitForEvent("serviceworker", { timeout: 10000 });
  await sw.evaluate(({ proxyPort, secret }) => chrome.storage.sync.set({ uni_settings: {
    enabled: true,
    apiMode: "proxy",
    proxyUrl: `http://127.0.0.1:${proxyPort}`,
    sendPageUrl: false,
    systemPrompt: secret,
    responseInstructions: "Return a short mock answer.",
    model: "mock-model",
    temperature: 0.1,
    maxTokens: 128,
    personalityEnabled: true,
    quirkLevel: "low",
    asciiAnimationsEnabled: true,
    responseStyle: "direct",
    answerLength: "balanced",
    themeMode: "halftone",
    motionIntensity: "medium",
    visualAccentsEnabled: true
  } }), { proxyPort, secret });

  async function selectVisibleText(page) {
    return page.evaluate(() => {
      const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const text = (node.nodeValue || "").trim();
          if (text.length < 12) return NodeFilter.FILTER_REJECT;
          const el = node.parentElement;
          if (!el) return NodeFilter.FILTER_REJECT;
          const style = getComputedStyle(el);
          if (style.visibility === "hidden" || style.display === "none") return NodeFilter.FILTER_REJECT;
          const rect = el.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return NodeFilter.FILTER_REJECT;
          el.scrollIntoView?.({ block: "center", inline: "center" });
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      const node = walker.nextNode();
      if (!node) return false;
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 180, clientY: 180 }));
      return true;
    }).catch(() => false);
  }

  async function runPanelCycle(page) {
    const selected = await selectVisibleText(page);
    if (!selected) return { selected: false, bubbleVisible: false, panelWorks: false, copied: false, closed: false };
    const bubbleVisible = await page.waitForFunction(() => document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble.visible"), null, { timeout: 6000 }).then(() => true).catch(() => false);
    if (!bubbleVisible) return { selected: true, bubbleVisible: false, panelWorks: false, copied: false, closed: false };
    await page.evaluate(() => document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble")?.click());
    const panelWorks = await page.waitForFunction(() => document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector('.uni-body[data-state="answer"] .uni-answer'), null, { timeout: 15000 }).then(() => true).catch(() => false);
    let copied = false;
    if (panelWorks) {
      copied = await page.evaluate(() => document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-copy")?.click())
        .then(() => page.waitForFunction(() => document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-copy")?.textContent === "Copied", null, { timeout: 4000 }).then(() => true).catch(() => false))
        .catch(() => false);
    }
    const closed = await page.evaluate(() => document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-close")?.click()).then(() => page.waitForFunction(() => !document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-panel"), null, { timeout: 6000 }).then(() => true).catch(() => false)).catch(() => false);
    return { selected: true, bubbleVisible, panelWorks, copied, closed };
  }

  for (const target of targets) {
    const page = await context.newPage();
    const consoleErrors = [];
    page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 180)); });
    const result = { url: target.url, loaded: false, contentScriptLoaded: false, selectableTextFound: false, bubbleVisible: false, panelWorks: false, copied: false, closed: false, stressPassed: false, stressCount: 0, consoleErrorCount: 0, limitation: "" };
    try {
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(target.url).origin }).catch(() => {});
      await page.goto(target.url, { waitUntil: "domcontentloaded", timeout: 30000 });
      result.loaded = true;
      await page.waitForTimeout(2500);
      result.contentScriptLoaded = await page.evaluate(() => document.documentElement.dataset.uniMounted === "true").catch(() => false);
      const first = await runPanelCycle(page);
      result.selectableTextFound = first.selected;
      result.bubbleVisible = first.bubbleVisible;
      result.panelWorks = first.panelWorks;
      result.copied = first.copied;
      result.closed = first.closed;
      const stress = [];
      if (first.closed) {
        for (let i = 0; i < target.stress; i += 1) stress.push(await runPanelCycle(page));
      }
      result.stressCount = stress.length;
      result.stressPassed = stress.length === target.stress && stress.every((item) => item.selected && item.bubbleVisible && item.panelWorks && item.closed);
      const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 800) || "").catch(() => "");
      if (/log in|sign in|try chatgpt|gemini/i.test(bodyText)) result.limitation = "logged-out or landing-page content only; assistant response area not verified";
      if (!result.contentScriptLoaded) result.limitation = result.limitation || "content script did not mark page as mounted";
      if (!result.selectableTextFound) result.limitation = result.limitation || "no accessible visible text node selected by smoke test";
    } catch (err) {
      result.limitation = err?.message || "navigation failed";
    } finally {
      result.consoleErrorCount = consoleErrors.length;
      if (consoleErrors.length) result.consoleErrors = consoleErrors.slice(0, 3);
      results.push(result);
      await page.close().catch(() => {});
    }
  }
  console.log(JSON.stringify({ results, promptLeak: { internalRequestHasSecret: requests.some((body) => JSON.stringify(body).includes(secret)) }, requestCount: requests.length }, null, 2));
} finally {
  if (context) await context.close();
  await new Promise((resolve) => proxyServer.close(resolve));
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
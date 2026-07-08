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
const port = 5510;
const userDataDir = path.join(os.tmpdir(), `uni-selection-smoke-${Date.now()}`);

function contentType(file) {
  if (file.endsWith(".html")) return "text/html";
  if (file.endsWith(".js")) return "text/javascript";
  if (file.endsWith(".css")) return "text/css";
  return "text/plain";
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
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
await new Promise((resolve) => server.listen(port, resolve));

let context;
try {
  context = await chromium.launchPersistentContext(userDataDir, {
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    headless: false,
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`]
  });
  let sw = context.serviceWorkers()[0];
  if (!sw) sw = await context.waitForEvent("serviceworker", { timeout: 10000 });

  async function pageBubbleVisible(page) {
    await page.waitForFunction(() => document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble.visible"), null, { timeout: 10000 });
    return page.evaluate(() => {
      const host = document.querySelector("#uni-bubble-host");
      const bubble = host?.shadowRoot?.querySelector(".uni-bubble.visible");
      const rect = bubble?.getBoundingClientRect();
      return { visible: !!bubble, text: bubble?.textContent || "", top: rect?.top, left: rect?.left };
    });
  }

  async function selectTextNode(page, selector) {
    await page.evaluate((sel) => {
      const node = document.querySelector(sel).firstChild;
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 120, clientY: 120 }));
    }, selector);
    return pageBubbleVisible(page);
  }

  const results = {};

  let page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/smoke-test.html`);
  await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
  results.normal = await selectTextNode(page, "#scroll-target");
  results.stability = await page.evaluate(async () => {
    const host = document.querySelector("#uni-bubble-host");
    const firstBubble = host?.shadowRoot?.querySelector(".uni-bubble.visible");
    const firstRect = firstBubble?.getBoundingClientRect();
    for (let i = 0; i < 16; i += 1) {
      document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 120 + i, clientY: 120 + i }));
    }
    await new Promise((resolve) => setTimeout(resolve, 520));
    const currentBubble = host?.shadowRoot?.querySelector(".uni-bubble.visible");
    const currentRect = currentBubble?.getBoundingClientRect();
    return {
      visible: !!currentBubble,
      sameNode: currentBubble === firstBubble,
      bubbleCount: host?.shadowRoot?.querySelectorAll(".uni-bubble").length || 0,
      movedLessThanTolerance: Math.abs((currentRect?.left || 0) - (firstRect?.left || 0)) <= 24 && Math.abs((currentRect?.top || 0) - (firstRect?.top || 0)) <= 24
    };
  });
  await page.close();

  page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/selection-input-textarea.html`);
  await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
  await page.locator("#textarea").focus();
  await page.evaluate(() => {
    const el = document.querySelector("#textarea");
    el.setSelectionRange(7, 26);
    document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
    el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 160, clientY: 160 }));
  });
  results.textarea = await pageBubbleVisible(page);
  await page.locator("#text-input").focus();
  await page.evaluate(() => {
    const el = document.querySelector("#text-input");
    el.setSelectionRange(7, 17);
    document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "Shift" }));
  });
  results.input = await pageBubbleVisible(page);
  await page.close();

  page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/selection-contenteditable.html`);
  await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
  results.contenteditable = await selectTextNode(page, "#editor");
  await page.close();

  page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/selection-shadow-open.html`);
  await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
  await page.evaluate(() => {
    const shadow = document.querySelector("#host").shadowRoot;
    const node = shadow.querySelector("#shadow-text").firstChild;
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
    document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 160, clientY: 160 }));
  });
  results.shadow = await pageBubbleVisible(page);
  await page.close();

  page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/selection-high-z-index.html`);
  await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
  results.highZ = await selectTextNode(page, "#target");
  if (!(results.highZ.top >= 0 && results.highZ.left >= 0)) throw new Error("high-z bubble not in viewport");
  await page.close();

  page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/selection-spa-replace-dom.html`);
  await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
  await page.click("#replace");
  await page.waitForTimeout(220);
  results.spa = await selectTextNode(page, "#target");
  await page.close();

  page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/selection-iframe.html`);
  const frame = await page.frame({ url: /selection-iframe-child/ });
  await frame.waitForFunction(() => document.documentElement.dataset.uniMounted === "true");
  await frame.evaluate(() => {
    const node = document.querySelector("#frame-target").firstChild;
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
    document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 80, clientY: 80 }));
  });
  await frame.waitForFunction(() => document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble.visible"), null, { timeout: 10000 });
  results.iframe = await frame.evaluate(() => ({ visible: !!document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble.visible") }));
  await page.close();

  for (const [name, result] of Object.entries(results)) {
    if (!result.visible) throw new Error(`${name} did not show bubble`);
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  if (context) await context.close();
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(userDataDir, { recursive: true, force: true });
}

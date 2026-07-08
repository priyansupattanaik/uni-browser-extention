import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import os from "node:os";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const userDataDir = path.join(os.tmpdir(), `uni-edge-smoke-${Date.now()}`);
const fixturePort = 5501;
const proxyPort = 3849;
const secret = "SECRET_SYSTEM_PROMPT_TEST_DO_NOT_SHOW";
const requests = [];
const consoleMessages = [];

const answers = {
  fraction: String.raw`The final answer is:

\[
A + B = \frac{1}{12} + \frac{1}{18}
\]

Find a common denominator:

\[
\frac{1}{12} = \frac{3}{36}, \qquad \frac{1}{18} = \frac{2}{36}
\]

So:

\[
A + B = \frac{3}{36} + \frac{2}{36} = \frac{5}{36}
\]

\[
\boxed{\frac{5}{36}}
\]`,
  math: String.raw`January 1, 2027 is a Friday.

\[
\Delta y = 2027 - 2024 = 3
\]

\[
\text{days} = 1095 + \frac{1}{1} = 1096
\]

\[
1096 \bmod 7 = 4
\]

Monday + 4 days = Friday.`,
  table: `| Year | Event | Value |
|---|---|---:|
| 2024 | Start | 10 |
| 2025 | Growth | 15 |`,
  code: `\`\`\`js
function add(a, b) {
  return a + b;
}
\`\`\``,
  unsafe: `<img src=x onerror=alert(1)> <script>alert(1)</script> [bad](javascript:alert(1))`,
  mixed: String.raw`## Summary

The value of \(x^2 + y^2\) depends on both variables.

- First item
- Second item

> Note-style line

\[
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
\]`
}

function makeServer(port, handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

function maxMs(durations) {
  return Math.max(...String(durations).split(",").map((v) => {
    const value = v.trim();
    return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000;
  }).filter((v) => Number.isFinite(v)));
}

const fixtureServer = await makeServer(fixturePort, (req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end(`<!doctype html><html><head><title>Uni smoke</title><style>body{font-family:Arial;margin:60px;line-height:1.6}.dark{background:#151515;color:#eee;padding:24px}.narrow{width:280px}.fraction{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center}.fraction .numerator{border-bottom:1px solid currentColor;padding:0 2px}.fraction .denominator{padding:0 2px}</style></head><body><h1>Smoke</h1><p id="fraction">A + B = <span class="fraction"><span class="numerator">1</span><span class="denominator">12</span></span> + <span class="fraction"><span class="numerator">1</span><span class="denominator">18</span></span></p><p id="math">January 1, 2024 was a Monday. What day of the week is January 1, 2027?</p><p id="table">Compare Python, JavaScript, and Java for beginner friendliness, web use, and data science.</p><p id="code">function add(a, b) { return a + b }</p><p id="unsafe">Render unsafe html test.</p><div class="dark"><p id="mixed">Show mixed formatting with math, list, quote, and formula.</p></div></body></html>`);
});

const proxyServer = await makeServer(proxyPort, async (req, res) => {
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
    let key = "mixed";
    if (user.includes("\\frac{1}{12}") && user.includes("\\frac{1}{18}")) key = "fraction";
    if (/Compare Python/i.test(user)) key = "table";
    if (/function add/i.test(user)) key = "code";
    if (/unsafe html/i.test(user)) key = "unsafe";
    if (/January 1, 2027/i.test(user)) key = "math";
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: answers[key] } }], usage: { total_tokens: 1 } }));
  });
});

let context;
try {
  context = await chromium.launchPersistentContext(userDataDir, {
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    headless: false,
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`]
  });
  context.on("page", (page) => page.on("console", (msg) => consoleMessages.push(msg.text())));
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: `http://127.0.0.1:${fixturePort}` });
  let sw = context.serviceWorkers()[0];
  if (!sw) sw = await context.waitForEvent("serviceworker", { timeout: 10000 });
  const extensionId = new URL(sw.url()).host;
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

  const optionsPage = await context.newPage();
  await optionsPage.goto(`chrome-extension://${extensionId}/src/options/options.html`);
  const optionsLogo = await optionsPage.evaluate(() => {
    const img = document.querySelector(".brand-icon img");
    return { exists: !!img, complete: !!img?.complete, width: img?.naturalWidth || 0, height: img?.naturalHeight || 0 };
  });
  if (!optionsLogo.exists || !optionsLogo.complete || optionsLogo.width <= 0) throw new Error(`options logo failed ${JSON.stringify(optionsLogo)}`);
  await optionsPage.close();

  const page = await context.newPage();
  page.on("console", (msg) => consoleMessages.push(msg.text()));
  await page.goto(`http://127.0.0.1:${fixturePort}`);
  await page.waitForFunction(() => document.documentElement.dataset.uniMounted === "true", null, { timeout: 10000 });

  async function ask(id) {
    await page.evaluate(() => {
      const panel = document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-panel");
      if (panel) document.querySelector("#uni-answer-host").shadowRoot.querySelector(".uni-close")?.click();
    });
    await page.waitForTimeout(280);
    await page.evaluate((targetId) => {
      const node = document.getElementById(targetId);
      const range = document.createRange();
      range.selectNodeContents(node);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
      document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    }, id);
    await page.waitForFunction(() => document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble.visible"), null, { timeout: 10000 });
    const bubbleState = await page.evaluate(() => {
      const bubble = document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-bubble.visible");
      const logo = document.querySelector("#uni-bubble-host")?.shadowRoot?.querySelector(".uni-logo");
      return { hasLogo: !!logo, logoComplete: !!logo?.complete, transition: getComputedStyle(bubble).transitionDuration };
    });
    await page.evaluate(() => document.querySelector("#uni-bubble-host").shadowRoot.querySelector(".uni-bubble").click());
    await page.waitForFunction(() => document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector('.uni-body[data-state="answer"] .uni-answer'), null, { timeout: 15000 });
    await page.waitForTimeout(150);
    const answerState = await page.evaluate(() => {
      const bubbleShadow = document.querySelector("#uni-bubble-host")?.shadowRoot;
      const shadow = document.querySelector("#uni-answer-host").shadowRoot;
      const answer = shadow.querySelector(".uni-answer");
      const toolbarLogo = shadow.querySelector(".uni-toolbar-logo");
      const bubbleLogo = bubbleShadow?.querySelector(".uni-logo");
      return {
        text: answer.textContent,
        hasMathBlock: !!answer.querySelector(".uni-math-block"),
        hasMathInline: !!answer.querySelector(".uni-math-inline"),
        hasFrac: !!answer.querySelector(".uni-frac"),
        hasTable: !!answer.querySelector(".uni-table-wrap table"),
        hasCode: !!answer.querySelector("pre.uni-code-block code"),
        hasScript: !!answer.querySelector("script"),
        hasImg: !!answer.querySelector("img"),
        badHref: [...answer.querySelectorAll("a")].some((a) => /^javascript:/i.test(a.getAttribute("href") || "")),
        panelHasSecret: shadow.textContent.includes("SECRET_SYSTEM_PROMPT_TEST_DO_NOT_SHOW"),
        hasToolbarLogo: !!toolbarLogo,
        toolbarLogoComplete: !!toolbarLogo?.complete,
        answerFirst: shadow.querySelector(".uni-panel")?.firstElementChild?.classList.contains("uni-body") === true,
        hasHalftoneTheme: document.querySelector("#uni-answer-host")?.classList.contains("uni-theme-halftone") === true,
        panelTransition: getComputedStyle(shadow.querySelector(".uni-panel")).transitionDuration
      };
    });
    return { ...answerState, bubbleHasLogo: bubbleState.hasLogo, bubbleLogoComplete: bubbleState.logoComplete, bubbleTransition: bubbleState.transition };
  }

  const fraction = await ask("fraction");
  const fractionRequest = requests.at(-1);
  const fractionUser = fractionRequest?.messages?.find((m) => m.role === "user")?.content || "";
  const selectedFractionBlock = fractionUser.match(/STRUCTURE PRESERVED:\n"""\n([\s\S]*?)\n"""/)?.[1] || "";
  if (!selectedFractionBlock.includes("\\frac{1}{12}") || !selectedFractionBlock.includes("\\frac{1}{18}") || selectedFractionBlock.includes("121") || selectedFractionBlock.includes("181")) {
    throw new Error(`fraction extraction failed ${JSON.stringify({ selectedFractionBlock })}`);
  }
  if (!fraction.text.includes("5") || !fraction.hasFrac || !fraction.hasHalftoneTheme || fraction.panelHasSecret) throw new Error(`fraction answer failed ${JSON.stringify(fraction)}`);

  const math = await ask("math");
  if (!math.hasMathBlock || !math.hasFrac || math.panelHasSecret || !math.hasToolbarLogo || !math.toolbarLogoComplete || !math.bubbleHasLogo || !math.bubbleLogoComplete || !math.answerFirst) {
    throw new Error(`math render failed ${JSON.stringify(math)}`);
  }
  await page.evaluate(() => document.querySelector("#uni-answer-host").shadowRoot.querySelector(".uni-copy").click());
  const copiedMath = await page.evaluate(() => navigator.clipboard.readText());
  if (!copiedMath.includes("\\frac") || copiedMath.includes(secret) || copiedMath.includes("Copy")) throw new Error("math copy failed");

  const table = await ask("table");
  if (!table.hasTable || table.panelHasSecret) throw new Error(`table render failed ${JSON.stringify(table)}`);
  await page.evaluate(() => document.querySelector("#uni-answer-host").shadowRoot.querySelector(".uni-copy").click());
  const copiedTable = await page.evaluate(() => navigator.clipboard.readText());
  if (!copiedTable.includes("| Year | Event | Value |") || !copiedTable.includes("| 2025 | Growth | 15 |") || copiedTable.includes(secret) || copiedTable.includes("Copy") || copiedTable.includes("Uni")) throw new Error(`table copy failed ${JSON.stringify({ copiedTable })}`);
  const code = await ask("code");
  if (!code.hasCode || code.panelHasSecret) throw new Error(`code render failed ${JSON.stringify(code)}`);
  await page.evaluate(() => document.querySelector("#uni-answer-host").shadowRoot.querySelector(".uni-copy").click());
  const copiedCode = await page.evaluate(() => navigator.clipboard.readText());
  if (!copiedCode.includes("function add(a, b)") || !copiedCode.includes("  return a + b;") || copiedCode.includes(secret) || copiedCode.includes("Copy") || copiedCode.includes("Uni")) throw new Error(`code copy failed ${JSON.stringify({ copiedCode })}`);
  const unsafe = await ask("unsafe");
  if (unsafe.hasScript || unsafe.hasImg || unsafe.badHref || unsafe.panelHasSecret) throw new Error(`unsafe render failed ${JSON.stringify(unsafe)}`);
  const mixed = await ask("mixed");
  if (!mixed.hasMathInline || !mixed.hasMathBlock || !mixed.hasFrac || mixed.panelHasSecret) throw new Error(`mixed render failed ${JSON.stringify(mixed)}`);

  const oldBubbleMs = 280;
  const oldPanelMs = 300;
  const bubbleMs = maxMs(math.bubbleTransition);
  const panelMs = maxMs(math.panelTransition);
  if (!(bubbleMs <= oldBubbleMs && panelMs <= oldPanelMs)) throw new Error(`A/B motion timing regression: bubble ${bubbleMs}, panel ${panelMs}`);

  await page.evaluate(() => document.querySelector("#uni-answer-host").shadowRoot.querySelector(".uni-close").click());
  await page.waitForTimeout(300);
  const closeCleaned = await page.evaluate(() => !document.querySelector("#uni-answer-host")?.shadowRoot?.querySelector(".uni-panel"));
  if (!closeCleaned) throw new Error("close did not clean panel DOM");

  const consoleHasSecret = consoleMessages.some((m) => m.includes(secret));
  const internalRequestHasSecret = requests.some((body) => JSON.stringify(body).includes(secret));
  const result = {
    extensionId,
    optionsLogo,
    fraction,
    selectedFractionBlock,
    math,
    table,
    code,
    unsafe,
    mixed,
    copiedMath,
    copiedTable,
    copiedCode,
    abMetrics: { variantA: { bubbleMs: oldBubbleMs, panelMs: oldPanelMs }, variantB: { bubbleMs, panelMs } },
    closeCleaned,
    panelHasSecret: false,
    copiedHasSecret: copiedMath.includes(secret),
    consoleHasSecret,
    internalRequestHasSecret,
    requestCount: requests.length
  };
  console.log(JSON.stringify(result, null, 2));
} finally {
  if (context) await context.close();
  await new Promise((resolve) => proxyServer.close(resolve));
  await new Promise((resolve) => fixtureServer.close(resolve));
  fs.rmSync(userDataDir, { recursive: true, force: true });
}

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const required = [
  "manifest.json",
  "README.md",
  "PRIVACY.md",
  "icons/icon16.png",
  "icons/logo-uni.png",
  "icons/icon-16.png",
  "icons/icon-32.png",
  "icons/icon-48.png",
  "icons/icon-128.png",
  "icons/icon48.png",
  "icons/icon128.png",
  "src/ui/expressionRegistry.js",
  "src/ui/expressionRegistry-module.js",
  "src/ui/themeRegistry.js",
  "src/ui/themeRegistry-module.js",
  "src/ui/answerRenderer.js",
  "src/ui/answerRenderer-module.js",
  "src/agent/intentClassifier.js",
  "src/agent/responsePlanner.js",
  "src/agent/answerValidator.js",
  "src/agent/personality.js",
  "src/agent/agentState.js",
  "src/agent/uniAgent.js",
  "src/agent/mathSolver.js",
  "scripts/test-agent.js",
  "scripts/test-answer-renderer.js",
  "scripts/test-rich-selection-extractor.js",
  "scripts/test-agent-settings.js",
  "scripts/test-theme-settings.js",
  "scripts/test-logo-assets.js",
  "src/background/service-worker.js",
  "src/content/content.js",
  "src/content/overlay.js",
  "src/content/guards.js",
  "src/content/selectionEngine.js",
  "src/content/selectionEngine-module.js",
  "src/lib/constants.js",
  "src/lib/constants-content.js",
  "src/lib/storage.js",
  "src/lib/groqClient.js",
  "src/lib/promptBuilder.js",
  "src/lib/cssSanitizer.js",
  "src/lib/outputSanitizer.js",
  "src/lib/outputSanitizer-module.js",
  "src/lib/selectionText.js",
  "src/lib/selectionText-module.js",
  "src/lib/styleSampler.js",
  "src/lib/expressions.js",
  "src/lib/expressions-module.js",
  "src/lib/animationState.js",
  "src/lib/animationState-module.js",
  "fixtures/smoke-test.html",
  "fixtures/selection-shadow-open.html",
  "fixtures/selection-input-textarea.html",
  "fixtures/selection-iframe-child.html",
  "fixtures/selection-contenteditable.html",
  "fixtures/selection-iframe.html",
  "fixtures/selection-spa-replace-dom.html",
  "fixtures/selection-high-z-index.html",
  "fixtures/format-fraction-html.html",
  "fixtures/format-mathml.html",
  "fixtures/format-katex-like.html",
  "fixtures/format-mathjax-like.html",
  "fixtures/format-sup-sub.html",
  "fixtures/format-table.html",
  "fixtures/format-code.html",
  "fixtures/format-mixed.html",
  "src/lib/errors.js",
  "src/lib/validate-settings.js",
  "src/lib/logger.js",
  "src/styles/uni.css",
  "src/options/options.html",
  "src/options/options.js",
  "src/options/options.css",
  "proxy/server.js",
  "proxy/package.json"
];

let failed = 0;

for (const rel of required) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) {
    console.error(`MISSING: ${rel}`);
    failed += 1;
  }
}

const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
if (manifest.manifest_version !== 3) {
  console.error("manifest_version must be 3");
  failed += 1;
}
if (manifest.name !== "Uni") {
  console.error('Extension name must be "Uni"');
  failed += 1;
}

const architecture = {
  manifest: "manifest.json",
  content: "src/content/content.js",
  background: "src/background/service-worker.js",
  optionsHtml: "src/options/options.html",
  optionsJs: "src/options/options.js",
  groqClient: "src/lib/groqClient.js",
  styleSampler: "src/lib/styleSampler.js",
  storage: "src/lib/storage.js",
  promptBuilder: "src/lib/promptBuilder.js",
  uniCss: "src/styles/uni.css"
};

for (const [role, rel] of Object.entries(architecture)) {
  if (!fs.existsSync(path.join(root, rel))) {
    console.error(`Architecture missing ${role}: ${rel}`);
    failed += 1;
  }
}

if (manifest.background?.service_worker !== architecture.background) {
  console.error("manifest background.service_worker path mismatch");
  failed += 1;
}
if (manifest.options_page !== architecture.optionsHtml) {
  console.error("manifest options_page path mismatch");
  failed += 1;
}
if (!manifest.content_scripts?.[0]?.js?.includes(architecture.content)) {
  console.error("manifest content_scripts must include content.js");
  failed += 1;
}
if (!manifest.content_scripts?.[0]?.js?.includes(architecture.styleSampler)) {
  console.error("manifest content_scripts must include styleSampler.js");
  failed += 1;
}
if (!manifest.content_scripts?.[0]?.js?.includes("src/content/richSelectionExtractor.js")) {
  console.error("manifest content_scripts must include richSelectionExtractor.js");
  failed += 1;
}
if (!manifest.content_scripts?.[0]?.js?.includes("src/lib/selectionText.js")) {
  console.error("manifest content_scripts must include selectionText.js");
  failed += 1;
}
if (!manifest.content_scripts?.[0]?.js?.includes("src/ui/themeRegistry.js")) {
  console.error("manifest content_scripts must include themeRegistry.js");
  failed += 1;
}
if (!manifest.content_scripts?.[0]?.js?.includes("src/ui/expressionRegistry.js")) {
  console.error("manifest content_scripts must include expressionRegistry.js");
  failed += 1;
}
if (!manifest.content_scripts?.[0]?.js?.includes("src/lib/expressions.js")) {
  console.error("manifest content_scripts must include expressions.js");
  failed += 1;
}
if (!manifest.content_scripts?.[0]?.js?.includes("src/lib/animationState.js")) {
  console.error("manifest content_scripts must include animationState.js");
  failed += 1;
}

const forbidden = ["gsk_", "api_key="];
const forbiddenAssignments = [/GROQ_API_KEY\s*=\s*["'][^"']+["']/];
const scanFiles = required.filter((f) => f.endsWith(".js") || f.endsWith(".json"));
for (const rel of scanFiles) {
  const content = fs.readFileSync(path.join(root, rel), "utf8");
    for (const token of forbidden) {
      if (content.includes(token) && rel !== "proxy/.env.example") {
        console.error(`Possible hardcoded secret in ${rel}: ${token}`);
        failed += 1;
      }
    }
    for (const pattern of forbiddenAssignments) {
      if (pattern.test(content) && rel !== "proxy/.env.example") {
        console.error(`Possible hardcoded secret in ${rel}: GROQ_API_KEY assignment`);
        failed += 1;
      }
    }
}

if (failed > 0) {
  console.error(`\nVerification failed with ${failed} issue(s).`);
  process.exit(1);
}

console.log("Uni extension verification passed.");

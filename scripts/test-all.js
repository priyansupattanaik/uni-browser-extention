import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const steps = [
  "verify.js",
  "lint.js",
  "check-security.js",
  "test-errors.js",
  "test-validate-settings.js",
  "test-prompt-builder.js",
  "test-agent.js",
  "test-selection-text.js",
  "test-selection-engine.js",
  "test-rich-selection-extractor.js",
  "test-agent-settings.js",
  "test-theme-settings.js",
  "test-logo-assets.js",
  "test-output-sanitizer.js",
  "test-answer-renderer.js",
  "test-expressions.js"
];

for (const step of steps) {
  console.log(`\n--- ${step} ---`);
  await import(pathToFileURL(path.join(__dirname, step)).href);
}

console.log("\nAll automated tests passed.");


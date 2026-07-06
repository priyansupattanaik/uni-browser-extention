import { sanitizeModelOutput } from "../src/lib/outputSanitizer-module.js";

let failed = 0;

function assert(label, condition) {
  if (!condition) {
    console.error(`FAIL: ${label}`);
    failed += 1;
  } else {
    console.log(`ok: ${label}`);
  }
}

const clean = sanitizeModelOutput("Plain answer text.");
assert("preserves plain text", clean === "Plain answer text.");

const stripped = sanitizeModelOutput('Hello <script>alert(1)</script> world');
assert("strips script tags", !stripped.includes("<script>"));

const onclick = sanitizeModelOutput('<img onerror="x" src="x">Text');
assert("strips html and handlers", onclick === "Text");

if (failed > 0) {
  console.error(`\n${failed} output-sanitizer test(s) failed.`);
  process.exit(1);
}

console.log("\nAll output-sanitizer tests passed.");
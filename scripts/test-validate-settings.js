import { ERROR_CODES } from "../src/lib/errors.js";
import { validateSettings } from "../src/lib/validate-settings.js";

let failed = 0;

function assert(label, condition) {
  if (!condition) {
    console.error(`FAIL: ${label}`);
    failed += 1;
  } else {
    console.log(`ok: ${label}`);
  }
}

const missingKey = validateSettings({ apiMode: "direct", apiKey: "" });
assert("missing API key detected", !missingKey.valid);
assert("missing API key uses CONFIG", missingKey.code === ERROR_CODES.CONFIG);

const missingProxy = validateSettings({ apiMode: "proxy", proxyUrl: "" });
assert("missing proxy URL detected", !missingProxy.valid);
assert("missing proxy uses CONFIG", missingProxy.code === ERROR_CODES.CONFIG);

const badTemp = validateSettings({
  apiMode: "direct",
  apiKey: "gsk_test",
  temperature: 9
});
assert("invalid temperature detected", !badTemp.valid);
assert("invalid temperature uses INVALID_SETTINGS", badTemp.code === ERROR_CODES.INVALID_SETTINGS);

const valid = validateSettings({
  apiMode: "direct",
  apiKey: "gsk_test",
  model: "llama-3.3-70b-versatile",
  temperature: 0.1,
  maxTokens: 512,
  systemPrompt: "test"
});
assert("valid settings pass", valid.valid === true);

if (failed > 0) {
  console.error(`\n${failed} validation test(s) failed.`);
  process.exit(1);
}

console.log("\nAll settings validation tests passed.");
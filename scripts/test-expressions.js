import {
  EXPRESSION_STATES,
  errorStateForCode,
  getExpressionConfig
} from "../src/lib/expressions-module.js";
import {
  UniExpressionController,
  prefersReducedMotion
} from "../src/lib/animationState-module.js";

let failed = 0;

function assert(label, condition) {
  if (!condition) {
    console.error(`FAIL: ${label}`);
    failed += 1;
  } else {
    console.log(`ok: ${label}`);
  }
}

const requiredStates = [
  "idle",
  "selection_detected",
  "reading",
  "planning",
  "thinking",
  "calling_api",
  "validating",
  "answer_ready",
  "copied",
  "regenerating",
  "insufficient_context",
  "missing_key",
  "rate_limited",
  "network_error",
  "error",
  "closing"
];

for (const state of requiredStates) {
  assert(`state defined: ${state}`, Boolean(EXPRESSION_STATES[state]));
  assert(`${state} has ariaLabel`, Boolean(EXPRESSION_STATES[state].ariaLabel));
  assert(`${state} has status text`, typeof EXPRESSION_STATES[state].statusText === "string");
}

assert("idle expression is <.>", EXPRESSION_STATES.idle.expression === "<.>");
assert("answer ready settles to idle", EXPRESSION_STATES.answer_ready.thenIdle === true);
assert("thinking cycles 3 frames", EXPRESSION_STATES.thinking.sequence?.length === 3);
assert("selection cycles 2 frames", EXPRESSION_STATES.selection_detected.sequence?.length === 2);

assert("CONFIG maps to missing_key", errorStateForCode("CONFIG") === "missing_key");
assert("AUTH maps to missing_key", errorStateForCode("AUTH") === "missing_key");
assert("RATE_LIMIT maps to rate_limited", errorStateForCode("RATE_LIMIT") === "rate_limited");
assert("NETWORK maps to network_error", errorStateForCode("NETWORK") === "network_error");
assert("unknown code maps to error", errorStateForCode("FOO") === "error");

assert("legacy loading maps", getExpressionConfig("loading")?.expression === "...");
assert("getExpressionConfig returns reading", getExpressionConfig("reading")?.expression === "<.>");
assert("animations disabled returns null", getExpressionConfig("reading", { asciiAnimationsEnabled: false }) === null);

const el = { textContent: "", classList: { _set: new Set(), add(c) { this._set.add(c); }, remove(c) { this._set.delete(c); } } };
const status = { textContent: "" };
const controller = new UniExpressionController({ element: el, statusEl: status, getReducedMotion: () => true });
controller.setState("thinking");
assert("reduced motion uses fallback", el.textContent === "...");
assert("status text updated", status.textContent === "Thinking");
controller.setState("answer_ready");
assert("answer ready expression", el.textContent === "v.v");
controller.destroy();
controller.setState("idle");
assert("destroyed controller ignores setState", el.textContent === "v.v");

const disabledEl = { textContent: "old", classList: { add() {}, remove() {} } };
const disabled = new UniExpressionController({ element: disabledEl, animationsEnabled: false });
disabled.setState("reading");
assert("disabled animations clear expression", disabledEl.textContent === "");

assert("prefersReducedMotion is boolean", typeof prefersReducedMotion() === "boolean");

if (failed > 0) {
  console.error(`\nExpression tests failed: ${failed}`);
  process.exit(1);
}

console.log("\nExpression tests passed.");
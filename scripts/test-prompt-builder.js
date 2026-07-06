import {
  DEVELOPER_GROUNDEDNESS_PROMPT,
  DEFAULT_SYSTEM_PROMPT
} from "../src/lib/constants.js";
import { buildChatRequest, buildMessages } from "../src/lib/promptBuilder.js";

let failed = 0;

function assert(label, condition) {
  if (!condition) {
    console.error(`FAIL: ${label}`);
    failed += 1;
  } else {
    console.log(`ok: ${label}`);
  }
}

const settings = {
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  responseInstructions: "Summarize this.",
  model: "llama-3.3-70b-versatile",
  temperature: 0.1,
  maxTokens: 512,
  sendPageUrl: false
};

const messages = buildMessages(settings, "Revenue was $4.2M in Q1.", "", null);
assert("three messages built", messages.length === 3);
assert("system prompt present", messages[0].role === "system" && messages[0].content === DEFAULT_SYSTEM_PROMPT);
assert("developer groundedness present", messages[1].content === DEVELOPER_GROUNDEDNESS_PROMPT);
assert("selected text in user message", messages[2].content.includes("Revenue was $4.2M in Q1."));
assert("user task in user message", messages[2].content.includes("USER TASK:"));

const req = buildChatRequest(settings, "Hello world test.", "", null);
assert("low default temperature", req.temperature === 0.1);
assert("model configurable in body", req.model === "llama-3.3-70b-versatile");

if (failed > 0) {
  console.error(`\n${failed} prompt-builder test(s) failed.`);
  process.exit(1);
}

console.log("\nAll prompt-builder tests passed.");
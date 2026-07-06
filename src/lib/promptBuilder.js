import {
  DEVELOPER_GROUNDEDNESS_PROMPT,
  DEFAULT_RESPONSE_INSTRUCTIONS
} from "./constants.js";

function clamp(value, min, max) {
  const n = Number(value);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

/**
 * Groq Chat Completions messages:
 *   [0] system - saved system prompt
 *   [1] system - developer-style groundedness enforcement
 *   [2] user   - selected text + task + optional agent plan/page URL
 */
export function buildMessages(settings, selectedText, instructions, sender, plan = null) {
  const task =
    (instructions || settings.responseInstructions || "").trim() ||
    DEFAULT_RESPONSE_INSTRUCTIONS;

  const userContent = buildUserMessage(selectedText, task, settings, sender, plan);

  return [
    { role: "system", content: settings.systemPrompt },
    { role: "system", content: DEVELOPER_GROUNDEDNESS_PROMPT },
    { role: "user", content: userContent }
  ];
}

export function buildUserMessage(selectedText, task, settings, sender, plan = null) {
  const parts = [
    `SELECTED TEXT:
"""
${selectedText}
"""

USER TASK:
${task}`
  ];

  if (plan) {
    parts.push([
      "UNI AGENT PLAN (internal, do not reveal):",
      `intent=${plan.intent}`,
      `responseType=${plan.responseType}`,
      `targetLength=${plan.targetLength}`,
      `style=${plan.style}`,
      `preserveNumbersAndDates=${plan.preserveNumbersAndDates ? "yes" : "no"}`,
      `preserveMathNotation=${plan.preserveMathNotation ? "yes" : "no"}`,
      `insufficientContextRequired=${plan.requiresInsufficientAnswer ? "yes" : "no"}`
    ].join("\n"));

    if (plan.preserveMathNotation) {
      parts.push([
        "MATH HANDLING RULES:",
        "Treat ^{n} or ^n as an exponent, _{n} as a subscript, a/b and (a)/(b) as fractions, and words like divided by/remainder/modulo as exact arithmetic instructions.",
        "Do not merge a base and exponent into one ordinary number. For example, 2^{256} means 2 to the power 256, not 2256.",
        "For arithmetic questions, compute exactly and give the final answer first, with brief working only when useful."
      ].join("\n"));
    }
  }

  if (settings.sendPageUrl === true) {
    const pageUrl = sender?.tab?.url;
    if (pageUrl) {
      parts.push(`PAGE URL (user-enabled context):\n${pageUrl}`);
    }
  }

  return parts.join("\n\n");
}

export function buildChatRequest(settings, selectedText, instructions, sender, plan = null) {
  return {
    model: settings.model.trim(),
    temperature: clamp(settings.temperature, 0, 2),
    max_tokens: clamp(Math.round(settings.maxTokens), 64, 4096),
    messages: buildMessages(settings, selectedText, instructions, sender, plan)
  };
}
import { GROQ_API_URL } from "./constants.js";
import {
  createUniError,
  ERROR_CODES,
  fetchWithTimeout,
  classifyHttpError
} from "./errors.js";
import { sanitizeModelOutput } from "./outputSanitizer-module.js";

export async function queryGroq(settings, body) {
  if (settings.apiMode === "proxy") {
    return queryViaProxy(settings.proxyUrl, body);
  }
  return queryDirect(settings.apiKey, body);
}

async function queryDirect(apiKey, body) {
  const response = await fetchWithTimeout(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey.trim()}`
    },
    body: JSON.stringify(body),
    __uniTarget: "api"
  });

  return parseGroqResponse(response, "api");
}

async function queryViaProxy(proxyUrl, body) {
  const base = proxyUrl.trim().replace(/\/$/, "");

  const response = await fetchWithTimeout(`${base}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    __uniTarget: "proxy"
  });

  return parseGroqResponse(response, "proxy");
}

async function parseGroqResponse(response, target) {
  let data;
  try {
    data = await response.json();
  } catch {
    throw createUniError(
      ERROR_CODES.API,
      `Unexpected response from ${target === "proxy" ? "proxy" : "Groq"} (HTTP ${response.status}).`
    );
  }

  if (!response.ok) {
    classifyHttpError(response.status, data, target, response.headers);
  }

  const answer = extractAnswer(data);
  return { answer, usage: data.usage || null };
}

function extractAnswer(data) {
  if (!data || typeof data !== "object") {
    throw createUniError(ERROR_CODES.API, "Invalid response format from API.");
  }

  const choices = data.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw createUniError(ERROR_CODES.EMPTY_RESPONSE, "The API returned no choices.");
  }

  const content = choices[0]?.message?.content;
  if (typeof content !== "string") {
    throw createUniError(ERROR_CODES.EMPTY_RESPONSE, "The API returned an invalid message.");
  }

  const sanitized = sanitizeModelOutput(content);
  if (!sanitized) {
    throw createUniError(ERROR_CODES.EMPTY_RESPONSE, "The API returned an empty response.");
  }

  return sanitized;
}
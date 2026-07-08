import { DEFAULT_SETTINGS } from "./constants.js";
import { ERROR_CODES } from "./errors.js";

export function validateSettings(settings) {
  const data = { ...DEFAULT_SETTINGS, ...settings };
  const issues = [];

  if (data.apiMode === "direct") {
    if (!data.apiKey?.trim()) {
      issues.push({
        code: ERROR_CODES.CONFIG,
        field: "apiKey",
        message: "Missing Groq API key. Add one in settings or switch to proxy mode."
      });
    }
  }

  if (data.apiMode === "proxy") {
    if (!data.proxyUrl?.trim()) {
      issues.push({
        code: ERROR_CODES.CONFIG,
        field: "proxyUrl",
        message: "Missing proxy URL. Enter your proxy server address in settings."
      });
    } else if (!isValidHttpUrl(data.proxyUrl)) {
      issues.push({
        code: ERROR_CODES.INVALID_SETTINGS,
        field: "proxyUrl",
        message: "Proxy URL is invalid. Use a full URL like http://localhost:3847."
      });
    }
  }

  if (!data.model?.trim()) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "model",
      message: "Model name cannot be empty."
    });
  }

  const temperature = Number(data.temperature);
  if (Number.isNaN(temperature) || temperature < 0 || temperature > 2) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "temperature",
      message: "Temperature must be between 0 and 2."
    });
  }

  const maxTokens = Number(data.maxTokens);
  if (Number.isNaN(maxTokens) || maxTokens < 64 || maxTokens > 4096) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "maxTokens",
      message: "Max tokens must be between 64 and 4096."
    });
  }

  if (!data.systemPrompt?.trim()) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "systemPrompt",
      message: "System prompt cannot be empty."
    });
  }

  if (!["off", "low", "medium"].includes(data.quirkLevel)) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "quirkLevel",
      message: "Quirk level must be off, low, or medium."
    });
  }

  if (!["direct", "explainer", "study", "developer", "professional"].includes(data.responseStyle)) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "responseStyle",
      message: "Response style is invalid."
    });
  }

  if (!["short", "balanced", "detailed"].includes(data.answerLength)) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "answerLength",
      message: "Answer length must be short, balanced, or detailed."
    });
  }

  if (data.themeMode === "matrix") data.themeMode = "glyph";
  if (!["adaptive", "glyph", "halftone"].includes(data.themeMode)) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "themeMode",
      message: "Theme must be adaptive, glyph, or halftone."
    });
  }

  if (!["off", "low", "medium"].includes(data.motionIntensity)) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "motionIntensity",
      message: "Motion intensity must be off, low, or medium."
    });
  }

  if (!["direct", "proxy"].includes(data.apiMode)) {
    issues.push({
      code: ERROR_CODES.INVALID_SETTINGS,
      field: "apiMode",
      message: "API mode must be direct or proxy."
    });
  }

  if (issues.length === 0) {
    return { valid: true, issues: [] };
  }

  return {
    valid: false,
    issues,
    message: issues[0].message,
    code: issues[0].code
  };
}

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
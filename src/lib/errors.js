export const ERROR_CODES = {
  NETWORK: "NETWORK",
  TIMEOUT: "TIMEOUT",
  OFFLINE: "OFFLINE",
  AUTH: "AUTH",
  RATE_LIMIT: "RATE_LIMIT",
  API: "API",
  CONFIG: "CONFIG",
  EMPTY_SELECTION: "EMPTY_SELECTION",
  DISABLED: "DISABLED",
  EMPTY_RESPONSE: "EMPTY_RESPONSE",
  COMMUNICATION: "COMMUNICATION",
  INVALID_SETTINGS: "INVALID_SETTINGS",
  UNKNOWN: "UNKNOWN"
};

export const REQUEST_TIMEOUT_MS = 30000;

const HINTS = {
  [ERROR_CODES.NETWORK]:
    "Check your internet connection. If using proxy mode, confirm the server is running and the URL is correct.",
  [ERROR_CODES.TIMEOUT]:
    "The request took too long. Try again in a moment.",
  [ERROR_CODES.OFFLINE]:
    "Reconnect to the internet, then click Try again.",
  [ERROR_CODES.AUTH]:
    "Verify your Groq API key in Uni settings, or confirm the proxy has a valid GROQ_API_KEY.",
  [ERROR_CODES.RATE_LIMIT]:
    "Wait a few seconds before trying again.",
  [ERROR_CODES.API]:
    "The API returned an error. Check your model name and settings.",
  [ERROR_CODES.CONFIG]:
    "Open Uni settings and complete the required configuration.",
  [ERROR_CODES.COMMUNICATION]:
    "Reload the page and try again. The extension may have been updated.",
  [ERROR_CODES.EMPTY_RESPONSE]:
    "The API returned no content. Try regenerating the answer.",
  [ERROR_CODES.INVALID_SETTINGS]:
    "Fix the highlighted settings fields, then save and try again."
};

const RETRYABLE = new Set([
  ERROR_CODES.NETWORK,
  ERROR_CODES.TIMEOUT,
  ERROR_CODES.OFFLINE,
  ERROR_CODES.RATE_LIMIT,
  ERROR_CODES.API,
  ERROR_CODES.EMPTY_RESPONSE,
  ERROR_CODES.COMMUNICATION,
  ERROR_CODES.UNKNOWN
]);

export function createUniError(code, message, options = {}) {
  const err = new Error(message);
  err.errorCode = code;
  err.hint = options.hint ?? HINTS[code] ?? "";
  err.retryable = options.retryable ?? RETRYABLE.has(code);
  return err;
}

export function toErrorResponse(err) {
  if (err?.errorCode) {
    return {
      ok: false,
      error: userSafeMessage(err.message),
      errorCode: err.errorCode,
      hint: err.hint || HINTS[err.errorCode] || "",
      retryable: Boolean(err.retryable)
    };
  }

  return {
    ok: false,
    error: userSafeMessage(err?.message || "An unexpected error occurred."),
    errorCode: ERROR_CODES.UNKNOWN,
    hint: HINTS[ERROR_CODES.UNKNOWN] || "Try again or check Uni settings.",
    retryable: true
  };
}

function userSafeMessage(message) {
  const text = String(message || "An unexpected error occurred.");
  if (/(\bat\s+|\bstack\b|\.js:\d+|\.ts:\d+)/i.test(text)) {
    return "An unexpected error occurred.";
  }
  return text.split("\n")[0].slice(0, 280);
}

export function assertOnline() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw createUniError(
      ERROR_CODES.OFFLINE,
      "You appear to be offline.",
      { hint: HINTS[ERROR_CODES.OFFLINE] }
    );
  }
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  assertOnline();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    throw classifyFetchError(err, options.__uniTarget || "api", url);
  } finally {
    clearTimeout(timer);
  }
}

export function classifyFetchError(err, target, url) {
  if (err?.errorCode) return err;

  if (err?.name === "AbortError") {
    return createUniError(ERROR_CODES.TIMEOUT, "The request timed out.");
  }

  const message = err?.message || "";
  const isNetworkType =
    err instanceof TypeError ||
    /failed to fetch|networkerror|network request failed|load failed/i.test(message);

  if (isNetworkType) {
    const isProxy = target === "proxy";
    return createUniError(
      ERROR_CODES.NETWORK,
      isProxy ? "Could not reach the proxy server." : "Network error while contacting Groq.",
      {
        hint: isProxy
          ? `Unable to connect to ${formatUrl(url)}. Start the proxy and confirm the URL in settings.`
          : HINTS[ERROR_CODES.NETWORK]
      }
    );
  }

  return createUniError(ERROR_CODES.UNKNOWN, message || "An unexpected network error occurred.");
}

export function classifyHttpError(status, data, target = "api", headers = null) {
  const detail =
    data?.error?.message || data?.message || `Request failed (HTTP ${status}).`;

  if (status === 401 || status === 403) {
    throw createUniError(
      ERROR_CODES.AUTH,
      target === "proxy" ? "Proxy authentication failed." : "Invalid Groq API key.",
      { hint: detail }
    );
  }

  if (status === 429) {
    const retryAfter = headers?.get?.("retry-after");
    const waitHint = retryAfter
      ? `Wait ${retryAfter} seconds before trying again.`
      : HINTS[ERROR_CODES.RATE_LIMIT];
    throw createUniError(ERROR_CODES.RATE_LIMIT, "Groq rate limit reached.", {
      hint: waitHint
    });
  }

  if (status >= 500) {
    throw createUniError(
      ERROR_CODES.API,
      target === "proxy" ? "Proxy server error." : "Groq service is temporarily unavailable.",
      { hint: "The server may be down. Wait a moment and try again." }
    );
  }

  throw createUniError(
    ERROR_CODES.API,
    `Groq API error: ${detail}`,
    { hint: "Check your model name and settings." }
  );
}

function formatUrl(url) {
  try {
    return new URL(url).origin;
  } catch {
    return url || "the proxy";
  }
}
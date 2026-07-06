import {
  classifyFetchError,
  createUniError,
  ERROR_CODES,
  toErrorResponse
} from "../src/lib/errors.js";

let failed = 0;

function assert(label, condition) {
  if (!condition) {
    console.error(`FAIL: ${label}`);
    failed += 1;
  } else {
    console.log(`ok: ${label}`);
  }
}

const timeoutErr = classifyFetchError({ name: "AbortError" }, "api", "https://api.groq.com");
assert("AbortError maps to TIMEOUT", timeoutErr.errorCode === ERROR_CODES.TIMEOUT);

const networkErr = classifyFetchError(new TypeError("Failed to fetch"), "proxy", "http://localhost:3847");
assert("Failed to fetch maps to NETWORK", networkErr.errorCode === ERROR_CODES.NETWORK);
assert("Proxy network hint mentions proxy", /proxy|localhost/i.test(networkErr.hint));

const offlineErr = createUniError(ERROR_CODES.OFFLINE, "offline");
const response = toErrorResponse(offlineErr);
assert("toErrorResponse preserves code", response.errorCode === ERROR_CODES.OFFLINE);
assert("offline is retryable", response.retryable === true);

const configErr = createUniError(ERROR_CODES.CONFIG, "missing key", { retryable: false });
assert("config can be non-retryable", toErrorResponse(configErr).retryable === false);

const apiErr = createUniError(ERROR_CODES.API, "Groq API error: model not found");
assert("API errors are retryable", toErrorResponse(apiErr).retryable === true);

const rateErr = createUniError(ERROR_CODES.RATE_LIMIT, "Groq rate limit reached.");
assert("rate limit is retryable", toErrorResponse(rateErr).retryable === true);

if (failed > 0) {
  console.error(`\n${failed} error-handling test(s) failed.`);
  process.exit(1);
}

console.log("\nAll error-handling tests passed.");
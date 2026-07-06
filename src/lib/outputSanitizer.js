/* global window */
(function (root) {
  const MAX_OUTPUT_CHARS = 50000;

  function sanitizeModelOutput(text) {
    let value = String(text ?? "");

    value = value.replace(/<script[\s\S]*?<\/script>/gi, "");
    value = value.replace(/<style[\s\S]*?<\/style>/gi, "");
    value = value.replace(/<[^>]+>/g, "");
    value = value.replace(/javascript:/gi, "");
    value = value.replace(/data:text\/html/gi, "");
    value = value.replace(/on[a-z]+\s*=/gi, "");

    if (value.length > MAX_OUTPUT_CHARS) {
      value = `${value.slice(0, MAX_OUTPUT_CHARS)}...`;
    }

    return value.trim();
  }

  root.UniOutputSanitizer = { sanitizeModelOutput };
})(typeof globalThis !== "undefined" ? globalThis : window);
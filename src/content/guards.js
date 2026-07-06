/* global window */
(function (root) {
  const BLOCKED_PROTOCOL = /^(chrome|chrome-extension|edge|moz-extension|about|devtools|view-source):/i;

  function isSupportedPage() {
    try {
      if (BLOCKED_PROTOCOL.test(location.protocol)) return false;
      return location.protocol === "http:" || location.protocol === "https:";
    } catch {
      return false;
    }
  }

  function safeRun(fn, fallback) {
    try {
      return fn();
    } catch {
      return fallback;
    }
  }

  root.UniGuards = { isSupportedPage, safeRun };
})(typeof globalThis !== "undefined" ? globalThis : window);
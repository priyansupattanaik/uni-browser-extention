/* global UniOverlay, UniGuards, UNI_CONSTANTS, UniSelectionText */
(function () {
  const MIN_NONSPACE_CHARS = 2;
  const DEBOUNCE_MS = 120;

  let overlay = null;
  let debounceTimer = null;
  let lastSelectionKey = "";

  function init() {
    if (!UniGuards.isSupportedPage()) return;
    if (window !== window.top) return;
    if (document.documentElement.dataset.uniMounted) return;

    UniGuards.safeRun(() => {
      document.documentElement.dataset.uniMounted = "true";

      overlay = new UniOverlay();
      overlay.onQuery = queryGroq;
      overlay.mount();

      document.addEventListener("mouseup", onMouseUp, false);
      document.addEventListener("keyup", onKeyUp, false);
      document.addEventListener("selectionchange", onSelectionChange);
      document.addEventListener("keydown", onKeyDown, false);
    }, null);
  }

  function onMouseUp() {
    scheduleSelectionCheck();
  }

  function onKeyUp() {
    scheduleSelectionCheck();
  }

  function onSelectionChange() {
    scheduleSelectionCheck();
  }

  function onKeyDown(e) {
    if (e.key === "Escape" && overlay?.isOpen()) {
      overlay.hideAll();
      return;
    }

    const isToggle = (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "u";
    if (!isToggle) return;
    if (isEditableTarget(document.activeElement)) return;

    e.preventDefault();
    toggleUni();
  }

  function toggleUni() {
    if (!overlay) return;

    if (overlay.isPanelOpen()) {
      overlay.hideAll();
      return;
    }

    const snapshot = getValidSelectionSnapshot();
    if (!snapshot) return;

    lastSelectionKey = "";
    overlay.activateSelection(snapshot);
  }

  function scheduleSelectionCheck() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(evaluateSelection, DEBOUNCE_MS);
  }

  function evaluateSelection() {
    if (!overlay) return;

    UniGuards.safeRun(() => {
      const snapshot = getValidSelectionSnapshot();
      if (!snapshot) {
        lastSelectionKey = "";
        overlay.hideBubble();
        return;
      }

      const key = `${snapshot.text}::${snapshot.rect.top}:${snapshot.rect.left}`;
      if (key === lastSelectionKey) return;
      lastSelectionKey = key;

      overlay.showBubble(snapshot);
    }, null);
  }

  function getValidSelectionSnapshot() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      return null;
    }

    const range = selection.getRangeAt(0);
    const text = getSelectionText(range, selection).trim();
    if (countNonSpaceChars(text) < MIN_NONSPACE_CHARS) return null;
    if (isInsideUniUi(range)) return null;

    const rect = getSelectionRect(range);
    if (!rect || (rect.width === 0 && rect.height === 0)) return null;

    return {
      text,
      rect,
      anchorElement: getAnchorElement(range)
    };
  }

  function countNonSpaceChars(text) {
    let count = 0;
    for (const ch of text) {
      if (!/\s/.test(ch)) count += 1;
    }
    return count;
  }

  function getSelectionText(range, selection) {
    if (typeof UniSelectionText?.semanticTextFromRange === "function") {
      return UniSelectionText.semanticTextFromRange(range, selection.toString());
    }
    return selection.toString();
  }

  function getSelectionRect(range) {
    const rects = range.getClientRects();
    if (rects.length > 0) {
      let top = Infinity;
      let left = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;

      for (const r of rects) {
        top = Math.min(top, r.top);
        left = Math.min(left, r.left);
        right = Math.max(right, r.right);
        bottom = Math.max(bottom, r.bottom);
      }

      return {
        top,
        left,
        right,
        bottom,
        width: right - left,
        height: bottom - top
      };
    }

    return range.getBoundingClientRect();
  }

  function getAnchorElement(range) {
    let node = range.startContainer;
    if (node.nodeType === Node.TEXT_NODE) {
      return node.parentElement || document.body;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      return node;
    }
    return document.body;
  }

  function isInsideUniUi(range) {
    const node = range.commonAncestorContainer;
    const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    if (!el) return false;

    return Boolean(
      el.closest?.("#uni-bubble-host, #uni-answer-host") ||
      el.getRootNode?.()?.host?.id?.startsWith("uni-")
    );
  }

  function isEditableTarget(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  function queryGroq(payload) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return Promise.resolve({
        ok: false,
        error: "You appear to be offline.",
        errorCode: "OFFLINE",
        hint: "Reconnect to the internet, then click Try again.",
        retryable: true
      });
    }

    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { type: UNI_CONSTANTS.MESSAGE_TYPES.QUERY, payload },
        (response) => {
          if (chrome.runtime.lastError) {
            const msg = chrome.runtime.lastError.message || "";
            const invalidated = /context invalidated|extension.*reload/i.test(msg);
            resolve({
              ok: false,
              error: invalidated
                ? "Uni was reloaded or updated."
                : "Could not reach the Uni extension.",
              errorCode: "COMMUNICATION",
              hint: invalidated
                ? "Refresh this page, then try again."
                : "Reload the page or restart the extension.",
              retryable: true
            });
            return;
          }

          resolve(
            response || {
              ok: false,
              error: "No response from extension.",
              errorCode: "COMMUNICATION",
              hint: "Reload the page and try again.",
              retryable: true
            }
          );
        }
      );
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
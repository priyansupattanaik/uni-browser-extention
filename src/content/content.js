/* global UniOverlay, UniGuards, UNI_CONSTANTS, UniSelectionText, UniSelectionEngine, UniRichSelectionExtractor */
(function () {
  const MIN_NONSPACE_CHARS = 2;
  const SELECTION_DEBOUNCE_MS = 70;
  const POINTER_SETTLE_MS = 40;
  const ROUTE_SETTLE_MS = 120;
  const BUBBLE_HIDE_GRACE_MS = 220;
  const SAME_SELECTION_RECT_TOLERANCE = 24;

  let overlay = null;
  let selectionEngine = null;
  let debounceTimer = null;
  let routeTimer = null;
  let hideBubbleTimer = null;
  let observer = null;
  let lastSelectionKey = "";
  let listenersBound = false;
  let historyPatched = false;

  function init() {
    if (!UniGuards.isSupportedPage()) return;
    if (document.documentElement.dataset.uniMounted) return;

    UniGuards.safeRun(() => {
      document.documentElement.dataset.uniMounted = "true";
      ensureOverlay();
      bindGlobalListeners();
      patchHistoryOnce();
      startLifecycleObserver();
    }, null);
  }

  function ensureOverlay() {
    if (!overlay) {
      overlay = new UniOverlay();
      overlay.onQuery = queryGroq;
      overlay.mount();
    } else {
      overlay.createBubbleHost?.();
      overlay.createPanelHost?.();
    }

    if (!selectionEngine) {
      selectionEngine = UniSelectionEngine.createSelectionEngine({
        root: window,
        document,
        minNonSpaceChars: MIN_NONSPACE_CHARS,
        semanticTextFromRange: UniSelectionText?.semanticTextFromRange,
        richSelectionExtractor: typeof UniRichSelectionExtractor !== "undefined" ? UniRichSelectionExtractor : null
      });
    }
  }

  function bindGlobalListeners() {
    if (listenersBound) return;
    listenersBound = true;

    document.addEventListener("selectionchange", () => scheduleSelectionCheck("selectionchange"), true);
    document.addEventListener("pointerdown", onPointerEvent, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("mouseup", onPointerUp, true);
    document.addEventListener("touchend", onTouchEnd, true);
    document.addEventListener("contextmenu", onPointerUp, true);
    document.addEventListener("keyup", (event) => scheduleSelectionCheck(`keyup:${event.key || ""}`), true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("visibilitychange", onVisibilityChange, true);
    window.addEventListener("focus", () => scheduleSelectionCheck("focus"), true);
    window.addEventListener("pageshow", () => scheduleSelectionCheck("pageshow"), true);
    window.addEventListener("popstate", () => scheduleRouteRecovery("popstate"), true);
  }

  function onPointerEvent(event) {
    selectionEngine?.rememberPointer(event);
  }

  function onPointerUp(event) {
    selectionEngine?.rememberPointer(event);
    scheduleSelectionCheck("pointerup", POINTER_SETTLE_MS);
  }

  function onTouchEnd(event) {
    const touch = event.changedTouches?.[0];
    if (touch) selectionEngine?.rememberPointer({ clientX: touch.clientX, clientY: touch.clientY, target: event.target });
    scheduleSelectionCheck("touchend", POINTER_SETTLE_MS + 40);
  }

  function onVisibilityChange() {
    if (document.visibilityState === "hidden") overlay?.hideBubble();
    else scheduleSelectionCheck("visibilitychange");
  }

  function onKeyDown(e) {
    if (e.key === "Escape" && overlay?.isOpen()) {
      overlay.hideAll();
      return;
    }

    const isToggle = (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "u";
    if (!isToggle) return;

    e.preventDefault();
    e.stopPropagation();
    toggleUni("shortcut");
  }

  function toggleUni(reason = "shortcut") {
    ensureOverlay();
    if (!overlay) return;

    if (overlay.isPanelOpen()) {
      overlay.hideAll();
      return;
    }

    const snapshot = getValidSelectionSnapshot(reason);
    if (!snapshot) return;

    lastSelectionKey = "";
    overlay.activateSelection(snapshot);
  }

  function scheduleSelectionCheck(reason = "auto", delay = SELECTION_DEBOUNCE_MS) {
    ensureOverlay();
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => evaluateSelection(reason), delay);
  }

  function evaluateSelection(reason = "auto") {
    ensureOverlay();
    if (!overlay || overlay.isPanelOpen()) return;

    UniGuards.safeRun(() => {
      const snapshot = getValidSelectionSnapshot(reason);
      if (!snapshot) {
        scheduleBubbleHide();
        return;
      }

      cancelBubbleHide();
      const key = stableSelectionKey(snapshot);
      if (isSameVisibleSelection(key, snapshot)) return;
      lastSelectionKey = key;

      overlay.showBubble(snapshot);
    }, null);
  }


  function stableSelectionKey(snapshot) {
    return `${snapshot.source}:${snapshot.text}`;
  }

  function isSameVisibleSelection(key, snapshot) {
    if (key !== lastSelectionKey || !overlay.isBubbleVisible()) return false;
    const current = overlay.selectionRect;
    if (!current) return true;
    const dx = Math.abs((current.left || 0) - (snapshot.rect.left || 0));
    const dy = Math.abs((current.top || 0) - (snapshot.rect.top || 0));
    if (dx <= SAME_SELECTION_RECT_TOLERANCE && dy <= SAME_SELECTION_RECT_TOLERANCE) return true;
    overlay.selectionRect = snapshot.rect;
    overlay.anchorElement = snapshot.anchorElement;
    overlay.reposition();
    return true;
  }

  function scheduleBubbleHide() {
    clearTimeout(hideBubbleTimer);
    hideBubbleTimer = setTimeout(() => {
      const stillEmpty = !getValidSelectionSnapshot("hide-check");
      if (stillEmpty) {
        lastSelectionKey = "";
        overlay.hideBubble();
      }
      hideBubbleTimer = null;
    }, BUBBLE_HIDE_GRACE_MS);
  }

  function cancelBubbleHide() {
    if (!hideBubbleTimer) return;
    clearTimeout(hideBubbleTimer);
    hideBubbleTimer = null;
  }
  function getValidSelectionSnapshot(reason = "auto") {
    const info = selectionEngine?.getCurrentSelectionInfo(reason);
    if (!info) return null;
    return {
      text: info.text,
      rect: info.rect,
      anchorElement: info.anchorElement,
      source: info.source,
      meta: selectionEngine.getSafeSelectionMeta(info)
    };
  }

  function patchHistoryOnce() {
    if (historyPatched || window.__uniHistoryPatched) return;
    historyPatched = true;
    window.__uniHistoryPatched = true;
    for (const name of ["pushState", "replaceState"]) {
      const original = history[name];
      if (typeof original !== "function") continue;
      history[name] = function patchedHistoryMethod(...args) {
        const result = original.apply(this, args);
        scheduleRouteRecovery(name);
        return result;
      };
    }
  }

  function startLifecycleObserver() {
    if (observer || !document.documentElement) return;
    observer = new MutationObserver(() => scheduleRouteRecovery("mutation"));
    observer.observe(document.documentElement, { childList: true, subtree: false });
  }

  function scheduleRouteRecovery(reason) {
    clearTimeout(routeTimer);
    routeTimer = setTimeout(() => {
      if (!UniGuards.isSupportedPage()) return;
      if (!document.documentElement.dataset.uniMounted) document.documentElement.dataset.uniMounted = "true";
      ensureOverlay();
      if (!overlay?.isPanelOpen()) scheduleSelectionCheck(`route:${reason}`, ROUTE_SETTLE_MS);
    }, ROUTE_SETTLE_MS);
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
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();

function createSelectionEngine(options = {}) {
  const root = options.root || globalThis;
  const doc = options.document || root.document;
  const minNonSpaceChars = options.minNonSpaceChars ?? 2;
  const semanticTextFromRange = options.semanticTextFromRange || ((range, fallback) => fallback || range?.toString?.() || "");
  const richSelectionExtractor = options.richSelectionExtractor || null;
  let lastPointer = null;

  function rememberPointer(event) {
    if (!event || typeof event.clientX !== "number" || typeof event.clientY !== "number") return;
    lastPointer = {
      x: event.clientX,
      y: event.clientY,
      at: Date.now(),
      target: event.target || null
    };
  }

  function getCurrentSelectionInfo(reason = "auto") {
    const active = deepActiveElement(doc);
    const inputInfo = getInputSelectionInfo(active, reason);
    if (inputInfo) return inputInfo;

    const selection = root.getSelection?.();
    const docInfo = getDocumentSelectionInfo(selection, reason);
    if (docInfo) return docInfo;

    return null;
  }

  function getDocumentSelectionInfo(selection, reason = "auto") {
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
    let range;
    try { range = selection.getRangeAt(0); } catch { return null; }
    if (!range || isInsideUniUi(range)) return null;

    const fallbackText = selection.toString?.() || "";
    const rich = richSelectionExtractor?.extractFromRange
      ? richSelectionExtractor.extractFromRange(range, { fallbackText })
      : null;
    const text = String(rich?.markdown || semanticTextFromRange(range, fallbackText) || fallbackText).trim();
    if (!isSelectionUsable(text, minNonSpaceChars)) return null;

    const rect = getRangeRect(range) || getPointerRect() || getShortcutViewportRect(reason);
    if (!rect) return null;
    const anchorElement = getAnchorElement(range) || doc.body || doc.documentElement;
    const source = rich?.sourceType && rich.sourceType !== "document" ? rich.sourceType : sourceForRange(range);
    return {
      text,
      rich,
      rect,
      anchorElement,
      source,
      reason,
      meta: { source, rectStatus: rect.status || "range", length: text.length, confidence: rich?.confidence ?? null, warnings: rich?.warnings?.length || 0 }
    };
  }

  function getInputSelectionInfo(el, reason = "auto") {
    if (!isTextInput(el)) return null;
    if (String(el.type || "").toLowerCase() === "password") return null;
    const start = Number(el.selectionStart);
    const end = Number(el.selectionEnd);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
    const text = String(el.value || "").slice(start, end).trim();
    if (!isSelectionUsable(text, minNonSpaceChars)) return null;
    const rect = normalizeRect(el.getBoundingClientRect?.()) || getPointerRect() || getShortcutViewportRect(reason);
    if (!rect) return null;
    rect.status = rect.status || "input_element";
    return {
      text,
      rect,
      anchorElement: el,
      source: el.tagName === "TEXTAREA" ? "textarea" : "input",
      reason,
      meta: { source: el.tagName === "TEXTAREA" ? "textarea" : "input", rectStatus: rect.status, length: text.length }
    };
  }

  function getSafeSelectionMeta(info) {
    if (!info) return { hasSelection: false };
    return {
      hasSelection: true,
      source: info.source,
      rectStatus: info.meta?.rectStatus || info.rect?.status || "unknown",
      length: info.text?.length || 0,
      reason: info.reason || "auto"
    };
  }

  function getRangeRect(range) {
    const direct = normalizeRect(range.getBoundingClientRect?.());
    if (direct) {
      direct.status = "range_bounding";
      return direct;
    }

    const rects = Array.from(range.getClientRects?.() || []).map(normalizeRect).filter(Boolean);
    if (rects.length > 0) {
      const merged = mergeRects(rects);
      merged.status = "range_client_rects";
      return merged;
    }

    const anchor = getAnchorElement(range);
    const elementRect = normalizeRect(anchor?.getBoundingClientRect?.());
    if (elementRect) {
      elementRect.status = "anchor_element";
      return elementRect;
    }

    return null;
  }

  function normalizeRect(rect) {
    if (!rect) return null;
    const top = Number(rect.top);
    const left = Number(rect.left);
    const right = Number(rect.right ?? left + Number(rect.width || 0));
    const bottom = Number(rect.bottom ?? top + Number(rect.height || 0));
    if (![top, left, right, bottom].every(Number.isFinite)) return null;
    const width = Math.max(0, right - left, Number(rect.width || 0));
    const height = Math.max(0, bottom - top, Number(rect.height || 0));
    if (width <= 0 && height <= 0) return null;
    return { top, left, right: left + width, bottom: top + height, width, height };
  }

  function mergeRects(rects) {
    const top = Math.min(...rects.map((r) => r.top));
    const left = Math.min(...rects.map((r) => r.left));
    const right = Math.max(...rects.map((r) => r.right));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    return { top, left, right, bottom, width: right - left, height: bottom - top };
  }

  function getPointerRect(maxAgeMs = 1600) {
    if (!lastPointer || Date.now() - lastPointer.at > maxAgeMs) return null;
    return {
      top: lastPointer.y,
      left: lastPointer.x,
      right: lastPointer.x + 1,
      bottom: lastPointer.y + 1,
      width: 1,
      height: 1,
      status: "recent_pointer"
    };
  }

  function getShortcutViewportRect(reason) {
    return String(reason || "").includes("shortcut") ? getViewportCenterRect(doc) : null;
  }

  function getViewportCenterRect(documentRef = doc) {
    const view = documentRef?.defaultView || root;
    const x = Math.max(8, Math.floor((view.innerWidth || 320) / 2));
    const y = Math.max(8, Math.floor((view.innerHeight || 240) / 2));
    return { top: y, left: x, right: x + 1, bottom: y + 1, width: 1, height: 1, status: "viewport_center" };
  }

  return {
    rememberPointer,
    getCurrentSelectionInfo,
    getDocumentSelectionInfo,
    getInputSelectionInfo,
    getSafeSelectionMeta,
    getRangeRect,
    normalizeRect,
    isTextInput,
    isEditable,
    isSelectionUsable
  };
}

function isSelectionUsable(text, minNonSpaceChars = 2) {
  let count = 0;
  for (const ch of String(text || "")) {
    if (!/\s/.test(ch)) count += 1;
    if (count >= minNonSpaceChars) return true;
  }
  return false;
}

function isTextInput(el) {
  if (!el || !el.tagName) return false;
  const tag = String(el.tagName).toUpperCase();
  if (tag === "TEXTAREA") return true;
  if (tag !== "INPUT") return false;
  const type = String(el.type || "text").toLowerCase();
  return ["text", "search", "url", "tel", "email", "number"].includes(type);
}

function isEditable(el) {
  if (!el) return false;
  return Boolean(el.isContentEditable || isTextInput(el));
}

function deepActiveElement(documentRef) {
  let active = documentRef?.activeElement || null;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

function isInsideUniUi(range) {
  const node = range.commonAncestorContainer;
  const el = node?.nodeType === 3 ? node.parentElement : node;
  if (!el) return false;
  return Boolean(
    el.closest?.("#uni-bubble-host, #uni-answer-host") ||
    el.getRootNode?.()?.host?.id?.startsWith("uni-")
  );
}

function getAnchorElement(range) {
  let node = range?.startContainer;
  if (!node) return null;
  if (node.nodeType === 3) return node.parentElement || null;
  if (node.nodeType === 1) return node;
  return null;
}

function sourceForRange(range) {
  const anchor = getAnchorElement(range);
  if (anchor?.isContentEditable || anchor?.closest?.("[contenteditable=''], [contenteditable='true']")) return "contenteditable";
  if (anchor?.getRootNode?.()?.host) return "shadow";
  return "document";
}
(function (root) {
  root.UniSelectionEngine = { createSelectionEngine, isSelectionUsable, isTextInput, isEditable };
})(typeof globalThis !== 'undefined' ? globalThis : window);


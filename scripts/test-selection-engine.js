import assert from "node:assert/strict";
import { createSelectionEngine, isSelectionUsable, isTextInput } from "../src/content/selectionEngine-module.js";

function rect(top = 10, left = 20, width = 100, height = 20) {
  return { top, left, right: left + width, bottom: top + height, width, height };
}

function fakeInput(tagName, value, start, end, type = "text") {
  return {
    tagName,
    type,
    value,
    selectionStart: start,
    selectionEnd: end,
    getBoundingClientRect: () => rect(30, 40, 220, 32)
  };
}

const textarea = fakeInput("TEXTAREA", "alpha beta gamma", 6, 10);
const textareaDoc = { activeElement: textarea, body: {}, documentElement: {}, defaultView: { innerWidth: 800, innerHeight: 600 } };
let engine = createSelectionEngine({ document: textareaDoc, root: { document: textareaDoc } });
const textareaInfo = engine.getCurrentSelectionInfo("test");
assert.equal(textareaInfo.text, "beta");
assert.equal(textareaInfo.source, "textarea");
assert.equal(textareaInfo.meta.rectStatus, "input_element");

const input = fakeInput("INPUT", "hello complex app", 6, 13, "search");
engine = createSelectionEngine({ document: { ...textareaDoc, activeElement: input }, root: {} });
assert.equal(engine.getCurrentSelectionInfo("test").text, "complex");
assert.equal(engine.getCurrentSelectionInfo("test").source, "input");

const password = fakeInput("INPUT", "secret", 0, 6, "password");
engine = createSelectionEngine({ document: { ...textareaDoc, activeElement: password }, root: {} });
assert.equal(engine.getCurrentSelectionInfo("test"), null);

const range = {
  commonAncestorContainer: { nodeType: 3, parentElement: { closest: () => null, getRootNode: () => ({}) } },
  startContainer: { nodeType: 3, parentElement: { isContentEditable: false, closest: () => null, getRootNode: () => ({}) } },
  getBoundingClientRect: () => rect(11, 12, 0, 0),
  getClientRects: () => [rect(12, 14, 80, 18)],
  cloneContents: () => null
};
const selection = { isCollapsed: false, rangeCount: 1, getRangeAt: () => range, toString: () => "selected text" };
engine = createSelectionEngine({ document: { ...textareaDoc, activeElement: null }, root: { getSelection: () => selection }, semanticTextFromRange: (r, fallback) => fallback });
const docInfo = engine.getCurrentSelectionInfo("document");
assert.equal(docInfo.text, "selected text");
assert.equal(docInfo.source, "document");
assert.equal(docInfo.meta.rectStatus, "range_client_rects");

const emptyRange = {
  commonAncestorContainer: range.commonAncestorContainer,
  startContainer: range.startContainer,
  getBoundingClientRect: () => rect(0, 0, 0, 0),
  getClientRects: () => [],
  cloneContents: () => null
};
const emptySelection = { isCollapsed: false, rangeCount: 1, getRangeAt: () => emptyRange, toString: () => "pointer fallback" };
engine = createSelectionEngine({ document: { ...textareaDoc, activeElement: null }, root: { getSelection: () => emptySelection }, semanticTextFromRange: (r, fallback) => fallback });
assert.equal(engine.getCurrentSelectionInfo("auto"), null);
engine.rememberPointer({ clientX: 123, clientY: 234, target: null });
const pointerInfo = engine.getCurrentSelectionInfo("pointer");
assert.equal(pointerInfo.meta.rectStatus, "recent_pointer");
assert.equal(pointerInfo.rect.left, 123);

engine = createSelectionEngine({ document: { ...textareaDoc, activeElement: null }, root: { getSelection: () => emptySelection }, semanticTextFromRange: (r, fallback) => fallback });
const shortcutInfo = engine.getCurrentSelectionInfo("shortcut");
assert.equal(shortcutInfo.meta.rectStatus, "viewport_center");
assert.equal(shortcutInfo.rect.left, 400);

assert.equal(isSelectionUsable(" a ", 2), false);
assert.equal(isSelectionUsable(" ab ", 2), true);
assert.equal(isTextInput(fakeInput("INPUT", "x", 0, 1, "email")), true);
assert.equal(isTextInput(fakeInput("INPUT", "x", 0, 1, "checkbox")), false);

console.log("Selection engine tests passed.");

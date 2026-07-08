import assert from "node:assert/strict";
import { renderAnswer, detectFormattingNeeds, extractPlainTextForCopy, sanitizeLinkHref } from "../src/ui/answerRenderer-module.js";

class FakeNode {
  constructor(tagName = "#text") {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.className = "";
    this._text = "";
    this.href = "";
    this.target = "";
    this.rel = "";
    this.classList = { add: (...names) => { this.className = [...new Set(`${this.className} ${names.join(" ")}`.trim().split(/\s+/).filter(Boolean))].join(" "); }, remove: (...names) => { const remove = new Set(names); this.className = this.className.split(/\s+/).filter((n) => !remove.has(n)).join(" "); } };
  }
  appendChild(node) { this.children.push(node); return node; }
  append(...nodes) { for (const node of nodes) this.appendChild(node); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  get textContent() { return this.tagName === "#TEXT" ? this._text : this.children.map((c) => c.textContent).join(""); }
  set textContent(value) { this.children = []; this._text = String(value); }
  querySelectorAll(tag) { const out = []; const walk = (node) => { if (node.tagName?.toLowerCase() === tag || (tag.startsWith(".") && node.className?.split(/\s+/).includes(tag.slice(1)))) out.push(node); for (const child of node.children || []) walk(child); }; walk(this); return out; }
  querySelector(tag) { return this.querySelectorAll(tag)[0] || null; }
}

const fakeDocument = {
  createElement(tag) { return new FakeNode(tag); },
  createTextNode(text) { const node = new FakeNode("#text"); node.textContent = text; return node; },
  createDocumentFragment() { return new FakeNode("#fragment"); }
};

const mixed = `# Result\n\nThe answer is **11** with inline math \\(2^{256} \\bmod 17\\).\n\n\\[\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n\\]\n\n| Item | Value |\n|---|---:|\n| Remainder | 1 |\n\n\`inline\`\n\n\`\`\`js\nfunction add(a, b) {\n  return a + b;\n}\n\`\`\``;

const root = renderAnswer(mixed, fakeDocument);
assert.equal(root.className, "uni-answer");
assert.equal(root.querySelectorAll("h1").length, 1, "heading renders");
assert.equal(root.querySelectorAll("strong").length, 1, "bold renders");
assert.equal(root.querySelectorAll(".uni-math-inline").length, 1, "inline math renders");
assert.equal(root.querySelectorAll(".uni-math-block").length, 1, "block math renders");
assert.equal(root.querySelectorAll(".uni-frac").length, 1, "fraction renders");
assert.equal(root.querySelectorAll(".uni-table-wrap").length, 1, "table wrapper renders");
assert.equal(root.querySelectorAll("pre").length, 1, "code block renders");
assert.equal(extractPlainTextForCopy(root, mixed), mixed.trim(), "copy uses original answer only");

const unsafe = renderAnswer("<img src=x onerror=alert(1)> <script>alert(1)</script> [bad](javascript:alert(1))", fakeDocument);
assert.equal(unsafe.querySelectorAll("script").length, 0, "raw script is not rendered as a node");
assert.equal(unsafe.querySelectorAll("img").length, 0, "raw image is not rendered as a node");
assert.equal(unsafe.querySelectorAll("a").length, 0, "javascript link is neutralized");
assert.match(unsafe.textContent, /<script>alert/, "unsafe html remains inert text");
assert.equal(sanitizeLinkHref("javascript:alert(1)"), "");
assert.equal(sanitizeLinkHref("https://example.com"), "https://example.com");

const needs = detectFormattingNeeds(mixed);
assert.equal(needs.markdown, true);
assert.equal(needs.math, true);
assert.equal(needs.table, true);
assert.equal(needs.code, true);

console.log("Answer renderer tests passed.");

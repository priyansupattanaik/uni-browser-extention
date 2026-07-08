import assert from "node:assert/strict";
import { extractFromRange, nodeToMarkdown } from "../src/content/richSelectionExtractor-module.js";

const TEXT = 3;
const ELEMENT = 1;
const FRAGMENT = 11;

function text(value) {
  return { nodeType: TEXT, nodeValue: value, textContent: value, childNodes: [] };
}

function el(name, attrs = {}, children = []) {
  const node = {
    nodeType: ELEMENT,
    localName: name,
    nodeName: name,
    className: attrs.class || "",
    attributes: attrs,
    childNodes: children,
    getAttribute(key) { return this.attributes[key] || ""; },
    get textContent() { return this.childNodes.map((child) => child.textContent || child.nodeValue || "").join(""); },
    querySelector(selector) { return find(this, (child) => matches(child, selector)); },
    querySelectorAll(selector) { const out = []; walk(this, (child) => { if (matches(child, selector)) out.push(child); }); return out; }
  };
  return node;
}

function fragment(children) {
  return { nodeType: FRAGMENT, childNodes: children, textContent: children.map((child) => child.textContent || child.nodeValue || "").join("") };
}

function range(children, fallback = "") {
  return {
    cloneContents: () => fragment(children),
    toString: () => fallback,
    getBoundingClientRect: () => ({ top: 1, left: 2, right: 3, bottom: 4, width: 1, height: 2 })
  };
}

function frac(num, den) {
  return el("span", { class: "fraction" }, [
    el("span", { class: "numerator" }, [text(num)]),
    el("span", { class: "frac-line" }, []),
    el("span", { class: "denominator" }, [text(den)])
  ]);
}

function walk(node, visit) {
  for (const child of node.childNodes || []) {
    visit(child);
    walk(child, visit);
  }
}

function find(node, predicate) {
  let found = null;
  walk(node, (child) => { if (!found && predicate(child)) found = child; });
  return found;
}

function matches(node, selector) {
  if (node.nodeType !== ELEMENT) return false;
  const tag = String(node.localName || "").toLowerCase();
  const cls = String(node.className || "");
  if (selector === "math") return tag === "math";
  if (selector === "annotation") return tag === "annotation";
  if (selector === 'annotation[encoding="application/x-tex"]') return tag === "annotation" && node.getAttribute("encoding") === "application/x-tex";
  if (selector.includes("tr") && tag === "tr") return true;
  if (selector.includes("th") && tag === "th") return true;
  if (selector.includes("td") && tag === "td") return true;
  if (selector.startsWith(".")) return cls.split(/\s+/).includes(selector.slice(1));
  return false;
}

const exactFraction = extractFromRange(range([
  text("A + B = "),
  frac("1", "12"),
  text(" + "),
  frac("1", "18")
], "A+B = 121 + 181"));
assert.equal(exactFraction.markdown, "A + B = \\frac{1}{12} + \\frac{1}{18}");
assert.ok(!exactFraction.markdown.includes("121"));
assert.ok(!exactFraction.markdown.includes("181"));
assert.ok(exactFraction.confidence > 0.9);

const supSub = extractFromRange(range([text("x"), el("sup", {}, [text("2")]), text(" + a"), el("sub", {}, [text("i")])]));
assert.equal(supSub.markdown, "x^{2} + a_{i}");

const mathml = extractFromRange(range([
  el("math", {}, [
    el("mfrac", {}, [el("mn", {}, [text("1")]), el("mn", {}, [text("12")])]),
    el("mo", {}, [text("+")]),
    el("msqrt", {}, [el("mi", {}, [text("x")])])
  ])
]));
assert.ok(mathml.markdown.includes("\\frac{1}{12}"));
assert.ok(mathml.markdown.includes("\\sqrt{x}"));

const katex = extractFromRange(range([
  el("span", { class: "katex" }, [
    el("span", { class: "katex-mathml" }, [
      el("math", {}, [el("semantics", {}, [el("mrow", {}, []), el("annotation", { encoding: "application/x-tex" }, [text("\\frac{1}{18}")])])])
    ])
  ])
]));
assert.equal(katex.markdown, "\\frac{1}{18}");
assert.equal(katex.sourceType, "katex");

const mathjax = extractFromRange(range([
  el("mjx-container", { "aria-label": "x squared plus 1" }, [])
]));
assert.equal(mathjax.markdown, "x squared plus 1");
assert.equal(mathjax.sourceType, "mathjax");

const table = nodeToMarkdown(el("table", {}, [
  el("tr", {}, [el("th", {}, [text("Name")]), el("th", {}, [text("Value")])]),
  el("tr", {}, [el("td", {}, [text("A")]), el("td", {}, [text("12")])])
]));
assert.ok(table.includes("| Name | Value |"));
assert.ok(table.includes("| A | 12 |"));

const code = nodeToMarkdown(el("pre", {}, [el("code", {}, [text("function add(a, b) {\n  return a + b;\n}")])]));
assert.ok(code.includes("```"));
assert.ok(code.includes("return a + b;"));

console.log("Rich selection extractor tests passed.");
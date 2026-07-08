const TEXT_NODE = 3;
const ELEMENT_NODE = 1;
const FRAGMENT_NODE = 11;

const BLOCK_TAGS = new Set(["p", "div", "section", "article", "main", "header", "footer", "li", "tr", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6"]);

function extractRichSelection(selectionOrRange, options = {}) {
  let range = selectionOrRange;
  if (selectionOrRange?.getRangeAt) {
    if (selectionOrRange.isCollapsed || selectionOrRange.rangeCount === 0) return emptyResult(options.fallbackText);
    try { range = selectionOrRange.getRangeAt(0); } catch { return emptyResult(options.fallbackText); }
  }
  return extractFromRange(range, options);
}

function extractFromRange(range, options = {}) {
  const fallbackText = normalizeMathText(options.fallbackText || range?.toString?.() || "");
  if (!range?.cloneContents) return resultFromText(fallbackText, "unknown", 0.35, ["Range cloning unavailable; used plain selected text."]);

  let fragment;
  try { fragment = range.cloneContents(); } catch { return resultFromText(fallbackText, "unknown", 0.35, ["Range clone failed; used plain selected text."]); }

  const state = { warnings: [], sources: new Set(), sawStructure: false };
  const markdown = cleanMarkdown(nodeToMarkdown(fragment, state));
  const htmlText = normalizeWhitespace(fragmentText(fragment));
  const plainText = normalizeWhitespace(markdownToPlain(markdown || fallbackText));
  const sourceType = pickSourceType(state.sources);
  const confidence = getExtractionConfidence({ markdown, fallbackText, state, sourceType });

  return {
    plainText,
    markdown: markdown || fallbackText,
    latex: collectLatex(fragment).join("\n").trim(),
    htmlText,
    sourceType,
    confidence,
    warnings: state.warnings,
    rect: rectFromRange(range)
  };
}

function nodeToMarkdown(node, state = freshState()) {
  if (!node) return "";
  if (node.nodeType === TEXT_NODE) return normalizeMathText(node.nodeValue || "");
  if (node.nodeType === FRAGMENT_NODE) return joinChildren(node, state);
  if (node.nodeType !== ELEMENT_NODE) return "";

  const tag = tagName(node);
  if (tag === "script" || tag === "style" || tag === "noscript" || tag === "iframe" || tag === "svg" || tag === "canvas") {
    const label = attr(node, "aria-label") || attr(node, "title");
    if (label) {
      state.sources.add("mixed");
      state.warnings.push(`${tag} math/content used accessible label fallback.`);
      return normalizeMathText(label);
    }
    state.warnings.push(`${tag} content is not semantically extractable.`);
    return "";
  }

  const math = mathNodeToLatex(node, state);
  if (math) return math;

  if (tag === "table" || attr(node, "role") === "table") return tableToMarkdown(node, state);
  if (tag === "pre") return codeNodeToMarkdown(node, state);
  if (tag === "code") return inlineCode(node);
  if (tag === "br") return "\n";
  if (tag === "sup") return `^{${cleanInline(joinChildren(node, state))}}`;
  if (tag === "sub") return `_{${cleanInline(joinChildren(node, state))}}`;
  if (tag === "ul" || tag === "ol") return listToMarkdown(node, state, tag === "ol");
  if (tag === "li") return cleanInline(joinChildren(node, state));
  if (/^h[1-6]$/.test(tag)) return `${"#".repeat(Number(tag.slice(1)))} ${cleanInline(joinChildren(node, state))}\n\n`;
  if (tag === "blockquote") return cleanMarkdown(joinChildren(node, state)).split("\n").filter(Boolean).map((line) => `> ${line}`).join("\n") + "\n\n";

  const role = attr(node, "role");
  if (role === "row" || role === "cell" || role === "columnheader") return cleanInline(joinChildren(node, state));

  const body = joinChildren(node, state);
  return BLOCK_TAGS.has(tag) ? `\n${body}\n` : body;
}

function mathNodeToLatex(node, state = freshState()) {
  const tag = tagName(node);
  const cls = classText(node);
  const role = attr(node, "role");

  const katex = katexToLatex(node, state);
  if (katex) return katex;
  const mathjax = mathJaxToLatex(node, state);
  if (mathjax) return mathjax;
  if (tag === "math" || tag.startsWith("m")) return mathMLToLatex(node, state);

  if (/\b(frac|fraction)\b/i.test(cls) || role === "math") {
    const visual = visualFractionToLatex(node, state);
    if (visual) return visual;
  }
  return "";
}

function mathMLToLatex(node, state = freshState()) {
  if (!node) return "";
  if (node.nodeType === TEXT_NODE) return normalizeMathText(node.nodeValue || "");
  if (node.nodeType !== ELEMENT_NODE && node.nodeType !== FRAGMENT_NODE) return "";
  if (node.nodeType === FRAGMENT_NODE) return joinMathChildren(node, state);
  state.sources.add("mathml");
  state.sawStructure = true;

  const tag = tagName(node);
  const children = elementChildren(node);
  if (["math", "mrow", "semantics", "mstyle", "mpadded", "mphantom"].includes(tag)) return joinMathChildren(node, state);
  if (["mi", "mn", "mo", "mtext"].includes(tag)) return normalizeMathOperator(textOf(node));
  if (tag === "annotation") return textOf(node).trim();
  if (tag === "mfrac") return `\\frac{${mathMLToLatex(children[0], state)}}{${mathMLToLatex(children[1], state)}}`;
  if (tag === "msup") return `{${mathMLToLatex(children[0], state)}}^{${mathMLToLatex(children[1], state)}}`;
  if (tag === "msub") return `{${mathMLToLatex(children[0], state)}}_{${mathMLToLatex(children[1], state)}}`;
  if (tag === "msubsup") return `{${mathMLToLatex(children[0], state)}}_{${mathMLToLatex(children[1], state)}}^{${mathMLToLatex(children[2], state)}}`;
  if (tag === "msqrt") return `\\sqrt{${joinMathChildren(node, state)}}`;
  if (tag === "mroot") return `\\sqrt[${mathMLToLatex(children[1], state)}]{${mathMLToLatex(children[0], state)}}`;
  if (tag === "mfenced") return `\\left(${joinMathChildren(node, state)}\\right)`;
  if (tag === "mtable") return matrixToLatex(node, state);
  if (tag === "mtr") return children.map((child) => mathMLToLatex(child, state)).join(" & ");
  if (tag === "mtd") return joinMathChildren(node, state);
  return joinMathChildren(node, state);
}

function katexToLatex(node, state = freshState()) {
  const cls = classText(node);
  if (!/\bkatex\b|\bkatex-mathml\b/i.test(cls)) return "";
  const annotation = query(node, 'annotation[encoding="application/x-tex"]') || query(node, "annotation");
  const tex = textOf(annotation).trim();
  if (tex) {
    state.sources.add("katex");
    state.sawStructure = true;
    return tex;
  }
  const math = query(node, "math");
  if (math) {
    state.sources.add("katex");
    return mathMLToLatex(math, state);
  }
  state.warnings.push("KaTeX node lacked TeX/MathML; used visual fallback.");
  return visualFractionToLatex(node, state) || normalizeMathText(textOf(node));
}

function mathJaxToLatex(node, state = freshState()) {
  const tag = tagName(node);
  const cls = classText(node);
  if (tag !== "mjx-container" && !/MathJax|mjx-/i.test(cls)) return "";
  const dataMathml = attr(node, "data-mathml");
  if (dataMathml) {
    state.sources.add("mathjax");
    state.sawStructure = true;
    return dataMathml;
  }
  const math = query(node, "math");
  if (math) {
    state.sources.add("mathjax");
    return mathMLToLatex(math, state);
  }
  const aria = attr(node, "aria-label");
  if (aria) {
    state.sources.add("mathjax");
    state.warnings.push("MathJax used aria-label fallback.");
    return normalizeMathText(aria);
  }
  state.warnings.push("MathJax node lacked semantic math; used visual fallback.");
  return visualFractionToLatex(node, state) || normalizeMathText(textOf(node));
}

function visualFractionToLatex(node, state = freshState()) {
  const numerator = findByClass(node, /numerator|num|above|frac-num|mfrac-num/i);
  const denominator = findByClass(node, /denominator|denom|below|frac-den|mfrac-den/i);
  if (!numerator || !denominator) return "";
  state.sources.add("mixed");
  state.sawStructure = true;
  return `\\frac{${cleanInline(nodeToMarkdown(numerator, state))}}{${cleanInline(nodeToMarkdown(denominator, state))}}`;
}

function tableToMarkdown(tableNode, state = freshState()) {
  state.sources.add("mixed");
  state.sawStructure = true;
  const rows = tableRows(tableNode).map((row) => tableCells(row).map((cell) => cleanCell(nodeToMarkdown(cell, state)))).filter((cells) => cells.length);
  if (!rows.length) return cleanMarkdown(joinChildren(tableNode, state));
  const width = Math.max(...rows.map((row) => row.length));
  const padded = rows.map((row) => [...row, ...Array(Math.max(0, width - row.length)).fill("")]);
  const header = padded[0];
  const sep = header.map((cell) => /^-?\d+(?:\.\d+)?%?$/.test(cell) ? "---:" : "---");
  return `\n| ${header.join(" | ")} |\n| ${sep.join(" | ")} |\n${padded.slice(1).map((row) => `| ${row.join(" | ")} |`).join("\n")}\n`;
}

function codeNodeToMarkdown(codeNode, state = freshState()) {
  state.sources.add("mixed");
  state.sawStructure = true;
  const code = textOf(codeNode).replace(/^\n+|\n+$/g, "");
  return `\n\n\`\`\`\n${code}\n\`\`\`\n\n`;
}

function normalizeMathText(text = "") {
  return String(text || "")
    .replace(/\u00bc/g, "1/4")
    .replace(/\u00bd/g, "1/2")
    .replace(/\u00be/g, "3/4")
    .replace(/\u00b2/g, "^{2}")
    .replace(/\u00b3/g, "^{3}")
    .replace(/\u00b9/g, "^{1}")
    .replace(/([A-Za-z0-9)])([\u2070\u2074-\u2079]+)/g, (_, base, run) => `${base}^{${scriptRun(run, "sup")}}`)
    .replace(/([A-Za-z0-9)])([\u2080-\u2089]+)/g, (_, base, run) => `${base}_{${scriptRun(run, "sub")}}`);
}

function getExtractionConfidence(result) {
  if (!result.markdown) return 0;
  if (result.state.sawStructure) return result.state.warnings.length ? 0.78 : 0.94;
  if (result.markdown && result.markdown !== result.fallbackText) return 0.75;
  return 0.55;
}

function collectLatex(node) {
  const found = [];
  walk(node, (child) => {
    const state = freshState();
    const latex = child?.nodeType === ELEMENT_NODE ? mathNodeToLatex(child, state) : "";
    if (latex && state.sawStructure) found.push(latex);
  });
  return [...new Set(found)];
}

function joinChildren(node, state) { return Array.from(node.childNodes || []).map((child) => nodeToMarkdown(child, state)).join(""); }
function joinMathChildren(node, state) { return Array.from(node.childNodes || []).map((child) => mathMLToLatex(child, state)).join(" ").replace(/\s+([,;:)])/g, "$1").replace(/([(])\s+/g, "$1").trim(); }
function listToMarkdown(node, state, ordered) { return Array.from(node.childNodes || []).filter((child) => tagName(child) === "li").map((li, i) => `${ordered ? `${i + 1}.` : "-"} ${cleanInline(nodeToMarkdown(li, state))}`).join("\n") + "\n\n"; }
function inlineCode(node) { return `\`${textOf(node).replace(/`/g, "'")}\``; }
function matrixToLatex(node, state) { return `\\begin{matrix}${elementChildren(node).map((row) => mathMLToLatex(row, state)).join(" \\\\ ")}\\end{matrix}`; }
function freshState() { return { warnings: [], sources: new Set(), sawStructure: false }; }
function emptyResult(fallbackText = "") { return resultFromText(fallbackText, "unknown", 0, ["No active selection."]); }
function resultFromText(text, sourceType, confidence, warnings = []) { const plainText = normalizeWhitespace(text); return { plainText, markdown: plainText, latex: "", htmlText: plainText, sourceType, confidence, warnings, rect: null }; }
function rectFromRange(range) { const rect = range?.getBoundingClientRect?.(); if (!rect) return null; return { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }; }
function tagName(node) { return String(node?.localName || node?.nodeName || "").toLowerCase(); }
function attr(node, name) { return node?.getAttribute?.(name) || node?.attributes?.[name] || ""; }
function classText(node) { return String(node?.className?.baseVal || node?.className || attr(node, "class") || ""); }
function textOf(node) { if (!node) return ""; if (typeof node.textContent === "string") return node.textContent; if (node.nodeType === TEXT_NODE) return node.nodeValue || ""; return Array.from(node.childNodes || []).map(textOf).join(""); }
function fragmentText(node) { return textOf(node); }
function query(node, selector) { try { return node?.querySelector?.(selector) || null; } catch { return null; } }
function elementChildren(node) { return Array.from(node?.childNodes || []).filter((child) => child.nodeType === ELEMENT_NODE); }
function findByClass(node, pattern) { let match = null; walk(node, (child) => { if (!match && child.nodeType === ELEMENT_NODE && pattern.test(classText(child))) match = child; }); return match; }
function walk(node, visit) { if (!node) return; visit(node); for (const child of Array.from(node.childNodes || [])) walk(child, visit); }
function tableRows(node) { const direct = Array.from(node.querySelectorAll?.("tr, [role='row']") || []); if (direct.length) return direct; return elementChildren(node).filter((child) => tagName(child) === "tr" || attr(child, "role") === "row"); }
function tableCells(row) { return Array.from(row.querySelectorAll?.("th, td, [role='cell'], [role='columnheader']") || elementChildren(row).filter((child) => ["th", "td"].includes(tagName(child)) || ["cell", "columnheader"].includes(attr(child, "role")))); }
function cleanCell(text) { return cleanInline(text).replace(/\|/g, "\\|"); }
function cleanInline(text) { return normalizeWhitespace(String(text || "").replace(/\n+/g, " ")).trim(); }
function cleanMarkdown(text) { return String(text || "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(); }
function normalizeWhitespace(text) { return String(text || "").replace(/[ \t\f\v]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(); }
function markdownToPlain(markdown) { return String(markdown || "").replace(/```[\s\S]*?```/g, (m) => m.replace(/^```\w*\n?|```$/g, "")).replace(/\|/g, " ").replace(/[#>*_`]/g, ""); }
function pickSourceType(sources) { if (sources.has("katex")) return "katex"; if (sources.has("mathjax")) return "mathjax"; if (sources.has("mathml")) return "mathml"; if (sources.has("mixed")) return "mixed"; return "document"; }
function normalizeMathOperator(value) { return normalizeMathText(value).replace(/\u2212/g, "-").replace(/\u00d7/g, "\\times").replace(/\u00f7/g, "\\div").trim(); }
function scriptRun(run, kind) { const sup = { "\u2070":"0", "\u2074":"4", "\u2075":"5", "\u2076":"6", "\u2077":"7", "\u2078":"8", "\u2079":"9" }; const sub = { "\u2080":"0", "\u2081":"1", "\u2082":"2", "\u2083":"3", "\u2084":"4", "\u2085":"5", "\u2086":"6", "\u2087":"7", "\u2088":"8", "\u2089":"9" }; const map = kind === "sup" ? sup : sub; return Array.from(run).map((ch) => map[ch] || ch).join(""); }

globalThis.UniRichSelectionExtractor = { extractRichSelection, extractFromRange, nodeToMarkdown, mathNodeToLatex, mathMLToLatex, katexToLatex, mathJaxToLatex, tableToMarkdown, codeNodeToMarkdown, normalizeMathText, getExtractionConfidence };
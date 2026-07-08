const SAFE_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

function detectFormattingNeeds(text) {
  const value = String(text || "");
  return {
    markdown: /(^|\n)(#{1,6}\s|[-*]\s|\d+\.\s|>\s|```|\|.+\|)/.test(value) || /(\*\*|__|`|\[.+\]\(.+\))/.test(value),
    math: /\\\[|\\\(|\$\$|\\frac|\\sqrt|\^|_\{|\bmod\b|\\bmod|divided by|remainder/i.test(value),
    table: hasMarkdownTable(value),
    code: /```|`[^`\n]+`/.test(value)
  };
}

function renderAnswer(answerText, documentRef = document) {
  const root = documentRef.createElement("div");
  root.className = "uni-answer";
  root.dataset.copyText = String(answerText || "");
  const blocks = parseBlocks(String(answerText || ""));
  for (const block of blocks) root.appendChild(renderBlock(block, documentRef));
  if (!blocks.length) root.appendChild(documentRef.createTextNode(""));
  return root;
}

function extractPlainTextForCopy(root, originalAnswerText = "") {
  const original = String(originalAnswerText || "").trim();
  if (original) return original;
  const stored = root?.dataset?.copyText;
  if (stored) return stored.trim();
  return String(root?.textContent || "").trim();
}

function sanitizeLinkHref(href) {
  try {
    const url = new URL(String(href || ""), "https://uni.invalid");
    if (!SAFE_LINK_PROTOCOLS.has(url.protocol)) return "";
    return String(href || "").trim();
  } catch {
    return "";
  }
}

function renderMathText(mathText, documentRef = document) {
  const fragment = documentRef.createDocumentFragment();
  const source = String(mathText || "").trim();
  let index = 0;
  while (index < source.length) {
    const frac = findCommandWithTwoGroups(source, "\\frac", index);
    const sqrt = findCommandWithOneGroup(source, "\\sqrt", index);
    const next = nearestCommand(frac, sqrt);
    if (!next) {
      appendMathText(fragment, source.slice(index), documentRef);
      break;
    }
    if (next.start > index) appendMathText(fragment, source.slice(index, next.start), documentRef);
    if (next.name === "\\frac") {
      const fracEl = documentRef.createElement("span");
      fracEl.className = "uni-frac";
      const num = documentRef.createElement("span");
      num.className = "uni-frac-num";
      num.appendChild(renderMathText(next.first, documentRef));
      const den = documentRef.createElement("span");
      den.className = "uni-frac-den";
      den.appendChild(renderMathText(next.second, documentRef));
      fracEl.append(num, den);
      fragment.appendChild(fracEl);
    } else {
      const sqrtEl = documentRef.createElement("span");
      sqrtEl.className = "uni-sqrt";
      sqrtEl.appendChild(documentRef.createTextNode("sqrt("));
      sqrtEl.appendChild(renderMathText(next.first, documentRef));
      sqrtEl.appendChild(documentRef.createTextNode(")"));
      fragment.appendChild(sqrtEl);
    }
    index = next.end;
  }
  return fragment;
}

function parseBlocks(text) {
  const normalized = String(text || "").replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fence = line.match(/^\s*```([\w-]+)?\s*$/);
    if (fence) {
      const code = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        code.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", lang: fence[1] || "", text: code.join("\n") });
      continue;
    }

    if (/^\s*(?:\$\$|\\\[)\s*$/.test(line)) {
      const closing = line.trim() === "$$" ? "$$" : "\\]";
      const math = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== closing) {
        math.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "math", text: math.join("\n") });
      continue;
    }

    if (/^\s*\\\[.*\\\]\s*$/.test(line) || /^\s*\$\$.*\$\$\s*$/.test(line)) {
      blocks.push({ type: "math", text: line.replace(/^\s*(?:\\\[|\$\$)/, "").replace(/(?:\\\]|\$\$)\s*$/, "") });
      i += 1;
      continue;
    }

    if (/^\s*---+\s*$/.test(line)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    if (isTableStart(lines, i)) {
      const tableLines = [lines[i], lines[i + 1]];
      i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        tableLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: "table", rows: parseTable(tableLines) });
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      blocks.push({ type: "heading", level: Math.min(6, heading[1].length), text: heading[2] });
      i += 1;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quote = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", children: parseBlocks(quote.join("\n")) });
      continue;
    }

    if (isListLine(line)) {
      const listLines = [];
      const ordered = isOrderedListLine(line);
      while (i < lines.length && (isListLine(lines[i]) || /^\s{2,}\S/.test(lines[i]))) {
        listLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: "list", ordered, items: parseList(listLines, ordered) });
      continue;
    }

    const para = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !startsSpecialBlock(lines, i)) {
      para.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: "paragraph", text: para.join("\n") });
  }
  return blocks;
}

function renderBlock(block, documentRef) {
  if (block.type === "heading") {
    const el = documentRef.createElement(`h${block.level}`);
    appendInline(el, block.text, documentRef);
    return el;
  }
  if (block.type === "code") {
    const pre = documentRef.createElement("pre");
    pre.className = "uni-code-block";
    const code = documentRef.createElement("code");
    if (block.lang) code.dataset.lang = block.lang;
    code.textContent = block.text;
    pre.appendChild(code);
    return pre;
  }
  if (block.type === "math") {
    const el = documentRef.createElement("div");
    el.className = "uni-math-block";
    el.appendChild(renderMathText(block.text, documentRef));
    return el;
  }
  if (block.type === "table") return renderTable(block.rows, documentRef);
  if (block.type === "list") {
    const list = documentRef.createElement(block.ordered ? "ol" : "ul");
    for (const item of block.items) {
      const li = documentRef.createElement("li");
      appendInline(li, item.text, documentRef);
      for (const child of item.children) li.appendChild(renderBlock(child, documentRef));
      list.appendChild(li);
    }
    return list;
  }
  if (block.type === "blockquote") {
    const quote = documentRef.createElement("blockquote");
    for (const child of block.children) quote.appendChild(renderBlock(child, documentRef));
    return quote;
  }
  if (block.type === "hr") return documentRef.createElement("hr");
  const p = documentRef.createElement("p");
  appendInline(p, block.text, documentRef);
  return p;
}

function appendInline(parent, text, documentRef) {
  const tokens = tokenizeInline(String(text || ""));
  for (const token of tokens) {
    if (token.type === "text") parent.appendChild(documentRef.createTextNode(token.value));
    if (token.type === "br") parent.appendChild(documentRef.createElement("br"));
    if (token.type === "strong") {
      const el = documentRef.createElement("strong");
      appendInline(el, token.value, documentRef);
      parent.appendChild(el);
    }
    if (token.type === "em") {
      const el = documentRef.createElement("em");
      appendInline(el, token.value, documentRef);
      parent.appendChild(el);
    }
    if (token.type === "code") {
      const el = documentRef.createElement("code");
      el.textContent = token.value;
      parent.appendChild(el);
    }
    if (token.type === "link") {
      const safeHref = sanitizeLinkHref(token.href);
      if (!safeHref) {
        appendInline(parent, token.label, documentRef);
      } else {
        const el = documentRef.createElement("a");
        el.href = safeHref;
        el.target = "_blank";
        el.rel = "noopener noreferrer";
        appendInline(el, token.label, documentRef);
        parent.appendChild(el);
      }
    }
    if (token.type === "math") {
      const el = documentRef.createElement("span");
      el.className = "uni-math-inline";
      el.appendChild(renderMathText(token.value, documentRef));
      parent.appendChild(el);
    }
  }
}

function tokenizeInline(text) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === "\n") {
      tokens.push({ type: "br" });
      i += 1;
      continue;
    }
    const math = matchInlineMath(text, i);
    if (math) {
      tokens.push({ type: "math", value: math.value });
      i = math.end;
      continue;
    }
    const code = matchDelimited(text, i, "`", "`");
    if (code) {
      tokens.push({ type: "code", value: code.value });
      i = code.end;
      continue;
    }
    const strong = matchDelimited(text, i, "**", "**") || matchDelimited(text, i, "__", "__");
    if (strong) {
      tokens.push({ type: "strong", value: strong.value });
      i = strong.end;
      continue;
    }
    const em = matchDelimited(text, i, "*", "*") || matchDelimited(text, i, "_", "_");
    if (em && /\S/.test(em.value)) {
      tokens.push({ type: "em", value: em.value });
      i = em.end;
      continue;
    }
    const link = matchLink(text, i);
    if (link) {
      tokens.push(link);
      i = link.end;
      continue;
    }
    const next = nextInlineSpecial(text, i + 1);
    tokens.push({ type: "text", value: text.slice(i, next) });
    i = next;
  }
  return mergeTextTokens(tokens);
}

function matchInlineMath(text, start) {
  if (text.startsWith("\\(", start)) {
    const end = text.indexOf("\\)", start + 2);
    if (end >= 0) return { value: text.slice(start + 2, end), end: end + 2 };
  }
  if (text[start] === "$" && text[start + 1] !== "$") {
    const prev = text[start - 1] || "";
    if (/\d/.test(prev)) return null;
    const end = text.indexOf("$", start + 1);
    if (end > start + 1 && !/\d/.test(text[end + 1] || "")) {
      return { value: text.slice(start + 1, end), end: end + 1 };
    }
  }
  return null;
}

function matchDelimited(text, start, open, close) {
  if (!text.startsWith(open, start)) return null;
  const end = text.indexOf(close, start + open.length);
  if (end < 0) return null;
  return { value: text.slice(start + open.length, end), end: end + close.length };
}

function matchLink(text, start) {
  if (text[start] !== "[") return null;
  const labelEnd = text.indexOf("]", start + 1);
  if (labelEnd < 0 || text[labelEnd + 1] !== "(") return null;
  const hrefEnd = text.indexOf(")", labelEnd + 2);
  if (hrefEnd < 0) return null;
  return {
    type: "link",
    label: text.slice(start + 1, labelEnd),
    href: text.slice(labelEnd + 2, hrefEnd),
    end: hrefEnd + 1
  };
}

function nextInlineSpecial(text, from) {
  const candidates = ["\\(", "$", "`", "**", "__", "*", "_", "["]
    .map((s) => text.indexOf(s, from))
    .filter((n) => n >= 0);
  return candidates.length ? Math.min(...candidates) : text.length;
}

function mergeTextTokens(tokens) {
  const merged = [];
  for (const token of tokens) {
    const last = merged[merged.length - 1];
    if (token.type === "text" && last?.type === "text") last.value += token.value;
    else merged.push(token);
  }
  return merged;
}

function renderTable(rows, documentRef) {
  const wrap = documentRef.createElement("div");
  wrap.className = "uni-table-wrap";
  const table = documentRef.createElement("table");
  const thead = documentRef.createElement("thead");
  const tbody = documentRef.createElement("tbody");
  rows.forEach((row, rowIndex) => {
    const tr = documentRef.createElement("tr");
    row.forEach((cell) => {
      const el = documentRef.createElement(rowIndex === 0 ? "th" : "td");
      appendInline(el, cell, documentRef);
      tr.appendChild(el);
    });
    (rowIndex === 0 ? thead : tbody).appendChild(tr);
  });
  table.append(thead, tbody);
  wrap.appendChild(table);
  return wrap;
}

function hasMarkdownTable(text) {
  const lines = String(text || "").split(/\r?\n/);
  return lines.some((_, index) => isTableStart(lines, index));
}

function isTableStart(lines, index) {
  return /^\s*\|.*\|\s*$/.test(lines[index] || "") && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1] || "");
}

function parseTable(lines) {
  return lines.filter((_, index) => index !== 1).map((line) => {
    const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    return trimmed.split("|").map((cell) => cell.trim());
  });
}

function isListLine(line) {
  return /^\s*(?:[-*+]\s+|\d+\.\s+)/.test(line || "");
}

function isOrderedListLine(line) {
  return /^\s*\d+\.\s+/.test(line || "");
}

function parseList(lines, ordered) {
  const items = [];
  let current = null;
  const marker = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*+]\s+/;
  for (const line of lines) {
    if (marker.test(line)) {
      current = { text: line.replace(marker, ""), children: [] };
      items.push(current);
    } else if (current && line.trim()) {
      current.text += `\n${line.trim()}`;
    }
  }
  return items;
}

function startsSpecialBlock(lines, index) {
  const line = lines[index] || "";
  return /^\s*```/.test(line) || /^\s*(?:\$\$|\\\[)/.test(line) || /^#{1,6}\s+/.test(line) || isTableStart(lines, index) || isListLine(line) || /^\s*>\s?/.test(line) || /^\s*---+\s*$/.test(line);
}

function appendMathText(parent, text, documentRef) {
  const readable = readableMath(String(text || ""));
  let i = 0;
  while (i < readable.length) {
    const exp = readable.slice(i).match(/^(\S+)\^\{?([^{}\s]+)\}?/);
    const sub = readable.slice(i).match(/^(\S+)_\{?([^{}\s]+)\}?/);
    if (exp || sub) {
      const match = exp || sub;
      parent.appendChild(documentRef.createTextNode(match[1]));
      const el = documentRef.createElement(exp ? "sup" : "sub");
      el.textContent = match[2];
      parent.appendChild(el);
      i += match[0].length;
      continue;
    }
    parent.appendChild(documentRef.createTextNode(readable[i]));
    i += 1;
  }
}

function readableMath(text) {
  return String(text || "")
    .replace(/\\text\{([^{}]*)\}/g, "$1")
    .replace(/\\(?:left|right)/g, "")
    .replace(/\\times/g, " x ")
    .replace(/\\cdot/g, " * ")
    .replace(/\\pm/g, "+/-")
    .replace(/\\bmod/g, " mod ")
    .replace(/\\mod/g, " mod ")
    .replace(/\\Delta/g, "Delta")
    .replace(/\\sum/g, "sum")
    .replace(/\\infty/g, "infinity")
    .replace(/\\lfloor/g, "floor(")
    .replace(/\\rfloor/g, ")")
    .replace(/\\lceil/g, "ceil(")
    .replace(/\\rceil/g, ")")
    .replace(/\\\\/g, "\n")
    .replace(/\\[a-zA-Z]+/g, (cmd) => cmd.slice(1))
    .replace(/[{}]/g, "");
}

function findCommandWithOneGroup(text, command, from) {
  const start = text.indexOf(command, from);
  if (start < 0) return null;
  const first = readGroup(text, start + command.length);
  if (!first) return null;
  return { name: command, start, end: first.end, first: first.value };
}

function findCommandWithTwoGroups(text, command, from) {
  const start = text.indexOf(command, from);
  if (start < 0) return null;
  const first = readGroup(text, start + command.length);
  if (!first) return null;
  const second = readGroup(text, first.end);
  if (!second) return null;
  return { name: command, start, end: second.end, first: first.value, second: second.value };
}

function readGroup(text, from) {
  let i = from;
  while (/\s/.test(text[i] || "")) i += 1;
  if (text[i] !== "{") return null;
  let depth = 0;
  for (let j = i; j < text.length; j += 1) {
    if (text[j] === "{") depth += 1;
    if (text[j] === "}") depth -= 1;
    if (depth === 0) return { value: text.slice(i + 1, j), end: j + 1 };
  }
  return null;
}

function nearestCommand(...commands) {
  return commands.filter(Boolean).sort((a, b) => a.start - b.start)[0] || null;
}

(function (root) {
  root.UniAnswerRenderer = { detectFormattingNeeds, renderAnswer, extractPlainTextForCopy, sanitizeLinkHref, renderMathText };
})(typeof globalThis !== 'undefined' ? globalThis : window);


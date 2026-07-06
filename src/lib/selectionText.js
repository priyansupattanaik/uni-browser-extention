(function (root) {
  const SUPERSCRIPT_MAP = {
    '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
    '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    '⁺': '+', '⁻': '-', '⁽': '(', '⁾': ')', 'ⁿ': 'n'
  };

  const SUBSCRIPT_MAP = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
    '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
    '₊': '+', '₋': '-', '₍': '(', '₎': ')'
  };

  const VULGAR_FRACTION_MAP = {
    '¼': '1/4', '½': '1/2', '¾': '3/4', '⅐': '1/7',
    '⅑': '1/9', '⅒': '1/10', '⅓': '1/3', '⅔': '2/3',
    '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5',
    '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8',
    '⅝': '5/8', '⅞': '7/8'
  };

  function normalizeMathText(text = '') {
    let output = String(text || '');
    output = output.replace(/[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (ch) => ` ${VULGAR_FRACTION_MAP[ch]} `);
    output = replaceScriptRuns(output, SUPERSCRIPT_MAP, '^');
    output = replaceScriptRuns(output, SUBSCRIPT_MAP, '_');
    return output.replace(/\s+/g, ' ').trim();
  }

  function semanticTextFromRange(range, fallbackText = '') {
    if (!range?.cloneContents) return normalizeMathText(fallbackText);
    const fragment = range.cloneContents();
    const semantic = serializeNode(fragment).replace(/\s+/g, ' ').trim();
    return normalizeMathText(semantic || fallbackText);
  }

  function serializeNode(node) {
    if (!node) return '';
    if (node.nodeType === 3) return node.nodeValue || '';
    if (node.nodeType !== 1 && node.nodeType !== 11) return '';
    const tag = (node.localName || node.nodeName || '').toLowerCase();
    if (tag === 'sup') return `^{${serializeChildren(node).trim()}}`;
    if (tag === 'sub') return `_{${serializeChildren(node).trim()}}`;
    if (tag === 'msup') return serializeTwoPartMath(node, '^{', '}');
    if (tag === 'msub') return serializeTwoPartMath(node, '_{', '}');
    if (tag === 'mfrac') return serializeFraction(node);
    if (tag === 'br') return '\n';
    if (tag === 'tr' || tag === 'p' || tag === 'div' || tag === 'li') {
      return ` ${serializeChildren(node)} `;
    }
    return serializeChildren(node);
  }

  function serializeChildren(node) {
    return Array.from(node.childNodes || []).map(serializeNode).join('');
  }

  function serializeTwoPartMath(node, marker, close) {
    const children = Array.from(node.childNodes || []);
    return `${serializeNode(children[0]).trim()}${marker}${serializeNode(children[1]).trim()}${close}`;
  }

  function serializeFraction(node) {
    const children = Array.from(node.childNodes || []);
    return `(${serializeNode(children[0]).trim()})/(${serializeNode(children[1]).trim()})`;
  }

  function replaceScriptRuns(text, map, marker) {
    const chars = Object.keys(map).join('');
    const pattern = new RegExp(`[${escapeForCharClass(chars)}]+`, 'g');
    return text.replace(pattern, (run) => `${marker}{${Array.from(run).map((ch) => map[ch] || ch).join('')}}`);
  }

  function escapeForCharClass(text) {
    return text.replace(/[\\\]\-\^]/g, '\\$&');
  }

  root.UniSelectionText = { normalizeMathText, semanticTextFromRange };
})(typeof globalThis !== 'undefined' ? globalThis : window);

import { normalizeMathText, semanticTextFromRange } from '../src/lib/selectionText-module.js';

let failed = 0;
function assert(label, condition) {
  if (!condition) { console.error(`FAIL: ${label}`); failed += 1; }
  else console.log(`ok: ${label}`);
}

const TEXT = 3;
const ELEMENT = 1;
const FRAGMENT = 11;
const text = (value) => ({ nodeType: TEXT, nodeValue: value });
const el = (name, children) => ({ nodeType: ELEMENT, localName: name, childNodes: children });
const fragment = (children) => ({ nodeType: FRAGMENT, childNodes: children });
const range = (children) => ({ cloneContents: () => fragment(children) });

const superscript = semanticTextFromRange(range([
  text('What is the remainder when 2'),
  el('sup', [text('256')]),
  text(' is divided by 17?')
]), 'What is the remainder when 2256 is divided by 17?');
assert('sup element preserved as exponent', superscript.includes('2^{256}'));

const mathmlFraction = semanticTextFromRange(range([
  text('Simplify '),
  el('math', [el('mfrac', [el('mn', [text('3')]), el('mn', [text('4')])])])
]), 'Simplify 34');
assert('MathML fraction serialized', mathmlFraction.includes('(3)/(4)'));

const unicodeMath = '2\u00b2 + x\u2081';
assert('unicode superscript normalized', normalizeMathText(unicodeMath).includes('2^{2} + x_{1}'));
const vulgar = 'Add \u00bd and \u00bc';
assert('vulgar fraction normalized', normalizeMathText(vulgar).includes('1/2') && normalizeMathText(vulgar).includes('1/4'));

if (failed > 0) {
  console.error(`\nSelection text tests failed: ${failed}`);
  process.exit(1);
}
console.log('\nSelection text tests passed.');

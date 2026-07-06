const OUTSIDE_FACT_PATTERNS = /\b(today|latest|current|weather|stock price|election results|news|right now)\b/i;
const TRANSLATE_PATTERN = /\btranslate\b/i;
const REWRITE_PATTERN = /\b(rewrite|rephrase|polish|improve wording)\b/i;
const COMPARE_PATTERN = /\b(compare|versus| vs\.? |difference between)\b/i;
const DEFINE_PATTERN = /\b(define|what does .* mean|meaning of)\b/i;
const KEY_POINTS_PATTERN = /\b(key points|bullets|main points|takeaways)\b/i;
const QUESTION_PATTERN = /\?$|\b(what|why|how|when|where|who|which)\b/i;
const CODE_PATTERN = /\b(function|const|let|var|return|class|import|export)\b|[;=<>]/;
const MATH_PATTERN = /\b(remainder|divided by|divide|fraction|simplify|calculate|compute|solve|modulo|mod|percent|percentage|ratio|probability|equation|derivative|integral|sum|product|power|exponent|root|square|cube)\b|(?:\^\{?[-\w]+\}?|[+\-*/=%])/i;

export function observeSelection(selectedText = '', userInstruction = '') {
  const text = String(selectedText || '').trim();
  const instruction = String(userInstruction || '').trim();
  const lines = text.split(/\r?\n/).filter(Boolean);
  const words = text.split(/\s+/).filter(Boolean);
  return {
    text,
    instruction,
    charLength: text.length,
    wordCount: words.length,
    lineCount: lines.length,
    isShort: words.length <= 4 || text.length < 32,
    isLong: words.length > 120 || text.length > 900,
    isQuestionLike: QUESTION_PATTERN.test(text) || QUESTION_PATTERN.test(instruction),
    isCodeLike: CODE_PATTERN.test(text),
    isMathLike: MATH_PATTERN.test(text) || MATH_PATTERN.test(instruction),
    isListLike: lines.length >= 3 || /^\s*[-*\d]+[.)]/m.test(text),
    isTableLike: /\|.+\||\t/.test(text),
    asksOutsideFacts: OUTSIDE_FACT_PATTERNS.test(text) || OUTSIDE_FACT_PATTERNS.test(instruction),
    hasNumbersOrDates: /\b\d{1,4}([:/.-]\d{1,4})?\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/i.test(text)
  };
}

export function classifyIntent(selectedText = '', userInstruction = '', settings = {}) {
  const observation = observeSelection(selectedText, userInstruction);
  const task = `${observation.instruction} ${observation.text}`;
  let intent = 'unknown';
  if (!observation.text) intent = 'insufficient_context';
  else if (observation.asksOutsideFacts) intent = 'insufficient_context';
  else if (TRANSLATE_PATTERN.test(task)) intent = 'translate';
  else if (REWRITE_PATTERN.test(task)) intent = 'rewrite';
  else if (COMPARE_PATTERN.test(task)) intent = 'compare';
  else if (KEY_POINTS_PATTERN.test(task)) intent = 'extract_key_points';
  else if (observation.isCodeLike) intent = 'code_explain';
  else if (observation.isMathLike) intent = 'solve_math';
  else if (DEFINE_PATTERN.test(task) || observation.isShort) intent = 'define_term';
  else if (observation.isQuestionLike) intent = 'answer_question';
  else if (observation.hasNumbersOrDates) intent = 'fact_check_from_selection';
  else if (observation.isLong || observation.isListLike || observation.isTableLike) intent = 'summarize';
  else intent = settings.responseStyle === 'explainer' ? 'explain' : 'summarize';
  return { intent, observation };
}
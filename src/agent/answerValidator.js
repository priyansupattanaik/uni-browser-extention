const INSUFFICIENT = 'The selected text does not contain enough information to answer accurately.';
const PROMPT_LEAK_PATTERNS = [/SELECTED TEXT:/i, /USER TASK:/i, /developer groundedness/i, /system prompt/i, /Groq request/i, /messages\s*:/i];
const FAKE_CITATION_PATTERN = /\[(?:\d+|source)\]|https?:\/\/|\baccording to (?:source|the web)\b/i;

export function validateAnswer(answer, selectedText = '', plan = {}, settings = {}) {
  const raw = String(answer || '').trim();
  const issues = [];
  if (!raw) issues.push('empty_answer');
  if (settings.systemPrompt && raw.includes(settings.systemPrompt)) issues.push('system_prompt_leak');
  if (PROMPT_LEAK_PATTERNS.some((pattern) => pattern.test(raw))) issues.push('prompt_template_leak');
  if (looksLikeRawJson(raw)) issues.push('raw_json');
  if (FAKE_CITATION_PATTERN.test(raw) && !/https?:\/\//i.test(selectedText)) issues.push('unsupported_citation');
  if (isGenericFiller(raw)) issues.push('generic_filler');
  if ((plan.intent === 'solve_math' || plan.preserveMathNotation) && isMathHeavy(raw) && !hasReadableMathStructure(raw)) {
    issues.push('math_formatting_missing');
  }
  if (plan.responseType === 'code' && looksLikeCodeExplanation(raw) && !/```/.test(raw)) {
    issues.push('code_fence_missing');
  }

  if (plan.requiresInsufficientAnswer && !/does not contain enough information|not enough/i.test(raw)) {
    return safeResult(INSUFFICIENT, ['forced_insufficient_context']);
  }

  if (plan.preserveNumbersAndDates) {
    const answerNumbers = extractNumbersAndDates(raw);
    const selectedTokens = extractNumbersAndDates(selectedText);
    const altered = answerNumbers.filter((token) => !selectedTokens.includes(token));
    if (altered.length > 0) issues.push('unverified_number_or_date');
  }

  if (issues.some((issue) => ['system_prompt_leak', 'prompt_template_leak', 'raw_json'].includes(issue))) {
    return safeResult('I could not safely render that answer. Try regenerating.', issues);
  }

  if (issues.includes('empty_answer') || issues.includes('generic_filler')) {
    return safeResult(INSUFFICIENT, issues);
  }

  return { ok: true, answer: raw, issues };
}

function safeResult(answer, issues) {
  return { ok: false, answer, issues };
}

function looksLikeRawJson(text) {
  if (!/^\s*[\[{]/.test(text)) return false;
  try { JSON.parse(text); return true; } catch { return false; }
}

function isGenericFiller(text) {
  return /^(sure|of course|here you go|i can help)\.?$/i.test(text.trim());
}

function extractNumbersAndDates(text) {
  return (String(text || '').match(/\b\d{1,4}(?:[,:/. -]\d{1,4}){0,3}\b|\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+\d{1,2},?\s+\d{4}\b|\b\d{1,2}\s*(?:AM|PM)\b/gi) || []).map((v) => v.trim());
}

export { INSUFFICIENT };
function isMathHeavy(text) {
  return /\\frac|\\sqrt|\\bmod|\bmod\b|\(|\)|\^|_|\d+\s*(?:[+\-*/=]|mod|divided by|remainder)/i.test(text);
}

function hasReadableMathStructure(text) {
  return /\\\[[\s\S]*\\\]|\\\([\s\S]*\\\)|\$\$|\\frac|\\sqrt|(?:^|\n)\s*[-*]\s+|(?:^|\n)\s*\d+\./.test(text);
}

function looksLikeCodeExplanation(text) {
  return /\b(function|const|let|class|return|import|def|public|console\.log)\b|[{};]/.test(text);
}

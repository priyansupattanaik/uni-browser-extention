import { classifyIntent } from './intentClassifier.js';
import { getPersonalityProfile } from './personality.js';

export function createResponsePlan(intentResult, selectedText = '', settings = {}) {
  const result = typeof intentResult === 'string'
    ? { intent: intentResult, observation: classifyIntent(selectedText, '', settings).observation }
    : intentResult;
  const { intent, observation } = result;
  const personality = getPersonalityProfile(settings);
  const length = personality.answerLength;
  const requiresInsufficientAnswer = intent === 'insufficient_context' || observation.asksOutsideFacts;
  const shouldUseBullets = ['extract_key_points', 'summarize', 'compare'].includes(intent) || settings.responseStyle === 'study';
  const targetLength = intent === 'solve_math'
    ? 'exact answer with brief working'
    : length === 'short' ? '1-3 sentences' : length === 'detailed' ? 'several concise paragraphs if supported' : 'brief but complete';
  return {
    intent,
    responseType: responseTypeFor(intent),
    targetLength,
    tone: toneFor(settings.responseStyle, personality),
    requiresInsufficientAnswer,
    includeBullets: shouldUseBullets && !requiresInsufficientAnswer,
    includeCodeFormatting: intent === 'code_explain',
    preserveMathNotation: observation.isMathLike,
    preserveNumbersAndDates: observation.hasNumbersOrDates,
    selectedTextEnough: !requiresInsufficientAnswer && observation.charLength >= 2,
    outsideFactsRequested: observation.asksOutsideFacts,
    style: settings.responseStyle || 'direct',
    answerLength: length,
    personality,
    observation
  };
}

function responseTypeFor(intent) {
  return {
    summarize: 'summary',
    explain: 'explanation',
    answer_question: 'answer',
    solve_math: 'math_solution',
    define_term: 'definition',
    rewrite: 'rewrite',
    translate: 'translation',
    extract_key_points: 'key_points',
    code_explain: 'code_explanation',
    compare: 'comparison',
    fact_check_from_selection: 'grounded_fact_check',
    insufficient_context: 'insufficient_context',
    unknown: 'grounded_answer'
  }[intent] || 'grounded_answer';
}

function toneFor(style, personality) {
  const base = personality.enabled ? personality.voice : 'Plain, direct, precise, grounded.';
  const styleTone = {
    direct: 'Use the shortest accurate answer.',
    explainer: 'Explain clearly with just enough context.',
    study: 'Use study-friendly structure when useful.',
    developer: 'Be technical and preserve identifiers exactly.',
    professional: 'Use polished professional language.'
  }[style] || 'Use the shortest accurate answer.';
  return `${base} ${styleTone}`;
}
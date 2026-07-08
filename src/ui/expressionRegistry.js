/* global window */
(function (root) {
  function state(expression, sequence, animationClass, ariaLabel, statusText, options = {}) {
    return {
      expression,
      sequence,
      animationClass,
      ariaLabel,
      statusText,
      duration: options.duration ?? null,
      thenIdle: options.thenIdle === true,
      cycleIntervalMs: options.interval ?? null,
      reducedMotionText: options.reducedMotionText || expression,
      decorative: options.decorative !== false,
      loop: options.loop === true,
      maxLoopDurationMs: options.maxLoopDurationMs ?? null
    };
  }

  const EXPRESSION_REGISTRY = {
    idle: state('<.>', null, 'uni-expr-idle', 'Ready', 'ready.', { loop: false }),
    selection_detected: state('._.', ['._.', '._.'], 'uni-expr-cycle', 'Text selected', 'selection spotted.', { loop: true, interval: 520 }),
    reading: state('<.>', ['<.>', '<..>', '<.>'], 'uni-expr-cycle', 'Reading selection', 'reading this bit...', { loop: true, interval: 520, maxLoopDurationMs: 5000 }),
    planning: state('? .?', ['?.?', '?..'], 'uni-expr-cycle', 'Planning answer', 'checking the text...', { loop: true, interval: 520, maxLoopDurationMs: 5000 }),
    thinking: state('...', ['.', '..', '...'], 'uni-expr-cycle', 'Thinking', 'thinking...', { loop: true, interval: 480, maxLoopDurationMs: 8000 }),
    calling_api: state('::', [':.', '::', '.:'], 'uni-expr-cycle', 'Calling model', 'asking carefully...', { loop: true, interval: 480, maxLoopDurationMs: 12000 }),
    validating: state('?.?', ['?.?', '?..', '?.?'], 'uni-expr-cycle', 'Checking answer', 'checking the answer...', { loop: true, interval: 520, maxLoopDurationMs: 4000 }),
    answer_ready: state('v.v', ['v.v', '<.>'], 'uni-expr-flash', 'Answer ready', 'answer ready.', { duration: 900, thenIdle: true }),
    copied: state('v', null, 'uni-expr-flash', 'Copied to clipboard', 'copied. neat.', { duration: 1100, thenIdle: true }),
    regenerating: state('r>', ['r>', '>r'], 'uni-expr-regen', 'Regenerating answer', 'second pass...', { loop: true, interval: 620, maxLoopDurationMs: 10000 }),
    insufficient_context: state('?.?', ['?.?', '?_?'], 'uni-expr-static', 'Insufficient context', 'not enough in the selected text to answer safely.', { loop: false }),
    missing_key: state('?_?', null, 'uni-expr-static', 'Configuration required', 'missing API key.', { loop: false }),
    rate_limited: state('x_x', ['x_x', '-_-'], 'uni-expr-static', 'Rate limited', 'rate limited. wait a bit.', { loop: false }),
    network_error: state('x_x', null, 'uni-expr-static', 'Network error', 'network slipped. retry?', { loop: false }),
    error: state('x_x', null, 'uni-expr-static', 'Error', 'something slipped. retry?', { loop: false }),
    closing: state('-_-', null, 'uni-expr-fade', 'Closing', 'closing.', { loop: false })
  };

  const LEGACY_EXPRESSION_STATE_MAP = { selection: 'selection_detected', loading: 'thinking', success: 'answer_ready' };
  const EXPRESSION_ANIMATION_CLASSES = ['uni-expr-idle', 'uni-expr-cycle', 'uni-expr-flash', 'uni-expr-static', 'uni-expr-fade', 'uni-expr-regen'];
  const ERROR_STATE_BY_CODE = { CONFIG: 'missing_key', AUTH: 'missing_key', INVALID_SETTINGS: 'missing_key', RATE_LIMIT: 'rate_limited', NETWORK: 'network_error', TIMEOUT: 'network_error', OFFLINE: 'network_error', EMPTY_SELECTION: 'insufficient_context', EMPTY_RESPONSE: 'error' };

  function normalizeExpressionState(stateName) { return LEGACY_EXPRESSION_STATE_MAP[stateName] || stateName; }
  function getExpressionConfig(stateName, settings = {}) {
    if (settings.asciiAnimationsEnabled === false) return null;
    return EXPRESSION_REGISTRY[normalizeExpressionState(stateName)] || null;
  }
  function errorStateForCode(errorCode) { return ERROR_STATE_BY_CODE[String(errorCode || '')] || 'error'; }

  root.UniExpressionRegistry = { EXPRESSION_REGISTRY, EXPRESSION_ANIMATION_CLASSES, normalizeExpressionState, getExpressionConfig, errorStateForCode };
})(typeof globalThis !== 'undefined' ? globalThis : window);

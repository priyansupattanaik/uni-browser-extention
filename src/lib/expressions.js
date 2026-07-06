/* global window, UniExpressionRegistry */
(function (root) {
  const registry = UniExpressionRegistry;
  root.UniExpressions = {
    EXPRESSION_STATES: registry.EXPRESSION_REGISTRY,
    EXPRESSION_ANIMATION_CLASSES: registry.EXPRESSION_ANIMATION_CLASSES,
    errorStateForCode: registry.errorStateForCode,
    getExpressionConfig: registry.getExpressionConfig,
    normalizeExpressionState: registry.normalizeExpressionState
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
/* global window, UniExpressions */
(function (root) {
  const { EXPRESSION_ANIMATION_CLASSES } = UniExpressions;

  function getExpressionConfig(state) {
    return UniExpressions.getExpressionConfig(state) || null;
  }

  function prefersReducedMotion() {
    if (!root.matchMedia) return false;
    return root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  class UniExpressionController {
    constructor(options = {}) {
      this.element = options.element || null;
      this.statusEl = options.statusEl || null;
      this.variant = options.variant || 'default';
      this.animationsEnabled = options.animationsEnabled !== false;
      this.getReducedMotion = options.getReducedMotion || prefersReducedMotion;
      this.cycleTimer = null;
      this.settleTimer = null;
      this.maxLoopTimer = null;
      this.cycleIndex = 0;
      this.currentState = 'idle';
      this.destroyed = false;
      this.motionQuery = root.matchMedia?.('(prefers-reduced-motion: reduce)') || null;
      this.onMotionChange = () => {
        if (this.destroyed || !this.element) return;
        this.setState(this.currentState);
      };
      if (this.motionQuery?.addEventListener) {
        this.motionQuery.addEventListener('change', this.onMotionChange);
      }
    }

    setState(state) {
      if (this.destroyed) return;
      this.clearTimers();
      this.currentState = state;

      const config = getExpressionConfig(state);
      if (!config || !this.animationsEnabled) {
        if (this.element) {
          this.stripAnimationClasses(this.element);
          this.element.textContent = '';
        }
        this.updateStatus('');
        return;
      }

      this.updateStatus(config.ariaLabel);
      const el = this.element;
      if (!el) return;

      this.stripAnimationClasses(el);
      el.textContent = this.getReducedMotion()
        ? (config.reducedMotionText || this.resolveText(config, 0))
        : this.resolveText(config, 0);

      if (config.animationClass) el.classList.add(config.animationClass);

      const sequence = config.sequence;
      const shouldCycle = Array.isArray(sequence) && sequence.length > 1 && !this.getReducedMotion();
      if (shouldCycle) {
        this.cycleIndex = 0;
        this.cycleTimer = setInterval(() => {
          if (this.destroyed || !this.element) return;
          this.cycleIndex = (this.cycleIndex + 1) % sequence.length;
          this.element.textContent = sequence[this.cycleIndex];
        }, config.cycleIntervalMs || 480);
        if (config.maxLoopDurationMs) {
          this.maxLoopTimer = setTimeout(() => {
            if (this.cycleTimer) {
              clearInterval(this.cycleTimer);
              this.cycleTimer = null;
            }
          }, config.maxLoopDurationMs);
        }
      }

      if (config.thenIdle && config.duration) {
        this.settleTimer = setTimeout(() => {
          if (!this.destroyed) this.setState('idle');
        }, config.duration);
      }
    }

    resolveText(config, index) {
      if (Array.isArray(config.sequence) && config.sequence.length > 0) {
        return config.sequence[index] || config.expression || '';
      }
      return config.expression || '';
    }

    updateStatus(label) {
      if (this.statusEl) this.statusEl.textContent = label || '';
    }

    stripAnimationClasses(el) {
      for (const cls of EXPRESSION_ANIMATION_CLASSES) el.classList.remove(cls);
    }

    clearTimers() {
      if (this.cycleTimer) clearInterval(this.cycleTimer);
      if (this.settleTimer) clearTimeout(this.settleTimer);
      if (this.maxLoopTimer) clearTimeout(this.maxLoopTimer);
      this.cycleTimer = null;
      this.settleTimer = null;
      this.maxLoopTimer = null;
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      this.clearTimers();
      if (this.motionQuery?.removeEventListener) {
        this.motionQuery.removeEventListener('change', this.onMotionChange);
      }
      this.element = null;
      this.statusEl = null;
    }
  }

  function createExpressionController(options) {
    return new UniExpressionController(options);
  }

  root.UniAnimationState = { UniExpressionController, createExpressionController, prefersReducedMotion };
})(typeof globalThis !== 'undefined' ? globalThis : window);
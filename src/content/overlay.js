/* global window, UniStyleSampler, UniOutputSanitizer, UniExpressions, UniAnimationState, UNI_CONSTANTS, UniThemeRegistry, UniAnswerRenderer */
(function (root) {
  const PANEL_ID = "uni-answer-host";
  const BUBBLE_ID = "uni-bubble-host";

  class UniOverlay {
    constructor() {
      this.bubbleHost = null;
      this.panelHost = null;
      this.bubbleShadow = null;
      this.panelShadow = null;
      this.bubbleExpression = null;
      this.panelExpression = null;
      this.anchorElement = null;
      this.selectionRect = null;
      this.selectedText = "";
      this.currentAnswer = "";
      this.isLoading = false;
      this.onQuery = null;
      this.localInstructions = "";
      this.statusTimer = null;
      this.copyResetTimer = null;
      this.bubbleHideTimer = null;
      this.answerFrame = null;
      this.asciiAnimationsEnabled = true;
      this.themeMode = "glyph";
      this.motionIntensity = "medium";
      this.visualAccentsEnabled = true;
      this.loadingProgressTimers = [];
    }

    mount() {
      this.loadVisualPreferences();
      this.createBubbleHost();
      this.createPanelHost();
      this.bindGlobalHandlers();
    }

    isOpen() {
      return this.isBubbleVisible() || this.isPanelOpen();
    }

    isBubbleVisible() {
      return Boolean(this.bubbleShadow?.querySelector(".uni-bubble.visible"));
    }

    isPanelOpen() {
      return Boolean(this.panelShadow?.querySelector(".uni-panel"));
    }

    createBubbleHost() {
      if (this.bubbleHost?.isConnected) return;
      if (this.bubbleHost && !this.bubbleHost.isConnected) {
        document.documentElement.appendChild(this.bubbleHost);
        return;
      }
      this.bubbleHost = document.createElement("div");
      this.bubbleHost.id = BUBBLE_ID;
      Object.assign(this.bubbleHost.style, {
        position: "fixed",
        top: "0",
        left: "0",
        zIndex: "2147483647",
        pointerEvents: "none",
        margin: "0",
        padding: "0",
        border: "none",
        background: "transparent",
        width: "0",
        height: "0"
      });
      this.bubbleShadow = this.bubbleHost.attachShadow({ mode: "open" });
      document.documentElement.appendChild(this.bubbleHost);
    }

    createPanelHost() {
      if (this.panelHost?.isConnected) return;
      if (this.panelHost && !this.panelHost.isConnected) {
        document.documentElement.appendChild(this.panelHost);
        return;
      }
      this.panelHost = document.createElement("div");
      this.panelHost.id = PANEL_ID;
      Object.assign(this.panelHost.style, {
        position: "fixed",
        top: "0",
        left: "0",
        zIndex: "2147483647",
        pointerEvents: "none",
        margin: "0",
        padding: "0",
        border: "none",
        background: "transparent",
        width: "0",
        height: "0"
      });
      this.panelShadow = this.panelHost.attachShadow({ mode: "open" });
      document.documentElement.appendChild(this.panelHost);
    }

    bindGlobalHandlers() {
      document.addEventListener("mousedown", (e) => {
        if (!this.isPanelOpen()) return;
        const path = e.composedPath?.() || [];
        if (!path.includes(this.panelHost)) this.closePanel();
      });

      window.addEventListener("scroll", () => this.reposition(), { passive: true });
      window.addEventListener("resize", () => this.reposition(), { passive: true });
      window.addEventListener("offline", () => this.handleConnectivityChange(false));
      window.addEventListener("online", () => this.handleConnectivityChange(true));
    }

    handleConnectivityChange(isOnline) {
      if (!this.isPanelOpen() || this.isLoading) return;
      if (!this.panelShadow?.querySelector(".uni-error")) return;

      if (!isOnline) {
        this.renderError({
          error: "You appear to be offline.",
          hint: "Reconnect to the internet, then click Try again.",
          retryable: true,
          errorCode: "OFFLINE"
        });
      }
    }

    activateSelection({ text, rect, anchorElement }) {
      this.selectedText = text.trim();
      this.selectionRect = rect;
      this.anchorElement = anchorElement;
      this.openPanel();
    }

    showBubble({ text, rect, anchorElement }) {
      if (!text?.trim()) {
        this.hideBubble();
        return;
      }

      try {
        this.showBubbleUnsafe({ text, rect, anchorElement });
      } catch {
        /* never break the host page */
      }
    }

    showBubbleUnsafe({ text, rect, anchorElement }) {
      if (this.bubbleHideTimer) {
        clearTimeout(this.bubbleHideTimer);
        this.bubbleHideTimer = null;
      }
      this.selectedText = text.trim();
      this.selectionRect = rect;
      this.anchorElement = anchorElement;
      this.createBubbleHost();

      const theme = UniStyleSampler.sampleStyles(anchorElement);
      this.bubbleShadow.innerHTML = this.renderBubbleMarkup();
      this.applyTheme(this.bubbleShadow, theme);

      const bubble = this.bubbleShadow.querySelector(".uni-bubble");
      bubble.addEventListener("click", (e) => {
        e.stopPropagation();
        this.openPanel();
      });

      this.initBubbleExpression();
      this.positionBubble();
      requestAnimationFrame(() => bubble.classList.add("visible"));
    }

    initBubbleExpression() {
      this.bubbleExpression?.destroy();
      const el = this.bubbleShadow?.querySelector(".uni-expression");
      if (!el || !UniAnimationState) return;
      this.bubbleExpression = UniAnimationState.createExpressionController({
        element: el,
        variant: "bubble",
        animationsEnabled: this.asciiAnimationsEnabled
      });
      this.bubbleExpression.setState("selection_detected");
    }

    initPanelExpression() {
      this.panelExpression?.destroy();
      const el = this.panelShadow?.querySelector(".uni-expression");
      const statusEl = this.panelShadow?.querySelector(".uni-sr-status");
      if (!el || !UniAnimationState) return;
      this.panelExpression = UniAnimationState.createExpressionController({
        element: el,
        statusEl,
        variant: "small",
        animationsEnabled: this.asciiAnimationsEnabled
      });
      this.panelExpression.setState("reading");
    }

    destroyExpressionControllers() {
      this.bubbleExpression?.destroy();
      this.bubbleExpression = null;
      this.panelExpression?.destroy();
      this.panelExpression = null;
    }

    hideBubble() {
      if (!this.bubbleShadow) return;
      if (this.bubbleHideTimer) {
        clearTimeout(this.bubbleHideTimer);
        this.bubbleHideTimer = null;
      }
      const bubble = this.bubbleShadow.querySelector(".uni-bubble");
      if (bubble) {
        bubble.classList.remove("visible");
        this.bubbleHideTimer = setTimeout(() => {
          if (this.bubbleShadow && !this.isPanelOpen() && !this.bubbleShadow.querySelector(".uni-bubble.visible")) {
            this.bubbleExpression?.destroy();
            this.bubbleExpression = null;
            this.bubbleShadow.innerHTML = "";
          }
          this.bubbleHideTimer = null;
        }, 180);
      } else {
        this.bubbleExpression?.destroy();
        this.bubbleExpression = null;
        this.bubbleShadow.innerHTML = "";
      }
    }

    async openPanel() {
      this.hideBubble();
      this.createPanelHost();

      const theme = UniStyleSampler.sampleStyles(this.anchorElement);
      const overlaySettings = await this.loadOverlaySettings();
      this.localInstructions = overlaySettings.responseInstructions;
      this.asciiAnimationsEnabled = overlaySettings.asciiAnimationsEnabled;
      this.themeMode = overlaySettings.themeMode;
      this.motionIntensity = overlaySettings.motionIntensity;
      this.visualAccentsEnabled = overlaySettings.visualAccentsEnabled;
      this.panelShadow.innerHTML = this.renderPanelMarkup();
      this.applyTheme(this.panelShadow, theme);
      this.wirePanelEvents();
      this.initPanelExpression();
      this.showLoading();
      this.positionPanel();

      const panel = this.panelShadow.querySelector(".uni-panel");
      requestAnimationFrame(() => panel.classList.add("visible"));

      await this.fetchAnswer();
    }

    loadVisualPreferences() {
      chrome.runtime.sendMessage(
        { type: UNI_CONSTANTS.MESSAGE_TYPES.GET_SETTINGS },
        (settings) => {
          if (!chrome.runtime.lastError && settings) {
            this.asciiAnimationsEnabled = settings.asciiAnimationsEnabled !== false;
            this.themeMode = normalizeThemeMode(settings.themeMode);
            this.motionIntensity = normalizeMotionIntensity(settings.motionIntensity);
            this.visualAccentsEnabled = settings.visualAccentsEnabled !== false;
          }
        }
      );
    }

    loadOverlaySettings() {
      return new Promise((resolve) => {
        chrome.runtime.sendMessage(
          { type: UNI_CONSTANTS.MESSAGE_TYPES.GET_SETTINGS },
          (settings) => {
            if (chrome.runtime.lastError || !settings) {
              resolve({ responseInstructions: "", asciiAnimationsEnabled: true, themeMode: "glyph", motionIntensity: "medium", visualAccentsEnabled: true });
              return;
            }
            resolve({
              responseInstructions: (settings.responseInstructions || "").trim(),
              asciiAnimationsEnabled: settings.asciiAnimationsEnabled !== false,
              themeMode: normalizeThemeMode(settings.themeMode),
              motionIntensity: normalizeMotionIntensity(settings.motionIntensity),
              visualAccentsEnabled: settings.visualAccentsEnabled !== false
            });
          }
        );
      });
    }

    async fetchAnswer(options = {}) {
      if (!this.onQuery) return;
      const isRegenerate = options.regenerate === true;
      if (isRegenerate) {
        this.isLoading = true;
        this.panelShadow?.querySelector(".uni-panel")?.classList.add("uni-is-loading");
        this.setAgentVisualState("regenerating");
        this.setStatus("Regenerating...");
        this.currentAnswer = "";
        this.transitionBodyToLoading();
      } else {
        this.showLoading();
      }

      try {
        const result = await this.onQuery({
          selectedText: this.selectedText,
          responseInstructions: this.localInstructions
        });

        if (result?.ok) {
          const safe = UniOutputSanitizer
            ? UniOutputSanitizer.sanitizeModelOutput(result.answer)
            : String(result.answer || "");
          this.currentAnswer = safe;
          this.clearLoadingProgress();
          this.setAgentVisualState("validating");
          this.renderAnswer(safe, true);
          this.setStatus("");
        } else {
          this.renderError(result);
        }
      } catch (err) {
        this.renderError({
          error: err?.message || "Failed to get an answer.",
          hint: "Try again in a moment.",
          retryable: true
        });
      } finally {
        this.isLoading = false;
        this.panelShadow?.querySelector(".uni-panel")?.classList.remove("uni-is-loading");
        this.reposition();
      }
    }

    // Lightweight loading overlay that fades the old answer instead of clearing it.
    transitionBodyToLoading() {
      const body = this.panelShadow?.querySelector(".uni-body");
      if (!body) {
        this.showLoading();
        return;
      }
      body.dataset.state = "loading";
      body.classList.add("uni-refreshing");
      let shimmer = body.querySelector(".uni-shimmer");
      if (!shimmer) {
        shimmer = document.createElement("div");
        shimmer.className = "uni-shimmer";
        shimmer.setAttribute("role", "status");
        shimmer.setAttribute("aria-label", "Regenerating answer");
        for (const cls of ["w90", "w75", "w60"]) {
          const line = document.createElement("span");
          line.className = `uni-shimmer-line ${cls}`;
          shimmer.appendChild(line);
        }
        body.appendChild(shimmer);
      }
    }

    showLoading() {
      this.isLoading = true;
      this.panelShadow?.querySelector(".uni-panel")?.classList.add("uni-is-loading");
      this.startLoadingProgress();
      const body = this.panelShadow?.querySelector(".uni-body");
      if (!body) return;
      body.dataset.state = "loading";
      body.classList.remove("uni-refreshing");
      body.textContent = "";
      const shimmer = document.createElement("div");
      shimmer.className = "uni-shimmer";
      shimmer.setAttribute("role", "status");
      shimmer.setAttribute("aria-label", "Loading answer");
      for (const cls of ["w90", "w75", "w60"]) {
        const line = document.createElement("span");
        line.className = `uni-shimmer-line ${cls}`;
        shimmer.appendChild(line);
      }
      body.appendChild(shimmer);
    }

    renderAnswer(text, animate) {
      const body = this.panelShadow?.querySelector(".uni-body");
      if (!body) return;
      this.cancelAnswerAnimation();
      body.dataset.state = "answer";
      body.classList.remove("uni-refreshing");

      body.textContent = "";
      const renderer = typeof UniAnswerRenderer !== "undefined" ? UniAnswerRenderer : null;
      const answer = renderer?.renderAnswer
        ? renderer.renderAnswer(text, document)
        : document.createElement("div");

      if (!renderer?.renderAnswer) {
        answer.className = "uni-answer";
        answer.textContent = text;
      }

      if (animate) answer.classList.add("typing");
      body.appendChild(answer);
      this.setAgentVisualState("validating");
      this.answerFrame = requestAnimationFrame(() => {
        answer.classList.remove("typing");
        this.answerFrame = null;
        this.setAgentVisualState("answer_ready");
      });
    }

    renderError(payload) {
      const body = this.panelShadow?.querySelector(".uni-body");
      if (!body) return;
      body.dataset.state = "error";
      body.classList.remove("uni-refreshing");

      const code = typeof payload === "object" ? payload?.errorCode : "";
      const exprState = UniExpressions
        ? UniExpressions.errorStateForCode(code)
        : "error";
      this.setAgentVisualState(exprState);

      const message =
        typeof payload === "string" ? payload : payload?.error || "Something went wrong.";
      const hint = typeof payload === "object" ? payload?.hint : "";
      const retryable = typeof payload === "object" ? payload?.retryable !== false : true;

      const userMessage = code === "EMPTY_SELECTION"
        ? "Could not answer accurately."
        : message;

      body.textContent = "";
      const panel = document.createElement("div");
      panel.className = "uni-error";
      panel.setAttribute("role", "alert");

      const title = document.createElement("p");
      title.className = "uni-error-title";
      title.textContent = userMessage;
      panel.appendChild(title);

      if (hint) {
        const hintEl = document.createElement("p");
        hintEl.className = "uni-error-hint";
        hintEl.textContent = hint;
        panel.appendChild(hintEl);
      }

      if (retryable) {
        const retryBtn = document.createElement("button");
        retryBtn.className = "uni-error-retry";
        retryBtn.type = "button";
        retryBtn.textContent = "Try again";
        retryBtn.addEventListener("click", () => {
          if (typeof navigator !== "undefined" && navigator.onLine === false) {
            this.renderError({
              error: "Still offline.",
              hint: "Reconnect to the internet first.",
              retryable: true,
              errorCode: "OFFLINE"
            });
            return;
          }
          this.fetchAnswer();
        });
        panel.appendChild(retryBtn);
      }

      body.appendChild(panel);
      if (code === "EMPTY_SELECTION") this.setAgentVisualState("insufficient_context");
      this.setStatus(hint ? "" : "Could not answer accurately.");
    }

    // Tiny status line used for transient micro-status only (Copied, Regenerating..., etc.).
    // Never contains prompts, settings, or request details.
    setStatus(message, sticky = false) {
      if (this.statusTimer) {
        clearTimeout(this.statusTimer);
        this.statusTimer = null;
      }
      const el = this.panelShadow?.querySelector(".uni-status");
      if (!el) return;
      el.textContent = message || "";
      el.classList.toggle("visible", Boolean(message));
      if (message && !sticky) {
        this.statusTimer = setTimeout(() => {
          el.classList.remove("visible");
          el.textContent = "";
          this.statusTimer = null;
        }, 1800);
      }
    }

    wirePanelEvents() {
      const rootEl = this.panelShadow;
      rootEl.querySelector(".uni-close")?.addEventListener("click", () => this.closePanel());
      rootEl.querySelector(".uni-copy")?.addEventListener("click", () => this.copyAnswer());
      rootEl.querySelector(".uni-regen")?.addEventListener("click", () => {
        if (this.isLoading) return;
        this.fetchAnswer({ regenerate: true });
      });
      rootEl.querySelector(".uni-settings")?.addEventListener("click", () => {
        chrome.runtime.sendMessage({ type: "UNI_OPEN_OPTIONS_BG" });
      });
    }

    async copyAnswer() {
      if (this.isLoading) return;
      const answerEl = this.panelShadow?.querySelector(".uni-answer");
      const renderer = typeof UniAnswerRenderer !== "undefined" ? UniAnswerRenderer : null;
      const text = renderer?.extractPlainTextForCopy
        ? renderer.extractPlainTextForCopy(answerEl, this.currentAnswer)
        : (this.currentAnswer || answerEl?.textContent);
      if (!text) return;

      try {
        await navigator.clipboard.writeText(text);
        this.setAgentVisualState("copied");
        const btn = this.panelShadow.querySelector(".uni-copy");
        const original = btn.textContent;
        btn.classList.add("uni-copied");
        btn.textContent = "Copied";
        this.setStatus("Copied");
        if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
        this.copyResetTimer = setTimeout(() => {
          btn.textContent = original;
          btn.classList.remove("uni-copied");
          this.copyResetTimer = null;
        }, 1200);
      } catch {
        /* clipboard may be blocked */
      }
    }

    closePanel() {
      const panel = this.panelShadow?.querySelector(".uni-panel");
      if (!panel) {
        this.hidePanel();
        return;
      }
      this.setAgentVisualState("closing");
      panel.classList.remove("visible");
      panel.classList.add("closing");
      setTimeout(() => this.hidePanel(), 220);
    }

    hidePanel() {
      this.cancelAnswerAnimation();
      this.clearLoadingProgress();
      if (this.statusTimer) clearTimeout(this.statusTimer);
      if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
      if (this.bubbleHideTimer) clearTimeout(this.bubbleHideTimer);
      this.statusTimer = null;
      this.copyResetTimer = null;
      this.bubbleHideTimer = null;
      this.destroyExpressionControllers();
      if (this.panelShadow) this.panelShadow.innerHTML = "";
      this.currentAnswer = "";
      this.isLoading = false;
    }

    setAgentVisualState(state) {
      this.panelExpression?.setState(state);
    }

    startLoadingProgress() {
      this.clearLoadingProgress();
      this.setAgentVisualState("reading");
      this.loadingProgressTimers.push(setTimeout(() => this.setAgentVisualState("planning"), 260));
      this.loadingProgressTimers.push(setTimeout(() => this.setAgentVisualState("calling_api"), 620));
    }

    clearLoadingProgress() {
      for (const timer of this.loadingProgressTimers) clearTimeout(timer);
      this.loadingProgressTimers = [];
    }

    cancelAnswerAnimation() {
      if (this.answerFrame) {
        cancelAnimationFrame(this.answerFrame);
        this.answerFrame = null;
      }
    }

    hideAll() {
      this.hideBubble();
      this.closePanel();
    }

    reposition() {
      if (this.isBubbleVisible()) this.positionBubble();
      if (this.isPanelOpen()) this.positionPanel();
    }

    positionBubble() {
      const bubble = this.bubbleShadow?.querySelector(".uni-bubble");
      if (!bubble || !this.selectionRect) return;

      const rect = this.selectionRect;
      const bubbleRect = bubble.getBoundingClientRect();
      let top = rect.bottom + 8;
      let left = rect.left + rect.width / 2 - bubbleRect.width / 2;

      left = clamp(left, 8, window.innerWidth - bubbleRect.width - 8);
      if (top + bubbleRect.height > window.innerHeight - 8) {
        top = rect.top - bubbleRect.height - 8;
      }
      top = clamp(top, 8, window.innerHeight - bubbleRect.height - 8);

      bubble.style.top = `${top}px`;
      bubble.style.left = `${left}px`;
    }

    positionPanel() {
      const panel = this.panelShadow?.querySelector(".uni-panel");
      if (!panel || !this.selectionRect) return;

      const rect = this.selectionRect;
      const margin = 10;
      const maxWidth = Math.min(380, window.innerWidth - margin * 2);

      panel.style.maxWidth = `${maxWidth}px`;

      let top = rect.bottom + 12;
      let left = rect.left;

      if (left + maxWidth > window.innerWidth - margin) {
        left = window.innerWidth - maxWidth - margin;
      }
      left = clamp(left, margin, window.innerWidth - margin);

      const panelRect = panel.getBoundingClientRect();
      if (top + panelRect.height > window.innerHeight - margin) {
        top = rect.top - panelRect.height - 12;
      }
      if (top < margin) top = margin;

      panel.style.top = `${top}px`;
      panel.style.left = `${left}px`;
    }

    renderBubbleMarkup() {
      const logoUrl = chrome.runtime.getURL("icons/logo-uni.png");
      return `<button class="uni-bubble" type="button" aria-label="Ask Uni about selected text" title="Ask Uni (Ctrl+Shift+U)">
        <span class="uni-bubble-mark" aria-hidden="true"><img class="uni-logo" src="${logoUrl}" alt="" /><span class="uni-expression uni-expression-bubble"></span></span>
        <span class="uni-bubble-label">Uni</span>
      </button>`;
    }

    renderPanelMarkup() {
      const logoUrl = chrome.runtime.getURL("icons/logo-uni.png");
      return `<div class="uni-panel" role="dialog" aria-label="Uni answer">
        <div class="uni-body" data-state="idle" role="region" aria-live="polite"></div>
        <div class="uni-toolbar" aria-label="Answer actions">
          <span class="uni-title"><img class="uni-toolbar-logo" src="${logoUrl}" alt="" aria-hidden="true" /><span class="uni-expression uni-expression-small" aria-hidden="true"></span><span class="uni-title-text">Uni</span><span class="uni-sr-status" aria-live="polite" aria-atomic="true"></span></span>
          <div class="uni-actions">
            <button class="uni-btn uni-copy" type="button" title="Copy answer">Copy</button>
            <button class="uni-btn uni-regen" type="button" title="Regenerate answer" aria-label="Regenerate answer">Again</button>
            <button class="uni-btn uni-settings" type="button" title="Settings" aria-label="Settings">Settings</button>
            <button class="uni-btn uni-close" type="button" title="Close (Escape)" aria-label="Close">x</button>
          </div>
        </div>
        <div class="uni-status" role="status" aria-live="polite"></div>
      </div>`;
    }

    applyTheme(shadow, theme) {
      this.ensureStylesheet(shadow);
      const host = shadow.host;
      host.classList.toggle("uni-theme-glyph", this.themeMode === "glyph");
      host.classList.toggle("uni-theme-halftone", this.themeMode === "halftone");
      host.classList.toggle("uni-theme-adaptive", this.themeMode === "adaptive");
      host.classList.toggle("uni-motion-off", this.motionIntensity === "off");
      host.classList.toggle("uni-motion-low", this.motionIntensity === "low");
      host.classList.toggle("uni-motion-medium", this.motionIntensity === "medium");
      host.classList.toggle("uni-accents-off", !this.visualAccentsEnabled);
      let themeStyle = shadow.querySelector("style[data-uni-theme]");
      if (!themeStyle) {
        themeStyle = document.createElement("style");
        themeStyle.dataset.uniTheme = "true";
        shadow.appendChild(themeStyle);
      }
      themeStyle.textContent = this.themeMode === "adaptive" ? themeToCssVariables(theme) : "";
    }

    ensureStylesheet(shadow) {
      if (shadow.querySelector("link[data-uni-css]")) return;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = chrome.runtime.getURL("src/styles/uni.css");
      link.dataset.uniCss = "true";
      shadow.appendChild(link);
    }
  }

  function themeToCssVariables(theme) {
    if (root.UniThemeRegistry?.normalizeThemeMode && root.UniThemeRegistry.normalizeThemeMode(root.uniOverlayThemeMode) === 'glyph') {
      return '';
    }
    const hoverBrightness = theme.isDark ? 1.08 : 0.97;
    const divider = theme.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
    const inputBorder = theme.isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)";
    const inputBg = theme.isDark ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.5)";
    const btnHover = theme.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)";
    const errorColor = theme.isDark ? "#fca5a5" : "#b91c1c";
    const shimmerA = theme.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
    const shimmerB = theme.isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.12)";
    const fontFamily = quoteFontFamily(theme.fontFamily);

    return `:host {
      --uni-bg: ${theme.backgroundColor};
      --uni-color: ${theme.color};
      --uni-font-family: ${fontFamily};
      --uni-font-size: ${theme.fontSize};
      --uni-line-height: ${theme.lineHeight};
      --uni-letter-spacing: ${theme.letterSpacing};
      --uni-border: ${theme.border};
      --uni-border-radius: ${theme.borderRadius};
      --uni-box-shadow: ${theme.boxShadow};
      --uni-muted: ${theme.mutedColor};
      --uni-accent: ${theme.accentColor};
      --uni-hover-brightness: ${hoverBrightness};
      --uni-divider: ${divider};
      --uni-input-border: ${inputBorder};
      --uni-input-bg: ${inputBg};
      --uni-btn-hover-bg: ${btnHover};
      --uni-error-color: ${errorColor};
      --uni-shimmer-a: ${shimmerA};
      --uni-shimmer-b: ${shimmerB};
    }`;
  }

  function normalizeThemeMode(value) {
    return root.UniThemeRegistry?.normalizeThemeMode
      ? root.UniThemeRegistry.normalizeThemeMode(value)
      : (["adaptive", "glyph", "halftone"].includes(value) ? value : "glyph");
  }

  function normalizeMotionIntensity(value) {
    return root.UniThemeRegistry?.normalizeMotionIntensity
      ? root.UniThemeRegistry.normalizeMotionIntensity(value)
      : (["off", "low", "medium"].includes(value) ? value : "medium");
  }

  function quoteFontFamily(fontFamily) {
    const safe = String(fontFamily || "system-ui, sans-serif").replace(/"/g, "'");
    return `"${safe}"`;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  root.UniOverlay = UniOverlay;
})(typeof globalThis !== "undefined" ? globalThis : window);

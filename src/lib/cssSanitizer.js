/* global window */
(function (root) {
  const DEFAULT_FONT = "system-ui, sans-serif";

  function sanitizeCssColor(value, fallback = "rgb(17, 17, 17)") {
    const v = String(value || "").trim();
    if (/^rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(\s*,\s*[\d.]+)?\s*\)$/i.test(v)) {
      return v;
    }
    if (/^hsla?\(\s*[\d.]+\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?(\s*,\s*[\d.]+)?\s*\)$/i.test(v)) {
      return v;
    }
    if (/^#[0-9a-f]{3,8}$/i.test(v)) return v;
    return fallback;
  }

  function sanitizeCssLength(value, fallback = "14px") {
    const v = String(value || "").trim();
    if (v === "normal" || v === "inherit") return v;
    if (/^-?(\d+(\.\d+)?)(px|em|rem|%|vh|vw|ch|ex)$/.test(v)) return v;
    if (/^-?(\d+(\.\d+)?)$/.test(v)) return v;
    return fallback;
  }

  function sanitizeFontFamily(value) {
    const cleaned = String(value || DEFAULT_FONT)
      .replace(/url\s*\([^)]*\)/gi, "")
      .replace(/@import/gi, "")
      .replace(/expression\s*\(/gi, "")
      .replace(/javascript:/gi, "")
      .replace(/[;{}<>\\]/g, "")
      .trim()
      .slice(0, 240);

    return cleaned || DEFAULT_FONT;
  }

  function sanitizeBoxShadow(value, fallback) {
    const v = String(value || "").trim();
    if (!v || v === "none") return fallback || "none";
    if (/url\s*\(|expression\s*\(|javascript:|@import/i.test(v)) {
      return fallback || "none";
    }
    return v.slice(0, 320);
  }

  function sanitizeBorder(value, fallback) {
    const v = String(value || "").trim();
    if (!v) return fallback;
    if (/url\s*\(|expression\s*\(|javascript:|@import/i.test(v)) return fallback;
    return v.slice(0, 120);
  }

  function sanitizeLetterSpacing(value) {
    const v = String(value || "normal").trim();
    if (v === "normal" || v === "inherit") return v;
    return sanitizeCssLength(v, "normal");
  }

  function sanitizeTheme(theme) {
    const isDark = Boolean(theme.isDark);
    const bgFallback = isDark ? "rgb(30, 30, 30)" : "rgb(255, 255, 255)";
    const colorFallback = isDark ? "rgb(245, 245, 245)" : "rgb(17, 17, 17)";
    const shadowFallback = isDark
      ? "0 8px 28px rgba(0, 0, 0, 0.35)"
      : "0 8px 28px rgba(0, 0, 0, 0.12)";

    return {
      backgroundColor: sanitizeCssColor(theme.backgroundColor, bgFallback),
      color: sanitizeCssColor(theme.color, colorFallback),
      fontFamily: sanitizeFontFamily(theme.fontFamily),
      fontSize: sanitizeCssLength(theme.fontSize, "14px"),
      lineHeight: sanitizeCssLength(theme.lineHeight, "1.5"),
      letterSpacing: sanitizeLetterSpacing(theme.letterSpacing),
      borderRadius: sanitizeCssLength(theme.borderRadius, "10px"),
      boxShadow: sanitizeBoxShadow(theme.boxShadow, shadowFallback),
      border: sanitizeBorder(
        theme.border,
        isDark ? "1px solid rgba(255,255,255,0.12)" : "1px solid rgba(0,0,0,0.08)"
      ),
      mutedColor: sanitizeCssColor(theme.mutedColor, "rgba(0,0,0,0.55)"),
      accentColor: sanitizeCssColor(theme.accentColor, "#4f46e5"),
      isDark
    };
  }

  root.UniCssSanitizer = { sanitizeTheme };
})(typeof globalThis !== "undefined" ? globalThis : window);
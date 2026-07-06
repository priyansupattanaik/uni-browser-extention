/* global window */
(function (root) {
  const MIN_CONTRAST_RATIO = 4.5;

  function parseColor(color) {
    if (!color || color === "transparent" || color === "rgba(0, 0, 0, 0)") {
      return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    if (a < 12) return null;
    return { r, g, b, a: a / 255 };
  }

  function luminance({ r, g, b }) {
    const srgb = [r, g, b].map((c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
  }

  function contrastRatio(l1, l2) {
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function toRgba({ r, g, b, a }) {
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  function resolveBackground(element) {
    let node = element;
    let depth = 0;

    while (node && depth < 24) {
      const bg = parseColor(getComputedStyle(node).backgroundColor);
      if (bg) return bg;
      node = node.parentElement;
      depth += 1;
    }

    const htmlBg = parseColor(getComputedStyle(document.documentElement).backgroundColor);
    if (htmlBg) return htmlBg;

    const bodyBg = parseColor(getComputedStyle(document.body).backgroundColor);
    return bodyBg || { r: 255, g: 255, b: 255, a: 1 };
  }

  function readableForeground(textColor, bgColor) {
    const bgLum = luminance(bgColor);
    const textParsed = parseColor(textColor);
    let fg = textParsed || (bgLum > 0.5 ? { r: 20, g: 20, b: 20, a: 1 } : { r: 245, g: 245, b: 245, a: 1 });

    if (contrastRatio(luminance(fg), bgLum) >= MIN_CONTRAST_RATIO) {
      return toRgba(fg);
    }

    const dark = { r: 17, g: 17, b: 17, a: 1 };
    const light = { r: 248, g: 248, b: 248, a: 1 };
    const darkRatio = contrastRatio(luminance(dark), bgLum);
    const lightRatio = contrastRatio(luminance(light), bgLum);

    fg = darkRatio >= lightRatio ? dark : light;
    return toRgba(fg);
  }

  function resolveBoxShadow(computed, bgLum) {
    if (computed && computed !== "none") return computed;
    return bgLum > 0.55
      ? "0 8px 28px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.06)"
      : "0 8px 28px rgba(0, 0, 0, 0.35), 0 2px 8px rgba(0, 0, 0, 0.2)";
  }

  const FALLBACK_THEME = {
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    color: "rgb(17, 17, 17)",
    fontFamily: "system-ui, sans-serif",
    fontSize: "14px",
    lineHeight: "1.5",
    borderRadius: "10px",
    boxShadow: "0 8px 28px rgba(0, 0, 0, 0.12)",
    border: "1px solid rgba(0,0,0,0.08)",
    mutedColor: "rgba(0,0,0,0.55)",
    accentColor: "#4f46e5",
    isDark: false
  };

  function sampleStyles(anchorElement) {
    try {
      const raw = sampleStylesUnsafe(anchorElement);
      if (root.UniCssSanitizer?.sanitizeTheme) {
        return root.UniCssSanitizer.sanitizeTheme(raw);
      }
      return raw;
    } catch {
      return { ...FALLBACK_THEME };
    }
  }

  function sampleStylesUnsafe(anchorElement) {
    const el = anchorElement || document.body;
    const style = getComputedStyle(el);
    const bg = resolveBackground(el);
    const bgLum = luminance(bg);

    const backgroundColor = toRgba(bg);
    const color = readableForeground(style.color, bg);
    const fontFamily = style.fontFamily || "system-ui, sans-serif";
    const fontSize = style.fontSize || "14px";
    const lineHeight = style.lineHeight || "1.5";
    const borderRadius =
      style.borderRadius && style.borderRadius !== "0px" ? style.borderRadius : "10px";
    const boxShadow = resolveBoxShadow(style.boxShadow, bgLum);

    const border =
      style.borderWidth !== "0px" && style.borderStyle !== "none"
        ? `${style.borderWidth} ${style.borderStyle} ${adjustBorderColor(style.borderColor, bg)}`
        : `1px solid ${bgLum > 0.5 ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)"}`;

    return {
      backgroundColor,
      color,
      fontFamily,
      fontSize,
      lineHeight,
      letterSpacing: style.letterSpacing || "normal",
      borderRadius,
      boxShadow,
      border,
      mutedColor: bgLum > 0.5 ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.65)",
      accentColor: bgLum > 0.5 ? "#4f46e5" : "#a5b4fc",
      isDark: bgLum < 0.45
    };
  }

  function adjustBorderColor(borderColor, bg) {
    const parsed = parseColor(borderColor);
    const bgLum = luminance(bg);
    if (!parsed) return bgLum > 0.5 ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.15)";
    if (Math.abs(luminance(parsed) - bgLum) < 0.15) {
      return bgLum > 0.5 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.18)";
    }
    return borderColor;
  }

  root.UniStyleSampler = { sampleStyles };
})(typeof globalThis !== "undefined" ? globalThis : window);
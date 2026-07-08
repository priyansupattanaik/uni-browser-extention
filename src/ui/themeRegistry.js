(function (root) {
  const THEME_MODES = ['adaptive', 'glyph', 'halftone'];
  const MOTION_INTENSITIES = ['off', 'low', 'medium'];
  const GLYPH_THEME_TOKENS = {
    background: '#0b0b0c',
    surface: 'rgba(248, 248, 246, 0.76)',
    surfaceDark: 'rgba(15, 15, 16, 0.72)',
    surfaceGlass: 'rgba(255, 255, 255, 0.58)',
    foreground: '#111113',
    foregroundDark: '#f4f4f1',
    mutedText: 'rgba(22, 22, 24, 0.62)',
    mutedTextDark: 'rgba(245, 245, 242, 0.68)',
    border: 'rgba(12, 12, 14, 0.18)',
    borderStrong: 'rgba(12, 12, 14, 0.38)',
    shadow: '0 18px 44px rgba(0, 0, 0, 0.22)',
    glow: '0 0 0 1px rgba(255, 255, 255, 0.44) inset',
    dotPatternColor: 'rgba(20, 20, 22, 0.16)',
    glyphLineColor: 'rgba(20, 20, 22, 0.36)',
    focusRing: 'rgba(255, 255, 255, 0.88)',
    error: '#b84a4a',
    warning: '#9a7740',
    radius: '10px',
    fontBody: 'Inter, Segoe UI, system-ui, sans-serif',
    fontMono: 'Cascadia Mono, Consolas, ui-monospace, monospace',
    motionSpeed: '210ms',
    motionCurve: 'cubic-bezier(0.18, 1.28, 0.3, 1)'
  };

const HALFTONE_THEME_TOKENS = {
  colorBack: '#f2f1e8',
  colorFront: '#2b2b2b',
  surface: 'rgba(242, 241, 232, 0.88)',
  surfaceGlass: 'rgba(255, 255, 248, 0.68)',
  dotColor: 'rgba(43, 43, 43, 0.28)',
  dotOpacity: '0.42',
  grainOpacity: '0.22',
  border: 'rgba(43, 43, 43, 0.22)',
  borderStrong: 'rgba(43, 43, 43, 0.48)',
  shadow: '0 20px 52px rgba(38, 34, 24, 0.22), 0 0 0 1px rgba(255,255,248,0.58) inset',
  focusRing: 'rgba(43, 43, 43, 0.82)',
  error: '#a34848',
  warning: '#9c7838',
  radius: '12px',
  fontBody: 'Inter, Segoe UI, system-ui, sans-serif',
  fontMono: 'Cascadia Mono, Consolas, ui-monospace, monospace',
  motionSpeed: '190ms',
  motionCurve: 'cubic-bezier(0.18, 1.18, 0.28, 1)'
};
  function normalizeThemeMode(value) { if (value === 'matrix') return 'glyph'; return THEME_MODES.includes(value) ? value : 'glyph'; }
  function normalizeMotionIntensity(value) { return MOTION_INTENSITIES.includes(value) ? value : 'medium'; }
  root.UniThemeRegistry = { THEME_MODES, MOTION_INTENSITIES, GLYPH_THEME_TOKENS, HALFTONE_THEME_TOKENS, normalizeThemeMode, normalizeMotionIntensity };
})(typeof globalThis !== 'undefined' ? globalThis : window);

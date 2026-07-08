import { DEFAULT_SETTINGS } from '../src/lib/constants.js';
import { validateSettings } from '../src/lib/validate-settings.js';
import { GLYPH_THEME_TOKENS, HALFTONE_THEME_TOKENS, normalizeThemeMode, normalizeMotionIntensity } from '../src/ui/themeRegistry-module.js';

let failed = 0;
function assert(label, condition) {
  if (!condition) { console.error(`FAIL: ${label}`); failed += 1; }
  else console.log(`ok: ${label}`);
}

assert('glyph is default theme', DEFAULT_SETTINGS.themeMode === 'glyph');
assert('medium is default motion', DEFAULT_SETTINGS.motionIntensity === 'medium');
assert('visual accents default enabled', DEFAULT_SETTINGS.visualAccentsEnabled === true);
assert('glyph token accent is monochrome', GLYPH_THEME_TOKENS.foreground === '#111113');
assert('unknown theme normalizes to glyph', normalizeThemeMode('nope') === 'glyph');
assert('adaptive theme accepted', normalizeThemeMode('adaptive') === 'adaptive');
assert('halftone theme accepted', normalizeThemeMode('halftone') === 'halftone');
assert('halftone paper token set', HALFTONE_THEME_TOKENS.colorBack === '#f2f1e8');
assert('old matrix setting migrates to glyph', normalizeThemeMode('matrix') === 'glyph');
assert('unknown motion normalizes to medium', normalizeMotionIntensity('fast') === 'medium');
assert('off motion accepted', normalizeMotionIntensity('off') === 'off');

const valid = validateSettings({ ...DEFAULT_SETTINGS, apiMode: 'proxy', proxyUrl: 'http://localhost:3847' });
assert('theme settings validate', valid.valid === true);

if (failed > 0) {
  console.error(`\nTheme settings tests failed: ${failed}`);
  process.exit(1);
}
console.log('\nTheme settings tests passed.');

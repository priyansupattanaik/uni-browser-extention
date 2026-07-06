import { validateSettings } from '../src/lib/validate-settings.js';
import { DEFAULT_SETTINGS } from '../src/lib/constants.js';

let failed = 0;
function assert(label, condition) {
  if (!condition) { console.error(`FAIL: ${label}`); failed += 1; }
  else console.log(`ok: ${label}`);
}

assert('default personality enabled', DEFAULT_SETTINGS.personalityEnabled === true);
assert('default quirk low', DEFAULT_SETTINGS.quirkLevel === 'low');
assert('default ascii animations enabled', DEFAULT_SETTINGS.asciiAnimationsEnabled === true);
assert('default response style direct', DEFAULT_SETTINGS.responseStyle === 'direct');
assert('default answer length balanced', DEFAULT_SETTINGS.answerLength === 'balanced');
assert('default theme glyph', DEFAULT_SETTINGS.themeMode === 'glyph');
assert('default motion medium', DEFAULT_SETTINGS.motionIntensity === 'medium');
assert('default visual accents enabled', DEFAULT_SETTINGS.visualAccentsEnabled === true);

const valid = validateSettings({ ...DEFAULT_SETTINGS, apiMode: 'proxy', proxyUrl: 'http://localhost:3847' });
assert('agent defaults validate', valid.valid === true);
const invalidQuirk = validateSettings({ ...DEFAULT_SETTINGS, apiMode: 'proxy', proxyUrl: 'http://localhost:3847', quirkLevel: 'wild' });
assert('invalid quirk rejected', invalidQuirk.valid === false && invalidQuirk.issues[0].field === 'quirkLevel');
const invalidStyle = validateSettings({ ...DEFAULT_SETTINGS, apiMode: 'proxy', proxyUrl: 'http://localhost:3847', responseStyle: 'loud' });
assert('invalid style rejected', invalidStyle.valid === false && invalidStyle.issues[0].field === 'responseStyle');
const invalidTheme = validateSettings({ ...DEFAULT_SETTINGS, apiMode: 'proxy', proxyUrl: 'http://localhost:3847', themeMode: 'blue' });
assert('invalid theme rejected', invalidTheme.valid === false && invalidTheme.issues[0].field === 'themeMode');
const invalidMotion = validateSettings({ ...DEFAULT_SETTINGS, apiMode: 'proxy', proxyUrl: 'http://localhost:3847', motionIntensity: 'wild' });
assert('invalid motion rejected', invalidMotion.valid === false && invalidMotion.issues[0].field === 'motionIntensity');

if (failed > 0) {
  console.error(`\nAgent settings tests failed: ${failed}`);
  process.exit(1);
}
console.log('\nAgent settings tests passed.');
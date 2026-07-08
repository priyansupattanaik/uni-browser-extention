import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
let failed = 0;

function assert(label, condition) {
  if (!condition) {
    console.error(`FAIL: ${label}`);
    failed += 1;
  } else {
    console.log(`ok: ${label}`);
  }
}

function pngSize(rel) {
  const file = path.join(root, rel);
  const buffer = fs.readFileSync(file);
  assert(`${rel} is png`, buffer.slice(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
const expected = {
  "16": "icons/icon-16.png",
  "32": "icons/icon-32.png",
  "48": "icons/icon-48.png",
  "128": "icons/icon-128.png"
};

for (const [size, rel] of Object.entries(expected)) {
  assert(`manifest action icon ${size}`, manifest.action.default_icon[size] === rel);
  assert(`manifest extension icon ${size}`, manifest.icons[size] === rel);
  assert(`${rel} exists`, fs.existsSync(path.join(root, rel)));
  const dimensions = pngSize(rel);
  assert(`${rel} dimensions`, dimensions.width === Number(size) && dimensions.height === Number(size));
}

const logo = pngSize("icons/logo-uni.png");
assert("official logo copied", logo.width === 500 && logo.height === 500);
assert("options page references logo", fs.readFileSync(path.join(root, "src/options/options.html"), "utf8").includes("../../icons/logo-uni.png"));
const overlay = fs.readFileSync(path.join(root, "src/content/overlay.js"), "utf8");
assert("overlay bubble references logo", overlay.includes("uni-bubble-mark") && overlay.includes("icons/logo-uni.png"));
assert("overlay toolbar references logo", overlay.includes("uni-toolbar-logo"));

if (failed > 0) {
  console.error(`\n${failed} logo asset test(s) failed.`);
  process.exit(1);
}

console.log("\nLogo asset tests passed.");

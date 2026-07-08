import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const required = {
  "icons/logo-uni.png": 500,
  "icons/icon-16.png": 16,
  "icons/icon-32.png": 32,
  "icons/icon-48.png": 48,
  "icons/icon-128.png": 128
};

function pngSize(file) {
  const buffer = fs.readFileSync(file);
  if (!buffer.slice(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    throw new Error(`${file} is not a PNG`);
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

for (const [rel, size] of Object.entries(required)) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) throw new Error(`Missing ${rel}`);
  const dimensions = pngSize(file);
  if (dimensions.width !== size || dimensions.height !== size) {
    throw new Error(`${rel} must be ${size}x${size}, got ${dimensions.width}x${dimensions.height}`);
  }
  console.log(`ok: ${rel}`);
}

console.log("Official Uni logo icons are present.");

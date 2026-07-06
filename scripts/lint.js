import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "mcps" || entry.name === "terminals") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.name.endsWith(".js")) files.push(full);
  }
  return files;
}

function toParseableScript(source) {
  return source
    .replace(/^import[\s\S]*?from\s+["'][^"']+["'];\s*/gm, "")
    .replace(/^import\s+["'][^"']+["'];\s*/gm, "")
    .replace(/^export\s+async\s+function\s+/gm, "async function ")
    .replace(/^export\s+function\s+/gm, "function ")
    .replace(/^export\s+const\s+/gm, "const ")
    .replace(/^export\s+let\s+/gm, "let ")
    .replace(/^export\s+class\s+/gm, "class ")
    .replace(/^export\s+\{[^}]+\};?\s*/gm, "")
    .replace(/import\.meta\.url/g, `"file:///lint-placeholder.js"`);
}

const files = walk(root);
let failed = 0;

for (const file of files) {
  try {
    const source = fs.readFileSync(file, "utf8");
    new vm.Script(`(async () => {
${toParseableScript(source)}
});`, { filename: path.relative(root, file) });
    console.log(`ok: ${path.relative(root, file)}`);
  } catch (err) {
    console.error(`FAIL syntax: ${path.relative(root, file)}`);
    console.error(`  ${err.message}`);
    failed += 1;
  }
}

if (failed > 0) {
  console.error(`\nLint failed: ${failed} file(s).`);
  process.exit(1);
}

console.log(`\nLint passed (${files.length} JS files).`);

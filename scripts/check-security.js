import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const scanRoots = ["src", "scripts", "proxy", "fixtures"];
const skipFiles = new Set(["check-security.js", "verify.js"]);

const forbidden = [
  { pattern: /\beval\s*\(/, label: "eval()" },
  { pattern: /gsk_[a-zA-Z0-9]{10,}/, label: "hardcoded Groq key" },
  { pattern: /GROQ_API_KEY\s*=\s*["'][^"']+["']/, label: "hardcoded GROQ_API_KEY" }
];

let failed = 0;

for (const relRoot of scanRoots) {
  const abs = path.join(root, relRoot);
  if (!fs.existsSync(abs)) continue;
  walk(abs).forEach((file) => {
    if (!file.endsWith(".js") && !file.endsWith(".json") && !file.endsWith(".html")) return;
    const base = path.basename(file);
    if (skipFiles.has(base)) return;

    const content = fs.readFileSync(file, "utf8");
    for (const rule of forbidden) {
      if (rule.pattern.test(content)) {
        console.error(`FAIL ${rule.label} in ${path.relative(root, file)}`);
        failed += 1;
      }
    }
  });
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

if (failed > 0) {
  console.error(`\nSecurity check failed (${failed} issue(s)).`);
  process.exit(1);
}

console.log("Security check passed.");
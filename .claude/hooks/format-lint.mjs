// PostToolUse hook: Prettier + ESLint --fix sobre archivo creado/editado por Claude.
import { spawnSync } from "node:child_process";
import path from "node:path";
import fs from "node:fs";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();

let input = "";
for await (const chunk of process.stdin) input += chunk;

let file;
try {
  file = JSON.parse(input)?.tool_input?.file_path;
} catch {
  process.exit(0);
}
if (!file || !fs.existsSync(file)) process.exit(0);

const abs = path.resolve(file);
const rel = path.relative(root, abs);
if (rel.startsWith("..") || path.isAbsolute(rel)) process.exit(0);
if (/(^|[\/])(node_modules|\.next|\.git)([\/]|$)/.test(rel)) process.exit(0);

const run = (args) =>
  spawnSync("npx", ["--no-install", ...args], {
    cwd: root,
    encoding: "utf8",
    shell: process.platform === "win32",
  });

const q = JSON.stringify(abs);
run(["prettier", "--write", "--ignore-unknown", "--log-level", "warn", q]);

if (/\.(m|c)?(j|t)sx?$/.test(abs)) {
  const r = run(["eslint", "--fix", "--no-warn-ignored", q]);
  if (r.status !== 0) {
    process.stderr.write(`ESLint errores en ${rel}:\n${r.stdout}${r.stderr}`);
    process.exit(2);
  }
}
process.exit(0);

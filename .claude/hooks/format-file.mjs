#!/usr/bin/env node
// PostToolUse hook for Edit/Write/MultiEdit: formats the edited file with the
// formatter the project already has. Never blocks and never fails the tool call.
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

let data = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", d => (data += d));
process.stdin.on("end", () => {
  try {
    const input = JSON.parse(data || "{}");
    const file = String(input?.tool_input?.file_path ?? "");
    const root = process.env.CLAUDE_PROJECT_DIR || input?.cwd || process.cwd();
    if (file && existsSync(file)) format(file, root);
  } catch { /* formatting is best effort */ }
  process.exit(0);
});

function format(file, root) {
  const ext = path.extname(file).toLowerCase();
  const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, stdio: "ignore", timeout: 20000 });

  const prettierExts = [".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".css", ".scss", ".json", ".md", ".html", ".vue", ".svelte", ".yml", ".yaml"];
  const prettierBin = path.join(root, "node_modules", ".bin", "prettier");
  if (prettierExts.includes(ext) && existsSync(prettierBin)) {
    run(prettierBin, ["--write", "--ignore-unknown", file]);
    return;
  }

  if (ext === ".py") {
    const pyproject = path.join(root, "pyproject.toml");
    const cfg = existsSync(pyproject) ? readFileSync(pyproject, "utf8") : "";
    if (/\[tool\.ruff/.test(cfg) || existsSync(path.join(root, "ruff.toml"))) {
      run("ruff", ["format", file]);
    } else if (/\[tool\.black\]/.test(cfg)) {
      run("black", ["-q", file]);
    }
  }
}

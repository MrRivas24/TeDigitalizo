#!/usr/bin/env node
// PreToolUse hook for Edit/Write/MultiEdit/NotebookEdit: blocks writing to
// secret files. .env.example / .env.sample / .env.template are allowed.
import path from "node:path";

let data = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", d => (data += d));
process.stdin.on("end", () => {
  const input = JSON.parse(data || "{}");
  const file = String(input?.tool_input?.file_path ?? input?.tool_input?.notebook_path ?? "");
  const name = path.basename(file).toLowerCase();

  const allowed = /^\.env\.(example|sample|template)$/.test(name);
  const isEnv = /^\.env(\..+)?$/.test(name);
  const isKey = /\.(pem|key|p12|pfx)$/.test(name) || /^id_(rsa|ed25519|ecdsa)$/.test(name);

  if (!allowed && (isEnv || isKey)) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `Blocked writing to a secrets file (${name}). Put variable names in .env.example; the user sets real values.`,
      },
    }));
  }
  process.exit(0);
});

// Run with: node --test .claude/hooks/tests/hooks.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const hooksDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoDir = mkdtempSync(path.join(tmpdir(), "hooks-repo-"));
spawnSync("git", ["init", "-q", "-b", "main", repoDir]);
const notRepo = mkdtempSync(path.join(tmpdir(), "hooks-norepo-"));

function decide(hook, input) {
  const r = spawnSync("node", [path.join(hooksDir, hook)], { input: JSON.stringify(input), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout.trim();
  return out ? JSON.parse(out).hookSpecificOutput.permissionDecision : "allow";
}
const bash = (command, cwd = repoDir) => decide("guard-bash.mjs", { tool_name: "Bash", cwd, tool_input: { command } });
const write = file_path => decide("protect-secrets.mjs", { tool_name: "Write", tool_input: { file_path, content: "x" } });

const cases = {
  deny: ["rm -rf /", "sudo rm -rf ~", "cd x && rm -fr *", "rm --recursive --force .",
         "git push --force origin main", "git push -f", "git push origin +main",
         "git reset --hard HEAD~1", "cat .env", "cat ./config/.env.production", "head -5 server.key"],
  ask: ["vercel --prod", "npx netlify deploy --dir=dist --prod", "railway up",
        'psql -c "DROP TABLE users;"', 'psql -c "DELETE FROM users;"', "npx prisma migrate reset"],
  allow: ["rm -rf node_modules dist", "rm -f build/out.js", "git push -u origin main",
          "git push --force-with-lease origin feature/login", "cat .env.example", "npm test", "vercel",
          'psql -c "DELETE FROM users WHERE id = 3;"'],
};
for (const [expected, commands] of Object.entries(cases)) {
  for (const cmd of commands) {
    test(`guard-bash ${expected}: ${cmd}`, () => assert.equal(bash(cmd), expected));
  }
}
test("guard-bash allows reset --hard outside a git repo", () => assert.equal(bash("git reset --hard", notRepo), "allow"));

for (const f of ["/p/.env", "/p/.env.local", "/p/certs/server.pem", "/home/u/.ssh/id_rsa"]) {
  test(`protect-secrets deny: ${f}`, () => assert.equal(write(f), "deny"));
}
for (const f of ["/p/.env.example", "/p/src/env.ts", "/p/src/index.ts"]) {
  test(`protect-secrets allow: ${f}`, () => assert.equal(write(f), "allow"));
}

test("format-file never fails on bad input", () => {
  const r = spawnSync("node", [path.join(hooksDir, "format-file.mjs")], { input: "not json", encoding: "utf8" });
  assert.equal(r.status, 0);
});

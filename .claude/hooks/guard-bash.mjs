#!/usr/bin/env node
// PreToolUse hook for Bash: blocks dangerous commands and asks before
// production deploys and destructive SQL. Fails open only on malformed input.
import { execSync } from "node:child_process";

const input = JSON.parse(await readStdin() || "{}");
const command = String(input?.tool_input?.command ?? "");
const cwd = input?.cwd || process.cwd();

const decision = evaluate(command, cwd);
if (decision) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: decision.type,
      permissionDecisionReason: decision.reason,
    },
  }));
}
process.exit(0);

function evaluate(cmd, dir) {
  const c = cmd.replace(/\s+/g, " ");

  // 1. Mass deletion
  for (const m of c.matchAll(/(?:^|[;&|]\s*|\bsudo\s+)rm\s+([^;&|]*)/g)) {
    const args = m[1].trim().split(" ");
    const short = args.filter(a => /^-[^-]/.test(a)).join("");
    const long = args.filter(a => a.startsWith("--"));
    const recursive = /[rR]/.test(short) || long.includes("--recursive");
    const force = /f/.test(short) || long.includes("--force");
    const targets = args.filter(a => !a.startsWith("-"));
    const dangerous = ["/", "/*", "~", "~/", "~/*", "$HOME", "$HOME/", "${HOME}", "*", ".", "./", "./*", "..", "../", "/home", "/usr", "/etc", "/var"];
    if (recursive && force && targets.some(t => dangerous.includes(t.replace(/["']/g, "")))) {
      return deny(`Blocked mass deletion: "rm ${m[1].trim()}". Delete specific paths instead.`);
    }
  }

  // 2. Reading secret files through the shell
  if (/\b(cat|less|more|head|tail|bat|strings|xxd|od|grep|awk|sed|cp|scp|curl)\b[^;&|]*(^|[\s/"'])\.env(\.(local|production|prod|development|dev|staging|test)(\.local)?)?(?=$|[\s"';&|])/.test(c)
      || /\b(cat|less|more|head|tail|cp|scp|curl)\b[^;&|]*\.(pem|key)(?=$|[\s"';&|])/.test(c)) {
    return deny("Blocked access to a secrets file (.env / key). Use .env.example for variable names.");
  }

  // 3. Git safety on main/master
  if (/\bgit\b.*\bpush\b/.test(c) && /(\s--force(-with-lease)?\b|\s-f\b|\s\+\S+)/.test(c)) {
    const explicitMain = /\s\+?(main|master)\b|:(main|master)\b/.test(c);
    const onMain = ["main", "master"].includes(currentBranch(dir));
    const hasRefspec = /\bpush\b(\s+-\S+)*\s+\S+\s+\S+/.test(c);
    if (explicitMain || (onMain && !hasRefspec)) {
      return deny("Blocked force-push to main/master. Published history on main is never rewritten.");
    }
  }
  if (/\bgit\b.*\breset\b.*--hard\b/.test(c) && ["main", "master"].includes(currentBranch(dir))) {
    return deny("Blocked 'git reset --hard' on main/master. Ask the user first.");
  }

  // 4. Production deploys -> ask
  const deploys = [
    /\bvercel\b[^;&|]*(--prod\b|\bdeploy\b[^;&|]*--prod\b)/,
    /\bnetlify\b[^;&|]*\bdeploy\b[^;&|]*--prod\b/,
    /\brailway\s+up\b/,
    /\b(fly|flyctl)\s+deploy\b/,
    /\bfirebase\s+deploy\b/,
    /\bwrangler\s+(deploy|publish)\b/,
    /\bgit\s+push\s+heroku\b/,
    /\bsupabase\s+db\s+push\b/,
    /\bterraform\s+(apply|destroy)\b/,
    /\bkubectl\s+(apply|delete)\b/,
  ];
  if (deploys.some(r => r.test(c))) {
    return ask("Production deploy or infrastructure change: requires the user's explicit approval every time.");
  }

  // 5. Destructive database operations -> ask
  if (/\b(DROP\s+(TABLE|DATABASE|SCHEMA|INDEX|VIEW)|TRUNCATE)\b/i.test(c)
      || /\bDELETE\s+FROM\s+[\w."`]+\s*(;|"|'|$)/i.test(c)
      || /\b(prisma\s+migrate\s+reset|supabase\s+db\s+reset|rails\s+db:(drop|reset)|dropdb)\b/i.test(c)) {
    return ask("Destructive database operation (DROP/TRUNCATE/DELETE without WHERE/reset): requires the user's explicit approval.");
  }
  return null;
}

function currentBranch(dir) {
  try {
    return execSync("git symbolic-ref --short -q HEAD", { cwd: dir, stdio: ["ignore", "pipe", "ignore"], timeout: 3000 }).toString().trim();
  } catch { return ""; }
}
function deny(reason) { return { type: "deny", reason }; }
function ask(reason) { return { type: "ask", reason }; }
function readStdin() {
  return new Promise(resolve => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", d => (data += d));
    process.stdin.on("end", () => resolve(data));
  });
}

---
name: feature-close
description: Close a feature. Use when a feature's implementation is finished, before presenting it to the user. Runs all checks, the mandatory reviews, takes screenshots and writes the summary in Spanish.
---
# Feature close

A feature is not done until every step passes. Never report a check as passed unless you ran it.

## Steps
1. **Checks** (run them, keep the real output):
   - Full test suite.
   - Coverage: >= 80% on business logic.
   - Linter: zero errors, zero warnings.
   - Type check: zero errors.
2. **Reviews**: launch `code-reviewer` and `security-reviewer` (they can run in parallel; both are read-only).
3. **Fix** blocking/critical/high findings. If a fix would change something already approved, do not apply it: add it to "Decisiones pendientes" so the user decides.
4. **Re-run** the checks after fixes.
5. **Verify in the running app**: start it, exercise the feature like a user, and take a screenshot of each new feature.
6. **Definition of Done** from CLAUDE.md: go through every item. Anything not met is listed, not hidden.
7. **Clean up**: no debug code, no unintended changes (`git diff`, `git status`).
8. **Commit and push**, and notify the user of each commit.
9. **Update** Notion tasks (or `docs/` if Notion is unavailable) and documentation if relevant.
10. **Summary in Spanish**, exactly this format:
    - **Qué hice:** 2-3 sentences.
    - **Cómo probarlo:** concrete steps.
    - **Evidencias:** tests passed/total, coverage %, linter and types result, screenshot.
    - **Cómo funciona:** short explanation of the idea and why, no line-by-line walkthrough.
    - **Commits realizados:** hash and message.
    - **Decisiones pendientes:** what needs approval.
    - **Siguiente paso:** proposed next feature.
11. If the user is away, send a push notification when done or blocked.
12. Wait for the user to test it before starting the next feature.

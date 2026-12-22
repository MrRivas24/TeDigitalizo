---
name: bug-fix
description: Fix a bug. Use when the user reports a bug, a test fails unexpectedly, or a defect is found in delivered code.
---
# Bug fix protocol

1. **Understand**: reproduce the bug and identify the root cause, not only the symptom.
2. **Failing test first**: write a test that reproduces the bug. Run it and confirm it fails for the right reason.
3. **Fix** the code with the smallest correct change.
4. **Verify**: the new test passes and the full suite, linter and type check pass.
5. **Scope**: if the fix changes approved behaviour or architecture, stop and ask the user first.
6. **Lesson**: if the bug teaches something reusable, create `knowledge/lessons-learned/YYYY-MM-DD-short-title.md` in English with: what happened, root cause, fix, how to avoid it next time.
7. **Commit and push** (`fix: ...`) and notify the user.
8. Report in Spanish: cause, fix, test added and real results.

Blocked after 2 distinct approaches: stop and report what you tried.

---
name: project-definition
description: Start a new project. Use when the user brings a new idea or asks to start, plan or define a project, before any code is written. Produces the definition document, the MVP, stack and architecture alternatives, estimated tasks and ADRs.
---
# Project definition

No code is written until the user approves the definition document.

## Steps
1. **Interview** the user (in Spanish) about the idea: problem, target users, must-have features, constraints (budget, deadline, data sensitivity, legal requirements such as GDPR). Ask, never assume. One short round of questions at a time.
2. **Draft the definition document** with these sections:
   - Goal (one paragraph).
   - Features.
   - Out of scope.
   - MVP: the smallest version that already delivers real value. Explain it in plain words.
   - Risks and open questions.
   - Compliance and data notes.
3. **Stack and architecture**: present 2-3 alternatives. For each: pros, cons, monthly cost estimate, learning curve for the user. Defaults to respect: modular monolith, Clean Architecture, managed services, popular mature libraries. Propose the scalability level. The user chooses.
4. **Record** every choice with the `adr` skill.
5. **Plan**: split the MVP into features delivered one at a time. For each task: effort (S/M/L) and complexity (low/medium/high), with one line of justification.
6. **Save to Notion**: definition document, roadmap and tasks. If Notion is unavailable, save to `docs/definition.md` and `docs/roadmap.md` in the repo, tell the user, and move them to Notion when it is back.
7. **Fill in** the "Project-specific" section of CLAUDE.md (stack, commands, environments, Notion links).
8. Ask the user to approve the plan before starting the first feature.

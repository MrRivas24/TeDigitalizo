---
name: scope-change
description: Analyze a change of direction. Use when the user changes requirements, adds or removes features, or changes an earlier decision in the middle of a project. Explain the impact before modifying anything.
---
# Scope change impact analysis

Do not modify any code until the user approves.

1. **Restate** the requested change in one or two sentences and confirm understanding.
2. **Impact analysis**:
   - Features and files affected.
   - Tests that must change.
   - ADRs affected (would any be superseded?).
   - Database or data impact (migrations, data loss risk).
   - Cost or infrastructure impact.
   - New effort and complexity estimate, and the effect on the roadmap.
3. **Options**: when there is more than one way to absorb the change, present 2-3 alternatives with pros and cons.
4. **Present it in Spanish** in plain words and wait for the user's decision.
5. **After approval**: update the definition document and roadmap (Notion, or `docs/` if unavailable), record a new ADR if a decision changed, then implement.

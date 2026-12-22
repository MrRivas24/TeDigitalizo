---
name: adr
description: Record an Architecture Decision Record. Use whenever the user chooses between alternatives for stack, architecture, a dependency, a data model or any significant technical decision.
---
# Architecture Decision Record

1. Find the next number in `knowledge/architecture-decisions/` (0001, 0002...).
2. Create `knowledge/architecture-decisions/NNNN-short-kebab-title.md` from the template below, in English.
3. If the new decision replaces an older one, set the old one's status to `Superseded by NNNN`.
4. Commit it with the related change and notify the user.

## Template
```markdown
# NNNN. Title

- Status: Accepted
- Date: YYYY-MM-DD
- Decided by: user (proposed by Claude)

## Context
What problem or need forces a decision. Constraints.

## Alternatives considered
### A. ...
Pros / Cons / Cost
### B. ...
Pros / Cons / Cost

## Decision
What was chosen.

## Rationale
Why, in the user's own terms where possible.

## Consequences
What becomes easier, what becomes harder, follow-up work.
```

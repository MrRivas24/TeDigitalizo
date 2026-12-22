---
paths:
  - "src/**"
  - "app/**"
  - "lib/**"
  - "server/**"
  - "packages/**"
  - "components/**"
  - "pages/**"
---
# Code standards

- Strict typing. In TypeScript: `strict: true`, no `any` (use `unknown` and narrow).
  In other languages: the strictest reasonable type-checking mode.
- Clean Architecture layers: domain and application code (business logic) never
  import the framework, the database driver or UI code. Infrastructure depends on
  the domain, never the reverse.
- Respect module boundaries: import a module through its public interface only.
- Small functions with one responsibility. Clear, descriptive names in English.
- Handle errors explicitly. Never swallow an error silently; never use empty catch blocks.
- No commented-out code, no debug output (`console.log`, `print`...) left behind.
- Comments in English, only to explain why when it is not obvious.
- Zero lint errors and zero warnings. Run the formatter.

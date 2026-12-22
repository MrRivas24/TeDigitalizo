# Git rules

- Commit messages follow Conventional Commits, in English:
  `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `ci:`, `perf:`, `build:`.
  Optional scope: `feat(auth): add password reset`.
- Small commits with a single purpose. Never mix unrelated changes.
- Trunk-based development: short-lived branches merged quickly into `main`.
- Never force-push to `main`. Never rewrite published history on `main`.
- Never commit `.env` files, secrets, credentials, keys or personal data.
  Check `git status` and `git diff --staged` before every commit.
- Run tests, linter and type check before pushing.
- ALWAYS notify the user of every commit and push (hash and message).

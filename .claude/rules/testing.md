---
paths:
  - "**/*.test.*"
  - "**/*.spec.*"
  - "**/test/**"
  - "**/tests/**"
  - "**/__tests__/**"
  - "**/e2e/**"
  - "**/test_*.py"
  - "**/*_test.*"
---
# Testing rules

- Arrange-Act-Assert structure. One behaviour per test, with a descriptive name.
- Tests are deterministic and independent: no shared mutable state, no order
  dependence, no real time or randomness without control.
- Test behaviour through public interfaces, not implementation details.
- Cover error paths and edge cases, not only the happy path.
- Mock only at the system's edges (external APIs, clock, email, payments).
  Never mock the code under test.
- E2E tests only for critical flows (sign-up, login, payment).
- Coverage >= 80% on business logic. Report the real number.
- Never skip, delete or weaken a test to make the suite pass.

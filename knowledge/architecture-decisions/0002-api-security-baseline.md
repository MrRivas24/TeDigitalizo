# 0002. API security baseline: docs, environment and headers

- Status: Accepted
- Date: 2026-12-22
- Decided by: user (proposed by Claude, from the phase 0 security review)

## Context
The phase 0 security review found three gaps before the first deployment:
Swagger was served in every environment, `NODE_ENV` silently defaulted to
`development`, and no security headers were sent.

## Alternatives considered
### Swagger
A. Public in every environment: convenient, but exposes the full API map,
including future admin routes. B. Only in `development` and `test`. C. Behind
authentication: more work, not needed yet.

### NODE_ENV
A. Keep the `development` default: a forgotten variable makes production run
with relaxed settings. B. Required, no default.

### Security headers
A. Set headers by hand: easy to get wrong or incomplete. B. `helmet`, the
standard, widely used Express middleware.

## Decision
- Swagger only when `NODE_ENV` is `development` or `test` (an allowlist, so an
  unexpected value never exposes the docs).
- `NODE_ENV` is required; the API refuses to start without it.
- `helmet()` with its default policies, plus `x-powered-by` disabled.

## Rationale
Secure defaults that fail closed: a configuration mistake hides the docs and
stops the app instead of quietly weakening it.

## Consequences
- The API docs of a deployed environment are read by running the API locally.
- Every environment (local `.env`, CI, hosting) must define `NODE_ENV`.
- Swagger UI works under helmet's default Content-Security-Policy (verified in
  a browser). Revisit the CSP when the frontend is served (phase 2).
- Pending for phase 1: `trust proxy` behind Render's proxy before adding rate
  limiting, IP-based audit or secure cookies.

# 0003. Authentication: JWT access tokens with rotating refresh tokens

- Status: Accepted
- Date: 2026-12-23
- Decided by: user (options A1 and B1 of the phase 1 plan)

## Context
Phase 1 needs accounts with three roles (client, technician, admin). The API
is consumed today through Swagger and later by a web frontend (phase 2),
possibly on another domain.

## Alternatives considered
- A1. Short-lived JWT access token + opaque refresh token stored server-side.
  Standard for APIs, easy to try in Swagger, works for web and mobile.
  More logic (rotation, revocation).
- A2. Server-side sessions with a cookie. Simple for a same-site web app;
  awkward in Swagger and across domains.

Account creation:
- B1. Public sign-up always creates a `client`; staff accounts are created by
  an admin; the first admin comes from a seed command.
- B2. No public sign-up; every account is created by an admin.

## Decision
A1 and B1.

- Access token: JWT, HS256 only (other algorithms, including `none`, are
  rejected), 15 minutes, claims `sub` and `role` only (no personal data),
  fixed `iss` and `aud` checked on verification (so tokens signed for any
  other purpose are refused), signed with `JWT_SECRET` (at least 32
  characters).
- Refresh token: 256 random bits. Only its SHA-256 hash is stored. Every
  refresh rotates it, in one transaction (the old token is never revoked
  without its successor being stored). Tokens from one login form a family:
  presenting an already-rotated token revokes the whole family (theft
  detection). Logout revokes the family. Disabling a user stops refreshes.
- Session lifetime: 7 days from login, absolute. Rotation does not extend it,
  so every login ends after a week at most.
- Passwords: argon2id with OWASP's minimum parameters (19 MiB, 2 passes,
  1 thread), lighter than the library defaults so a small instance cannot be
  exhausted by concurrent logins; 12 to 128 characters (the upper bound caps
  hashing cost). Unknown emails still run a hash check so timing does not
  reveal which emails exist; login errors are identical for both cases.
- A valid access token whose account was deleted or disabled gets 401 on
  `GET /auth/me`, telling the client to sign in again.
- Every route is private by default; `@Public()` opts out.
- Rate limiting with `@nestjs/throttler`: 100 requests/min per IP and route,
  5/min on register and login. `trust proxy` is set to exactly one hop in
  production (Render) so the limit uses the real client IP.

## Consequences
- A stolen access token stays valid up to 15 minutes; role changes and
  account deactivation take effect on the next refresh.
- Registration answers 409 for a taken email, which reveals that the account
  exists. Accepted for this lab, mitigated by the 5/min limit. Revisit with
  email verification (phase 4, automations).
- Rate-limit counters live in memory: they reset on restart and are per
  instance. Enough for one Render instance; move to a shared store (Redis)
  before running several instances.
- `JWT_SECRET` must be set on Render; rotating it signs everyone out of their
  access tokens (refresh tokens keep working).
- Expired and revoked refresh tokens accumulate; add a cleanup job in phase 4.
- Logout needs a valid access token: after 15 minutes a client refreshes
  first, then logs out.
- Two tabs refreshing at the same moment sign the user out (the second one
  looks like token reuse). Clients must serialize refresh calls.

## Known limitations (accepted, revisit later)
- A replayed old token revokes the family, but a rotation committing at that
  same instant could leave its new token alive. Closing it needs a family
  table (schema change). Low risk: requires a stolen token and exact timing.
- Email uniqueness relies on the app lowercasing emails; the database index
  is case-sensitive. A case-insensitive index (`citext` or `lower(email)`)
  needs a schema change.
- Admin-only actions (phase 1.2) must re-check the role in the database, not
  only trust the 15-minute token.

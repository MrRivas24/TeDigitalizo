# 0001. Backend stack: TypeScript, NestJS and PostgreSQL

- Status: Accepted
- Date: 2026-12-22
- Decided by: user (proposed by Claude)

## Context
TeDigitalizo is a learning lab that starts with a robust backend: users and
roles, plans, quote requests and a support ticket system with permissions and
an audit trail. Later phases add a React frontend, automations, payments and AI.
Constraints from the methodology: strict typing, popular mature libraries,
modular monolith with Clean Architecture, managed hosting, minimal cost.

## Alternatives considered
### A. TypeScript + NestJS + PostgreSQL (Prisma)
Pros: one language across backend and frontend; modules and dependency
injection map directly to the modular monolith; guards make role checks clean;
built-in Swagger. Cons: decorators and dependency injection are new concepts.
Cost: 0 EUR on free tiers (Neon + Render), about 5 EUR/month to avoid sleeping.

### B. Python + FastAPI + PostgreSQL (SQLAlchemy)
Pros: low learning curve, best AI ecosystem. Cons: two languages in the
project; less structure out of the box. Cost: same as A.

### C. Java + Spring Boot + PostgreSQL (JPA)
Pros: enterprise standard, very complete security. Cons: steep learning curve,
heavy configuration, memory use tight on free tiers.

Rejected early: Supabase/Firebase (backend as a service) hide the backend work
the lab exists to teach.

## Decision
A. TypeScript + NestJS 12 + PostgreSQL 17 with Prisma 7 (PostgreSQL driver
adapter). Tooling follows the NestJS 12 defaults: Vitest for tests and Oxlint
for linting (approved by the user instead of Jest and ESLint).

## Rationale
One language end to end, a framework whose structure matches the agreed
architecture, and first-class support for the role-based permissions the MVP
depends on.

## Consequences
- Prisma 7 needs a driver adapter (`@prisma/adapter-pg` + `pg`) and a
  `prisma.config.ts`; the generated client lives in `src/generated/` (not
  committed, produced by `npm install`).
- Prisma 8 is in release candidate; upgrade once it is stable.
- `npm audit` reports high-severity advisories in the Prisma CLI's own
  dependencies (`effect`, `mysql2`). `@prisma/client` declares the CLI as a
  peer dependency, so these packages are installed in production too, but the
  running API never loads them (it uses the PostgreSQL adapter, not mysql2,
  and passes no user input to `effect`). The suggested fix downgrades to
  Prisma 6, which is not acceptable. Review on every Prisma release.
- Branch coverage is enforced on business logic (`domain/`, `application/`)
  rather than globally, because decorator metadata adds unreachable branches.

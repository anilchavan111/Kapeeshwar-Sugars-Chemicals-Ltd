# Project Architecture — Kapeeshwar Sugars & Chemicals Ltd. ERP

## 1. Modular Monolith Design

The backend is structured as a strict **Modular Monolith** under `backend/src/`:
- `config/`: Environment validation (`env.ts`) and canonical 30-module registry (`modules.ts`).
- `core/`: Shared infrastructure — Prisma client (`prisma.ts`), centralized error hierarchy (`errors.ts`), immutable audit logger (`audit.service.ts`), and JWT/RBAC/Factory-context middleware (`auth.middleware.ts`).
- `modules/`: Independent business domains (`auth`, `organization`, `workflows`, `admin`, `notifications`, `search`, `farmers`, `dashboard`). Each module owns its Zod validation schemas, service layer (business rules), and thin Fastify route handlers.

## 2. Database Portability (SQLite Dev → PostgreSQL Prod)

- Both `backend/prisma/schema.prisma` (SQLite) and `backend/prisma/schema.postgresql.prisma` (PostgreSQL) share identical models, UUID primary keys, foreign keys, unique constraints, and indexes.
- Business services interact strictly through `@prisma/client` without SQLite-specific raw queries, ensuring zero code changes when switching `DATABASE_PROVIDER=postgresql`.

## 3. Multi-Factory & Crushing Season Isolation

- Every request carries `x-factory-id` and `x-season-id` headers validated against `UserRole` and `CrushingSeason` records.
- Unit capabilities (`isCooperative`, `hasCogen`, `hasDistillery`) dynamically control module visibility (e.g., Cooperative & Shareholder Management is only shown for cooperative units).

## 4. Security & Segregation of Duties

- Passwords hashed with `bcryptjs`; account lockout after configurable failed attempts.
- Short-lived JWT access tokens + rotating HTTP-only refresh token sessions stored hashed in `RefreshSession`.
- Technical `SYSTEM_ADMIN` role is separated from `isFinancialApprover` roles.
- The Central Approval Workflow Engine enforces `allowSelfApproval = false` to prevent users from approving their own submissions.

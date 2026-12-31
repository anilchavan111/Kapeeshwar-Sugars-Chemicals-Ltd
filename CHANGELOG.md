# Changelog

## [0.1.0] - Phase 1 Foundation & Initial Phase 2 Core
### Added
- Monorepo setup (`backend/` Fastify + Prisma + TypeScript, `frontend/` React 19 + Vite + Tailwind CSS v4).
- Dual Prisma schemas (`schema.prisma` for SQLite dev/test, `schema.postgresql.prisma` for PostgreSQL production) and `docker-compose.yml`.
- JWT authentication with refresh token rotation, failed-login account lockout, and RBAC permission middleware.
- Multi-factory (`UNIT-01` Private, `UNIT-02` Cooperative) and crushing season (`2025-26`, `2024-25`) isolation.
- Central Approval Workflow Engine with segregation-of-duties (blocks self-approval), notifications, and immutable audit logging.
- Desktop-first Enterprise UI Shell with English & Marathi i18n, Global Search, Executive Dashboard, Farmer Registration & Directory, Approval Centre, and System Administration.
- Automated Vitest integration test suite covering health, auth, RBAC, workflow segregation of duties, and factory isolation.

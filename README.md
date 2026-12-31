# Kapeeshwar Sugars & Chemicals Ltd. — Enterprise Sugar Factory ERP

**Integrated Sugar Factory ERP & Management System** (English & Marathi) supporting both **Private** and **Cooperative** sugar factory units, co-generation, distillery/ethanol, cane procurement, weighbridge, billing, accounting, and statutory compliance.

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Router, React Hook Form + Zod
- **Backend:** Node.js 22, Fastify 5 (Modular Monolith), TypeScript (Strict), Zod, JWT + Refresh Token Rotation, RBAC
- **ORM & Database:** Prisma ORM
  - **Local Development & Testing:** SQLite (`backend/prisma/schema.prisma` -> `backend/dev.db`)
  - **Production:** PostgreSQL 16 (`backend/prisma/schema.postgresql.prisma`) + Redis 7
- **Deployment:** Docker & Docker Compose (`docker-compose.yml`)

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Initialize database & seed development data:**
   ```bash
   cd backend
   npx prisma generate
   npx prisma db push
   npx tsx prisma/seed.ts
   ```
3. **Run backend & frontend:**
   ```bash
   # Terminal 1 (Backend on http://localhost:4000)
   cd backend && npx tsx watch src/server.ts

   # Terminal 2 (Frontend on http://localhost:5173)
   cd frontend && npx vite
   ```
4. **Development Seed Logins** (Password: `Password@123`):
   - `md` — Managing Director
   - `cane.mgr` — Cane Manager
   - `cfo` — Chief Financial Officer
   - `admin` — System Administrator (technical admin, no financial approval rights)
   - `wb.op` — Weighbridge Operator

## Project Documentation

- [Project Architecture](docs/PROJECT_ARCHITECTURE.md)
- [Database Schema](backend/prisma/schema.prisma) & [PostgreSQL Schema](backend/prisma/schema.postgresql.prisma)
- [Deployment & PostgreSQL Migration Guide](docs/DEPLOYMENT_GUIDE.md)
- [Implementation Roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Changelog](CHANGELOG.md)

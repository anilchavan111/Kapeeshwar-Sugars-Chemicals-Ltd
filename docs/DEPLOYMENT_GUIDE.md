# Deployment & PostgreSQL Migration Guide

## Environment Variables

See `.env.example` at the repository root. Key variables:
- `DATABASE_PROVIDER`: `sqlite` (dev) or `postgresql` (production)
- `DATABASE_URL`: SQLite file path or PostgreSQL connection string
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Strong random secrets (minimum 32 characters) in production
- `CORS_ORIGIN`: Allowed frontend origin(s)

## Production Deployment with Docker Compose (PostgreSQL + Redis)

1. Copy `.env.example` to `.env` and set strong `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`.
2. Build and start services:
   ```bash
   docker compose up -d --build
   ```
3. The backend container automatically runs:
   ```bash
   npx prisma migrate deploy --schema=prisma/schema.postgresql.prisma
   ```
   before starting the API server on port `4000`.
4. To seed initial company/role/admin data on a fresh PostgreSQL instance:
   ```bash
   docker compose exec backend npx tsx prisma/seed.ts
   ```

## Database Backups (PostgreSQL)

The `postgres` service mounts `./backups:/backups`. Schedule automated daily `pg_dump` backups:
```bash
docker compose exec postgres pg_dump -U kapeeshwar_erp -F c kapeeshwar_erp > backups/kscl_$(date +%F).dump
```

---

## Deploying from GitHub to Hostinger

### Step 1: Push Project to GitHub
```powershell
git init
git add .
git commit -m "Initial Kapeeshwar Sugars & Chemicals Ltd. ERP"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

### Step 2A: Hostinger VPS (Recommended — Docker + PostgreSQL + Redis)
1. Connect to your Hostinger VPS via SSH (`ssh root@<YOUR_VPS_IP>`).
2. Install Docker & Docker Compose if not already installed:
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
3. Clone your GitHub repository:
   ```bash
   git clone https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git kscl-erp
   cd kscl-erp
   ```
4. Create `.env` from `.env.example` and set strong `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CORS_ORIGIN=https://your-domain.com`.
5. Build and launch all services (PostgreSQL 16, Redis 7, Fastify API, Nginx React Frontend):
   ```bash
   docker compose up -d --build
   ```
6. Seed the initial Company, Factories, Roles, and Chairman/MD accounts:
   ```bash
   docker compose exec backend npx tsx prisma/seed.ts
   ```
7. Point your Hostinger domain A-record to your VPS IP and enable HTTPS (e.g. via Nginx + Certbot or Cloudflare).

### Step 2B: Updating from Git on Hostinger
Whenever you push new changes to GitHub:
```bash
cd kscl-erp
git pull origin main
docker compose up -d --build
```

import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { env } from './config/env.js';
import { globalErrorHandler } from './core/errors.js';
import { prisma } from './core/prisma.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { organizationRoutes } from './modules/organization/organization.routes.js';
import { workflowRoutes } from './modules/workflows/workflow.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { notificationRoutes } from './modules/notifications/notification.routes.js';
import { searchRoutes } from './modules/search/search.routes.js';
import { farmerRoutes } from './modules/farmers/farmer.routes.js';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes.js';
import { financeRoutes } from './modules/finance/finance.routes.js';
import { caneRoutes } from './modules/cane-operations/cane.routes.js';
import { manufacturingRoutes } from './modules/manufacturing/manufacturing.routes.js';
import { supplyChainRoutes } from './modules/supply-chain/supplyChain.routes.js';
import { enterpriseOpsRoutes } from './modules/enterprise-ops/enterpriseOps.routes.js';
import { integrationRoutes } from './modules/integrations/integrations.routes.js';
import { reportRoutes } from './modules/reports/reports.routes.js';

export async function buildApp() {
  const app = Fastify({
    logger: env.NODE_ENV === 'test' ? false : { level: 'info' },
  });

  app.setErrorHandler(globalErrorHandler);

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
  });

  app.get('/api/v1/health', async () => {
    await prisma.$queryRaw`SELECT 1`;
    return {
      success: true,
      service: 'Kapeeshwar Sugars & Chemicals Ltd. ERP API',
      databaseProvider: env.DATABASE_PROVIDER,
      timestamp: new Date().toISOString(),
    };
  });

  await app.register(authRoutes, { prefix: '/api/v1/auth' });
  await app.register(organizationRoutes, { prefix: '/api/v1/org' });
  await app.register(workflowRoutes, { prefix: '/api/v1/workflows' });
  await app.register(adminRoutes, { prefix: '/api/v1/admin' });
  await app.register(notificationRoutes, { prefix: '/api/v1/notifications' });
  await app.register(searchRoutes, { prefix: '/api/v1/search' });
  await app.register(farmerRoutes, { prefix: '/api/v1/farmers' });
  await app.register(dashboardRoutes, { prefix: '/api/v1/dashboard' });
  await app.register(financeRoutes, { prefix: '/api/v1/finance' });
  await app.register(caneRoutes, { prefix: '/api/v1/cane' });
  await app.register(manufacturingRoutes, { prefix: '/api/v1/manufacturing' });
  await app.register(supplyChainRoutes, { prefix: '/api/v1/supply-chain' });
  await app.register(enterpriseOpsRoutes, { prefix: '/api/v1/enterprise' });
  await app.register(integrationRoutes, { prefix: '/api/v1/integrations' });
  await app.register(reportRoutes, { prefix: '/api/v1/reports' });

  return app;
}

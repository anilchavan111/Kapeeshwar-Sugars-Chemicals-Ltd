import type { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../core/auth.middleware.js';
import { createFactorySchema, createSeasonSchema, organizationService } from './organization.service.js';

export async function organizationRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/context', async (request) => {
    const data = await organizationService.getContext(request.authUser!);
    return { success: true, data };
  });

  app.post('/factories', { preHandler: [requirePermission('admin:factories')] }, async (request, reply) => {
    const body = createFactorySchema.parse(request.body);
    const factory = await organizationService.createFactory(body, request.authUser!);
    return reply.status(201).send({ success: true, data: factory });
  });

  app.post('/seasons', { preHandler: [requirePermission('admin:seasons')] }, async (request, reply) => {
    const body = createSeasonSchema.parse(request.body);
    const season = await organizationService.createSeason(body, request.authUser!);
    return reply.status(201).send({ success: true, data: season });
  });
}

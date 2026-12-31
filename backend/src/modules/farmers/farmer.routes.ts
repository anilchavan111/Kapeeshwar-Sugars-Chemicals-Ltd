import type { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../core/auth.middleware.js';
import { createFarmerSchema } from './farmer.schema.js';
import { farmerService } from './farmer.service.js';

export async function farmerRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/', { preHandler: [requirePermission('farmer:view')] }, async (request) => {
    const query = request.query as { search?: string; status?: string };
    const farmers = await farmerService.list(request.authUser!, query);
    return { success: true, data: farmers };
  });

  app.post('/', { preHandler: [requirePermission('farmer:create')] }, async (request, reply) => {
    const body = createFarmerSchema.parse(request.body);
    const farmer = await farmerService.create(body, request.authUser!);
    return reply.status(201).send({ success: true, data: farmer });
  });

  app.patch('/:id', { preHandler: [requirePermission('farmer:edit')] }, async (request) => {
    const { id } = request.params as { id: string };
    const body = createFarmerSchema.partial().parse(request.body);
    const farmer = await farmerService.update(id, body, request.authUser!);
    return { success: true, data: farmer };
  });

  app.delete('/:id', { preHandler: [requirePermission('farmer:edit')] }, async (request) => {
    const { id } = request.params as { id: string };
    const result = await farmerService.remove(id, request.authUser!);
    return { success: true, data: result };
  });
}

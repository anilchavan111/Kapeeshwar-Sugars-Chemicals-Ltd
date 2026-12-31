import type { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../core/auth.middleware.js';
import { actOnApprovalSchema, workflowService } from './workflow.service.js';

export async function workflowRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/requests', { preHandler: [requirePermission('approval:view')] }, async (request) => {
    const query = request.query as { status?: string };
    const items = await workflowService.listRequests(request.authUser!, query.status);
    return { success: true, data: items };
  });

  app.post('/requests/:id/act', { preHandler: [requirePermission('approval:approve')] }, async (request) => {
    const { id } = request.params as { id: string };
    const body = actOnApprovalSchema.parse(request.body);
    const updated = await workflowService.actOnRequest(id, body, request.authUser!);
    return { success: true, data: updated };
  });
}

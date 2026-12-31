import type { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../core/auth.middleware.js';
import { adminService, createUserSchema } from './admin.service.js';

export async function adminRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/users', { preHandler: [requirePermission('admin:users')] }, async () => {
    const users = await adminService.listUsers();
    return { success: true, data: users };
  });

  app.post('/users', { preHandler: [requirePermission('admin:users')] }, async (request, reply) => {
    const body = createUserSchema.parse(request.body);
    const user = await adminService.createUser(body, request.authUser!);
    return reply.status(201).send({ success: true, data: user });
  });

  app.patch('/users/:id/toggle-active', { preHandler: [requirePermission('admin:users')] }, async (request) => {
    const { id } = request.params as { id: string };
    const updated = await adminService.toggleUserActive(id, request.authUser!);
    return { success: true, data: updated };
  });

  app.get('/roles', { preHandler: [requirePermission('admin:roles')] }, async () => {
    const roles = await adminService.listRoles();
    return { success: true, data: roles };
  });

  app.get('/audit-logs', { preHandler: [requirePermission('admin:audit')] }, async (request) => {
    const query = request.query as { moduleCode?: string; limit?: string };
    const logs = await adminService.listAuditLogs({
      factoryId: request.authUser!.factoryId,
      moduleCode: query.moduleCode,
      limit: query.limit ? Number(query.limit) : 100,
    });
    return { success: true, data: logs };
  });
}

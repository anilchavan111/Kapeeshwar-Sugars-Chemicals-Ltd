import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../../core/auth.middleware.js';
import { prisma } from '../../core/prisma.js';

export async function notificationRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/', async (request) => {
    const items = await prisma.notification.findMany({
      where: { userId: request.authUser!.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    const unreadCount = items.filter((i) => !i.isRead).length;
    return { success: true, data: { items, unreadCount } };
  });

  app.patch('/:id/read', async (request) => {
    const { id } = request.params as { id: string };
    await prisma.notification.updateMany({
      where: { id, userId: request.authUser!.id },
      data: { isRead: true },
    });
    return { success: true };
  });

  app.post('/read-all', async (request) => {
    await prisma.notification.updateMany({
      where: { userId: request.authUser!.id, isRead: false },
      data: { isRead: true },
    });
    return { success: true };
  });
}

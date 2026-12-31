import type { FastifyInstance } from 'fastify';
import { ERP_MODULES } from '../../config/modules.js';
import { requireAuth } from '../../core/auth.middleware.js';
import { prisma } from '../../core/prisma.js';

export async function searchRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/', async (request) => {
    const { q = '' } = request.query as { q?: string };
    const term = q.trim();
    if (term.length < 2) {
      return { success: true, data: { modules: [], farmers: [], approvals: [] } };
    }

    const user = request.authUser!;
    const lower = term.toLowerCase();

    const modules = ERP_MODULES.filter(
      (m) =>
        (m.name.toLowerCase().includes(lower) || m.nameMr.includes(term) || m.code.toLowerCase().includes(lower)) &&
        (!m.requiredPermission || user.permissions.includes(m.requiredPermission))
    ).slice(0, 8);

    const farmers = user.permissions.includes('farmer:view')
      ? await prisma.farmer.findMany({
          where: {
            ...(user.factoryId ? { factoryId: user.factoryId } : {}),
            OR: [
              { farmerCode: { contains: term } },
              { fullName: { contains: term } },
              { village: { contains: term } },
              { mobile: { contains: term } },
            ],
          },
          take: 6,
          select: { id: true, farmerCode: true, fullName: true, village: true, status: true },
        })
      : [];

    const approvals = user.permissions.includes('approval:view')
      ? await prisma.approvalRequest.findMany({
          where: {
            ...(user.factoryId ? { factoryId: user.factoryId } : {}),
            OR: [{ documentNumber: { contains: term } }, { title: { contains: term } }],
          },
          take: 6,
          select: { id: true, documentNumber: true, title: true, status: true },
        })
      : [];

    return { success: true, data: { modules, farmers, approvals } };
  });
}

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../core/auth.middleware.js';
import { createJournalSchema, financeService } from './finance.service.js';

export async function financeRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/accounts', async () => {
    const data = await financeService.listAccounts();
    return { success: true, data };
  });

  app.get('/journals', async (request) => {
    const data = await financeService.listJournalEntries(request.authUser!.factoryId!);
    return { success: true, data };
  });

  app.post('/journals', async (request, reply) => {
    const body = createJournalSchema.parse(request.body);
    const entry = await financeService.postJournalEntry(body, request.authUser!);
    return reply.status(201).send({ success: true, data: entry });
  });

  app.post('/journals/:id/reverse', async (request) => {
    const { id } = request.params as { id: string };
    const { reason } = z.object({ reason: z.string().trim().min(3) }).parse(request.body);
    const entry = await financeService.reverseJournalEntry(id, reason, request.authUser!);
    return { success: true, data: entry };
  });

  app.get('/trial-balance', async (request) => {
    const data = await financeService.getTrialBalance(request.authUser!.factoryId!);
    return { success: true, data };
  });
}

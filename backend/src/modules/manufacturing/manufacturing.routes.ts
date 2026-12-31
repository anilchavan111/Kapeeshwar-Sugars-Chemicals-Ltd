import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../../core/auth.middleware.js';
import {
  createBoilerPowerLogSchema,
  createCrushingRunSchema,
  createDistilleryBatchSchema,
  createLabSampleSchema,
  manufacturingService,
} from './manufacturing.service.js';

export async function manufacturingRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/crushing', async (req) => ({
    success: true,
    data: await manufacturingService.listCrushingRuns(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/crushing', async (req, reply) => {
    const body = createCrushingRunSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await manufacturingService.createCrushingRun(body, req.authUser!) });
  });

  app.get('/lab', async (req) => ({
    success: true,
    data: await manufacturingService.listLabSamples(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/lab', async (req, reply) => {
    const body = createLabSampleSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await manufacturingService.createLabSample(body, req.authUser!) });
  });

  app.get('/boiler-power', async (req) => ({
    success: true,
    data: await manufacturingService.listBoilerPowerLogs(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/boiler-power', async (req, reply) => {
    const body = createBoilerPowerLogSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await manufacturingService.createBoilerPowerLog(body, req.authUser!) });
  });

  app.get('/distillery', async (req) => ({
    success: true,
    data: await manufacturingService.listDistilleryBatches(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/distillery', async (req, reply) => {
    const body = createDistilleryBatchSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await manufacturingService.createDistilleryBatch(body, req.authUser!) });
  });

  app.get('/godown', async (req) => ({
    success: true,
    data: await manufacturingService.listGodownLots(req.authUser!.factoryId!),
  }));
}

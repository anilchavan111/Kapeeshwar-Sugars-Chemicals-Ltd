import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../../core/auth.middleware.js';
import {
  caneService,
  createContractorSchema,
  createFrpRuleSchema,
  createPlotSchema,
  createVisitSchema,
  createWeighmentSchema,
  generateBillSchema,
  upsertVehicleRateSchema,
} from './cane.service.js';

export async function caneRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/plots', async (req) => ({
    success: true,
    data: await caneService.listPlots(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/plots', async (req, reply) => {
    const body = createPlotSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await caneService.createPlot(body, req.authUser!) });
  });

  app.get('/visits', async (req) => ({
    success: true,
    data: await caneService.listVisits(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/visits', async (req, reply) => {
    const body = createVisitSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await caneService.createVisit(body, req.authUser!) });
  });

  app.get('/frp-rules', async (req) => ({
    success: true,
    data: await caneService.listFrpRules(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/frp-rules', async (req, reply) => {
    const body = createFrpRuleSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await caneService.createFrpRule(body, req.authUser!) });
  });

  app.get('/contractors', async (req) => ({
    success: true,
    data: await caneService.listContractors(req.authUser!.factoryId!),
  }));
  app.post('/contractors', async (req, reply) => {
    const body = createContractorSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await caneService.createContractor(body, req.authUser!) });
  });

  app.get('/vehicle-rates', async (req) => ({
    success: true,
    data: await caneService.listVehicleRates(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/vehicle-rates', async (req, reply) => {
    const body = upsertVehicleRateSchema.parse(req.body);
    return reply.status(200).send({ success: true, data: await caneService.upsertVehicleRate(body, req.authUser!) });
  });

  app.get('/weighments', async (req) => ({
    success: true,
    data: await caneService.listWeighments(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/weighments', async (req, reply) => {
    const body = createWeighmentSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await caneService.createWeighment(body, req.authUser!) });
  });

  app.get('/bills', async (req) => ({
    success: true,
    data: await caneService.listBills(req.authUser!.factoryId!, req.authUser!.seasonId!),
  }));
  app.post('/bills/generate', async (req, reply) => {
    const body = generateBillSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await caneService.generateFarmerBill(body.farmerId, req.authUser!) });
  });
}

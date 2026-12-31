import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../core/auth.middleware.js';
import {
  createCoopMemberSchema,
  createEmployeeSchema,
  createSafetyRecordSchema,
  createWorkOrderSchema,
  enterpriseOpsService,
} from './enterpriseOps.service.js';

export async function enterpriseOpsRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/employees', async (req) => ({ success: true, data: await enterpriseOpsService.listEmployees(req.authUser!.factoryId!) }));
  app.post('/employees', async (req, reply) => {
    const body = createEmployeeSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await enterpriseOpsService.createEmployee(body, req.authUser!) });
  });

  app.get('/payroll', async (req) => ({ success: true, data: await enterpriseOpsService.listPayrollRuns(req.authUser!.factoryId!) }));
  app.post('/payroll/run', async (req, reply) => {
    const { monthYear } = z.object({ monthYear: z.string().regex(/^\d{4}-\d{2}$/) }).parse(req.body);
    return reply.status(201).send({ success: true, data: await enterpriseOpsService.runMonthlyPayroll(monthYear, req.authUser!) });
  });

  app.get('/maintenance', async (req) => ({ success: true, data: await enterpriseOpsService.listWorkOrders(req.authUser!.factoryId!) }));
  app.post('/maintenance', async (req, reply) => {
    const body = createWorkOrderSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await enterpriseOpsService.createWorkOrder(body, req.authUser!) });
  });

  app.get('/cooperative', async (req) => ({ success: true, data: await enterpriseOpsService.listCoopMembers(req.authUser!.factoryId!) }));
  app.post('/cooperative', async (req, reply) => {
    const body = createCoopMemberSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await enterpriseOpsService.createCoopMember(body, req.authUser!) });
  });

  app.get('/fleet', async (req) => ({ success: true, data: await enterpriseOpsService.listFleet(req.authUser!.factoryId!) }));

  app.get('/safety-compliance', async (req) => ({ success: true, data: await enterpriseOpsService.listSafetyRecords(req.authUser!.factoryId!) }));
  app.post('/safety-compliance', async (req, reply) => {
    const body = createSafetyRecordSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await enterpriseOpsService.createSafetyRecord(body, req.authUser!) });
  });
}

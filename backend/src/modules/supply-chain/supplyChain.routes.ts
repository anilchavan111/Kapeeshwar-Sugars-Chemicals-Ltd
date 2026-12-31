import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../../core/auth.middleware.js';
import { createPoSchema, createSaleSchema, supplyChainService } from './supplyChain.service.js';

export async function supplyChainRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/vendors', async (req) => ({ success: true, data: await supplyChainService.listVendors(req.authUser!.factoryId!) }));
  app.get('/items', async (req) => ({ success: true, data: await supplyChainService.listStoreItems(req.authUser!.factoryId!) }));
  app.get('/purchase-orders', async (req) => ({ success: true, data: await supplyChainService.listPurchaseOrders(req.authUser!.factoryId!) }));
  app.post('/purchase-orders', async (req, reply) => {
    const body = createPoSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await supplyChainService.createPurchaseOrder(body, req.authUser!) });
  });
  app.post('/purchase-orders/:id/grn', async (req) => {
    const { id } = req.params as { id: string };
    return { success: true, data: await supplyChainService.receivePoGrn(id, req.authUser!) };
  });

  app.get('/customers', async (req) => ({ success: true, data: await supplyChainService.listCustomers(req.authUser!.factoryId!) }));
  app.get('/sales-invoices', async (req) => ({ success: true, data: await supplyChainService.listSalesInvoices(req.authUser!.factoryId!) }));
  app.post('/sales-invoices', async (req, reply) => {
    const body = createSaleSchema.parse(req.body);
    return reply.status(201).send({ success: true, data: await supplyChainService.createSalesInvoice(body, req.authUser!) });
  });
}

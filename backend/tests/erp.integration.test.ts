import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/core/prisma.js';

describe('KSCL ERP Phase 1 & Core Integration Tests', () => {
  let app: FastifyInstance;
  let adminToken = '';
  let caneMgrToken = '';
  let wbOpToken = '';
  let unit1Id = '';
  let unit2Id = '';
  let createdFarmerId = '';
  let createdApprovalId = '';

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();

    const factories = await prisma.factory.findMany({ orderBy: { code: 'asc' } });
    unit1Id = factories.find((f) => f.code === 'UNIT-01')!.id;
    unit2Id = factories.find((f) => f.code === 'UNIT-02')!.id;
  });

  afterAll(async () => {
    if (createdApprovalId) {
      await prisma.approvalRequest.deleteMany({ where: { id: createdApprovalId } });
    }
    if (createdFarmerId) {
      await prisma.farmer.deleteMany({ where: { id: createdFarmerId } });
    }
    await app.close();
    await prisma.$disconnect();
  });

  it('GET /api/v1/health returns healthy status', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.databaseProvider).toBe('sqlite');
  });

  it('authenticates seeded users and rejects invalid credentials', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { username: 'admin', password: 'WrongPassword!' },
    });
    expect(bad.statusCode).toBe(401);

    const adminLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { username: 'admin', password: 'Password@123' },
    });
    expect(adminLogin.statusCode).toBe(200);
    adminToken = adminLogin.json().data.accessToken;

    const caneLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { username: 'cane.mgr', password: 'Password@123' },
    });
    expect(caneLogin.statusCode).toBe(200);
    caneMgrToken = caneLogin.json().data.accessToken;

    const wbLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { username: 'wb.op', password: 'Password@123' },
    });
    expect(wbLogin.statusCode).toBe(200);
    wbOpToken = wbLogin.json().data.accessToken;
  });

  it('enforces RBAC: weighbridge operator cannot access admin endpoints', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/users',
      headers: { authorization: `Bearer ${wbOpToken}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('enforces RBAC: technical admin cannot approve business workflows', async () => {
    let pending = await prisma.approvalRequest.findFirst({ where: { status: 'PENDING' } });
    if (!pending) {
      const wf = await prisma.workflowDefinition.findFirst();
      const requester = await prisma.user.findUnique({ where: { username: 'cane.off' } });
      pending = await prisma.approvalRequest.create({
        data: {
          workflowId: wf!.id,
          factoryId: unit1Id,
          entityType: 'FARMER',
          entityId: 'test-entity',
          documentNumber: 'TEST-RBAC-001',
          title: 'RBAC Test Approval',
          requestedById: requester!.id,
          status: 'PENDING',
        },
      });
    }

    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/workflows/requests/${pending.id}/act`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { action: 'APPROVE', comments: 'Attempt by tech admin' },
    });
    expect(res.statusCode).toBe(403);
    if (pending.documentNumber === 'TEST-RBAC-001') {
      await prisma.approvalRequest.delete({ where: { id: pending.id } });
    }
  });

  it('registers a farmer via Cane Officer, blocks officer self-approval, and allows Cane Manager / Chairman approval', async () => {
    const offLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { username: 'cane.off', password: 'Password@123' },
    });
    expect(offLogin.statusCode).toBe(200);
    const offToken = offLogin.json().data.accessToken;

    const mobile = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/farmers',
      headers: {
        authorization: `Bearer ${offToken}`,
        'x-factory-id': unit1Id,
      },
      payload: {
        fullName: 'Integration Test Farmer',
        mobile,
        village: 'Karad',
        taluka: 'Karad',
        district: 'Satara',
        landAreaAcres: 5,
        cultivatedAcres: 4,
        caneVariety: 'CO-86032',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const farmer = createRes.json().data;
    createdFarmerId = farmer.id;
    expect(farmer.status).toBe('PENDING_APPROVAL');

    const reqRecord = await prisma.approvalRequest.findFirst({
      where: { entityType: 'FARMER', entityId: farmer.id },
    });
    expect(reqRecord).toBeTruthy();
    createdApprovalId = reqRecord!.id;

    // Cane Officer cannot approve -> must be 403!
    const selfApproveRes = await app.inject({
      method: 'POST',
      url: `/api/v1/workflows/requests/${reqRecord!.id}/act`,
      headers: { authorization: `Bearer ${offToken}` },
      payload: { action: 'APPROVE' },
    });
    expect(selfApproveRes.statusCode).toBe(403);

    // Cane Manager approves -> 200 APPROVED!
    const mgrApproveRes = await app.inject({
      method: 'POST',
      url: `/api/v1/workflows/requests/${reqRecord!.id}/act`,
      headers: { authorization: `Bearer ${caneMgrToken}` },
      payload: { action: 'APPROVE', comments: 'Verified by Cane Manager' },
    });
    expect(mgrApproveRes.statusCode).toBe(200);
    expect(mgrApproveRes.json().data.status).toBe('APPROVED');
  });

  it('isolates data and permissions by factory unit (UNIT-01 vs UNIT-02)', async () => {
    const unit1Farmers = await app.inject({
      method: 'GET',
      url: '/api/v1/farmers',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
    });
    expect(unit1Farmers.statusCode).toBe(200);
    expect(unit1Farmers.json().data.length).toBeGreaterThan(0);

    // Cane Manager scoped to UNIT-01 is blocked from UNIT-02
    const unit2Blocked = await app.inject({
      method: 'GET',
      url: '/api/v1/farmers',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit2Id },
    });
    expect(unit2Blocked.statusCode).toBe(403);

    // Managing Director (corporate-wide role) can view UNIT-02 and sees 0 UNIT-01 farmers
    const mdLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { username: 'md', password: 'Password@123' },
    });
    const mdToken = mdLogin.json().data.accessToken;

    const unit2MdFarmers = await app.inject({
      method: 'GET',
      url: '/api/v1/farmers',
      headers: { authorization: `Bearer ${mdToken}`, 'x-factory-id': unit2Id },
    });
    expect(unit2MdFarmers.statusCode).toBe(200);
    expect(unit2MdFarmers.json().data.length).toBe(0);
  });

  it('Phase 2: records weighment (Net = Gross - Tare) and posts Cane Bill to Finance GL', async () => {
    const farmersRes = await app.inject({
      method: 'GET',
      url: '/api/v1/farmers',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
    });
    const farmerId = farmersRes.json().data[0].id;

    // Invalid weight (Gross <= Tare) must fail
    const badWb = await app.inject({
      method: 'POST',
      url: '/api/v1/cane/weighments',
      headers: { authorization: `Bearer ${wbOpToken}`, 'x-factory-id': unit1Id },
      payload: { farmerId, vehicleNumber: 'MH-11-XX-0001', grossWeightMt: 5, tareWeightMt: 6 },
    });
    expect(badWb.statusCode).toBe(400);

    const wbRes = await app.inject({
      method: 'POST',
      url: '/api/v1/cane/weighments',
      headers: { authorization: `Bearer ${wbOpToken}`, 'x-factory-id': unit1Id },
      payload: { farmerId, vehicleNumber: 'MH-11-AB-9999', grossWeightMt: 20, tareWeightMt: 5, deductionPct: 0 },
    });
    expect(wbRes.statusCode).toBe(201);
    expect(wbRes.json().data.netWeightMt).toBe(15);

    const billRes = await app.inject({
      method: 'POST',
      url: '/api/v1/cane/bills/generate',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
      payload: { farmerId },
    });
    expect(billRes.statusCode).toBe(201);
    expect(billRes.json().data.journalEntryId).toBeTruthy();
  });

  it('Phase 3 & 4: records Crushing Run -> Godown Lot -> Sales Dispatch & rejects overselling', async () => {
    const crushRes = await app.inject({
      method: 'POST',
      url: '/api/v1/manufacturing/crushing',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
      payload: { shift: 'A', caneCrushedMt: 1000, sugarProducedQtl: 1120, sugarGrade: 'M-30' },
    });
    expect(crushRes.statusCode).toBe(201);
    expect(crushRes.json().data.recoveryPct).toBe(11.2);

    const lotsRes = await app.inject({
      method: 'GET',
      url: '/api/v1/manufacturing/godown',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
    });
    const lot = lotsRes.json().data[0];
    expect(lot.availableQty).toBeGreaterThanOrEqual(1120);

    const custRes = await app.inject({
      method: 'GET',
      url: '/api/v1/supply-chain/customers',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
    });
    const customerId = custRes.json().data[0].id;

    // Overselling must be rejected
    const overSale = await app.inject({
      method: 'POST',
      url: '/api/v1/supply-chain/sales-invoices',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
      payload: { customerId, lotId: lot.id, quantity: 999999, ratePerUnit: 3750, vehicleNumber: 'MH-12-AA-1111' },
    });
    expect(overSale.statusCode).toBe(400);

    const saleRes = await app.inject({
      method: 'POST',
      url: '/api/v1/supply-chain/sales-invoices',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
      payload: { customerId, lotId: lot.id, quantity: 100, ratePerUnit: 3750, gstPct: 5, vehicleNumber: 'MH-12-AA-1111' },
    });
    expect(saleRes.statusCode).toBe(201);
    expect(saleRes.json().data.journalEntryId).toBeTruthy();
  });

  it('Phase 5 & 6: runs Payroll, verifies balanced Trial Balance & Season Summary', async () => {
    const uniqueMonth = `${2030 + Math.floor(Math.random() * 60)}-${String(Math.floor(1 + Math.random() * 12)).padStart(2, '0')}`;
    const payRes = await app.inject({
      method: 'POST',
      url: '/api/v1/enterprise/payroll/run',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
      payload: { monthYear: uniqueMonth },
    });
    expect(payRes.statusCode).toBe(201);
    expect(payRes.json().data.journalEntryId).toBeTruthy();
    await prisma.payrollRun.deleteMany({ where: { monthYear: uniqueMonth } });

    const tbRes = await app.inject({
      method: 'GET',
      url: '/api/v1/finance/trial-balance',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
    });
    expect(tbRes.statusCode).toBe(200);
    expect(tbRes.json().data.isBalanced).toBe(true);
    expect(tbRes.json().data.totalDebit).toBeGreaterThan(0);

    const repRes = await app.inject({
      method: 'GET',
      url: '/api/v1/reports/season-summary',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
    });
    expect(repRes.statusCode).toBe(200);
    expect(repRes.json().data.finance.isBalanced).toBe(true);

    const csvRes = await app.inject({
      method: 'GET',
      url: '/api/v1/reports/export/crushing?format=csv',
      headers: { authorization: `Bearer ${caneMgrToken}`, 'x-factory-id': unit1Id },
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.body).toContain('Run No,Date,Shift');
  });
});

import type { FastifyInstance } from 'fastify';
import { ERP_MODULES } from '../../config/modules.js';
import { requireAuth, requirePermission } from '../../core/auth.middleware.js';
import { prisma } from '../../core/prisma.js';
import { financeService } from '../finance/finance.service.js';

export async function dashboardRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/summary', { preHandler: [requirePermission('dashboard:view')] }, async (request) => {
    const user = request.authUser!;
    const factoryFilter = user.factoryId ? { factoryId: user.factoryId } : {};
    const seasonFilter = user.seasonId ? { seasonId: user.seasonId } : {};

    const [
      totalFarmers,
      activeFarmers,
      pendingApprovals,
      activeUsers,
      recentAuditLogs,
      farmerAreaAgg,
    ] = await Promise.all([
      prisma.farmer.count({ where: { ...factoryFilter, ...seasonFilter } }),
      prisma.farmer.count({ where: { ...factoryFilter, ...seasonFilter, status: 'ACTIVE' } }),
      prisma.approvalRequest.count({ where: { ...factoryFilter, status: 'PENDING' } }),
      prisma.user.count({ where: { isActive: true } }),
      prisma.auditLog.findMany({
        where: factoryFilter,
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      prisma.farmer.aggregate({
        where: { ...factoryFilter, ...seasonFilter },
        _sum: { landAreaAcres: true, cultivatedAcres: true },
      }),
    ]);

    const activeModulesCount = ERP_MODULES.filter((m) => m.status === 'ACTIVE').length;

    return {
      success: true,
      data: {
        kpis: {
          totalFarmers,
          activeFarmers,
          pendingApprovals,
          activeUsers,
          totalCultivatedAcres: farmerAreaAgg._sum.cultivatedAcres ?? 0,
          totalLandAcres: farmerAreaAgg._sum.landAreaAcres ?? 0,
          activeModulesCount,
          totalModulesCount: ERP_MODULES.length,
        },
        recentAuditLogs,
      },
    };
  });

  app.get('/executive', { preHandler: [requirePermission('dashboard:view')] }, async (request) => {
    const user = request.authUser!;
    const { range = 'season' } = request.query as { range?: string };
    const factoryId = user.factoryId!;
    const seasonId = user.seasonId!;

    let dateFrom: Date | undefined;
    const now = new Date();
    if (range === 'today') {
      dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (range === '7d') {
      dateFrom = new Date(now.getTime() - 7 * 86_400_000);
    } else if (range === '30d') {
      dateFrom = new Date(now.getTime() - 30 * 86_400_000);
    }

    const [
      factory,
      weighments,
      unbilledCount,
      crushingRuns,
      billsAgg,
      lotsAgg,
      salesAgg,
      pendingApprovalsList,
      openMaintenance,
      safetyAlerts,
      recentAuditLogs,
      trialBalance,
    ] = await Promise.all([
      prisma.factory.findUnique({ where: { id: factoryId } }),
      prisma.weighbridgeTransaction.findMany({
        where: { factoryId, seasonId, ...(dateFrom ? { weighedAt: { gte: dateFrom } } : {}) },
        orderBy: { weighedAt: 'asc' },
        select: { weighedAt: true, acceptedWeightMt: true, status: true },
      }),
      prisma.weighbridgeTransaction.count({ where: { factoryId, seasonId, status: 'ACCEPTED' } }),
      prisma.crushingRun.findMany({
        where: { factoryId, seasonId, ...(dateFrom ? { runDate: { gte: dateFrom } } : {}) },
        orderBy: { runDate: 'asc' },
        select: { runDate: true, caneCrushedMt: true, sugarProducedQtl: true, recoveryPct: true, downtimeMinutes: true },
      }),
      prisma.caneBill.aggregate({
        where: { factoryId, seasonId },
        _sum: { netPayable: true, paidAmount: true },
      }),
      prisma.finishedGoodsLot.aggregate({
        where: { factoryId, seasonId },
        _sum: { availableQty: true, dispatchedQty: true, producedQty: true },
      }),
      prisma.salesInvoice.aggregate({
        where: { factoryId, seasonId, ...(dateFrom ? { invoicedAt: { gte: dateFrom } } : {}) },
        _sum: { totalAmount: true },
      }),
      prisma.approvalRequest.findMany({
        where: { factoryId, status: 'PENDING' },
        orderBy: { submittedAt: 'desc' },
        take: 5,
        include: { requestedBy: { select: { fullName: true } } },
      }),
      prisma.maintenanceWorkOrder.findMany({
        where: { factoryId, status: { not: 'COMPLETED' } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.safetyComplianceRecord.findMany({
        where: { factoryId, status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.auditLog.findMany({
        where: { factoryId },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      financeService.getTrialBalance(factoryId),
    ]);

    const caneProcuredMt = Number(weighments.reduce((s, w) => s + w.acceptedWeightMt, 0).toFixed(2));
    const caneCrushedMt = Number(crushingRuns.reduce((s, r) => s + r.caneCrushedMt, 0).toFixed(2));
    const sugarProducedQtl = Number(crushingRuns.reduce((s, r) => s + r.sugarProducedQtl, 0).toFixed(2));
    const avgRecoveryPct =
      crushingRuns.length > 0
        ? Number((crushingRuns.reduce((s, r) => s + r.recoveryPct, 0) / crushingRuns.length).toFixed(2))
        : 0;
    const totalDowntimeMin = crushingRuns.reduce((s, r) => s + r.downtimeMinutes, 0);
    const totalRunMinutes = crushingRuns.length * 8 * 60;
    const efficiencyPct =
      totalRunMinutes > 0 ? Number((((totalRunMinutes - totalDowntimeMin) / totalRunMinutes) * 100).toFixed(1)) : 100;

    const netPayable = billsAgg._sum.netPayable ?? 0;
    const paidAmount = billsAgg._sum.paidAmount ?? 0;
    const outstandingFarmerPayments = Number(Math.max(0, netPayable - paidAmount).toFixed(2));

    // Group daily trends by YYYY-MM-DD
    const trendMap = new Map<string, { date: string; procuredMt: number; crushedMt: number; sugarQtl: number; recoveryPct: number; runs: number }>();
    for (const w of weighments) {
      const key = w.weighedAt.toISOString().slice(0, 10);
      const row = trendMap.get(key) ?? { date: key, procuredMt: 0, crushedMt: 0, sugarQtl: 0, recoveryPct: 0, runs: 0 };
      row.procuredMt = Number((row.procuredMt + w.acceptedWeightMt).toFixed(2));
      trendMap.set(key, row);
    }
    for (const r of crushingRuns) {
      const key = r.runDate.toISOString().slice(0, 10);
      const row = trendMap.get(key) ?? { date: key, procuredMt: 0, crushedMt: 0, sugarQtl: 0, recoveryPct: 0, runs: 0 };
      row.crushedMt = Number((row.crushedMt + r.caneCrushedMt).toFixed(2));
      row.sugarQtl = Number((row.sugarQtl + r.sugarProducedQtl).toFixed(2));
      row.recoveryPct = Number((((row.recoveryPct * row.runs) + r.recoveryPct) / (row.runs + 1)).toFixed(2));
      row.runs += 1;
      trendMap.set(key, row);
    }

    const dailyTrends = Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    return {
      success: true,
      data: {
        factory,
        overview: {
          caneCrushedMt,
          caneProcuredMt,
          sugarProducedQtl,
          avgRecoveryPct,
          sugarStockQtl: lotsAgg._sum.availableQty ?? 0,
          sugarDispatchedQtl: lotsAgg._sum.dispatchedQty ?? 0,
          salesRevenue: salesAgg._sum.totalAmount ?? 0,
          outstandingFarmerPayments,
          efficiencyPct,
          totalDowntimeMin,
          trialBalanceDebit: trialBalance.totalDebit,
          isGlBalanced: trialBalance.isBalanced,
        },
        dailyTrends,
        insights: {
          pendingApprovals: pendingApprovalsList,
          unbilledWeighments: unbilledCount,
          openMaintenance,
          safetyAlerts,
          recentAuditLogs,
        },
      },
    };
  });
}

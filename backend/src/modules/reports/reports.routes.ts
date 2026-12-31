import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../../core/auth.middleware.js';
import { AppError } from '../../core/errors.js';
import { prisma } from '../../core/prisma.js';
import { financeService } from '../finance/finance.service.js';

function escapeCsv(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(escapeCsv).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsv).join(','));
  }
  // UTF-8 BOM for clean Marathi & ₹ rendering in Excel
  return '\uFEFF' + lines.join('\r\n');
}

export async function reportRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAuth);

  app.get('/season-summary', async (request) => {
    const factoryId = request.authUser!.factoryId!;
    const seasonId = request.authUser!.seasonId!;

    const [weighAgg, billAgg, crushAgg, lotAgg, salesAgg, trialBalance] = await Promise.all([
      prisma.weighbridgeTransaction.aggregate({
        where: { factoryId, seasonId },
        _sum: { acceptedWeightMt: true },
        _count: { id: true },
      }),
      prisma.caneBill.aggregate({
        where: { factoryId, seasonId },
        _sum: { netPayable: true, paidAmount: true },
        _count: { id: true },
      }),
      prisma.crushingRun.aggregate({
        where: { factoryId, seasonId },
        _sum: { caneCrushedMt: true, sugarProducedQtl: true, molassesMt: true, bagasseMt: true },
        _avg: { recoveryPct: true },
      }),
      prisma.finishedGoodsLot.aggregate({
        where: { factoryId, seasonId },
        _sum: { availableQty: true, producedQty: true, dispatchedQty: true },
      }),
      prisma.salesInvoice.aggregate({
        where: { factoryId, seasonId },
        _sum: { totalAmount: true, quantity: true },
      }),
      financeService.getTrialBalance(factoryId),
    ]);

    return {
      success: true,
      data: {
        caneProcurement: {
          weighmentCount: weighAgg._count.id,
          totalAcceptedMt: weighAgg._sum.acceptedWeightMt ?? 0,
          billCount: billAgg._count.id,
          totalNetPayable: billAgg._sum.netPayable ?? 0,
        },
        production: {
          totalCrushedMt: crushAgg._sum.caneCrushedMt ?? 0,
          totalSugarQtl: crushAgg._sum.sugarProducedQtl ?? 0,
          avgRecoveryPct: Number((crushAgg._avg.recoveryPct ?? 0).toFixed(2)),
          molassesMt: crushAgg._sum.molassesMt ?? 0,
          bagasseMt: crushAgg._sum.bagasseMt ?? 0,
        },
        inventoryAndSales: {
          availableStockQtl: lotAgg._sum.availableQty ?? 0,
          dispatchedStockQtl: lotAgg._sum.dispatchedQty ?? 0,
          totalSalesAmount: salesAgg._sum.totalAmount ?? 0,
        },
        finance: {
          trialBalanceDebit: trialBalance.totalDebit,
          trialBalanceCredit: trialBalance.totalCredit,
          isBalanced: trialBalance.isBalanced,
        },
      },
    };
  });

  app.get('/export/:reportType', async (request, reply) => {
    const { reportType } = request.params as { reportType: string };
    const { format = 'csv' } = request.query as { format?: string };
    const factoryId = request.authUser!.factoryId!;
    const seasonId = request.authUser!.seasonId!;

    let headers: string[] = [];
    let rows: Array<Array<unknown>> = [];
    let title = '';

    switch (reportType) {
      case 'farmers': {
        title = 'Registered Farmers Report';
        const data = await prisma.farmer.findMany({ where: { factoryId, seasonId }, orderBy: { farmerCode: 'asc' } });
        headers = ['Farmer Code', 'Full Name', 'Mobile', 'Village', 'Taluka', 'District', 'Land (Acres)', 'Cultivated (Acres)', 'Variety', 'KYC', 'Status'];
        rows = data.map((f) => [f.farmerCode, f.fullName, f.mobile, f.village, f.taluka, f.district, f.landAreaAcres, f.cultivatedAcres, f.caneVariety ?? '', f.kycStatus, f.status]);
        break;
      }
      case 'weighments': {
        title = 'Weighbridge & Cane Procurement Register';
        const data = await prisma.weighbridgeTransaction.findMany({ where: { factoryId, seasonId }, orderBy: { weighedAt: 'desc' } });
        headers = ['Slip No', 'Date', 'Vehicle', 'Source', 'Gross (MT)', 'Tare (MT)', 'Net (MT)', 'Deduction %', 'Accepted (MT)', 'Status'];
        rows = data.map((w) => [w.slipNumber, w.weighedAt.toISOString().slice(0, 10), w.vehicleNumber, w.entrySource, w.grossWeightMt, w.tareWeightMt, w.netWeightMt, w.deductionPct, w.acceptedWeightMt, w.status]);
        break;
      }
      case 'cane-bills': {
        title = 'Cane Billing & Farmer Payment Statement';
        const data = await prisma.caneBill.findMany({ where: { factoryId, seasonId }, orderBy: { billedAt: 'desc' } });
        headers = ['Bill No', 'Date', 'Total Weight (MT)', 'Rate (INR/MT)', 'Gross Amount', 'Deductions', 'Net Payable', 'Paid Amount', 'Status'];
        rows = data.map((b) => [b.billNumber, b.billedAt.toISOString().slice(0, 10), b.totalWeightMt, b.ratePerMt, b.grossAmount, b.deductions, b.netPayable, b.paidAmount, b.status]);
        break;
      }
      case 'crushing': {
        title = 'Daily Crushing & Sugar Recovery Report';
        const data = await prisma.crushingRun.findMany({ where: { factoryId, seasonId }, orderBy: { runDate: 'desc' } });
        headers = ['Run No', 'Date', 'Shift', 'Cane Crushed (MT)', 'Sugar Produced (Qtl)', 'Recovery %', 'Molasses (MT)', 'Bagasse (MT)', 'Downtime (min)', 'Grade'];
        rows = data.map((r) => [r.runNumber, r.runDate.toISOString().slice(0, 10), r.shift, r.caneCrushedMt, r.sugarProducedQtl, r.recoveryPct, r.molassesMt, r.bagasseMt, r.downtimeMinutes, r.sugarGrade]);
        break;
      }
      case 'godown': {
        title = 'Finished Goods Godown Stock Statement';
        const data = await prisma.finishedGoodsLot.findMany({ where: { factoryId, seasonId }, orderBy: { createdAt: 'desc' } });
        headers = ['Lot No', 'Godown', 'Grade', 'Unit', 'Produced Qty', 'Dispatched Qty', 'Available Qty', 'Valuation Rate'];
        rows = data.map((l) => [l.lotNumber, l.godownName, l.sugarGrade, l.unit, l.producedQty, l.dispatchedQty, l.availableQty, l.valuationRate]);
        break;
      }
      case 'sales': {
        title = 'Sugar Sales & Dispatch Register';
        const data = await prisma.salesInvoice.findMany({ where: { factoryId, seasonId }, orderBy: { invoicedAt: 'desc' } });
        headers = ['Invoice No', 'Date', 'Grade', 'Quantity (Qtl)', 'Rate', 'Taxable Value', 'GST %', 'GST Amount', 'Total Amount', 'Vehicle'];
        rows = data.map((s) => [s.invoiceNumber, s.invoicedAt.toISOString().slice(0, 10), s.sugarGrade, s.quantity, s.ratePerUnit, s.taxableValue, s.gstPct, s.gstAmount, s.totalAmount, s.vehicleNumber]);
        break;
      }
      case 'trial-balance': {
        title = 'General Ledger Trial Balance';
        const tb = await financeService.getTrialBalance(factoryId);
        headers = ['Account Code', 'Account Name', 'Account Type', 'Debit (INR)', 'Credit (INR)'];
        rows = tb.rows.map((r) => [r.accountCode, r.accountName, r.accountType, r.debit, r.credit]);
        rows.push(['', 'TOTAL', '', tb.totalDebit, tb.totalCredit]);
        break;
      }
      case 'audit-logs': {
        title = 'System Audit Trail Report';
        const data = await prisma.auditLog.findMany({ where: { factoryId }, orderBy: { createdAt: 'desc' }, take: 500 });
        headers = ['Timestamp', 'Username', 'Action', 'Module', 'Entity Type', 'Document No'];
        rows = data.map((a) => [a.createdAt.toISOString(), a.username ?? 'SYSTEM', a.action, a.moduleCode, a.entityType, a.documentNumber ?? '']);
        break;
      }
      default:
        throw new AppError(`Unknown report type: ${reportType}`, 400, 'INVALID_REPORT_TYPE');
    }

    if (format === 'json') {
      return { success: true, data: { title, headers, rows } };
    }

    const csv = toCsv(headers, rows);
    const filename = `kscl-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`;
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="${filename}"`);
    return reply.send(csv);
  });
}

import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { AppError, NotFoundError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';
import { financeService } from '../finance/finance.service.js';

export const createPoSchema = z.object({
  vendorId: z.string().uuid(),
  itemId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  unitRate: z.coerce.number().positive(),
  gstPct: z.coerce.number().min(0).max(28).default(18),
});

export const createSaleSchema = z.object({
  customerId: z.string().uuid(),
  lotId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  ratePerUnit: z.coerce.number().positive(),
  gstPct: z.coerce.number().min(0).max(28).default(5),
  vehicleNumber: z.string().trim().min(4),
});

export const supplyChainService = {
  async listVendors(factoryId: string) {
    return prisma.vendor.findMany({ where: { factoryId }, orderBy: { vendorCode: 'asc' } });
  },
  async listStoreItems(factoryId: string) {
    return prisma.storeItem.findMany({ where: { factoryId }, orderBy: { itemCode: 'asc' } });
  },
  async listPurchaseOrders(factoryId: string) {
    return prisma.purchaseOrder.findMany({ where: { factoryId }, orderBy: { createdAt: 'desc' } });
  },

  async createPurchaseOrder(input: z.infer<typeof createPoSchema>, actor: AuthUserContext) {
    const count = await prisma.purchaseOrder.count({ where: { factoryId: actor.factoryId! } });
    const poNumber = `PO-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    const totalAmount = Number((input.quantity * input.unitRate * (1 + input.gstPct / 100)).toFixed(2));
    return prisma.purchaseOrder.create({
      data: {
        factoryId: actor.factoryId!,
        poNumber,
        ...input,
        totalAmount,
        status: 'ISSUED',
        createdById: actor.id,
      },
    });
  },

  async receivePoGrn(poId: string, actor: AuthUserContext) {
    const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
    if (!po) throw new NotFoundError('Purchase Order not found');
    if (po.status !== 'ISSUED') throw new AppError('PO is already received or cancelled', 400, 'INVALID_PO_STATE');

    const taxable = Number((po.quantity * po.unitRate).toFixed(2));
    const tax = Number((po.totalAmount - taxable).toFixed(2));

    await financeService.postJournalEntry(
      {
        narration: `GRN for ${po.poNumber}`,
        sourceModule: 'PURCHASE_GRN',
        sourceEntityId: po.id,
        lines: [
          { accountCode: '1310', accountName: 'Stores & Spares Inventory', debit: taxable, credit: 0 },
          ...(tax > 0 ? [{ accountCode: '1410', accountName: 'GST Input Tax Credit', debit: tax, credit: 0 }] : []),
          { accountCode: '2020', accountName: 'Vendor Accounts Payable', debit: 0, credit: po.totalAmount },
        ],
      },
      actor
    );

    return prisma.$transaction(async (tx) => {
      await tx.storeItem.update({
        where: { id: po.itemId },
        data: { currentStock: { increment: po.quantity }, avgRate: po.unitRate },
      });
      return tx.purchaseOrder.update({ where: { id: po.id }, data: { status: 'RECEIVED' } });
    });
  },

  async listCustomers(factoryId: string) {
    return prisma.customer.findMany({ where: { factoryId }, orderBy: { customerCode: 'asc' } });
  },
  async listSalesInvoices(factoryId: string) {
    return prisma.salesInvoice.findMany({ where: { factoryId }, orderBy: { invoicedAt: 'desc' } });
  },

  async createSalesInvoice(input: z.infer<typeof createSaleSchema>, actor: AuthUserContext) {
    const lot = await prisma.finishedGoodsLot.findUnique({ where: { id: input.lotId } });
    if (!lot) throw new NotFoundError('Finished goods lot not found');
    if (lot.availableQty < input.quantity) {
      throw new AppError(`Insufficient stock in lot ${lot.lotNumber} (Available: ${lot.availableQty})`, 400, 'INSUFFICIENT_STOCK');
    }

    const taxableValue = Number((input.quantity * input.ratePerUnit).toFixed(2));
    const gstAmount = Number(((taxableValue * input.gstPct) / 100).toFixed(2));
    const totalAmount = Number((taxableValue + gstAmount).toFixed(2));

    const count = await prisma.salesInvoice.count({ where: { factoryId: actor.factoryId! } });
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

    const journal = await financeService.postJournalEntry(
      {
        narration: `Sugar Sales Invoice ${invoiceNumber} (${lot.sugarGrade})`,
        sourceModule: 'SALES_DISPATCH',
        sourceEntityId: invoiceNumber,
        lines: [
          { accountCode: '1210', accountName: 'Customer Accounts Receivable', debit: totalAmount, credit: 0 },
          { accountCode: '4010', accountName: 'Sugar & By-Product Sales Revenue', debit: 0, credit: taxableValue },
          ...(gstAmount > 0 ? [{ accountCode: '2210', accountName: 'Output GST Liability', debit: 0, credit: gstAmount }] : []),
        ],
      },
      actor
    );

    return prisma.$transaction(async (tx) => {
      await tx.finishedGoodsLot.update({
        where: { id: lot.id },
        data: {
          dispatchedQty: { increment: input.quantity },
          availableQty: { decrement: input.quantity },
        },
      });
      return tx.salesInvoice.create({
        data: {
          factoryId: actor.factoryId!,
          seasonId: actor.seasonId!,
          invoiceNumber,
          customerId: input.customerId,
          lotId: lot.id,
          sugarGrade: lot.sugarGrade,
          quantity: input.quantity,
          ratePerUnit: input.ratePerUnit,
          taxableValue,
          gstPct: input.gstPct,
          gstAmount,
          totalAmount,
          vehicleNumber: input.vehicleNumber.toUpperCase(),
          journalEntryId: journal.id,
        },
      });
    });
  },
};

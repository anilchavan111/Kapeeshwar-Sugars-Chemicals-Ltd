import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { auditService } from '../../core/audit.service.js';
import { AppError, NotFoundError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';
import { financeService } from '../finance/finance.service.js';

export const createPlotSchema = z.object({
  farmerId: z.string().uuid(),
  surveyNumber: z.string().trim().min(1),
  gatNumber: z.string().trim().optional(),
  village: z.string().trim().min(2),
  totalAcres: z.coerce.number().positive(),
  cultivatedAcres: z.coerce.number().positive(),
  irrigationType: z.enum(['CANAL', 'DRIP', 'WELL', 'BOREWELL']).default('CANAL'),
  caneVariety: z.string().trim().min(2),
  plantingType: z.enum(['PLANT', 'RATOON']).default('PLANT'),
  plantingDate: z.string(),
  expectedYieldMt: z.coerce.number().min(0).default(45),
});

export const createVisitSchema = z.object({
  farmerId: z.string().uuid(),
  officerName: z.string().trim().min(2),
  cropStage: z.string().trim().min(2),
  soilNote: z.string().optional(),
  pestNote: z.string().optional(),
  inputIssued: z.string().optional(),
});

export const createFrpRuleSchema = z.object({
  ruleName: z.string().trim().min(3),
  effectiveFrom: z.string(),
  baseRecoveryPct: z.coerce.number().positive().default(10.25),
  baseRatePerMt: z.coerce.number().positive(),
  premiumPerPctMt: z.coerce.number().min(0).default(332),
  transportDedPerMt: z.coerce.number().min(0).default(0),
  harvestDedPerMt: z.coerce.number().min(0).default(0),
});

export const createContractorSchema = z.object({
  contractorCode: z.string().trim().min(2),
  name: z.string().trim().min(2),
  type: z.enum(['HARVESTING', 'TRANSPORT', 'BOTH']),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/),
  vehicleNumber: z.string().optional(),
  gangSize: z.coerce.number().int().min(0).default(0),
  ratePerMt: z.coerce.number().min(0).default(0),
});

export const upsertVehicleRateSchema = z.object({
  vehicleType: z.enum(['BULLOCK_CART', 'TRACTOR_TROLLEY', 'TRUCK', 'SELF_FARMER']),
  label: z.string().trim().min(2),
  transportRatePerMt: z.coerce.number().min(0),
  harvestRatePerMt: z.coerce.number().min(0),
});

export const createWeighmentSchema = z.object({
  farmerId: z.string().uuid(),
  contractorId: z.string().uuid().optional(),
  vehicleType: z.enum(['BULLOCK_CART', 'TRACTOR_TROLLEY', 'TRUCK', 'SELF_FARMER']).default('TRACTOR_TROLLEY'),
  vehicleNumber: z.string().trim().min(4),
  driverName: z.string().trim().optional(),
  weighbridgeNo: z.string().default('WB-01'),
  entrySource: z.enum(['MANUAL', 'HARDWARE_SIMULATED', 'HARDWARE_SERIAL']).default('MANUAL'),
  grossWeightMt: z.coerce.number().positive(),
  tareWeightMt: z.coerce.number().positive(),
  deductionPct: z.coerce.number().min(0).max(25).default(0),
});

export const generateBillSchema = z.object({
  farmerId: z.string().uuid(),
});

export const caneService = {
  async listPlots(factoryId: string, seasonId: string) {
    return prisma.landPlot.findMany({ where: { factoryId, seasonId }, orderBy: { createdAt: 'desc' } });
  },

  async createPlot(input: z.infer<typeof createPlotSchema>, actor: AuthUserContext) {
    if (input.cultivatedAcres > input.totalAcres) {
      throw new AppError('Cultivated acres cannot exceed total acres', 400, 'INVALID_AREA');
    }
    return prisma.landPlot.create({
      data: {
        factoryId: actor.factoryId!,
        seasonId: actor.seasonId!,
        ...input,
        plantingDate: new Date(input.plantingDate),
      },
    });
  },

  async listVisits(factoryId: string, seasonId: string) {
    return prisma.fieldVisit.findMany({ where: { factoryId, seasonId }, orderBy: { visitDate: 'desc' } });
  },

  async createVisit(input: z.infer<typeof createVisitSchema>, actor: AuthUserContext) {
    return prisma.fieldVisit.create({
      data: { factoryId: actor.factoryId!, seasonId: actor.seasonId!, ...input },
    });
  },

  async listFrpRules(factoryId: string, seasonId: string) {
    return prisma.frpRule.findMany({ where: { factoryId, seasonId }, orderBy: { effectiveFrom: 'desc' } });
  },

  async createFrpRule(input: z.infer<typeof createFrpRuleSchema>, actor: AuthUserContext) {
    return prisma.$transaction(async (tx) => {
      await tx.frpRule.updateMany({
        where: { factoryId: actor.factoryId!, seasonId: actor.seasonId!, status: 'ACTIVE' },
        data: { status: 'SUPERSEDED', effectiveTo: new Date() },
      });
      return tx.frpRule.create({
        data: {
          factoryId: actor.factoryId!,
          seasonId: actor.seasonId!,
          ...input,
          effectiveFrom: new Date(input.effectiveFrom),
          status: 'ACTIVE',
          approvedById: actor.id,
        },
      });
    });
  },

  async listContractors(factoryId: string) {
    return prisma.contractor.findMany({ where: { factoryId }, orderBy: { contractorCode: 'asc' } });
  },

  async createContractor(input: z.infer<typeof createContractorSchema>, actor: AuthUserContext) {
    return prisma.contractor.create({
      data: { factoryId: actor.factoryId!, ...input },
    });
  },

  async listVehicleRates(factoryId: string, seasonId: string) {
    return prisma.vehicleRate.findMany({
      where: { factoryId, seasonId, isActive: true },
      orderBy: { vehicleType: 'asc' },
    });
  },

  async upsertVehicleRate(input: z.infer<typeof upsertVehicleRateSchema>, actor: AuthUserContext) {
    return prisma.vehicleRate.upsert({
      where: {
        factoryId_seasonId_vehicleType: {
          factoryId: actor.factoryId!,
          seasonId: actor.seasonId!,
          vehicleType: input.vehicleType,
        },
      },
      update: {
        label: input.label,
        transportRatePerMt: input.transportRatePerMt,
        harvestRatePerMt: input.harvestRatePerMt,
      },
      create: {
        factoryId: actor.factoryId!,
        seasonId: actor.seasonId!,
        ...input,
      },
    });
  },

  async listWeighments(factoryId: string, seasonId: string) {
    return prisma.weighbridgeTransaction.findMany({
      where: { factoryId, seasonId },
      orderBy: { weighedAt: 'desc' },
      take: 100,
    });
  },

  async createWeighment(input: z.infer<typeof createWeighmentSchema>, actor: AuthUserContext) {
    if (input.grossWeightMt <= input.tareWeightMt) {
      throw new AppError('Gross weight must be greater than Tare weight', 400, 'INVALID_WEIGHT');
    }

    const netWeightMt = Number((input.grossWeightMt - input.tareWeightMt).toFixed(3));
    const acceptedWeightMt = Number((netWeightMt * (1 - input.deductionPct / 100)).toFixed(3));

    const vehicleRate = await prisma.vehicleRate.findUnique({
      where: {
        factoryId_seasonId_vehicleType: {
          factoryId: actor.factoryId!,
          seasonId: actor.seasonId!,
          vehicleType: input.vehicleType,
        },
      },
    });

    const count = await prisma.weighbridgeTransaction.count({ where: { factoryId: actor.factoryId! } });
    const slipNumber = `WB-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

    const txRecord = await prisma.weighbridgeTransaction.create({
      data: {
        factoryId: actor.factoryId!,
        seasonId: actor.seasonId!,
        slipNumber,
        farmerId: input.farmerId,
        contractorId: input.contractorId ?? null,
        vehicleType: input.vehicleType,
        vehicleNumber: input.vehicleNumber.toUpperCase(),
        driverName: input.driverName ?? null,
        weighbridgeNo: input.weighbridgeNo,
        entrySource: input.entrySource,
        grossWeightMt: input.grossWeightMt,
        tareWeightMt: input.tareWeightMt,
        netWeightMt,
        deductionPct: input.deductionPct,
        acceptedWeightMt,
        transportRatePerMt: vehicleRate?.transportRatePerMt ?? 0,
        harvestRatePerMt: vehicleRate?.harvestRatePerMt ?? 0,
        status: 'ACCEPTED',
        operatorId: actor.id,
      },
    });

    await auditService.record({
      factoryId: actor.factoryId,
      seasonId: actor.seasonId,
      userId: actor.id,
      username: actor.username,
      action: 'WEIGHMENT',
      moduleCode: 'WEIGHBRIDGE',
      entityType: 'WEIGHBRIDGE_TX',
      entityId: txRecord.id,
      documentNumber: slipNumber,
      newValues: { netWeightMt, acceptedWeightMt, entrySource: input.entrySource },
    });

    return txRecord;
  },

  async listBills(factoryId: string, seasonId: string) {
    return prisma.caneBill.findMany({ where: { factoryId, seasonId }, orderBy: { billedAt: 'desc' } });
  },

  async generateFarmerBill(farmerId: string, actor: AuthUserContext) {
    const unbilled = await prisma.weighbridgeTransaction.findMany({
      where: {
        factoryId: actor.factoryId!,
        seasonId: actor.seasonId!,
        farmerId,
        status: 'ACCEPTED',
      },
    });

    if (unbilled.length === 0) {
      throw new AppError('No unbilled accepted weighments found for this farmer', 400, 'NOTHING_TO_BILL');
    }

    const activeFrp = await prisma.frpRule.findFirst({
      where: { factoryId: actor.factoryId!, seasonId: actor.seasonId!, status: 'ACTIVE' },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!activeFrp) {
      throw new NotFoundError('No active FRP pricing rule configured for this season');
    }

    const totalWeightMt = Number(unbilled.reduce((s, w) => s + w.acceptedWeightMt, 0).toFixed(3));
    const ratePerMt = activeFrp.baseRatePerMt;
    const grossAmount = Number((totalWeightMt * ratePerMt).toFixed(2));
    // Calculate H&T deductions per weighment slip's selected vehicleType (fallback to FRP rule only if slip has 0)
    const deductions = Number(
      unbilled
        .reduce((s, w) => {
          const slipHT = w.transportRatePerMt + w.harvestRatePerMt;
          const effectiveDed =
            w.vehicleType === 'SELF_FARMER'
              ? 0
              : slipHT > 0
                ? slipHT
                : activeFrp.transportDedPerMt + activeFrp.harvestDedPerMt;
          return s + w.acceptedWeightMt * effectiveDed;
        }, 0)
        .toFixed(2)
    );
    const netPayable = Number((grossAmount - deductions).toFixed(2));

    const billCount = await prisma.caneBill.count({ where: { factoryId: actor.factoryId! } });
    const billNumber = `CB-${new Date().getFullYear()}-${String(billCount + 1).padStart(5, '0')}`;

    // Post balanced Double-Entry Journal to Finance
    const journal = await financeService.postJournalEntry(
      {
        narration: `Cane Bill ${billNumber} for ${totalWeightMt} MT @ ₹${ratePerMt}/MT`,
        sourceModule: 'CANE_BILLING',
        sourceEntityId: billNumber,
        lines: [
          { accountCode: '5010', accountName: 'Sugarcane Purchase Expense', debit: grossAmount, credit: 0 },
          ...(deductions > 0
            ? [{ accountCode: '2120', accountName: 'H&T Contractor Recovery Payable', debit: 0, credit: deductions }]
            : []),
          { accountCode: '2010', accountName: 'Farmer Cane Payable Ledger', debit: 0, credit: netPayable },
        ],
      },
      actor
    );

    const bill = await prisma.$transaction(async (tx) => {
      const created = await tx.caneBill.create({
        data: {
          factoryId: actor.factoryId!,
          seasonId: actor.seasonId!,
          billNumber,
          farmerId,
          totalWeightMt,
          ratePerMt,
          grossAmount,
          deductions,
          netPayable,
          status: 'POSTED',
          journalEntryId: journal.id,
        },
      });

      await tx.weighbridgeTransaction.updateMany({
        where: { id: { in: unbilled.map((u) => u.id) } },
        data: { status: 'BILLED' },
      });

      return created;
    });

    return bill;
  },
};

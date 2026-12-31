import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { AppError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';

export const createCrushingRunSchema = z.object({
  shift: z.enum(['A', 'B', 'C']),
  caneCrushedMt: z.coerce.number().positive(),
  sugarProducedQtl: z.coerce.number().positive(),
  molassesMt: z.coerce.number().min(0).default(0),
  bagasseMt: z.coerce.number().min(0).default(0),
  pressMudMt: z.coerce.number().min(0).default(0),
  downtimeMinutes: z.coerce.number().int().min(0).default(0),
  steamConsumedMt: z.coerce.number().min(0).default(0),
  powerConsumedKwh: z.coerce.number().min(0).default(0),
  sugarGrade: z.enum(['S-30', 'M-30', 'L-30']).default('M-30'),
});

export const createLabSampleSchema = z.object({
  source: z.enum(['PRIMARY_JUICE', 'MIXED_JUICE', 'SYRUP', 'MASSECUITE', 'FINAL_MOLASSES', 'SUGAR']),
  shift: z.enum(['A', 'B', 'C']),
  brixPct: z.coerce.number().positive().max(100),
  polPct: z.coerce.number().min(0).max(100),
  moisturePct: z.coerce.number().min(0).max(100).default(0),
  icumsacolour: z.coerce.number().min(0).default(0),
  phValue: z.coerce.number().min(0).max(14).default(7.0),
});

export const createBoilerPowerLogSchema = z.object({
  shift: z.enum(['A', 'B', 'C']),
  boilerNo: z.string().default('BLR-01'),
  steamGenMt: z.coerce.number().min(0),
  bagasseUsedMt: z.coerce.number().min(0),
  steamPressureBar: z.coerce.number().min(0),
  grossGenKwh: z.coerce.number().min(0),
  auxConsumedKwh: z.coerce.number().min(0),
  gridImportKwh: z.coerce.number().min(0).default(0),
  source: z.enum(['MANUAL', 'METER_SIMULATED']).default('MANUAL'),
});

export const createDistilleryBatchSchema = z.object({
  feedstockType: z.enum(['C_MOLASSES', 'B_HEAVY_MOLASSES', 'CANE_SYRUP']),
  feedstockMt: z.coerce.number().positive(),
  ethanolLitres: z.coerce.number().positive(),
  productGrade: z.enum(['RS', 'ENA', 'ETHANOL_99_8']).default('ETHANOL_99_8'),
  alcoholPct: z.coerce.number().positive().max(100).default(99.8),
});

export const manufacturingService = {
  async listCrushingRuns(factoryId: string, seasonId: string) {
    return prisma.crushingRun.findMany({ where: { factoryId, seasonId }, orderBy: { runDate: 'desc' } });
  },

  async createCrushingRun(input: z.infer<typeof createCrushingRunSchema>, actor: AuthUserContext) {
    // 1 Qtl = 0.1 MT, so Recovery % = (sugarProducedQtl * 0.1 / caneCrushedMt) * 100
    const recoveryPct = Number((((input.sugarProducedQtl * 0.1) / input.caneCrushedMt) * 100).toFixed(2));
    const count = await prisma.crushingRun.count({ where: { factoryId: actor.factoryId! } });
    const runNumber = `CR-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    return prisma.$transaction(async (tx) => {
      const run = await tx.crushingRun.create({
        data: {
          factoryId: actor.factoryId!,
          seasonId: actor.seasonId!,
          runNumber,
          ...input,
          recoveryPct,
          createdById: actor.id,
        },
      });

      // Auto-create Finished Goods Godown Lot for produced sugar
      await tx.finishedGoodsLot.create({
        data: {
          factoryId: actor.factoryId!,
          seasonId: actor.seasonId!,
          lotNumber: `LOT-${runNumber}`,
          godownName: 'Godown-A',
          sugarGrade: input.sugarGrade,
          unit: 'QTL',
          producedQty: input.sugarProducedQtl,
          availableQty: input.sugarProducedQtl,
          valuationRate: 3650,
        },
      });

      return run;
    });
  },

  async listLabSamples(factoryId: string, seasonId: string) {
    return prisma.labSample.findMany({ where: { factoryId, seasonId }, orderBy: { testedAt: 'desc' } });
  },

  async createLabSample(input: z.infer<typeof createLabSampleSchema>, actor: AuthUserContext) {
    if (input.polPct > input.brixPct) {
      throw new AppError('Pol % cannot exceed Brix %', 400, 'INVALID_PURITY');
    }
    const purityPct = Number(((input.polPct / input.brixPct) * 100).toFixed(2));
    const count = await prisma.labSample.count({ where: { factoryId: actor.factoryId! } });
    const sampleCode = `LAB-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    return prisma.labSample.create({
      data: {
        factoryId: actor.factoryId!,
        seasonId: actor.seasonId!,
        sampleCode,
        ...input,
        purityPct,
        chemistId: actor.id,
      },
    });
  },

  async listBoilerPowerLogs(factoryId: string, seasonId: string) {
    return prisma.boilerPowerLog.findMany({ where: { factoryId, seasonId }, orderBy: { logDate: 'desc' } });
  },

  async createBoilerPowerLog(input: z.infer<typeof createBoilerPowerLogSchema>, actor: AuthUserContext) {
    if (input.auxConsumedKwh > input.grossGenKwh) {
      throw new AppError('Auxiliary consumption cannot exceed gross generation', 400, 'INVALID_POWER_DATA');
    }
    const netExportKwh = Number((input.grossGenKwh - input.auxConsumedKwh).toFixed(2));
    return prisma.boilerPowerLog.create({
      data: {
        factoryId: actor.factoryId!,
        seasonId: actor.seasonId!,
        ...input,
        netExportKwh,
        recordedById: actor.id,
      },
    });
  },

  async listDistilleryBatches(factoryId: string, seasonId: string) {
    return prisma.distilleryBatch.findMany({ where: { factoryId, seasonId }, orderBy: { startedAt: 'desc' } });
  },

  async createDistilleryBatch(input: z.infer<typeof createDistilleryBatchSchema>, actor: AuthUserContext) {
    const count = await prisma.distilleryBatch.count({ where: { factoryId: actor.factoryId! } });
    const batchNumber = `ETH-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    return prisma.distilleryBatch.create({
      data: {
        factoryId: actor.factoryId!,
        seasonId: actor.seasonId!,
        batchNumber,
        ...input,
      },
    });
  },

  async listGodownLots(factoryId: string) {
    return prisma.finishedGoodsLot.findMany({ where: { factoryId }, orderBy: { createdAt: 'desc' } });
  },
};

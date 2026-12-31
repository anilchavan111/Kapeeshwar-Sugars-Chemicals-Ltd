import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { auditService } from '../../core/audit.service.js';
import { AppError, ConflictError, NotFoundError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';
import { workflowService } from '../workflows/workflow.service.js';
import { createFarmerSchema } from './farmer.schema.js';

export const farmerService = {
  async list(user: AuthUserContext, query: { search?: string; status?: string }) {
    if (!user.factoryId) {
      throw new AppError('Active factory context is required', 400, 'FACTORY_REQUIRED');
    }

    const term = query.search?.trim();
    return prisma.farmer.findMany({
      where: {
        factoryId: user.factoryId,
        ...(user.seasonId ? { seasonId: user.seasonId } : {}),
        ...(query.status && query.status !== 'ALL' ? { status: query.status } : {}),
        ...(term
          ? {
              OR: [
                { farmerCode: { contains: term } },
                { fullName: { contains: term } },
                { village: { contains: term } },
                { mobile: { contains: term } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async create(input: z.infer<typeof createFarmerSchema>, actor: AuthUserContext) {
    if (!actor.factoryId || !actor.seasonId) {
      throw new AppError('Active factory and crushing season are required', 400, 'CONTEXT_REQUIRED');
    }

    if (input.cultivatedAcres > input.landAreaAcres && input.landAreaAcres > 0) {
      throw new AppError('Cultivated area cannot exceed total land area', 400, 'INVALID_AREA');
    }

    // Duplicate mobile check within the same factory & season
    const duplicate = await prisma.farmer.findFirst({
      where: {
        factoryId: actor.factoryId,
        seasonId: actor.seasonId,
        mobile: input.mobile,
      },
    });
    if (duplicate) {
      throw new ConflictError(`A farmer with mobile ${input.mobile} is already registered (${duplicate.farmerCode})`);
    }

    const count = await prisma.farmer.count({ where: { factoryId: actor.factoryId } });
    const season = await prisma.crushingSeason.findUnique({ where: { id: actor.seasonId } });
    const seasonShort = season?.seasonCode.replace('-', '') ?? '2526';
    const farmerCode = `FRM-${seasonShort}-${String(count + 1).padStart(4, '0')}`;

    const farmer = await prisma.farmer.create({
      data: {
        factoryId: actor.factoryId,
        seasonId: actor.seasonId,
        farmerCode,
        fullName: input.fullName,
        fullNameMr: input.fullNameMr || null,
        fatherOrSpouseName: input.fatherOrSpouseName || null,
        mobile: input.mobile,
        aadhaarLast4: input.aadhaarLast4 || null,
        village: input.village,
        taluka: input.taluka,
        district: input.district,
        bankName: input.bankName || null,
        branchName: input.branchName || null,
        accountNumber: input.accountNumber || null,
        ifscCode: input.ifscCode || null,
        landAreaAcres: input.landAreaAcres,
        cultivatedAcres: input.cultivatedAcres,
        caneVariety: input.caneVariety || null,
        isMember: input.isMember,
        kycStatus: 'PENDING',
        status: 'PENDING_APPROVAL',
        createdById: actor.id,
      },
    });

    await workflowService.submitRequest({
      workflowCode: 'FARMER_REGISTRATION',
      factoryId: actor.factoryId,
      seasonId: actor.seasonId,
      entityType: 'FARMER',
      entityId: farmer.id,
      documentNumber: farmer.farmerCode,
      title: `Approve Farmer Registration: ${farmer.fullName}`,
      summary: `Village: ${farmer.village}, ${farmer.taluka} | Cultivated: ${farmer.cultivatedAcres} Acres`,
      requestedBy: actor,
    });

    await auditService.record({
      factoryId: actor.factoryId,
      seasonId: actor.seasonId,
      userId: actor.id,
      username: actor.username,
      action: 'CREATE',
      moduleCode: 'CANE_FARMER',
      entityType: 'FARMER',
      entityId: farmer.id,
      documentNumber: farmer.farmerCode,
      newValues: { farmerCode: farmer.farmerCode, fullName: farmer.fullName, village: farmer.village },
    });

    return farmer;
  },

  async update(
    id: string,
    input: Partial<z.infer<typeof createFarmerSchema>>,
    actor: AuthUserContext
  ) {
    const existing = await prisma.farmer.findUnique({ where: { id } });
    if (!existing || existing.factoryId !== actor.factoryId) {
      throw new NotFoundError('Farmer record not found in active factory');
    }

    const landArea = input.landAreaAcres ?? existing.landAreaAcres;
    const cultivated = input.cultivatedAcres ?? existing.cultivatedAcres;
    if (cultivated > landArea && landArea > 0) {
      throw new AppError('Cultivated area cannot exceed total land area', 400, 'INVALID_AREA');
    }

    if (input.mobile && input.mobile !== existing.mobile) {
      const dup = await prisma.farmer.findFirst({
        where: {
          factoryId: existing.factoryId,
          seasonId: existing.seasonId,
          mobile: input.mobile,
          id: { not: id },
        },
      });
      if (dup) {
        throw new ConflictError(`Mobile ${input.mobile} is already registered to ${dup.farmerCode}`);
      }
    }

    const updated = await prisma.farmer.update({
      where: { id },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.fullNameMr !== undefined ? { fullNameMr: input.fullNameMr || null } : {}),
        ...(input.mobile !== undefined ? { mobile: input.mobile } : {}),
        ...(input.village !== undefined ? { village: input.village } : {}),
        ...(input.taluka !== undefined ? { taluka: input.taluka } : {}),
        ...(input.district !== undefined ? { district: input.district } : {}),
        ...(input.caneVariety !== undefined ? { caneVariety: input.caneVariety || null } : {}),
        ...(input.landAreaAcres !== undefined ? { landAreaAcres: input.landAreaAcres } : {}),
        ...(input.cultivatedAcres !== undefined ? { cultivatedAcres: input.cultivatedAcres } : {}),
      },
    });

    await auditService.record({
      factoryId: actor.factoryId,
      seasonId: actor.seasonId,
      userId: actor.id,
      username: actor.username,
      action: 'UPDATE',
      moduleCode: 'CANE_FARMER',
      entityType: 'FARMER',
      entityId: updated.id,
      documentNumber: updated.farmerCode,
      oldValues: { fullName: existing.fullName, mobile: existing.mobile, village: existing.village },
      newValues: { fullName: updated.fullName, mobile: updated.mobile, village: updated.village },
    });

    return updated;
  },

  async remove(id: string, actor: AuthUserContext) {
    const existing = await prisma.farmer.findUnique({ where: { id } });
    if (!existing || existing.factoryId !== actor.factoryId) {
      throw new NotFoundError('Farmer record not found in active factory');
    }

    const [wbCount, billCount] = await Promise.all([
      prisma.weighbridgeTransaction.count({ where: { farmerId: id } }),
      prisma.caneBill.count({ where: { farmerId: id } }),
    ]);

    if (wbCount > 0 || billCount > 0) {
      throw new AppError(
        'Cannot delete farmer with existing weighment or cane billing records. Suspend the farmer instead.',
        400,
        'FARMER_HAS_TRANSACTIONS'
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.approvalRequest.deleteMany({ where: { entityType: 'FARMER', entityId: id } });
      await tx.farmer.delete({ where: { id } });
    });

    await auditService.record({
      factoryId: actor.factoryId,
      seasonId: actor.seasonId,
      userId: actor.id,
      username: actor.username,
      action: 'DELETE',
      moduleCode: 'CANE_FARMER',
      entityType: 'FARMER',
      entityId: id,
      documentNumber: existing.farmerCode,
      oldValues: { farmerCode: existing.farmerCode, fullName: existing.fullName },
    });

    return { deleted: true, farmerCode: existing.farmerCode };
  },
};

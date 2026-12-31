import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { ERP_MODULES } from '../../config/modules.js';
import { auditService } from '../../core/audit.service.js';
import { ConflictError, NotFoundError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';

export const createSeasonSchema = z.object({
  factoryId: z.string().uuid(),
  seasonCode: z.string().trim().min(4).max(20),
  name: z.string().trim().min(3).max(100),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  status: z.enum(['PLANNED', 'ACTIVE', 'CLOSED']).default('PLANNED'),
  isCurrent: z.boolean().default(false),
});

export const createFactorySchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(3).max(150),
  nameMr: z.string().trim().min(2).max(150),
  location: z.string().trim().min(2).max(150),
  district: z.string().trim().min(2).max(100),
  crushingCapacityTcd: z.coerce.number().int().positive().default(5000),
  hasDistillery: z.boolean().default(false),
  hasCogen: z.boolean().default(true),
  isCooperative: z.boolean().default(false),
});

export const organizationService = {
  async getContext(user: AuthUserContext) {
    const company = await prisma.company.findFirst({ where: { isActive: true } });
    const factories = await prisma.factory.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
      include: {
        seasons: {
          orderBy: { seasonCode: 'desc' },
        },
      },
    });

    const activeFactory = factories.find((f) => f.id === user.factoryId) ?? factories[0] ?? null;
    const activeSeason =
      activeFactory?.seasons.find((s) => s.id === user.seasonId) ??
      activeFactory?.seasons.find((s) => s.isCurrent) ??
      activeFactory?.seasons[0] ??
      null;

    // Filter 30 modules by factory capabilities & user permissions
    const modules = ERP_MODULES.filter((m) => {
      if (m.cooperativeOnly && activeFactory && !activeFactory.isCooperative) return false;
      if (m.distilleryOnly && activeFactory && !activeFactory.hasDistillery) return false;
      if (m.cogenOnly && activeFactory && !activeFactory.hasCogen) return false;
      if (m.requiredPermission && !user.permissions.includes(m.requiredPermission)) return false;
      return true;
    });

    return {
      company,
      factories,
      activeFactoryId: activeFactory?.id ?? null,
      activeSeasonId: activeSeason?.id ?? null,
      modules,
    };
  },

  async createFactory(input: z.infer<typeof createFactorySchema>, actor: AuthUserContext) {
    const company = await prisma.company.findFirst({ where: { isActive: true } });
    if (!company) throw new NotFoundError('Active company record not found');

    const exists = await prisma.factory.findUnique({ where: { code: input.code } });
    if (exists) throw new ConflictError(`Factory code ${input.code} already exists`);

    const factory = await prisma.factory.create({
      data: {
        companyId: company.id,
        ...input,
      },
    });

    await auditService.record({
      factoryId: factory.id,
      userId: actor.id,
      username: actor.username,
      action: 'CREATE',
      moduleCode: 'SYSTEM_ADMIN',
      entityType: 'FACTORY',
      entityId: factory.id,
      documentNumber: factory.code,
      newValues: factory,
    });

    return factory;
  },

  async createSeason(input: z.infer<typeof createSeasonSchema>, actor: AuthUserContext) {
    const factory = await prisma.factory.findUnique({ where: { id: input.factoryId } });
    if (!factory) throw new NotFoundError('Factory not found');

    const exists = await prisma.crushingSeason.findUnique({
      where: { factoryId_seasonCode: { factoryId: input.factoryId, seasonCode: input.seasonCode } },
    });
    if (exists) throw new ConflictError(`Season ${input.seasonCode} already exists for this factory`);

    const season = await prisma.$transaction(async (tx) => {
      if (input.isCurrent) {
        await tx.crushingSeason.updateMany({
          where: { factoryId: input.factoryId, isCurrent: true },
          data: { isCurrent: false },
        });
      }
      return tx.crushingSeason.create({
        data: {
          factoryId: input.factoryId,
          seasonCode: input.seasonCode,
          name: input.name,
          startDate: new Date(input.startDate),
          status: input.status,
          isCurrent: input.isCurrent,
        },
      });
    });

    await auditService.record({
      factoryId: input.factoryId,
      seasonId: season.id,
      userId: actor.id,
      username: actor.username,
      action: 'CREATE',
      moduleCode: 'SYSTEM_ADMIN',
      entityType: 'CRUSHING_SEASON',
      entityId: season.id,
      documentNumber: season.seasonCode,
      newValues: season,
    });

    return season;
  },
};

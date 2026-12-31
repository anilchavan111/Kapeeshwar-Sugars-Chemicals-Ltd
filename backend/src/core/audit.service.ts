import { prisma } from './prisma.js';

export interface AuditInput {
  factoryId?: string | null;
  seasonId?: string | null;
  userId?: string | null;
  username?: string | null;
  action: string;
  moduleCode: string;
  entityType: string;
  entityId?: string | null;
  documentNumber?: string | null;
  oldValues?: unknown;
  newValues?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export const auditService = {
  async record(input: AuditInput): Promise<void> {
    await prisma.auditLog.create({
      data: {
        factoryId: input.factoryId ?? null,
        seasonId: input.seasonId ?? null,
        userId: input.userId ?? null,
        username: input.username ?? null,
        action: input.action,
        moduleCode: input.moduleCode,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        documentNumber: input.documentNumber ?? null,
        oldValues: input.oldValues !== undefined ? JSON.stringify(input.oldValues) : null,
        newValues: input.newValues !== undefined ? JSON.stringify(input.newValues) : null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  },
};

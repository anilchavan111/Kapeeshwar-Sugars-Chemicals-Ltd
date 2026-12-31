import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { prisma } from '../../core/prisma.js';
import { auditService } from '../../core/audit.service.js';
import { ConflictError, NotFoundError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';

export const createUserSchema = z.object({
  employeeCode: z.string().trim().min(3).max(30),
  username: z.string().trim().min(3).max(40),
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  fullNameMr: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8).max(100),
  defaultFactoryId: z.string().uuid(),
  roleIds: z.array(z.string().uuid()).min(1),
  isSystemAdmin: z.boolean().default(false),
});

export const adminService = {
  async listUsers() {
    const users = await prisma.user.findMany({
      orderBy: { employeeCode: 'asc' },
      select: {
        id: true,
        employeeCode: true,
        username: true,
        email: true,
        fullName: true,
        fullNameMr: true,
        phone: true,
        isActive: true,
        isSystemAdmin: true,
        lastLoginAt: true,
        defaultFactoryId: true,
        preferredLanguage: true,
        createdAt: true,
        roles: {
          include: {
            role: { select: { id: true, code: true, name: true, isFinancialApprover: true, isTechnicalAdmin: true } },
            factory: { select: { id: true, code: true, name: true } },
          },
        },
      },
    });
    return users;
  },

  async createUser(input: z.infer<typeof createUserSchema>, actor: AuthUserContext) {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ username: input.username }, { email: input.email }, { employeeCode: input.employeeCode }],
      },
    });
    if (existing) {
      throw new ConflictError('A user with this username, email, or employee code already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        employeeCode: input.employeeCode,
        username: input.username,
        email: input.email,
        fullName: input.fullName,
        fullNameMr: input.fullNameMr ?? null,
        phone: input.phone ?? null,
        passwordHash,
        isSystemAdmin: input.isSystemAdmin,
        defaultFactoryId: input.defaultFactoryId,
        roles: {
          create: input.roleIds.map((roleId) => ({
            roleId,
            factoryId: input.defaultFactoryId,
            assignedBy: actor.username,
          })),
        },
      },
      select: {
        id: true,
        employeeCode: true,
        username: true,
        email: true,
        fullName: true,
        isActive: true,
      },
    });

    await auditService.record({
      factoryId: input.defaultFactoryId,
      userId: actor.id,
      username: actor.username,
      action: 'CREATE',
      moduleCode: 'SYSTEM_ADMIN',
      entityType: 'USER',
      entityId: user.id,
      documentNumber: user.employeeCode,
      newValues: { username: user.username, roleIds: input.roleIds },
    });

    return user;
  },

  async listRoles() {
    return prisma.role.findMany({
      orderBy: { code: 'asc' },
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { userRoles: true } },
      },
    });
  },

  async listAuditLogs(params: { factoryId?: string | null; moduleCode?: string; limit?: number }) {
    return prisma.auditLog.findMany({
      where: {
        ...(params.factoryId ? { factoryId: params.factoryId } : {}),
        ...(params.moduleCode ? { moduleCode: params.moduleCode } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(params.limit ?? 100, 500),
    });
  },

  async toggleUserActive(userId: string, actor: AuthUserContext) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('User not found');

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { isActive: !user.isActive },
      select: { id: true, username: true, isActive: true },
    });

    await auditService.record({
      factoryId: actor.factoryId,
      userId: actor.id,
      username: actor.username,
      action: 'UPDATE',
      moduleCode: 'SYSTEM_ADMIN',
      entityType: 'USER',
      entityId: userId,
      oldValues: { isActive: user.isActive },
      newValues: { isActive: updated.isActive },
    });

    return updated;
  },
};

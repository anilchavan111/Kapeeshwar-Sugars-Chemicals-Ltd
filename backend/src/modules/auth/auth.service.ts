import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../core/prisma.js';
import { auditService } from '../../core/audit.service.js';
import { loadUserContext } from '../../core/auth.middleware.js';
import { ForbiddenError, UnauthorizedError } from '../../core/errors.js';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function signRefreshToken(userId: string): string {
  return jwt.sign({ sub: userId, type: 'refresh', jti: crypto.randomUUID() }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export const authService = {
  async login(
    username: string,
    password: string,
    meta: { ipAddress?: string; userAgent?: string }
  ) {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      await auditService.record({
        username,
        action: 'LOGIN_FAILED',
        moduleCode: 'AUTH',
        entityType: 'USER',
        newValues: { reason: 'Unknown username' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedError('Invalid username or password');
    }

    if (!user.isActive) {
      throw new ForbiddenError('Account is deactivated. Contact System Administrator.');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenError(`Account temporarily locked due to failed logins. Try again after ${user.lockedUntil.toISOString()}`);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= env.MAX_FAILED_LOGIN_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil: shouldLock ? new Date(Date.now() + env.LOCKOUT_MINUTES * 60_000) : null,
        },
      });
      await auditService.record({
        userId: user.id,
        username: user.username,
        factoryId: user.defaultFactoryId,
        action: 'LOGIN_FAILED',
        moduleCode: 'AUTH',
        entityType: 'USER',
        entityId: user.id,
        newValues: { attempts, locked: shouldLock },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedError('Invalid username or password');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const accessToken = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);

    await prisma.refreshSession.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        userAgent: meta.userAgent ?? null,
        ipAddress: meta.ipAddress ?? null,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const context = await loadUserContext(user.id);

    await auditService.record({
      userId: user.id,
      username: user.username,
      factoryId: context.factoryId,
      seasonId: context.seasonId,
      action: 'LOGIN',
      moduleCode: 'AUTH',
      entityType: 'USER',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { accessToken, refreshToken, user: context };
  },

  async refresh(refreshToken: string, meta: { ipAddress?: string; userAgent?: string }) {
    let payload: { sub: string; type: string };
    try {
      payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { sub: string; type: string };
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedError('Invalid token type');
    }

    const tokenHash = hashToken(refreshToken);
    const session = await prisma.refreshSession.findUnique({ where: { tokenHash } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedError('Refresh session expired or revoked');
    }

    // Rotate refresh token
    await prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const newAccessToken = signAccessToken(session.userId);
    const newRefreshToken = signRefreshToken(session.userId);

    await prisma.refreshSession.create({
      data: {
        userId: session.userId,
        tokenHash: hashToken(newRefreshToken),
        userAgent: meta.userAgent ?? null,
        ipAddress: meta.ipAddress ?? null,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const user = await loadUserContext(session.userId);
    return { accessToken: newAccessToken, refreshToken: newRefreshToken, user };
  },

  async logout(refreshToken: string | undefined, userId?: string, username?: string) {
    if (refreshToken) {
      await prisma.refreshSession.updateMany({
        where: { tokenHash: hashToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    if (userId) {
      await auditService.record({
        userId,
        username,
        action: 'LOGOUT',
        moduleCode: 'AUTH',
        entityType: 'USER',
        entityId: userId,
      });
    }
  },

  async updatePreferences(userId: string, data: { preferredLanguage?: 'en' | 'mr'; defaultFactoryId?: string }) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.preferredLanguage ? { preferredLanguage: data.preferredLanguage } : {}),
        ...(data.defaultFactoryId ? { defaultFactoryId: data.defaultFactoryId } : {}),
      },
    });
    return loadUserContext(userId, data.defaultFactoryId);
  },

  async updateProfile(
    userId: string,
    data: { fullName?: string; fullNameMr?: string; phone?: string; avatarUrl?: string | null }
  ) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.fullNameMr !== undefined ? { fullNameMr: data.fullNameMr } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
      },
    });
    return loadUserContext(userId);
  },
};

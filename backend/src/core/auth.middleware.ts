import type { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import { ForbiddenError, UnauthorizedError } from './errors.js';

export interface AuthUserContext {
  id: string;
  username: string;
  employeeCode: string;
  fullName: string;
  fullNameMr: string | null;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  isSystemAdmin: boolean;
  preferredLanguage: string;
  factoryId: string | null;
  seasonId: string | null;
  roles: string[];
  permissions: string[];
  isFinancialApprover: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUserContext;
  }
}

interface JwtPayload {
  sub: string;
  type: 'access' | 'refresh';
}

export async function loadUserContext(userId: string, requestedFactoryId?: string, requestedSeasonId?: string): Promise<AuthUserContext> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: {
        include: {
          role: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) {
    throw new UnauthorizedError('User account is inactive or does not exist');
  }

  const factoryId = requestedFactoryId ?? user.defaultFactoryId ?? null;
  let seasonId = requestedSeasonId ?? null;

  if (!seasonId && factoryId) {
    const currentSeason = await prisma.crushingSeason.findFirst({
      where: { factoryId, isCurrent: true },
      select: { id: true },
    });
    seasonId = currentSeason?.id ?? null;
  }

  const scopedRoles = user.roles.filter((ur) => !ur.factoryId || !factoryId || ur.factoryId === factoryId);
  const roleCodes = Array.from(new Set(scopedRoles.map((ur) => ur.role.code)));
  const permissions = Array.from(
    new Set(scopedRoles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.code)))
  );
  const isFinancialApprover = scopedRoles.some((ur) => ur.role.isFinancialApprover);

  return {
    id: user.id,
    username: user.username,
    employeeCode: user.employeeCode,
    fullName: user.fullName,
    fullNameMr: user.fullNameMr,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    isSystemAdmin: user.isSystemAdmin,
    preferredLanguage: user.preferredLanguage,
    factoryId,
    seasonId,
    roles: roleCodes,
    permissions,
    isFinancialApprover,
  };
}

export async function requireAuth(request: FastifyRequest, _reply: FastifyReply) {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or invalid authorization header');
  }

  const token = authHeader.slice(7);
  let payload: JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
  } catch {
    throw new UnauthorizedError('Invalid or expired access token');
  }

  if (payload.type !== 'access') {
    throw new UnauthorizedError('Invalid token type');
  }

  const factoryHeader = typeof request.headers['x-factory-id'] === 'string' ? request.headers['x-factory-id'] : undefined;
  const seasonHeader = typeof request.headers['x-season-id'] === 'string' ? request.headers['x-season-id'] : undefined;

  request.authUser = await loadUserContext(payload.sub, factoryHeader, seasonHeader);
}

export function requirePermission(permissionCode: string) {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    const user = request.authUser;
    if (!user) {
      throw new UnauthorizedError();
    }
    if (!user.permissions.includes(permissionCode)) {
      throw new ForbiddenError(`Missing required permission: ${permissionCode}`);
    }
  };
}

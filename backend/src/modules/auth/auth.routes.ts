import type { FastifyInstance } from 'fastify';
import { env } from '../../config/env.js';
import { requireAuth } from '../../core/auth.middleware.js';
import { UnauthorizedError } from '../../core/errors.js';
import { loginSchema, refreshSchema, updatePreferencesSchema, updateProfileSchema } from './auth.schema.js';
import { authService } from './auth.service.js';

export async function authRoutes(app: FastifyInstance) {
  app.post('/login', async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const result = await authService.login(body.username, body.password, {
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    reply.setCookie('kscl_refresh', result.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60,
    });

    return reply.send({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  });

  app.post('/refresh', async (request, reply) => {
    const body = refreshSchema.parse(request.body ?? {});
    const cookieToken = request.cookies?.['kscl_refresh'];
    const token = body.refreshToken ?? cookieToken;
    if (!token) {
      throw new UnauthorizedError('No refresh token provided');
    }

    const result = await authService.refresh(token, {
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    reply.setCookie('kscl_refresh', result.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60,
    });

    return reply.send({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  });

  app.post('/logout', async (request, reply) => {
    const cookieToken = request.cookies?.['kscl_refresh'];
    await authService.logout(cookieToken, request.authUser?.id, request.authUser?.username);
    reply.clearCookie('kscl_refresh', { path: '/api/v1/auth' });
    return reply.send({ success: true });
  });

  app.get('/me', { preHandler: [requireAuth] }, async (request) => {
    return {
      success: true,
      data: request.authUser,
    };
  });

  app.patch('/preferences', { preHandler: [requireAuth] }, async (request) => {
    const body = updatePreferencesSchema.parse(request.body);
    const updated = await authService.updatePreferences(request.authUser!.id, body);
    return {
      success: true,
      data: updated,
    };
  });

  app.patch('/profile', { preHandler: [requireAuth] }, async (request) => {
    const body = updateProfileSchema.parse(request.body);
    const updated = await authService.updateProfile(request.authUser!.id, body);
    return {
      success: true,
      data: updated,
    };
  });
}

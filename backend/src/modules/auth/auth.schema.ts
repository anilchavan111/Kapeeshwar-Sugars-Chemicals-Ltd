import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(2, 'Username is required'),
  password: z.string().min(4, 'Password is required'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});

export const updatePreferencesSchema = z.object({
  preferredLanguage: z.enum(['en', 'mr']).optional(),
  defaultFactoryId: z.string().uuid().optional(),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  fullNameMr: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(20).optional(),
  avatarUrl: z.string().max(1_500_000).nullable().optional(),
});

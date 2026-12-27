import { isStrongPassword, PASSWORD_RULE } from '@archive/shared/password';
import { z } from 'zod';
import { username } from './auth.validator.js';

// An empty box clears the value.
const clearable = (schema) =>
  z.preprocess((value) => (typeof value === 'string' && !value.trim() ? null : value), schema.nullable());

export const profileSchema = z.object({
  displayName: clearable(z.string().trim().max(50)),
  username: clearable(username),
});

export const passwordSchema = z.object({
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().max(200).refine(isStrongPassword, PASSWORD_RULE),
});

export const avatarSizeSchema = z.object({ size: z.enum(['thumb', 'card']).default('thumb') });

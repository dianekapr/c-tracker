import { isStrongPassword, PASSWORD_RULE } from '@archive/shared/password';
import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(200),
});

export const registerSchema = z.object({
  email,
  password: z.string().max(200).refine(isStrongPassword, PASSWORD_RULE),
});

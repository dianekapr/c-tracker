import { MIN_PASSWORD_LENGTH } from '@archive/shared/password';
import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(200),
});

export const registerSchema = z.object({
  email,
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Password needs at least ${MIN_PASSWORD_LENGTH} characters`)
    .max(200),
});

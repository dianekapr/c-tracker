import { isStrongPassword, PASSWORD_RULE } from '@archive/shared/password';
import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,20}$/, 'Usernames are 3 to 20 letters, numbers, dots or underscores');

export const loginSchema = z.object({
  // An email address or a username.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.union([z.email(), username], { error: 'Enter your email or username' })),
  password: z.string().min(1).max(200),
});

export const registerSchema = z.object({
  email,
  password: z.string().max(200).refine(isStrongPassword, PASSWORD_RULE),
});

import { z } from 'zod';

export const nameSchema = z.object({ name: z.string().trim().min(1).max(80) });
export const idSchema = z.object({ id: z.uuid() });

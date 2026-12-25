import { z } from 'zod';

export const reportsSchema = z.object({
  months: z.enum(['6', '12', '24']).default('12').transform(Number),
});

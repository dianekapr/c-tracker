import { z } from 'zod';
import { REGIONS } from '../services/artist-lookup.service.js';

export const searchSchema = z.object({
  q: z.string().trim().min(2).max(80),
  region: z.enum(Object.keys(REGIONS)).optional(),
});

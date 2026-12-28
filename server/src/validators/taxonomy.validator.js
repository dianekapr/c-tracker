import { z } from 'zod';

// Stored tidy, so two spellings of one name cannot differ by spacing alone.
const name = z
  .string()
  .transform((value) => value.normalize('NFC').trim().replace(/\s+/g, ' '))
  .pipe(z.string().min(1).max(80));
const mbid = z.uuid().nullable().optional();

export const groupSchema = z.object({ name, mbid, isSoloist: z.boolean().optional() });
export const memberSchema = z.object({ name, mbid });
// memberId marks a release from that member's solo work, unitId a sub-unit's.
export const eraSchema = z.object({
  name,
  memberId: z.uuid().nullable().optional(),
  unitId: z.uuid().nullable().optional(),
});
export const unitSchema = z.object({ name, mbid, memberIds: z.array(z.uuid()).max(100).optional() });
export const idSchema = z.object({ id: z.uuid() });

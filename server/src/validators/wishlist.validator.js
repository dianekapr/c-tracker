import { z } from 'zod';
import { ACTIVITIES, CONDITIONS } from './item.validator.js';
import { convert, moneyShape } from './money.validator.js';
import { createPurchaseSchema } from './purchase.validator.js';

const blankToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);
const optionalText = (max) =>
  z.preprocess(blankToNull, z.string().trim().max(max).nullable()).optional();

// A target is a hope, not a payment, so it takes a rate and never "rupiah paid".
const target = z
  .object(moneyShape)
  .omit({ amountIdr: true })
  .strict()
  .transform(convert)
  .nullable();

const fields = {
  name: z.string().trim().min(1).max(160),
  categoryId: z.uuid(),
  groupId: z.uuid(),
  memberId: z.preprocess(blankToNull, z.uuid().nullable()).optional(),
  unitId: z.preprocess(blankToNull, z.uuid().nullable()).optional(),
  target: target.optional(),
  activity: z.enum(ACTIVITIES),
  preferredSeller: optionalText(160),
  notes: optionalText(4000),
  // ACQUIRED is only reached by moving the entry into the collection.
  status: z.enum(['WANTED', 'SEARCHING', 'ORDERED', 'DROPPED']),
};
const STATUSES = ['WANTED', 'SEARCHING', 'ORDERED', 'ACQUIRED', 'DROPPED'];

export const createWishlistSchema = z.object({
  ...fields,
  status: fields.status.default('WANTED'),
  activity: fields.activity.default('GROUP'),
});
export const updateWishlistSchema = z.object(fields).partial();

const optional = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const listWishlistSchema = z.object({
  q: optional(z.string().trim().max(100)),
  status: optional(z.enum(STATUSES)),
  category: optional(z.string().max(40)),
  group: optional(z.uuid()),
  unit: optional(z.uuid()),
  member: optional(z.uuid()),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});

export const acquireSchema = z.object({
  name: z.string().trim().min(1).max(160),
  condition: z.enum(CONDITIONS).default('UNSPECIFIED'),
  notes: optionalText(4000),
  purchase: createPurchaseSchema.optional(),
});

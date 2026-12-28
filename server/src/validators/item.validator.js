import { z } from 'zod';

export const ACTIVITIES = ['GROUP', 'UNIT', 'SOLO'];
export const CONDITIONS = ['MINT', 'NEAR_MINT', 'GOOD', 'FAIR', 'POOR', 'UNSPECIFIED'];

// Empty form fields arrive as "" and mean "no value".
const blankToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);
const optionalText = (max) => z.preprocess(blankToNull, z.string().trim().max(max).nullable()).optional();
const optionalId = z.preprocess(blankToNull, z.uuid().nullable()).optional();

const fields = {
  categoryId: z.uuid(),
  groupId: z.uuid(),
  memberId: optionalId,
  eraId: optionalId,
  name: z.string().trim().min(1).max(160),
  unitId: optionalId,
  releaseName: optionalText(160),
  version: optionalText(80),
  itemType: optionalText(80),
  condition: z.enum(CONDITIONS),
  activity: z.enum(ACTIVITIES),
  notes: optionalText(4000),
  isFavorite: z.boolean(),
  attributes: z.record(z.string(), z.union([z.string().max(500), z.number(), z.null()])),
};

export const createItemSchema = z.object({
  ...fields,
  condition: fields.condition.default('UNSPECIFIED'),
  activity: fields.activity.default('GROUP'),
  isFavorite: fields.isFavorite.default(false),
  attributes: fields.attributes.default({}),
});

export const updateItemSchema = z.object(fields).partial();

const date = z.iso.date();
const money = z.coerce.number().min(0).max(1e15);
const optional = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const listItemsSchema = z.object({
  q: optional(z.string().trim().max(100)),
  category: optional(z.string().max(40)),
  group: optional(z.uuid()),
  unit: optional(z.uuid()),
  member: optional(z.uuid()),
  era: optional(z.uuid()),
  condition: optional(z.enum(CONDITIONS)),
  activity: optional(z.enum(ACTIVITIES)),
  acquiredFrom: optional(date),
  acquiredTo: optional(date),
  priceMin: optional(money),
  priceMax: optional(money),
  priceBasis: z.enum(['cost', 'value']).default('cost'),
  favorite: optional(z.enum(['true', 'false'])),
  sort: z.enum(['added', 'acquired', 'cost', 'name', 'value']).default('added'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});

export const imageUploadSchema = z.object({
  role: z.enum(['MAIN', 'FRONT', 'BACK', 'ADDITIONAL']).default('ADDITIONAL'),
});
export const imageUpdateSchema = z.object({
  role: z.enum(['MAIN', 'FRONT', 'BACK', 'ADDITIONAL']).optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});
export const imageSizeSchema = z.object({ size: z.enum(['thumb', 'card', 'full']).default('card') });

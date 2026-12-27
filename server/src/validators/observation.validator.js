import { z } from 'zod';
import { CONDITIONS } from './item.validator.js';
import { convert, moneyShape } from './money.validator.js';

const blankToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);
const optionalText = (max) =>
  z.preprocess(blankToNull, z.string().trim().max(max).nullable()).optional();

// An observed price was not paid by us, so it takes a rate and never "rupiah paid".
export const price = z
  .object(moneyShape)
  .omit({ amountIdr: true })
  .strict()
  .transform(convert)
  .refine((money) => money.amount !== '0.00', {
    path: ['amount'],
    message: 'Price must be above zero',
  });

export const listingUrl = z
  .preprocess(
    blankToNull,
    z.url({ protocol: /^https?$/, error: 'Use a web address starting with http' })
      .max(2000)
      .nullable(),
  )
  .optional();

const fields = {
  price,
  status: z.enum(['ACTIVE', 'SOLD', 'REMOVED', 'UNKNOWN']),
  observedOn: z.iso.date('Choose the date you saw it'),
  source: z.string().trim().min(1, 'Say where you saw it').max(80),
  // Only web addresses: this is shown as a link.
  listingUrl,
  condition: z.enum(CONDITIONS),
  notes: optionalText(2000),
};

export const createObservationSchema = z.object({
  ...fields,
  type: z.enum(['LISTING', 'SALE']),
  status: fields.status.optional(),
  condition: fields.condition.default('UNSPECIFIED'),
});
// The sale a listing ended in: its own record, with the price it really sold for.
export const listingSoldSchema = createObservationSchema.omit({ type: true, status: true });
// The type is fixed: a listing never turns into a sale.
export const updateObservationSchema = z.object(fields).partial();

const optional = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const priceStatsSchema = z.object({
  from: optional(z.iso.date()),
  to: optional(z.iso.date()),
  source: optional(z.string().max(80)),
  type: optional(z.enum(['LISTING', 'SALE'])),
});

import { z } from 'zod';
import { CONDITIONS } from './item.validator.js';
import { listingUrl, price } from './observation.validator.js';

const blankToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);

const fields = {
  price,
  // Postage, in rupiah. Empty means unknown or free.
  shippingIdr: z.preprocess(
    blankToNull,
    z.string().trim().regex(/^\d{1,13}(\.\d{1,2})?$/, 'Use digits only for shipping').nullable(),
  ),
  source: z.string().trim().min(1, 'Say where you saw it').max(80),
  listingUrl,
  condition: z.enum(CONDITIONS),
  notes: z.preprocess(blankToNull, z.string().trim().max(2000).nullable()),
  gone: z.boolean(),
};

export const createOfferSchema = z.object({
  ...fields,
  shippingIdr: fields.shippingIdr.optional(),
  condition: fields.condition.default('UNSPECIFIED'),
  notes: fields.notes.optional(),
  gone: fields.gone.optional(),
});
export const updateOfferSchema = z.object(fields).partial();

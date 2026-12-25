import { z } from 'zod';
import { convert, moneyShape } from './money.validator.js';

const blankToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);
const optionalText = (max) =>
  z.preprocess(blankToNull, z.string().trim().max(max).nullable()).optional();

const cost = z
  .object({
    kind: z.enum(['ITEM', 'SHIPPING', 'OTHER']),
    label: optionalText(80),
    ...moneyShape,
  })
  .transform(convert);

const costs = z
  .array(cost)
  .max(10)
  .refine((lines) => lines.filter((line) => line.kind === 'ITEM').length === 1, {
    message: 'A purchase has exactly one item price (0 for a gift)',
  });

const fields = {
  purchasedOn: z.iso.date('Choose the purchase date'),
  seller: optionalText(160),
  platform: optionalText(80),
  notes: optionalText(2000),
  costs,
};

export const createPurchaseSchema = z.object(fields);
export const updatePurchaseSchema = z.object(fields).partial();
export const lastRateSchema = z.object({ currency: z.string().regex(/^[A-Z]{3}$/) });

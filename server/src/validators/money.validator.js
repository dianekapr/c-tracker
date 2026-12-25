import { MoneyError, toMoney } from '@archive/shared/money';
import { z } from 'zod';

// Decimals arrive as strings; a JSON number could already have lost precision.
const decimal = z.string().max(40).nullish();

export const moneyShape = {
  amount: z.string().max(40),
  currency: z.string().max(3),
  fxRate: decimal,
  amountIdr: decimal,
};

// Replaces the typed values with the stored columns.
export function convert(value, context) {
  const { amount, currency, fxRate, amountIdr, ...rest } = value;
  try {
    return { ...rest, ...toMoney({ amount, currency, fxRate, amountIdr }) };
  } catch (error) {
    if (!(error instanceof MoneyError)) throw error;
    context.addIssue({ code: 'custom', path: [error.field], message: error.message });
    return z.NEVER;
  }
}

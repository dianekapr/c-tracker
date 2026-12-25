import { sumIdr, toMoney } from '@archive/shared/money';
import { describe, expect, it } from 'vitest';

describe('toMoney', () => {
  it('keeps rupiah as it is', () => {
    expect(toMoney({ amount: '20000', currency: 'idr' })).toEqual({
      amount: '20000.00',
      currency: 'IDR',
      fxRate: '1.00000000',
      fxBasis: 'RATE',
      amountIdr: '20000.00',
    });
  });

  it('converts with a typed rate, rounding half up to the cent', () => {
    expect(toMoney({ amount: '10000', currency: 'KRW', fxRate: '11.5' }).amountIdr).toBe(
      '115000.00',
    );
    expect(toMoney({ amount: '1.01', currency: 'USD', fxRate: '0.5' }).amountIdr).toBe('0.51');
    // Would drift in floating point.
    expect(
      toMoney({ amount: '9999999.99', currency: 'USD', fxRate: '16234.56789012' }).amountIdr,
    ).toBe('162345678738.85');
  });

  it('derives the rate from the rupiah actually paid', () => {
    expect(toMoney({ amount: '15000', currency: 'KRW', amountIdr: '173111' })).toMatchObject({
      fxBasis: 'IDR_PAID',
      fxRate: '11.54073333',
      amountIdr: '173111.00',
    });
  });

  it.each([
    [{ amount: '15.000', currency: 'IDR' }, 'amount'],
    [{ amount: '15,000', currency: 'IDR' }, 'amount'],
    [{ amount: '-1', currency: 'IDR' }, 'amount'],
    [{ amount: '1.5', currency: 'KRW', fxRate: '11' }, 'amount'],
    [{ amount: '1', currency: 'XYZ', fxRate: '1' }, 'currency'],
    [{ amount: '1', currency: 'USD' }, 'fxRate'],
    [{ amount: '1', currency: 'USD', fxRate: '1', amountIdr: '2' }, 'fxRate'],
    [{ amount: '1', currency: 'USD', fxRate: '0' }, 'fxRate'],
    [{ amount: '0', currency: 'USD', amountIdr: '5' }, 'amount'],
  ])('rejects %o', (input, field) => {
    expect(() => toMoney(input)).toThrow(expect.objectContaining({ field }));
  });

  it('adds without floating point', () => {
    expect(sumIdr(['0.10', '0.20'])).toBe('0.30');
  });
});

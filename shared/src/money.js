// Money is handled as decimal strings and converted with integer arithmetic, so
// results match PostgreSQL's round(amount * fxRate, 2) exactly. Used by the API
// and by the form preview.
export const BASE_CURRENCY = 'IDR';
const WHOLE_UNITS = new Set(['IDR', 'KRW', 'JPY']);
const CURRENCIES = new Set(Intl.supportedValuesOf('currency'));
const LIMIT = 10n ** 18n; // DECIMAL(18, x)

export class MoneyError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

// "12.5" at scale 2 becomes 1250n.
function parse(value, scale, field, label) {
  const match = /^(\d{1,16})(?:\.(\d+))?$/.exec(String(value ?? '').trim());
  if (!match || (match[2]?.length ?? 0) > scale) {
    throw new MoneyError(
      field,
      `${label}: use digits, a dot for up to ${scale} decimals, and no thousands separators`,
    );
  }
  const units = BigInt(match[1] + (match[2] ?? '').padEnd(scale, '0'));
  if (units >= LIMIT) throw new MoneyError(field, `${label} is too large`);
  return units;
}

function format(units, scale) {
  const digits = units.toString().padStart(scale + 1, '0');
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

const divideRounded = (a, b) => (a * 2n + b) / (b * 2n); // half up, for positives

const given = (value) => value !== undefined && value !== null && String(value).trim() !== '';

// Turns what was typed into the columns that are stored. Give a rate, or the
// rupiah actually paid; the rupiah figure is then authoritative.
export function toMoney({ amount, currency, fxRate, amountIdr }) {
  const code = String(currency ?? '').trim().toUpperCase();
  if (!CURRENCIES.has(code)) throw new MoneyError('currency', 'Choose a valid currency');

  const cents = parse(amount, 2, 'amount', 'Amount');
  if (WHOLE_UNITS.has(code) && code !== BASE_CURRENCY && cents % 100n !== 0n) {
    throw new MoneyError('amount', `${code} amounts are whole numbers`);
  }
  const result = (rate, basis, idr) => {
    if (idr >= LIMIT || rate >= LIMIT) throw new MoneyError('amount', 'Amount is too large');
    return {
      amount: format(cents, 2),
      currency: code,
      fxRate: format(rate, 8),
      fxBasis: basis,
      amountIdr: format(idr, 2),
    };
  };

  if (code === BASE_CURRENCY) return result(100_000_000n, 'RATE', cents);

  if (given(fxRate) === given(amountIdr)) {
    throw new MoneyError('fxRate', 'Give either an exchange rate or the rupiah paid');
  }
  if (given(fxRate)) {
    const rate = parse(fxRate, 8, 'fxRate', 'Exchange rate');
    if (rate === 0n) throw new MoneyError('fxRate', 'Exchange rate must be above zero');
    return result(rate, 'RATE', divideRounded(cents * rate, 100_000_000n));
  }
  const idr = parse(amountIdr, 2, 'amountIdr', 'Rupiah paid');
  if (cents === 0n) throw new MoneyError('amount', 'Amount must be above zero to derive a rate');
  const rate = divideRounded(idr * 100_000_000n, cents);
  if (rate === 0n) throw new MoneyError('amountIdr', 'Rupiah paid is too small for this amount');
  return result(rate, 'IDR_PAID', idr);
}

export function sumIdr(values) {
  return format(
    values.reduce((total, value) => total + parse(value, 2, 'amountIdr', 'Amount'), 0n),
    2,
  );
}

'use client';

import Select from '@/components/ui/Select';
import { toMoney } from '@archive/shared/money';
import { useId } from 'react';
import { useApi } from '@/hooks/useApi';
import { formatDate, formatIdr, trimDecimal } from '@/lib/format';
import { INPUT } from '@/lib/styles';
import { t, translateMessage } from '@/lib/i18n';

const CURRENCIES = ['IDR', 'KRW', 'USD', 'SGD', 'JPY', 'CNY', 'EUR', 'GBP', 'MYR', 'THB', 'HKD', 'TWD', 'AUD', 'PHP'];

export const BLANK_MONEY = { amount: '', currency: 'IDR', mode: 'RATE', fxRate: '', amountIdr: '' };

export const moneyFrom = (stored) => ({
  amount: trimDecimal(stored.amount),
  currency: stored.currency,
  mode: stored.fxBasis ?? 'RATE',
  fxRate: trimDecimal(stored.fxRate),
  amountIdr: trimDecimal(stored.amountIdr),
});

// What the API expects: an amount, a currency and, if not rupiah, a rate or total.
export const moneyPayload = ({ amount, currency, mode, fxRate, amountIdr }) => ({
  amount,
  currency,
  ...(currency !== 'IDR' && (mode === 'RATE' ? { fxRate } : { amountIdr })),
});

// The same conversion the server runs, so the preview matches what is saved.
function preview(value) {
  if (!value.amount || value.currency === 'IDR') return '';
  if (!(value.mode === 'RATE' ? value.fxRate : value.amountIdr)) return '';
  try {
    const money = toMoney(moneyPayload(value));
    return value.mode === 'RATE'
      ? `= ${formatIdr(money.amountIdr)}`
      : t('Rate: {rate} rupiah per {currency}', { rate: trimDecimal(money.fxRate), currency: money.currency });
  } catch (error) {
    return translateMessage(error.message);
  }
}

function LastRate({ currency, onUse }) {
  const { data } = useApi(`/fx/last-rate?currency=${currency}`);
  if (!data) return null;
  return (
    <button type="button" className="text-xs font-semibold text-navy underline" onClick={() => onUse(trimDecimal(data.fxRate))}>
      {t('Use')}{' '}{trimDecimal(data.fxRate)}{' '}{t('from')}{' '}{formatDate(data.date)}
    </button>
  );
}

export default function MoneyInput({ label, value, onChange, required, allowPaid = true }) {
  const id = useId();
  const set = (changes) => onChange({ ...value, ...changes });
  const foreign = value.currency !== 'IDR';

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <div className="flex gap-2">
        <Select
          label={t('{label} currency', { label })}
          hideLabel
          className="w-28 shrink-0"
          value={value.currency}
          onChange={(currency) => set({ currency, fxRate: '', amountIdr: '' })}
          options={[...new Set([...CURRENCIES, value.currency])].map((code) => [code, code])}
        />
        <input
          id={id}
          className={INPUT}
          inputMode="decimal"
          required={required}
          value={value.amount}
          onChange={(e) => set({ amount: e.target.value.trim() })}
        />
      </div>

      {foreign && (
        <div className="mt-2 space-y-2">
          {allowPaid && (
            <div className="flex gap-4 text-xs font-semibold" role="radiogroup" aria-label={t('{label} conversion', { label })}>
              {[['RATE', t('Exchange rate')], ['IDR_PAID', t('Rupiah paid')]].map(([mode, text]) => (
                <label key={mode} className="flex items-center gap-1.5">
                  <input type="radio" name={`${id}-mode`} checked={value.mode === mode} onChange={() => set({ mode })} />
                  {text}
                </label>
              ))}
            </div>
          )}
          {value.mode === 'RATE' ? (
            <>
              <input
                aria-label={t('Rupiah for 1 {currency}', { currency: value.currency })}
                placeholder={t('Rupiah for 1 {currency}', { currency: value.currency })}
                className={INPUT}
                inputMode="decimal"
                required={required || Boolean(value.amount)}
                value={value.fxRate}
                onChange={(e) => set({ fxRate: e.target.value.trim() })}
              />
              <LastRate currency={value.currency} onUse={(fxRate) => set({ fxRate })} />
            </>
          ) : (
            <input
              aria-label={t('Total rupiah paid')}
              placeholder={t('Total rupiah paid')}
              className={INPUT}
              inputMode="decimal"
              required
              value={value.amountIdr}
              onChange={(e) => set({ amountIdr: e.target.value.trim() })}
            />
          )}
          <p className="text-xs text-muted-ink" aria-live="polite">
            {preview(value)}
          </p>
        </div>
      )}
    </div>
  );
}

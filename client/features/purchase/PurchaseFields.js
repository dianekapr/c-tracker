'use client';

import MoneyInput, { BLANK_MONEY, moneyFrom, moneyPayload } from '@/components/ui/MoneyInput';
import { todayDate } from '@/lib/format';
import { INPUT } from '@/lib/styles';
import { t } from '@/lib/i18n';

export const blankPurchase = (seller = '') => ({
  purchasedOn: todayDate(),
  seller,
  platform: '',
  notes: '',
  price: BLANK_MONEY,
  extras: [],
});

export function purchaseFrom(purchase) {
  const item = purchase.costs.find((line) => line.kind === 'ITEM');
  return {
    purchasedOn: purchase.purchasedOn,
    seller: purchase.seller ?? '',
    platform: purchase.platform ?? '',
    notes: purchase.notes ?? '',
    price: moneyFrom(item),
    extras: purchase.costs
      .filter((line) => line !== item)
      .map((line) => ({ key: line.id, kind: line.kind, label: line.label ?? '', money: moneyFrom(line) })),
  };
}

export const purchasePayload = ({ price, extras, ...details }) => ({
  ...details,
  costs: [
    { kind: 'ITEM', ...moneyPayload(price) },
    ...extras.map(({ kind, label, money }) => ({ kind, label, ...moneyPayload(money) })),
  ],
});

export default function PurchaseFields({ value, onChange }) {
  const set = (key, next) => onChange({ ...value, [key]: next });
  const setExtra = (key, changes) =>
    set('extras', value.extras.map((extra) => (extra.key === key ? { ...extra, ...changes } : extra)));
  const input = (key, label, props) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      <input className={INPUT} value={value[key]} onChange={(e) => set(key, e.target.value)} {...props} />
    </label>
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {input('purchasedOn', t('Purchase date'), { type: 'date', required: true, max: todayDate() })}
      <MoneyInput label={t('Item price')} required value={value.price} onChange={(price) => set('price', price)} />
      {input('seller', t('Seller'), { maxLength: 160 })}
      {input('platform', t('Platform'), { maxLength: 80 })}

      {value.extras.map((extra) => (
        <div key={extra.key} className="rounded-xl border border-dashed border-line-strong p-3 sm:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">
                {extra.kind === 'SHIPPING' ? t('Shipping note (optional)') : t('What it was for')}
              </span>
              <input className={INPUT} maxLength={80} value={extra.label} onChange={(e) => setExtra(extra.key, { label: e.target.value })} />
            </label>
            <MoneyInput
              label={extra.kind === 'SHIPPING' ? t('Shipping cost') : t('Extra cost')}
              required
              value={extra.money}
              onChange={(money) => setExtra(extra.key, { money })}
            />
          </div>
          <button
            type="button"
            className="mt-2 text-xs font-semibold text-danger-ink underline"
            onClick={() => set('extras', value.extras.filter((e) => e !== extra))}
          >
            {t('Remove this line')}
          </button>
        </div>
      ))}
      {value.extras.length < 9 && (
        <div className="flex gap-4 sm:col-span-2">
          {[['SHIPPING', t('+ Shipping')], ['OTHER', t('+ Other cost')]].map(([kind, text]) => (
            <button
              key={kind}
              type="button"
              className="text-sm font-semibold text-navy underline"
              onClick={() =>
                set('extras', [...value.extras, { key: crypto.randomUUID(), kind, label: '', money: BLANK_MONEY }])
              }
            >
              {text}
            </button>
          ))}
        </div>
      )}

      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-semibold">{t('Purchase notes')}</span>
        <textarea className={INPUT} rows={2} maxLength={2000} value={value.notes} onChange={(e) => set('notes', e.target.value)} />
      </label>
    </div>
  );
}

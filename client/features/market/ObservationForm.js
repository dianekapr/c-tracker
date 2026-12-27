'use client';

import Select from '@/components/ui/Select';
import { useState } from 'react';
import MoneyInput, { BLANK_MONEY, moneyFrom, moneyPayload } from '@/components/ui/MoneyInput';
import { useToast } from '@/components/ui/Toast';
import { CONDITION_LABELS, todayDate } from '@/lib/format';
import { sourceFromLink } from '@/lib/listing-link';
import { BUTTON, INPUT } from '@/lib/styles';
import { apiPatch, apiPost } from '@/services/api';
import { t } from '@/lib/i18n';

// With `listing`, it records the sale that listing ended in.
export default function ObservationForm({ itemId, observation, listing, sources, onDone, onCancel }) {
  const toast = useToast();
  const from = observation ?? listing;
  const [values, setValues] = useState(() => ({
    type: observation?.type ?? (listing ? 'SALE' : 'LISTING'),
    observedOn: observation?.observedOn ?? todayDate(),
    // Blank when it came from the link, so it follows a changed link.
    source: from && from.source !== sourceFromLink(from.listingUrl) ? from.source : '',
    listingUrl: from?.listingUrl ?? '',
    condition: from?.condition ?? 'UNSPECIFIED',
    notes: observation?.notes ?? '',
  }));
  const [price, setPrice] = useState(() => (from ? moneyFrom(from) : BLANK_MONEY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sale = values.type === 'SALE';
  const fromLink = sourceFromLink(values.listingUrl);
  const set = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const { type, ...rest } = values;
    const body = {
      ...rest,
      source: rest.source.trim() || fromLink,
      price: moneyPayload(price),
    };
    let result;
    if (observation) result = await apiPatch(`/observations/${observation.id}`, body);
    else if (listing) result = await apiPost(`/observations/${listing.id}/sold`, body);
    else result = await apiPost(`/items/${itemId}/observations`, { ...body, type });
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    toast(observation ? t('Price updated') : listing ? t('Marked as sold') : t('Price recorded'));
    onDone();
  }

  const field = (label, control, wide) => (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {control}
    </label>
  );
  const bind = (key) => ({ className: INPUT, value: values[key], onChange: (e) => set(key, e.target.value) });
  const picker = (key, label, labels) => (
    <Select label={label} value={values[key]} options={Object.entries(labels)} onChange={(value) => set(key, value)} />
  );

  return (
    <form onSubmit={submit} className="mt-3 rounded-xl bg-sky p-4">
      {listing && (
        <p className="mb-4 text-sm font-semibold">
          {t('Sold? Check the price and the date, then save.')}
        </p>
      )}
      {!from && (
        <fieldset className="mb-4">
          <legend className="mb-1 text-sm font-semibold">{t('Is it sold?')}</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {[
              ['LISTING', t('On sale')],
              ['SALE', t('Sold')],
            ].map(([value, title]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="type" checked={values.type === value} onChange={() => set('type', value)} />
                <strong>{title}</strong>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyInput label={sale ? t('Sold for') : t('Price')} required allowPaid={false} value={price} onChange={setPrice} />
        {field(sale ? t('Sale date') : t('Date'), <input type="date" required max={todayDate()} {...bind('observedOn')} />)}
        {picker('condition', t('Condition'), CONDITION_LABELS)}
        {field(t('Link'), <input type="url" maxLength={2000} placeholder={t('Paste the product link')} {...bind('listingUrl')} />, true)}
        {field(
          fromLink ? t('Source (optional)') : t('Source (needed without a link)'),
          <input
            required={!fromLink}
            maxLength={80}
            list="price-sources"
            placeholder={fromLink ? t('{source}, from the link', { source: fromLink }) : t('Where you saw it')}
            {...bind('source')}
          />,
          true,
        )}
        {field(t('Notes'), <textarea rows={2} maxLength={2000} {...bind('notes')} />, true)}
      </div>
      <datalist id="price-sources">
        {sources.map((source) => (
          <option key={source} value={source} />
        ))}
      </datalist>
      <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">
        {error}
      </p>
      <div className="mt-2 flex gap-3">
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? t('Saving…') : t('Save price')}
        </button>
        <button type="button" className={BUTTON.secondary} onClick={onCancel}>
          {t('Cancel')}
        </button>
      </div>
    </form>
  );
}

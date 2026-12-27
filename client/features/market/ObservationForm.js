'use client';

import Select from '@/components/ui/Select';
import { useState } from 'react';
import MoneyInput, { BLANK_MONEY, moneyFrom, moneyPayload } from '@/components/ui/MoneyInput';
import { useToast } from '@/components/ui/Toast';
import { CONDITION_LABELS, LISTING_STATUS_LABELS, todayDate } from '@/lib/format';
import { sourceFromLink } from '@/lib/listing-link';
import { BUTTON, INPUT } from '@/lib/styles';
import { apiPatch, apiPost } from '@/services/api';

// With `listing`, it records the sale that listing ended in.
export default function ObservationForm({ itemId, observation, listing, sources, onDone, onCancel }) {
  const toast = useToast();
  const from = observation ?? listing;
  const [values, setValues] = useState(() => ({
    type: observation?.type ?? (listing ? 'SALE' : 'LISTING'),
    status: observation?.status ?? 'ACTIVE',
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
    const { type, status, ...rest } = values;
    const body = {
      ...rest,
      source: rest.source.trim() || fromLink,
      price: moneyPayload(price),
      ...(type === 'LISTING' && { status }),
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
    toast(observation ? 'Price updated' : listing ? 'Marked as sold' : 'Price recorded');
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
          Sold? Check the price and the date, then save. It counts towards the value.
        </p>
      )}
      {!from && (
        <fieldset className="mb-4">
          <legend className="mb-1 text-sm font-semibold">What did you see?</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {[
              ['LISTING', 'A listing', 'still on sale, not counted'],
              ['SALE', 'A completed sale', 'counts towards the value'],
            ].map(([value, title, hint]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="type" checked={values.type === value} onChange={() => set('type', value)} />
                <span>
                  <strong>{title}</strong> <span className="text-muted-ink">({hint})</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyInput label={sale ? 'Sold for' : 'Asking price'} required allowPaid={false} value={price} onChange={setPrice} />
        {field(sale ? 'Sale date' : 'Date seen', <input type="date" required max={todayDate()} {...bind('observedOn')} />)}
        {!sale && picker('status', 'Listing status', LISTING_STATUS_LABELS)}
        {picker('condition', 'Condition', CONDITION_LABELS)}
        {field('Link', <input type="url" maxLength={2000} placeholder="Paste the product link" {...bind('listingUrl')} />, true)}
        {field(
          fromLink ? 'Source (optional)' : 'Source (needed without a link)',
          <input
            required={!fromLink}
            maxLength={80}
            list="price-sources"
            placeholder={fromLink ? `${fromLink}, from the link` : 'Where you saw it'}
            {...bind('source')}
          />,
          true,
        )}
        {field('Notes', <textarea rows={2} maxLength={2000} {...bind('notes')} />, true)}
      </div>
      <datalist id="price-sources">
        {sources.map((source) => (
          <option key={source} value={source} />
        ))}
      </datalist>
      {!sale && values.status === 'SOLD' && (
        <p className="mt-3 text-sm">
          A listing marked sold still does not count. If you know the price it sold for, record a
          completed sale too.
        </p>
      )}
      <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">
        {error}
      </p>
      <div className="mt-2 flex gap-3">
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? 'Saving…' : 'Save price'}
        </button>
        <button type="button" className={BUTTON.secondary} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

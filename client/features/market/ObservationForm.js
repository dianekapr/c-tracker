'use client';

import { useState } from 'react';
import MoneyInput, { BLANK_MONEY, moneyFrom, moneyPayload } from '@/components/ui/MoneyInput';
import { useToast } from '@/components/ui/Toast';
import { CONDITION_LABELS, LISTING_STATUS_LABELS, todayDate } from '@/lib/format';
import { BUTTON, INPUT } from '@/lib/styles';
import { apiPatch, apiPost } from '@/services/api';

export default function ObservationForm({ itemId, observation, sources, onDone, onCancel }) {
  const toast = useToast();
  const [values, setValues] = useState(() => ({
    type: observation?.type ?? 'SALE',
    status: observation?.status ?? 'ACTIVE',
    observedOn: observation?.observedOn ?? todayDate(),
    source: observation?.source ?? '',
    listingUrl: observation?.listingUrl ?? '',
    condition: observation?.condition ?? 'UNSPECIFIED',
    notes: observation?.notes ?? '',
  }));
  const [price, setPrice] = useState(() => (observation ? moneyFrom(observation) : BLANK_MONEY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sale = values.type === 'SALE';
  const set = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const { type, status, ...rest } = values;
    const body = { ...rest, price: moneyPayload(price), ...(type === 'LISTING' && { status }) };
    const result = observation
      ? await apiPatch(`/observations/${observation.id}`, body)
      : await apiPost(`/items/${itemId}/observations`, { ...body, type });
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    toast(observation ? 'Price updated' : 'Price recorded');
    onDone();
  }

  const field = (label, control, wide) => (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {control}
    </label>
  );
  const bind = (key) => ({ className: INPUT, value: values[key], onChange: (e) => set(key, e.target.value) });
  const options = (labels) =>
    Object.entries(labels).map(([value, text]) => (
      <option key={value} value={value}>
        {text}
      </option>
    ));

  return (
    <form onSubmit={submit} className="mt-3 rounded-xl bg-cream p-4">
      {!observation && (
        <fieldset className="mb-4">
          <legend className="mb-1 text-sm font-semibold">What did you see?</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {[
              ['SALE', 'A completed sale', 'counts towards the value'],
              ['LISTING', 'A listing', 'asking price, not counted'],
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
        {field('Source', <input required maxLength={80} list="price-sources" placeholder="Where you saw it" {...bind('source')} />)}
        {!sale && field('Listing status', <select {...bind('status')}>{options(LISTING_STATUS_LABELS)}</select>)}
        {field('Condition', <select {...bind('condition')}>{options(CONDITION_LABELS)}</select>)}
        {field('Link (optional)', <input type="url" maxLength={2000} placeholder="https://" {...bind('listingUrl')} />, true)}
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

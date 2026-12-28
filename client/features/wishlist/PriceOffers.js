'use client';

import { useState } from 'react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import ListingLink from '@/components/ui/ListingLink';
import MoneyInput, { BLANK_MONEY, moneyFrom, moneyPayload } from '@/components/ui/MoneyInput';
import SectionHeading from '@/components/ui/SectionHeading';
import Select from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { CONDITION_LABELS, formatIdr, formatOriginal, trimDecimal } from '@/lib/format';
import { t } from '@/lib/i18n';
import { sourceFromLink } from '@/lib/listing-link';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { apiDelete, apiPatch, apiPost } from '@/services/api';

function OfferForm({ wishId, offer, onDone, onCancel }) {
  const toast = useToast();
  const [values, setValues] = useState(() => ({
    listingUrl: offer?.listingUrl ?? '',
    // Blank when it came from the link, so it follows a changed link.
    source: offer && offer.source !== sourceFromLink(offer.listingUrl) ? offer.source : '',
    shippingIdr: trimDecimal(offer?.shippingIdr),
    condition: offer?.condition ?? 'UNSPECIFIED',
    notes: offer?.notes ?? '',
  }));
  const [price, setPrice] = useState(() => (offer ? moneyFrom(offer) : BLANK_MONEY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fromLink = sourceFromLink(values.listingUrl);
  const set = (key, value) => setValues((current) => ({ ...current, [key]: value }));
  const bind = (key) => ({ className: INPUT, value: values[key], onChange: (e) => set(key, e.target.value) });

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body = { ...values, source: values.source.trim() || fromLink, price: moneyPayload(price) };
    const result = offer
      ? await apiPatch(`/wishlist-offers/${offer.id}`, body)
      : await apiPost(`/wishlist/${wishId}/offers`, body);
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    toast(t('Offer saved'));
    onDone();
  }

  const field = (label, control, wide) => (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {control}
    </label>
  );

  return (
    <form onSubmit={submit} className="mt-3 rounded-xl bg-sky p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {field(t('Link'), <input type="url" maxLength={2000} placeholder={t('Paste the product link')} {...bind('listingUrl')} />, true)}
        <MoneyInput label={t('Price')} required allowPaid={false} value={price} onChange={setPrice} />
        {field(t('Shipping in rupiah (optional)'), <input inputMode="decimal" {...bind('shippingIdr')} />)}
        <Select
          label={t('Condition')}
          value={values.condition}
          options={Object.entries(CONDITION_LABELS)}
          onChange={(condition) => set('condition', condition)}
        />
        {field(
          fromLink ? t('Source (optional)') : t('Source (needed without a link)'),
          <input
            required={!fromLink}
            maxLength={80}
            placeholder={fromLink ? t('{source}, from the link', { source: fromLink }) : t('Where you saw it')}
            {...bind('source')}
          />,
        )}
        {field(t('Notes'), <textarea rows={2} maxLength={2000} {...bind('notes')} />, true)}
      </div>
      <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">
        {error}
      </p>
      <div className="mt-2 flex gap-3">
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? t('Saving…') : t('Save offer')}
        </button>
        <button type="button" className={BUTTON.secondary} onClick={onCancel}>
          {t('Cancel')}
        </button>
      </div>
    </form>
  );
}

// The total against what the person hopes to pay.
function againstTarget(offer, target) {
  if (!target) return null;
  const gap = Math.round(Number(offer.totalIdr) - Number(target.amountIdr));
  if (gap > 0) return [t('{amount} over target', { amount: formatIdr(gap) }), 'text-danger-ink'];
  if (gap < 0) return [t('{amount} under target', { amount: formatIdr(-gap) }), 'text-success-ink'];
  return [t('Exactly the target'), 'text-success-ink'];
}

// `offers` is the request for this wish's offers; `open` is false once acquired.
export default function PriceOffers({ wish, offers, open }) {
  const toast = useToast();
  const [editing, setEditing] = useState(null); // 'new' or an offer id
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const rows = offers.data ?? [];
  const compared = rows.filter((offer) => !offer.gone);

  function saved() {
    setEditing(null);
    offers.reload();
  }

  async function act(request) {
    setBusy(true);
    const { ok, message } = await request;
    setBusy(false);
    setRemoving(null);
    if (!ok) return toast(message, 'error');
    saved();
  }

  const form = (offer) => <OfferForm wishId={wish.id} offer={offer} onDone={saved} onCancel={() => setEditing(null)} />;

  return (
    <section className={PANEL} aria-labelledby="offers-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeading id="offers-heading" title={t('Compare prices')} className="!mb-0" />
        {open && editing !== 'new' && (
          <button type="button" className={BUTTON.secondary} onClick={() => setEditing('new')}>
            {t('Add an offer')}
          </button>
        )}
      </div>
      {editing === 'new' && form()}

      {offers.error ? (
        <p role="alert" className="mt-3 text-sm">
          {offers.error}{' '}
          <button type="button" className="font-semibold underline" onClick={offers.reload}>
            {t('Try again')}
          </button>
        </p>
      ) : !offers.data ? (
        <div className="mt-3 h-16 animate-pulse rounded-xl bg-sky" role="status" aria-label={t('Loading')} />
      ) : !rows.length && editing !== 'new' ? (
        <p className="mt-3">{t('No offers yet. Add the ones you find, and the cheapest comes first.')}</p>
      ) : (
        <ul>
          {rows.map((offer) => {
            const cheapest = compared.length > 1 && offer === compared[0];
            const verdict = !offer.gone && againstTarget(offer, wish.target);
            return (
              <li key={offer.id} className="border-b border-dashed border-line py-3 last:border-0">
                {editing === offer.id ? (
                  form(offer)
                ) : (
                  <div className={offer.gone ? 'text-muted-ink' : ''}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {cheapest && (
                            <span className="mr-2 rounded bg-sun px-1.5 py-0.5 text-[11px] font-bold text-on-sun">{t('Cheapest')}</span>
                          )}
                          {offer.gone && (
                            <span className="mr-2 rounded border border-dashed border-line-strong px-1.5 py-0.5 text-[11px] font-semibold">
                              {t('No longer available')}
                            </span>
                          )}
                          {offer.source}
                        </p>
                        {offer.condition !== 'UNSPECIFIED' && (
                          <p className="text-sm text-muted-ink">{CONDITION_LABELS[offer.condition]}</p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={`font-display text-lg font-semibold ${offer.gone ? 'line-through' : 'text-navy'}`}>
                          {formatIdr(offer.totalIdr)}
                        </p>
                        {(offer.shippingIdr !== null || offer.currency !== 'IDR') && (
                          <p className="text-xs text-muted-ink">
                            {offer.currency === 'IDR' ? formatIdr(offer.amountIdr) : `${formatIdr(offer.amountIdr)} (${formatOriginal(offer)})`}
                            {offer.shippingIdr !== null && <> + {t('shipping')} {formatIdr(offer.shippingIdr)}</>}
                          </p>
                        )}
                        {verdict && <p className={`text-xs font-semibold ${verdict[1]}`}>{verdict[0]}</p>}
                      </div>
                    </div>
                    {offer.listingUrl && <ListingLink url={offer.listingUrl} source={offer.source} />}
                    {offer.notes && <p className="mt-1 whitespace-pre-wrap text-sm">{offer.notes}</p>}
                    {open && (
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-semibold">
                        <button
                          type="button"
                          className={BUTTON.secondary}
                          disabled={busy}
                          onClick={() => act(apiPatch(`/wishlist-offers/${offer.id}`, { gone: !offer.gone }))}
                        >
                          {offer.gone ? t('Available again') : t('No longer available')}
                        </button>
                        <button type="button" className="text-navy underline" onClick={() => setEditing(offer.id)}>
                          {t('Edit')}
                        </button>
                        <button type="button" className="text-danger-ink underline" onClick={() => setRemoving(offer)}>
                          {t('Remove')}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        title={t('Remove this offer?')}
        confirmLabel={t('Remove offer')}
        busy={busy}
        onConfirm={() => act(apiDelete(`/wishlist-offers/${removing.id}`))}
        onClose={() => setRemoving(null)}
      >
        {t('It is deleted for good.')}
      </ConfirmDialog>
    </section>
  );
}

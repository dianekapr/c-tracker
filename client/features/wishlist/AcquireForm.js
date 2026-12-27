'use client';

import Select from '@/components/ui/Select';
import PageHeader from '@/components/ui/PageHeader';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import PurchaseFields, { blankPurchase, purchasePayload } from '@/features/purchase/PurchaseFields';
import { useApi } from '@/hooks/useApi';
import { BLANK_MONEY, moneyFrom } from '@/components/ui/MoneyInput';
import { CONDITION_LABELS, formatIdr, trimDecimal } from '@/lib/format';
import { describeListingLink } from '@/lib/listing-link';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { apiPost } from '@/services/api';
import { t } from '@/lib/i18n';

// The purchase as that offer would make it; the person can still change it.
function purchaseFromOffer(offer, wish) {
  const [, shop] = describeListingLink(offer.listingUrl ?? '').site.split(' · ');
  return {
    ...blankPurchase(shop ?? wish.preferredSeller ?? ''),
    platform: offer.source,
    notes: offer.listingUrl ?? '',
    price: moneyFrom(offer),
    extras: offer.shippingIdr
      ? [{ key: offer.id, kind: 'SHIPPING', label: '', money: { ...BLANK_MONEY, amount: trimDecimal(offer.shippingIdr) } }]
      : [],
  };
}

function Form({ wish, offers }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(wish.name);
  const [condition, setCondition] = useState('UNSPECIFIED');
  const [notes, setNotes] = useState(wish.notes ?? '');
  const [paid, setPaid] = useState(true);
  const [purchase, setPurchase] = useState(() => blankPurchase(wish.preferredSeller ?? ''));
  const [busy, setBusy] = useState(false);
  const [offerId, setOfferId] = useState('');

  function choose(id) {
    setOfferId(id);
    const offer = offers.find((entry) => entry.id === id);
    setPurchase(offer ? purchaseFromOffer(offer, wish) : blankPurchase(wish.preferredSeller ?? ''));
    if (offer) setCondition(offer.condition);
  }
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const result = await apiPost(`/wishlist/${wish.id}/acquire`, {
      name,
      condition,
      notes,
      ...(paid && { purchase: purchasePayload(purchase) }),
    });
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    toast(t('Filed in your archive. Add your own photos with Edit.'));
    router.replace(`/items/${result.body.data.id}`);
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl space-y-6">
      <PageHeader title={t('Move to collection')} />
      <div className={`${PANEL} grid gap-4 sm:grid-cols-2`}>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t('Item name')}</span>
          <input className={INPUT} required maxLength={160} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <Select
          label={t('Condition')}
          value={condition}
          onChange={setCondition}
          options={Object.entries(CONDITION_LABELS)}
        />
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold">{t('Notes')}</span>
          <textarea className={INPUT} rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
      </div>

      <div className={PANEL}>
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
          {t('Record what I paid')}
        </label>
        {paid ? (
          <div className="mt-4 space-y-4">
            {offers.length > 0 && (
              <Select
                label={t('Which offer did you buy?')}
                value={offerId}
                onChange={choose}
                options={[
                  ['', t('None of these')],
                  ...offers.map((offer) => [offer.id, `${offer.source} · ${formatIdr(offer.totalIdr)}`]),
                ]}
              />
            )}
            <PurchaseFields value={purchase} onChange={setPurchase} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-ink">{t('The cost will show as unknown until you add a purchase.')}</p>
        )}
      </div>

      <p role="alert" className="text-sm font-semibold text-danger-ink">
        {error}
      </p>
      <div className="flex gap-3">
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? t('Filing…') : t('Move to collection')}
        </button>
        <Link href={`/wishlist/${wish.id}`} className={BUTTON.secondary}>
          {t('Cancel')}
        </Link>
      </div>
    </form>
  );
}

export default function AcquireForm() {
  const { id } = useParams();
  const { data: wish, error } = useApi(`/wishlist/${id}`);
  const offers = useApi(`/wishlist/${id}/offers`);

  if (error || wish?.status === 'ACQUIRED') {
    return (
      <EmptyState title={t('Nothing to move')} line={error || t('This one is already in your collection.')}>
        <Link href="/wishlist" className={BUTTON.secondary}>
          {t('Back to the wishlist')}
        </Link>
      </EmptyState>
    );
  }
  if (!wish || (!offers.data && !offers.error)) return <div className="h-96 animate-pulse rounded-card bg-surface" role="status" aria-label={t('Loading')} />;
  // Offers already marked gone may still be the one that was bought, so all are listed.
  return <Form wish={wish} offers={offers.data ?? []} />;
}

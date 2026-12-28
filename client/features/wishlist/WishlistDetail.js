'use client';

import { WISH_STATUS_TAGS } from '@/lib/palette';
import SectionHeading from '@/components/ui/SectionHeading';
import { BackIcon } from '@/components/ui/Icons';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import EmptyState from '@/components/ui/EmptyState';
import Money from '@/components/ui/Money';
import { useToast } from '@/components/ui/Toast';
import FlipCard from '@/features/item/FlipCard';
import ImageFields from '@/features/item/ImageFields';
import { useApi } from '@/hooks/useApi';
import { ACTIVITY_LABELS, WISH_STATUS_LABELS } from '@/lib/format';
import { BUTTON, PANEL } from '@/lib/styles';
import { apiDelete, apiUpload } from '@/services/api';
import { wishImageUrl } from './WishlistView';
import { t } from '@/lib/i18n';
import MarketSearch from '@/features/market/MarketSearch';
import PriceOffers from './PriceOffers';

export default function WishlistDetail() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const { data: wish, error, status, reload } = useApi(`/wishlist/${id}`);
  const offers = useApi(`/wishlist/${id}/offers`);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState(0);

  if (!wish) {
    if (!error) return <div className="h-96 animate-pulse rounded-card bg-surface" role="status" aria-label={t('Loading')} />;
    const missing = status === 404 || status === 422;
    return (
      <EmptyState title={missing ? t('No such wish') : t('This page would not open')} line={missing ? t('That slip is gone.') : error}>
        {!missing && (
          <button type="button" className={BUTTON.primary} onClick={reload}>
            {t('Try again')}
          </button>
        )}
        <Link href="/wishlist" className={BUTTON.secondary}>
          {t('Back to the wishlist')}
        </Link>
      </EmptyState>
    );
  }

  const acquired = wish.status === 'ACQUIRED';

  async function upload(role, files) {
    setBusy(true);
    for (const file of files) {
      const result = await apiUpload(`/wishlist/${id}/images`, { file, role });
      if (!result.ok) toast(`${file.name}: ${result.message}`, 'error');
    }
    setBusy(false);
    reload();
  }

  async function removeImage(imageId) {
    const { ok, message } = await apiDelete(`/wishlist-images/${imageId}`);
    if (ok) reload();
    else toast(message, 'error');
  }

  async function remove() {
    setBusy(true);
    const { ok, message } = await apiDelete(`/wishlist/${id}`);
    if (ok) {
      toast(t('{name} was removed from the wishlist', { name: wish.name }));
      router.replace('/wishlist');
      return;
    }
    setBusy(false);
    setConfirming(false);
    toast(message, 'error');
  }

  const card = wish.category.slug === 'photocard';
  const side = (role) => {
    const image = wish.images.find((i) => i.role === role);
    return image && wishImageUrl(image.id, 'full');
  };

  const rows = [
    [t('Category'), t(wish.category.name)],
    [t('Activity'), ACTIVITY_LABELS[wish.activity]],
    [t('Preferred seller'), wish.preferredSeller],
    [t('Notes'), wish.notes && <span className="whitespace-pre-wrap">{wish.notes}</span>],
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/wishlist" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline">
        <BackIcon className="size-4" />
        {t('Back to the wishlist')}
      </Link>
      <header>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${WISH_STATUS_TAGS[wish.status]}`}>
          {WISH_STATUS_LABELS[wish.status]}
        </span>
        <h1 className="mt-3 break-words font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-navy sm:text-5xl">
          {wish.name}
        </h1>
        <p className="mt-1.5 text-base text-ocean-ink">
          {wish.group.name} · {wish.member?.name ?? wish.unit?.name ?? t('Group')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          {!acquired && (
            <>
              <Link href={`/wishlist/${id}/acquire`} className={BUTTON.primary}>
                {t('I got it')}
              </Link>
              <Link href={`/wishlist/${id}/edit`} className={BUTTON.secondary}>
                {t('Edit')}
              </Link>
            </>
          )}
          {wish.acquiredItemId && (
            <Link href={`/items/${wish.acquiredItemId}`} className={BUTTON.primary}>
              {t('See it in your collection')}
            </Link>
          )}
          <button type="button" className={BUTTON.danger} onClick={() => setConfirming(true)}>
            {t('Remove')}
          </button>
        </div>
      </header>

      <section className={`${PANEL}`} aria-label={t('Details')}>
        <ArchiveLabel>{t('Target price')}</ArchiveLabel>
        <p className="text-2xl text-navy">{wish.target ? <Money value={wish.target} /> : t('Not set')}</p>
        <dl className="mt-4">
          {rows
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="grid grid-cols-[8rem_1fr] gap-3 border-t border-dashed border-line py-2.5">
                <dt className="text-sm text-muted-ink">{label}</dt>
                <dd className="break-words font-medium">{value}</dd>
              </div>
            ))}
        </dl>
      </section>

      <PriceOffers wish={wish} offers={offers} open={!acquired} />
      {!acquired && <MarketSearch key={wish.id} item={wish} urlFor={wishImageUrl} />}

      <section className={PANEL} aria-labelledby="refs-heading">
        <SectionHeading id="refs-heading" title={t('Photos')} />
        {card && (side('FRONT') || side('BACK')) && (
          <div className="mx-auto mb-5 max-w-56">
            <FlipCard name={wish.name} front={side('FRONT')} back={side('BACK')} turns={turns} onTurn={setTurns} />
          </div>
        )}
        <div aria-busy={busy}>
          <ImageFields
            slug={wish.category.slug}
            urlFor={wishImageUrl}
            existing={wish.images}
            removed={[]}
            added={[]}
            onAdd={upload}
            onRemoveExisting={removeImage}
          />
        </div>
      </section>

      <ConfirmDialog
        open={confirming}
        title={t('Remove this wish?')}
        confirmLabel={t('Remove wish')}
        busy={busy}
        onConfirm={remove}
        onClose={() => setConfirming(false)}
      >
        {t('The wish and its reference photos are deleted for good.')}
        {acquired && ` ${t('The item stays in your collection.')}`}
      </ConfirmDialog>
    </div>
  );
}

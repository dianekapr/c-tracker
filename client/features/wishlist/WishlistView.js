'use client';

import { WISH_STATUS_ACCENTS, WISH_STATUS_TAGS } from '@/lib/palette';
import Select from '@/components/ui/Select';
import PageHeader from '@/components/ui/PageHeader';
import { HeartIcon, PlusIcon } from '@/components/ui/Icons';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import FlipCard from '@/features/item/FlipCard';
import ActivityTag from '@/components/ui/ActivityTag';
import EmptyState from '@/components/ui/EmptyState';
import { useApi } from '@/hooks/useApi';
import { WISH_STATUS_LABELS, formatIdr } from '@/lib/format';
import { BUTTON, INPUT } from '@/lib/styles';
import { imageUrl } from '@/services/api';
import { t } from '@/lib/i18n';

export const wishImageUrl = (id, size) => imageUrl(id, size).replace('/images/', '/wishlist-images/');

const SLIP = 'group flex gap-4 rounded-card bg-surface/70 p-4 transition hover:-translate-y-1 hover:bg-surface';

// A photocard with a photo turns over where it lies, so only its text opens the
// wish. Everything else opens from anywhere on the card.
function Slip({ wish }) {
  const [turns, setTurns] = useState(0);
  const href = `/wishlist/${wish.id}`;
  const photo = (role) => {
    const image = wish.images.find((i) => i.role === role);
    return image && wishImageUrl(image.id, 'card');
  };
  const front = photo('FRONT');
  const back = photo('BACK');
  const flips = wish.category.slug === 'photocard' && Boolean(front || back);
  const main = photo('MAIN') ?? (wish.images[0] && wishImageUrl(wish.images[0].id, 'card'));

  const picture = flips ? (
    <div className="w-28 shrink-0 self-start">
      <FlipCard name={wish.name} front={front} back={back} turns={turns} onTurn={setTurns} />
    </div>
  ) : (
    <div className={`aspect-[2/3] w-28 shrink-0 self-start overflow-hidden rounded-2xl ${WISH_STATUS_ACCENTS[wish.status].mat}`}>
      {main ? (
        // eslint-disable-next-line @next/next/no-img-element -- private image
        <img src={main} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center text-coral-ink">
          <HeartIcon />
        </div>
      )}
    </div>
  );

  const caption = (
    <div className="min-w-0 flex-1">
      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${WISH_STATUS_TAGS[wish.status]}`}>
        {WISH_STATUS_LABELS[wish.status]}
      </span>
      <ActivityTag activity={wish.activity} className="ml-1" />
      <h3 className="mt-2 line-clamp-2 break-words font-extrabold leading-snug text-navy">{wish.name}</h3>
      <p className="truncate text-xs text-muted-ink">
        {wish.group.name} · {wish.member?.name ?? t(wish.category.name)}
      </p>
      {wish.notes && <p className="mt-1.5 line-clamp-2 text-sm text-coral-ink">{wish.notes}</p>}
      {wish.target && (
        <p className="mt-2 text-xs">
          {t('Target')}{' '}<span className="font-display text-sm font-semibold">{formatIdr(wish.target.amountIdr)}</span>
        </p>
      )}
    </div>
  );

  return flips ? (
    <div className={SLIP}>
      {picture}
      <Link href={href} className="min-w-0 flex-1 rounded-2xl">
        {caption}
      </Link>
    </div>
  ) : (
    <Link href={href} className={SLIP}>
      {picture}
      {caption}
    </Link>
  );
}

export default function WishlistView() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.toString();
  const wishes = useApi(`/wishlist${query ? `?${query}` : ''}`);
  const categories = useApi('/categories');
  const groups = useApi('/groups');

  function update(changes) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    router.replace(`/wishlist${next.size ? `?${next}` : ''}`, { scroll: false });
  }

  const select = (key, label, all, options) => (
    <Select
      label={label}
      value={params.get(key) ?? ''}
      onChange={(value) => update({ [key]: value })}
      options={[['', all], ...options]}
    />
  );

  const { page = 1, pageCount = 0, total } = wishes.meta ?? {};

  return (
    <>
      <PageHeader
        title={t('Wishlist')}
        note={total === undefined ? t('Counting…') : t(total === 1 ? '{total} wish written down' : '{total} wishes written down', { total })}
      >
        <Link href="/wishlist/new" className={BUTTON.primary}>
          <PlusIcon className="size-4" />
          {t('Add a wish')}
        </Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 px-1 lg:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t('Search')}</span>
          <input
            type="search"
            className={INPUT}
            maxLength={100}
            defaultValue={params.get('q') ?? ''}
            placeholder={t('Name, group or member')}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
        {select('status', t('Status'), t('Any status'), Object.entries(WISH_STATUS_LABELS))}
        {select('category', t('Category'), t('Any category'), (categories.data ?? []).map((c) => [c.slug, t(c.name)]))}
        {select('group', t('Group'), t('Any group'), (groups.data ?? []).filter((g) => g.inWishlist).map((g) => [g.id, g.name]))}
      </div>

      <section className="mt-8" aria-busy={wishes.loading} aria-label={t('Wishes')}>
        {wishes.error ? (
          <EmptyState title={t('The wishlist would not open')} line={wishes.error}>
            <button type="button" className={BUTTON.primary} onClick={wishes.reload}>
              {t('Try again')}
            </button>
          </EmptyState>
        ) : !wishes.data ? (
          <div className="h-40 animate-pulse rounded-card bg-surface" />
        ) : wishes.data.length ? (
          <div className="grid gap-x-5 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(19rem,1fr))]">
            {wishes.data.map((wish) => (
              <Slip key={wish.id} wish={wish} />
            ))}
          </div>
        ) : query ? (
          <EmptyState title={t('Nothing matches')} line={t('No wish fits those filters.')} />
        ) : (
          <EmptyState title={t('No wishes yet')} line={t('Write down the card you keep thinking about.')}>
            <Link href="/wishlist/new" className={BUTTON.primary}>
              {t('Add the first wish')}
            </Link>
          </EmptyState>
        )}
      </section>

      {pageCount > 1 && (
        <nav aria-label={t('Pages')} className="mt-8 flex items-center justify-center gap-4 text-sm">
          <button type="button" className={BUTTON.secondary} disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
            {t('Previous')}
          </button>
          <span className="font-display">
            {t('Page')}{' '}{page}{' '}{t('of')}{' '}{pageCount}
          </span>
          <button type="button" className={BUTTON.secondary} disabled={page >= pageCount} onClick={() => update({ page: String(page + 1) })}>
            {t('Next')}
          </button>
        </nav>
      )}
    </>
  );
}

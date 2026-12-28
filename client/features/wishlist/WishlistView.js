'use client';

import { WISH_STATUS_TAGS } from '@/lib/palette';
import Select from '@/components/ui/Select';
import PageHeader from '@/components/ui/PageHeader';
import { PlusIcon } from '@/components/ui/Icons';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import FlipCard from '@/features/item/FlipCard';
import ActivityTag from '@/components/ui/ActivityTag';
import CategoryTag from '@/components/ui/CategoryTag';
import { CARD, CARD_GRID, CardImage } from '@/features/collection/SpecimenCard';
import EmptyState from '@/components/ui/EmptyState';
import { useApi } from '@/hooks/useApi';
import { WISH_STATUS_LABELS, formatIdr } from '@/lib/format';
import { BUTTON, INPUT } from '@/lib/styles';
import { imageUrl } from '@/services/api';
import { t } from '@/lib/i18n';

export const wishImageUrl = (id, size) => imageUrl(id, size).replace('/images/', '/wishlist-images/');

// Laid out like a collection card: the picture, then its caption. A photocard
// turns over where it lies, so only its caption opens the wish.
function Slip({ wish }) {
  const [turns, setTurns] = useState(0);
  const href = `/wishlist/${wish.id}`;
  const photo = (image) => image && wishImageUrl(image.id, 'card');
  const role = (name) => photo(wish.images.find((image) => image.role === name));
  const flips = wish.category.slug === 'photocard';

  const picture = (
    <div className="relative">
      {flips ? (
        <FlipCard name={wish.name} front={role('FRONT')} back={role('BACK')} turns={turns} onTurn={setTurns} />
      ) : (
        <CardImage src={role('MAIN') ?? photo(wish.images[0])} alt="" category={wish.category.slug} />
      )}
      {/* Tags rest on the foot of the picture. */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex flex-wrap gap-1">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-card ${WISH_STATUS_TAGS[wish.status]}`}>
          {WISH_STATUS_LABELS[wish.status]}
        </span>
        <CategoryTag category={wish.category} className="shadow-card" />
        <ActivityTag activity={wish.activity} className="shadow-card" />
      </div>
    </div>
  );

  const caption = (
    <div className="flex flex-1 flex-col px-1 pt-3">
      <h3 className="line-clamp-2 break-words text-base font-extrabold leading-snug text-navy">{wish.name}</h3>
      <p className="mt-0.5 truncate text-xs text-muted-ink">
        {wish.group.name} · {wish.member?.name ?? wish.unit?.name ?? t('Group')}
      </p>
      {wish.target && (
        <p className="mt-auto pt-2 text-xs text-muted-ink">
          {t('Target')}{' '}
          <span className="font-display text-sm text-teal-ink">{formatIdr(wish.target.amountIdr)}</span>
        </p>
      )}
    </div>
  );

  return flips ? (
    <div className={CARD}>
      {picture}
      <Link href={href} className="flex flex-1 flex-col rounded-2xl">
        {caption}
      </Link>
    </div>
  ) : (
    <Link href={href} className={CARD}>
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

  // `resets` clears the filters that depend on this one.
  const select = (key, label, all, options, { resets, disabled } = {}) => (
    <Select
      label={label}
      value={params.get(key) ?? ''}
      disabled={disabled}
      onChange={(value) => update({ ...resets, [key]: value })}
      options={[['', all], ...options]}
    />
  );

  const group = (groups.data ?? []).find((g) => g.id === params.get('group'));
  const unit = group?.units.find((u) => u.id === params.get('unit'));
  const members = unit?.memberIds.length ? group.members.filter((m) => unit.memberIds.includes(m.id)) : group?.members;
  const names = (list = []) => list.map((entry) => [entry.id, entry.name]);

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

      <div className="grid grid-cols-2 gap-3 px-1 lg:grid-cols-3">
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
        {select('group', t('Group'), t('Any group'), (groups.data ?? []).filter((g) => g.inWishlist).map((g) => [g.id, g.name]), { resets: { unit: '', member: '' } })}
        {select('unit', t('Unit'), t('Any unit'), names(group?.units), { resets: { member: '' }, disabled: !group?.units.length })}
        {select('member', t('Member'), t('All members'), names(members), { disabled: !members?.length })}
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
          <div className={CARD_GRID}>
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

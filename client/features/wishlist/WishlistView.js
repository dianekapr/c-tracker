'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import EmptyState from '@/components/ui/EmptyState';
import { useApi } from '@/hooks/useApi';
import { WISH_STATUS_LABELS, formatIdr } from '@/lib/format';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { imageUrl } from '@/services/api';

export const wishImageUrl = (id, size) => imageUrl(id, size).replace('/images/', '/wishlist-images/');

function Slip({ wish }) {
  return (
    <Link
      href={`/wishlist/${wish.id}`}
      className="flex gap-4 rounded-card border border-dashed border-line-strong bg-surface p-4 shadow-card transition hover:-translate-y-1"
    >
      <div className="grid aspect-[2/3] w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-cream">
        {wish.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element -- private image
          <img src={wishImageUrl(wish.images[0].id, 'thumb')} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="font-accent text-xs italic text-muted-ink">No photo</span>
        )}
      </div>
      <div className="min-w-0">
        <span className="rounded bg-butter px-2 py-0.5 text-[11px] font-semibold text-ink">
          {WISH_STATUS_LABELS[wish.status]}
        </span>
        <h3 className="mt-2 truncate font-display font-semibold text-navy">{wish.name}</h3>
        <p className="truncate text-sm text-muted-ink">
          {wish.group.name} · {wish.member?.name ?? wish.category.name}
        </p>
        {wish.target && <p className="mt-1 text-sm font-medium">Target {formatIdr(wish.target.amountIdr)}</p>}
      </div>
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
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      <select className={INPUT} value={params.get(key) ?? ''} onChange={(e) => update({ [key]: e.target.value })}>
        <option value="">{all}</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  const { page = 1, pageCount = 0, total } = wishes.meta ?? {};

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <ArchiveLabel>Still looking</ArchiveLabel>
          <h1 className="font-display text-4xl font-bold tracking-tight text-navy sm:text-5xl">Wishlist</h1>
          <p className="mt-1 font-accent italic">
            {total === undefined ? 'Counting…' : `${total} ${total === 1 ? 'wish' : 'wishes'}`}
          </p>
        </div>
        <Link href="/wishlist/new" className={BUTTON.primary}>
          Add a wish
        </Link>
      </header>

      <div className={`${PANEL} grid gap-3 sm:grid-cols-4`}>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Search</span>
          <input
            type="search"
            className={INPUT}
            maxLength={100}
            defaultValue={params.get('q') ?? ''}
            placeholder="Name, group or member"
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
        {select('status', 'Status', 'Any status', Object.entries(WISH_STATUS_LABELS))}
        {select('category', 'Category', 'Any category', (categories.data ?? []).map((c) => [c.slug, c.name]))}
        {select('group', 'Group', 'Any group', (groups.data ?? []).map((g) => [g.id, g.name]))}
      </div>

      <section className="mt-6" aria-busy={wishes.loading} aria-label="Wishes">
        {wishes.error ? (
          <EmptyState title="The wishlist would not open" line={wishes.error}>
            <button type="button" className={BUTTON.primary} onClick={wishes.reload}>
              Try again
            </button>
          </EmptyState>
        ) : !wishes.data ? (
          <div className="h-40 animate-pulse rounded-card bg-line" />
        ) : wishes.data.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {wishes.data.map((wish) => (
              <Slip key={wish.id} wish={wish} />
            ))}
          </div>
        ) : query ? (
          <EmptyState title="Nothing matches" line="No wish fits those filters." />
        ) : (
          <EmptyState title="No wishes yet" line="Write down the card you keep thinking about.">
            <Link href="/wishlist/new" className={BUTTON.primary}>
              Add the first wish
            </Link>
          </EmptyState>
        )}
      </section>

      {pageCount > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
          <button type="button" className={BUTTON.secondary} disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
            Previous
          </button>
          <span className="font-display">
            Page {page} of {pageCount}
          </span>
          <button type="button" className={BUTTON.secondary} disabled={page >= pageCount} onClick={() => update({ page: String(page + 1) })}>
            Next
          </button>
        </nav>
      )}
    </>
  );
}

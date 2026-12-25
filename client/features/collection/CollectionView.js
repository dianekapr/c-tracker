'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import EmptyState from '@/components/ui/EmptyState';
import { useApi } from '@/hooks/useApi';
import { BUTTON, PANEL } from '@/lib/styles';
import Filters from './Filters';
import SpecimenCard from './SpecimenCard';

const GRID = 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4';
const SORT_ONLY = ['sort', 'order', 'page', 'priceBasis'];

// Filters live in the URL, so a view can be bookmarked and survives "back".
export default function CollectionView() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.toString();
  const items = useApi(`/items${query ? `?${query}` : ''}`);
  const categories = useApi('/categories');
  const groups = useApi('/groups');

  function update(changes) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    router.replace(`/collection${next.size ? `?${next}` : ''}`, { scroll: false });
  }

  const category = params.get('category') ?? '';
  const filtered = [...params.keys()].some((key) => !SORT_ONLY.includes(key));
  const tabs = [{ slug: '', name: 'Everything' }, ...(categories.data ?? [])];
  const { page = 1, pageCount = 0, total } = items.meta ?? {};

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <ArchiveLabel>The shelves</ArchiveLabel>
          <h1 className="font-display text-4xl font-bold tracking-tight text-navy sm:text-5xl">
            Collection
          </h1>
          <p className="mt-1 font-accent italic">
            {total === undefined ? 'Counting…' : `${total} ${total === 1 ? 'piece' : 'pieces'} on file`}
          </p>
        </div>
        <Link href="/items/new" className={BUTTON.primary}>
          File an item
        </Link>
      </header>

      <div className="flex gap-1 overflow-x-auto px-3" role="group" aria-label="Category">
        {tabs.map((tab) => (
          <button
            key={tab.slug}
            type="button"
            aria-pressed={category === tab.slug}
            onClick={() => update({ category: tab.slug })}
            className={`shrink-0 rounded-t-xl border border-b-0 px-4 py-2 text-sm font-semibold ${
              category === tab.slug
                ? 'border-line bg-surface text-navy'
                : 'border-transparent bg-line/60 hover:bg-line'
            }`}
          >
            {tab.name}
          </button>
        ))}
      </div>
      <div className={PANEL}>
        <Filters params={params} groups={groups.data ?? []} onChange={update} />
      </div>

      <section className="mt-6" aria-busy={items.loading} aria-label="Items">
        {items.error ? (
          <EmptyState title="The shelves would not open" line={items.error}>
            <button type="button" className={BUTTON.primary} onClick={items.reload}>
              Try again
            </button>
            <button type="button" className={BUTTON.secondary} onClick={() => router.replace('/collection')}>
              Clear filters
            </button>
          </EmptyState>
        ) : !items.data ? (
          <div className={GRID}>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="aspect-[2/3.6] animate-pulse rounded-card bg-line" />
            ))}
          </div>
        ) : items.data.length ? (
          <div className={`${GRID} transition-opacity ${items.loading ? 'opacity-60' : ''}`}>
            {items.data.map((item) => (
              <SpecimenCard key={item.id} item={item} />
            ))}
          </div>
        ) : filtered || page > 1 ? (
          <EmptyState title="Nothing matches" line="No sleeve here fits those filters.">
            <button type="button" className={BUTTON.secondary} onClick={() => router.replace('/collection')}>
              Clear filters
            </button>
          </EmptyState>
        ) : (
          <EmptyState title="Your archive is empty" line="Every collection starts with one card.">
            <Link href="/items/new" className={BUTTON.primary}>
              File the first item
            </Link>
          </EmptyState>
        )}
      </section>

      {pageCount > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
          <button
            type="button"
            className={BUTTON.secondary}
            disabled={page <= 1}
            onClick={() => update({ page: String(page - 1) })}
          >
            Previous
          </button>
          <span className="font-display">
            Page {page} of {pageCount}
          </span>
          <button
            type="button"
            className={BUTTON.secondary}
            disabled={page >= pageCount}
            onClick={() => update({ page: String(page + 1) })}
          >
            Next
          </button>
        </nav>
      )}
    </>
  );
}

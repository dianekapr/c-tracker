'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import EmptyState from '@/components/ui/EmptyState';
import { PlusIcon } from '@/components/ui/Icons';
import PageHeader from '@/components/ui/PageHeader';
import { useApi } from '@/hooks/useApi';
import { categoryColor } from '@/lib/palette';
import { BUTTON } from '@/lib/styles';
import Filters from './Filters';
import SpecimenCard from './SpecimenCard';

// Cards keep a sensible size however few there are: columns are never stretched
// to fill a row.
const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] sm:gap-5';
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
      <PageHeader
        label="The shelves · Archive index"
        title="Collection"
        note={total === undefined ? 'Counting…' : `${total} ${total === 1 ? 'piece' : 'pieces'} on file${filtered ? ' in this view' : ''}`}
      >
        <Link href="/items/new" className={BUTTON.primary}>
          <PlusIcon className="size-4" />
          File an item
        </Link>
      </PageHeader>

      {/* Index tabs that sit on top of the filter drawer. */}
      <div className="flex items-end gap-1 overflow-x-auto px-3 pt-1" role="group" aria-label="Category">
        {tabs.map((tab) => {
          const current = category === tab.slug;
          return (
            <button
              key={tab.slug}
              type="button"
              aria-pressed={current}
              onClick={() => update({ category: tab.slug })}
              className={`flex shrink-0 items-center gap-2 rounded-t-xl px-4 text-sm font-semibold transition-all focus-visible:-outline-offset-4 ${
                current
                  ? 'bg-navy py-3 text-white focus-visible:outline-butter'
                  : 'border border-b-0 border-line bg-surface/70 py-2 text-ink hover:bg-surface hover:py-2.5'
              }`}
            >
              <span className={`size-2 rounded-full ${current ? 'bg-butter' : tab.slug ? categoryColor(tab.slug).dot : 'bg-navy'}`} aria-hidden="true" />
              {tab.name}
            </button>
          );
        })}
      </div>
      <div className="rounded-card border border-line border-t-[3px] border-t-navy bg-surface p-4 shadow-card sm:p-5">
        <Filters params={params} groups={groups.data ?? []} onChange={update} />
      </div>

      <section className="mt-7" aria-busy={items.loading} aria-label="Items">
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
              <div key={i} className="aspect-[2/3.9] animate-pulse rounded-card bg-line" />
            ))}
          </div>
        ) : items.data.length ? (
          <div className={`${GRID} transition-opacity ${items.loading ? 'opacity-60' : ''}`}>
            {items.data.map((item) => (
              <SpecimenCard key={item.id} item={item} />
            ))}
            {!filtered && page === 1 && total < 4 && (
              // An invitation in an empty pocket, not a made-up item.
              <Link
                href="/items/new"
                className="group flex min-h-60 flex-col items-center justify-center rounded-card border-2 border-dashed border-line-strong/50 p-5 text-center transition-colors hover:border-navy hover:bg-surface/60"
              >
                <span className="grid size-11 place-items-center rounded-full bg-butter/40 text-navy transition-transform group-hover:rotate-90">
                  <PlusIcon />
                </span>
                <span className="mt-3 font-display font-semibold text-navy">An open sleeve</span>
                <span className="mt-1 font-accent text-sm italic text-muted-ink">Room for the next piece you file.</span>
              </Link>
            )}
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

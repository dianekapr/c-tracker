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
import { t } from '@/lib/i18n';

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
  const tabs = [{ slug: '', name: t('Everything') }, ...(categories.data ?? [])];
  const { page = 1, pageCount = 0, total } = items.meta ?? {};

  return (
    <>
      <PageHeader
        title={t('Collection')}
        note={total === undefined ? t('Counting…') : t(
              filtered
                ? total === 1 ? '{total} piece on file in this view' : '{total} pieces on file in this view'
                : total === 1 ? '{total} piece on file' : '{total} pieces on file',
              { total },
            )}
      >
        <Link href="/items/new" className={BUTTON.primary}>
          <PlusIcon className="size-4" />
          {t('File an item')}
        </Link>
      </PageHeader>

      <div className="mb-4 flex gap-2 overflow-x-auto p-1" role="group" aria-label={t('Category')}>
        {tabs.map((tab) => {
          const current = category === tab.slug;
          return (
            <button
              key={tab.slug}
              type="button"
              aria-pressed={current}
              onClick={() => update({ category: tab.slug })}
              className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:-outline-offset-4 ${
                current
                  ? tab.slug ? `${categoryColor(tab.slug).tag} shadow-card` : 'bg-navy text-white shadow-card'
                  : `${tab.slug ? categoryColor(tab.slug).mat : 'bg-surface'} hover:shadow-card`
              }`}
            >
              <span className={`size-2.5 rounded-full ${current ? 'bg-current' : tab.slug ? categoryColor(tab.slug).dot : 'bg-coral'}`} aria-hidden="true" />
              {t(tab.name)}
            </button>
          );
        })}
      </div>
      <div className="px-1">
        <Filters params={params} groups={(groups.data ?? []).filter((g) => g.inCollection)} onChange={update} />
      </div>

      <section className="mt-7" aria-busy={items.loading} aria-label={t('Items')}>
        {items.error ? (
          <EmptyState title={t('The shelves would not open')} line={items.error}>
            <button type="button" className={BUTTON.primary} onClick={items.reload}>
              {t('Try again')}
            </button>
            <button type="button" className={BUTTON.secondary} onClick={() => router.replace('/collection')}>
              {t('Clear filters')}
            </button>
          </EmptyState>
        ) : !items.data ? (
          <div className={GRID}>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="aspect-[2/3.9] animate-pulse rounded-card bg-surface" />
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
                className="group flex min-h-60 flex-col items-center justify-center rounded-3xl bg-surface/60 p-5 text-center transition-colors hover:bg-surface"
              >
                <span className="grid size-14 place-items-center rounded-full bg-coral text-on-coral transition-transform group-hover:rotate-90">
                  <PlusIcon />
                </span>
                <span className="mt-3 font-display font-semibold text-navy">{t('Add more')}</span>
              </Link>
            )}
          </div>
        ) : filtered || page > 1 ? (
          <EmptyState title={t('Nothing matches')} line={t('No sleeve here fits those filters.')}>
            <button type="button" className={BUTTON.secondary} onClick={() => router.replace('/collection')}>
              {t('Clear filters')}
            </button>
          </EmptyState>
        ) : (
          <EmptyState title={t('Your archive is empty')} line={t('Every collection starts with one card.')}>
            <Link href="/items/new" className={BUTTON.primary}>
              {t('File the first item')}
            </Link>
          </EmptyState>
        )}
      </section>

      {pageCount > 1 && (
        <nav aria-label={t('Pages')} className="mt-8 flex items-center justify-center gap-4 text-sm">
          <button
            type="button"
            className={BUTTON.secondary}
            disabled={page <= 1}
            onClick={() => update({ page: String(page - 1) })}
          >
            {t('Previous')}
          </button>
          <span className="font-display">
            {t('Page')}{' '}{page}{' '}{t('of')}{' '}{pageCount}
          </span>
          <button
            type="button"
            className={BUTTON.secondary}
            disabled={page >= pageCount}
            onClick={() => update({ page: String(page + 1) })}
          >
            {t('Next')}
          </button>
        </nav>
      )}
    </>
  );
}

'use client';

import SectionHeading from '@/components/ui/SectionHeading';
import PageHeader from '@/components/ui/PageHeader';
import { PlusIcon } from '@/components/ui/Icons';
import Link from 'next/link';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import Breakdown from '@/components/ui/Breakdown';
import Delta from '@/components/ui/Delta';
import EmptyState from '@/components/ui/EmptyState';
import ItemList from '@/components/ui/ItemList';
import { CardImage } from '@/features/collection/SpecimenCard';
import { useApi } from '@/hooks/useApi';
import { formatDate, formatIdr } from '@/lib/format';
import { BUTTON, PANEL } from '@/lib/styles';
import { imageUrl } from '@/services/api';
import { t } from '@/lib/i18n';

// Solid colour tiles, one accent each.
function Tile({ label, value, note, href, color }) {
  const card = `flex h-full min-w-0 flex-col justify-center rounded-card p-5 shadow-card sm:p-6 ${color}`;
  const body = (
    <>
      <ArchiveLabel className="!text-current">{label}</ArchiveLabel>
      <p className="mt-1 break-words font-display text-4xl">{value}</p>
      <p className="text-sm font-semibold">{note}</p>
    </>
  );
  return href ? (
    <Link href={href} className={`${card} transition hover:-translate-y-1 hover:shadow-lift`}>
      {body}
    </Link>
  ) : (
    <div className={card}>{body}</div>
  );
}

function Hero({ totals }) {
  const { valueIdr, valued, items, gainIdr, gainPercent, matched, low, stale } = totals;
  const caveats = [low && t('{low} low confidence', { low }), stale && t('{stale} stale', { stale })].filter(Boolean);
  return (
    <section className="relative rounded-card bg-ocean p-6 text-on-ocean shadow-card sm:col-span-2 lg:row-span-2 lg:p-8">
      <p className="eyebrow relative text-on-ocean">{t('Estimated value')}</p>
      <p className="relative mt-2 font-display text-4xl sm:text-5xl">
        {formatIdr(valueIdr) ?? t('Not enough price data')}
      </p>
      <p className="relative mt-1 text-sm font-semibold text-on-ocean">
        {valued
          ? [t(items === 1 ? 'From {valued} of {items} piece' : 'From {valued} of {items} pieces', { valued, items }), ...caveats].join(', ')
          : t('Record prices to see it.')}
      </p>
      <div className="relative mt-6 rounded-3xl bg-surface/85 p-4 text-ink backdrop-blur-xl">
        <p className="eyebrow text-muted-ink">{t('Unrealised profit or loss')}</p>
        {gainIdr === null ? (
          <p className="mt-1 text-sm">{t('Needs a purchase and a value.')}</p>
        ) : (
          <>
            <Delta amount={gainIdr} percent={gainPercent} className="text-2xl" />
            <p className="text-xs text-muted-ink">
              {t('On')}{' '}{matched} {matched === 1 ? t('piece') : t('pieces')}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

export default function DashboardView() {
  const { data, error, reload } = useApi('/dashboard');
  const allCategories = useApi('/categories');

  if (error) {
    return (
      <EmptyState title={t('The dashboard would not open')} line={error}>
        <button type="button" className={BUTTON.primary} onClick={reload}>
          {t('Try again')}
        </button>
      </EmptyState>
    );
  }
  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label={t('Loading')}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-36 animate-pulse rounded-card bg-surface" />
        ))}
      </div>
    );
  }

  const { totals, categories, recentItems, recentPrices, mostValuable } = data;

  return (
    <>
      <PageHeader title={t('Your archive')}>
        <Link href="/items/new" className={BUTTON.primary}>
          <PlusIcon className="size-4" />
          {t('Add a collection')}
        </Link>
      </PageHeader>

      {!totals.items ? (
        <EmptyState title={t('Nothing on the shelves yet')} line={t('Figures appear once you file your first piece.')}>
          <Link href="/items/new" className={BUTTON.primary}>
            {t('File the first item')}
          </Link>
        </EmptyState>
      ) : (
        <div className="min-w-0 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Hero totals={totals} />
            <Tile label={t('Pieces')} value={totals.items} note={t('on file')} href="/collection" color="bg-sun text-on-sun" />
            <Tile label={t('Wishlist')} value={totals.wishes} note={t('still looking')} href="/wishlist" color="bg-coral text-on-coral" />
            <div className="sm:col-span-2">
              <Tile
                color="bg-teal text-on-teal"
                label={t('Paid')}
                value={formatIdr(totals.costIdr) ?? t('Unknown')}
                note={t('{costed} of {items} recorded', { costed: totals.costed, items: totals.items })}
              />
            </div>
          </div>

          <section aria-labelledby="recent-heading">
            <SectionHeading id="recent-heading" title={t('Just filed')} />
            <ul className="flex gap-4 overflow-x-auto px-2 pb-4 pt-2">
              {recentItems.map((item) => (
                <li key={item.id} className="w-36 shrink-0">
                  <Link
                    href={`/items/${item.id}`}
                    className="group block rounded-3xl p-1 transition hover:bg-surface/70 hover:-translate-y-1"
                  >
                    <CardImage
                      src={item.coverImageId && imageUrl(item.coverImageId, 'thumb')}
                      alt=""
                      category={item.category.slug}
                    />
                    <p className="mt-2 truncate text-sm font-extrabold text-navy">{item.name}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
            <div className={PANEL}>
              <Breakdown
                title={t('By category')}
               
                rows={categories}
                slugs={Object.fromEntries((allCategories.data ?? []).map((c) => [c.name, c.slug]))}
              />
            </div>
            <div className="min-w-0 space-y-6">
              <div className={PANEL}>
                <ItemList
                  title={t('Latest prices')}
                 
                  empty={t('No market prices recorded yet.')}
                  rows={recentPrices.map((price) => ({
                    key: price.id,
                    itemId: price.itemId,
                    name: price.itemName,
                    note: `${price.type === 'SALE' ? t('Sold') : t('On sale')} · ${formatDate(price.observedOn)} · ${price.source}`,
                    figure: <span className="font-display font-semibold">{formatIdr(price.amountIdr)}</span>,
                  }))}
                />
              </div>
              <div className={PANEL}>
                <ItemList
                  title={t('Most valuable')}
                 
                  empty={t('No estimates yet.')}
                  rows={mostValuable.map((item) => ({
                    key: item.id,
                    itemId: item.id,
                    name: item.name,
                    note: item.group.name,
                    figure: <span className="font-display font-semibold">{formatIdr(item.valuation.valueIdr)}</span>,
                  }))}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

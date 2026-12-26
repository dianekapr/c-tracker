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
import StarMark from '@/components/ui/StarMark';
import { CardImage } from '@/features/collection/SpecimenCard';
import { useApi } from '@/hooks/useApi';
import { catalogLabel, formatDate, formatIdr } from '@/lib/format';
import { BUTTON, PANEL } from '@/lib/styles';
import { imageUrl } from '@/services/api';

// Solid colour blocks, one accent each.
function Tile({ label, value, note, href, color }) {
  const card = `flex h-full min-w-0 flex-col justify-center rounded-card p-5 text-on-coral shadow-card sm:p-6 ${color}`;
  const body = (
    <>
      <ArchiveLabel className="!text-on-coral">{label}</ArchiveLabel>
      <p className="mt-1 break-words font-display text-4xl font-bold tracking-tight">{value}</p>
      <p className="font-accent text-base italic">{note}</p>
    </>
  );
  return href ? (
    <Link href={href} className={`${card} transition hover:-translate-y-1 hover:-rotate-1 hover:shadow-lift`}>
      {body}
    </Link>
  ) : (
    <div className={card}>{body}</div>
  );
}

function Hero({ totals }) {
  const { valueIdr, valued, items, gainIdr, gainPercent, matched, low, stale } = totals;
  const caveats = [low && `${low} low confidence`, stale && `${stale} stale`].filter(Boolean);
  return (
    <section className="relative rounded-card bg-ocean p-6 text-white shadow-card sm:col-span-2 lg:row-span-2 lg:p-8">
      {/* A stitched inner edge, like a binder cover. */}
      <span className="pointer-events-none absolute inset-2 rounded-xl border-2 border-dashed border-white/40" aria-hidden="true" />
      <StarMark className="absolute right-6 top-6 size-10 rotate-12 text-sun" />
      <p className="eyebrow inline-block rounded-full bg-sun px-3 py-1 text-ink">Estimated value</p>
      <p className="mt-1 font-accent text-sm italic text-white">what the shelves might fetch</p>
      <p className="mt-2 font-display text-4xl font-bold sm:text-5xl">
        {formatIdr(valueIdr) ?? 'Not enough sales data'}
      </p>
      <p className="mt-1 text-sm text-white">
        {valued
          ? `Covers ${valued} of ${items} ${items === 1 ? 'piece' : 'pieces'}${caveats.length ? `, ${caveats.join(', ')}` : ''}. An estimate from completed sales.`
          : 'Record completed sales on your items to see an estimate.'}
      </p>
      <div className="relative mt-6 rounded-xl bg-surface p-4 text-ink">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-ink">Unrealised profit or loss</p>
        {gainIdr === null ? (
          <p className="mt-1 text-sm">Needs at least one item with both a purchase and a value.</p>
        ) : (
          <>
            <Delta amount={gainIdr} percent={gainPercent} className="text-2xl" />
            <p className="text-xs text-muted-ink">
              On the {matched} {matched === 1 ? 'piece' : 'pieces'} with both a purchase and a value.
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
      <EmptyState title="The dashboard would not open" line={error}>
        <button type="button" className={BUTTON.primary} onClick={reload}>
          Try again
        </button>
      </EmptyState>
    );
  }
  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="Loading">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-36 animate-pulse rounded-card bg-surface" />
        ))}
      </div>
    );
  }

  const { totals, categories, recentItems, recentPrices, mostValuable } = data;

  return (
    <>
      <PageHeader label="At a glance · Front page" title="Your archive" note="Notes from the shelves, as they stand today.">
        <Link href="/items/new" className={BUTTON.primary}>
          <PlusIcon className="size-4" />
          File an item
        </Link>
      </PageHeader>

      {!totals.items ? (
        <EmptyState title="Nothing on the shelves yet" line="Figures appear once you file your first piece.">
          <Link href="/items/new" className={BUTTON.primary}>
            File the first item
          </Link>
        </EmptyState>
      ) : (
        <div className="min-w-0 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Hero totals={totals} />
            <Tile label="Pieces" value={totals.items} note="on file" href="/collection" color="bg-sun" />
            <Tile label="Wishlist" value={totals.wishes} note="still looking" href="/wishlist" color="bg-coral" />
            <div className="sm:col-span-2">
              <Tile
                color="bg-teal"
                label="Paid"
                value={formatIdr(totals.costIdr) ?? 'Unknown'}
                note={`Purchases recorded for ${totals.costed} of ${totals.items}`}
              />
            </div>
          </div>

          <section aria-labelledby="recent-heading">
            <SectionHeading id="recent-heading" title="Just filed" note="Fresh from the sleeves" />
            <ul className="flex gap-4 overflow-x-auto border-b-[6px] border-ocean px-2 pb-4 pt-2">
              {recentItems.map((item, index) => (
                <li key={item.id} className={`w-36 shrink-0 ${index % 2 ? 'rotate-1' : '-rotate-1'}`}>
                  <Link
                    href={`/items/${item.id}`}
                    className="group block rounded-card border border-line bg-surface p-2 shadow-card transition hover:-translate-y-1 hover:shadow-lift"
                  >
                    <CardImage
                      src={item.coverImageId && imageUrl(item.coverImageId, 'thumb')}
                      alt=""
                      category={item.category.slug}
                    />
                    <p className="mt-2 truncate font-display text-sm font-semibold text-navy">{item.name}</p>
                    <p className="eyebrow text-ocean-ink">{catalogLabel(item.catalogNo)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
            <div className={PANEL}>
              <Breakdown
                title="By category"
                note="How it divides"
                rows={categories}
                slugs={Object.fromEntries((allCategories.data ?? []).map((c) => [c.name, c.slug]))}
              />
            </div>
            <div className="min-w-0 space-y-6">
              <div className={PANEL}>
                <ItemList
                  title="Latest prices"
                  note="Seen in the market"
                  empty="No market prices recorded yet."
                  rows={recentPrices.map((price) => ({
                    key: price.id,
                    itemId: price.itemId,
                    name: price.itemName,
                    note: `${price.type === 'SALE' ? 'Sold' : 'Asking'} · ${formatDate(price.observedOn)} · ${price.source}`,
                    figure: <span className="font-display font-semibold">{formatIdr(price.amountIdr)}</span>,
                  }))}
                />
              </div>
              <div className={PANEL}>
                <ItemList
                  title="Most valuable"
                  note="Top shelf"
                  empty="No estimates yet."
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

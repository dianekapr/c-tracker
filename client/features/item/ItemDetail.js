'use client';

import SectionHeading from '@/components/ui/SectionHeading';
import { BackIcon, HeartIcon } from '@/components/ui/Icons';
import ActivityTag from '@/components/ui/ActivityTag';
import CategoryTag from '@/components/ui/CategoryTag';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import ValuationStamp from '@/components/ui/ValuationStamp';
import MarketSection from '@/features/market/MarketSection';
import PriceComparison from '@/features/market/PriceComparison';
import PurchaseLedger from '@/features/purchase/PurchaseLedger';
import { useApi } from '@/hooks/useApi';
import { ACTIVITY_LABELS, CONDITION_LABELS, catalogLabel, formatDate, formatIdr } from '@/lib/format';
import { BUTTON, PANEL } from '@/lib/styles';
import { apiDelete, apiPatch } from '@/services/api';
import ImageStage from './ImageStage';

function Row({ label, children }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 border-b border-dashed border-line py-2.5 last:border-0">
      <dt className="text-sm text-muted-ink">{label}</dt>
      <dd className="break-words font-medium">{children}</dd>
    </div>
  );
}

export default function ItemDetail() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const { data: item, error, status, reload } = useApi(`/items/${id}`);
  const categories = useApi('/categories');
  const prices = useApi(`/items/${id}/valuation`);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!item) {
    if (error) {
      const missing = status === 404 || status === 422;
      return (
        <EmptyState
          title={missing ? 'Not in the archive' : 'This page would not open'}
          line={missing ? 'That sleeve is empty.' : error}
        >
          {!missing && (
            <button type="button" className={BUTTON.primary} onClick={reload}>
              Try again
            </button>
          )}
          <Link href="/collection" className={BUTTON.secondary}>
            Back to the shelves
          </Link>
        </EmptyState>
      );
    }
    return (
      <div className="grid gap-8 md:grid-cols-[minmax(0,22rem)_1fr]" role="status" aria-label="Loading">
        <div className="aspect-[2/3] animate-pulse rounded-card bg-surface" />
        <div className="h-96 animate-pulse rounded-card bg-surface" />
      </div>
    );
  }

  const fields = categories.data?.find((c) => c.id === item.category.id)?.fields ?? [];
  const { valueIdr, confidence, sampleSize, newestSaleOn } = item.valuation;

  async function toggleFavorite() {
    const { ok, message } = await apiPatch(`/items/${id}`, { isFavorite: !item.isFavorite });
    if (ok) reload();
    else toast(message, 'error');
  }

  async function remove() {
    setBusy(true);
    const { ok, message } = await apiDelete(`/items/${id}`);
    if (ok) {
      toast(`${item.name} was removed from the shelves`);
      router.replace('/collection');
      return;
    }
    setBusy(false);
    setConfirming(false);
    toast(message, 'error');
  }

  return (
    <>
      <Link href="/collection" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline">
        <BackIcon className="size-4" />
        Back to the shelves
      </Link>
      <div className="mt-4 grid gap-8 md:grid-cols-[minmax(0,22rem)_1fr]">
        <ImageStage key={item.updatedAt} item={item} />

        <div className="min-w-0 space-y-6">
          <header>
            <div className="flex flex-wrap items-center gap-3">
              <span className="eyebrow rounded-full bg-surface px-3 py-1 font-display text-ocean-ink">
                {catalogLabel(item.catalogNo)}
              </span>
              <CategoryTag category={item.category} />
              <ActivityTag activity={item.activity} />
            </div>
            <h1 className="mt-3 break-words font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-navy sm:text-5xl">
              {item.name}
            </h1>
            <p className="mt-1.5 text-base text-ocean-ink">
              {item.group.name} · {item.member?.name ?? item.unitName ?? 'Group'}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href={`/items/${id}/edit`} className={BUTTON.primary}>
                Edit
              </Link>
              <button type="button" className={BUTTON.secondary} aria-pressed={item.isFavorite} onClick={toggleFavorite}>
                <span className="text-coral">
                  <HeartIcon filled={item.isFavorite} className="size-4" />
                </span>
                Favourite
              </button>
              <button type="button" className={BUTTON.danger} onClick={() => setConfirming(true)}>
                Remove
              </button>
            </div>
          </header>

          <section className="grid gap-4 sm:grid-cols-2" aria-label="Cost and value">
            <div className={`${PANEL} !bg-sun [&_p]:!text-on-coral [&>span]:!text-on-coral`}>
              <ArchiveLabel>Paid</ArchiveLabel>
              <p className="font-display text-2xl font-semibold text-navy">
                {formatIdr(item.costIdr) ?? 'Unknown'}
              </p>
              <p className="text-sm text-muted-ink">
                {item.acquiredOn ? `Bought ${formatDate(item.acquiredOn)}` : 'No purchase recorded'}
              </p>
            </div>
            <div className={`${PANEL} !bg-teal [&_p]:!text-on-coral [&>span]:!text-on-coral`}>
              <ArchiveLabel>Estimated value</ArchiveLabel>
              <p className="font-display text-2xl font-semibold text-navy">
                {formatIdr(valueIdr) ?? 'Not enough sales data'}
              </p>
              {valueIdr && (
                <p className="my-1">
                  <ValuationStamp confidence={confidence} />
                </p>
              )}
              <p className="text-sm text-muted-ink">
                {valueIdr
                  ? `${sampleSize} ${sampleSize === 1 ? 'sale' : 'sales'}, latest ${formatDate(newestSaleOn)}`
                  : 'Needs sales from the last 180 days.'}
              </p>
            </div>
            <PriceComparison
              costIdr={item.costIdr}
              sold={prices.data?.soldReference}
              asking={prices.data?.askingReference}
            />
          </section>

          <PurchaseLedger itemId={id} onChange={reload} />

          <section className={PANEL} aria-labelledby="label-heading">
            <SectionHeading id="label-heading" title="Details" className="!mb-2" />
            <dl>
              <Row label="Activity">{ACTIVITY_LABELS[item.activity]}</Row>
              <Row label="Era">{item.era?.name}</Row>
              <Row label="Release">{item.releaseName}</Row>
              <Row label="Version">{item.version}</Row>
              <Row label="Type">{item.itemType}</Row>
              <Row label="Unit">{item.unitName}</Row>
              <Row label="Condition">{CONDITION_LABELS[item.condition]}</Row>
              {fields.map((field) => (
                <Row key={field.key} label={field.label}>
                  {item.attributes[field.key]}
                </Row>
              ))}
              <Row label="Filed">{formatDate(item.createdAt)}</Row>
              <Row label="Notes">
                {item.notes && <span className="whitespace-pre-wrap">{item.notes}</span>}
              </Row>
            </dl>
          </section>
        </div>
      </div>

      <MarketSection
        key={id}
        item={item}
        onChange={() => {
          reload();
          prices.reload();
        }}
      />

      <ConfirmDialog
        open={confirming}
        title="Remove from the shelves?"
        confirmLabel="Remove item"
        busy={busy}
        onConfirm={remove}
        onClose={() => setConfirming(false)}
      >
        <strong>{item.name}</strong> will no longer appear in your archive or totals. Its records are
        kept in the database, but there is no restore button yet.
      </ConfirmDialog>
    </>
  );
}

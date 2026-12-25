'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import ValuationStamp from '@/components/ui/ValuationStamp';
import MarketSection from '@/features/market/MarketSection';
import PurchaseLedger from '@/features/purchase/PurchaseLedger';
import { useApi } from '@/hooks/useApi';
import { CONDITION_LABELS, catalogLabel, formatDate, formatIdr } from '@/lib/format';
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
        <div className="aspect-[2/3] animate-pulse rounded-card bg-line" />
        <div className="h-96 animate-pulse rounded-card bg-line" />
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
      <Link href="/collection" className="text-sm font-semibold text-navy underline">
        ← Back to the shelves
      </Link>
      <div className="mt-4 grid gap-8 md:grid-cols-[minmax(0,22rem)_1fr]">
        <ImageStage key={item.updatedAt} item={item} />

        <div className="min-w-0 space-y-6">
          <header>
            <ArchiveLabel>
              {catalogLabel(item.catalogNo)} · {item.category.name}
            </ArchiveLabel>
            <h1 className="mt-1 break-words font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">
              {item.name}
            </h1>
            <p className="font-accent text-lg italic">
              {item.group.name} · {item.member?.name ?? item.unitName ?? 'Group'}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href={`/items/${id}/edit`} className={BUTTON.primary}>
                Edit
              </Link>
              <button type="button" className={BUTTON.secondary} aria-pressed={item.isFavorite} onClick={toggleFavorite}>
                <span className="mr-2 text-coral" aria-hidden="true">
                  {item.isFavorite ? '♥' : '♡'}
                </span>
                Favourite
              </button>
              <button type="button" className={BUTTON.danger} onClick={() => setConfirming(true)}>
                Remove
              </button>
            </div>
          </header>

          <section className="grid gap-4 sm:grid-cols-2" aria-label="Cost and value">
            <div className={PANEL}>
              <ArchiveLabel>Paid</ArchiveLabel>
              <p className="font-display text-2xl font-semibold text-navy">
                {formatIdr(item.costIdr) ?? 'Unknown'}
              </p>
              <p className="text-sm text-muted-ink">
                {item.acquiredOn ? `Bought ${formatDate(item.acquiredOn)}` : 'No purchase recorded'}
              </p>
            </div>
            <div className={PANEL}>
              <ArchiveLabel>Estimated value</ArchiveLabel>
              <p className="font-display text-2xl font-semibold text-navy">
                {formatIdr(valueIdr) ?? 'Not enough sales data'}
              </p>
              <p className="my-1">
                <ValuationStamp confidence={confidence} />
              </p>
              <p className="text-sm text-muted-ink">
                {valueIdr
                  ? `Median of ${sampleSize} completed ${sampleSize === 1 ? 'sale' : 'sales'}, latest ${formatDate(newestSaleOn)}. An estimate, not a promised price.`
                  : 'Only completed sales from the last 180 days count.'}
              </p>
            </div>
          </section>

          <PurchaseLedger itemId={id} onChange={reload} />

          <section className={PANEL} aria-labelledby="label-heading">
            <h2 id="label-heading" className="mb-2 font-display text-xl font-semibold text-navy">
              Specimen label
            </h2>
            <dl>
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

      <MarketSection key={id} itemId={id} onChange={reload} />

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

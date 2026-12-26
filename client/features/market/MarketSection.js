'use client';

import SectionHeading from '@/components/ui/SectionHeading';
import { useState } from 'react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Money from '@/components/ui/Money';
import { useToast } from '@/components/ui/Toast';
import { useApi } from '@/hooks/useApi';
import { CONDITION_LABELS, LISTING_STATUS_LABELS, formatDate } from '@/lib/format';
import { BUTTON, PANEL } from '@/lib/styles';
import { apiPost } from '@/services/api';
import MarketSearch from './MarketSearch';
import ObservationForm from './ObservationForm';
import PriceComparison from './PriceComparison';
import PriceHistory from './PriceHistory';

const PAGE = 8;

export default function MarketSection({ item, onChange }) {
  const itemId = item.id;
  const toast = useToast();
  const list = useApi(`/items/${itemId}/observations`);
  const valuation = useApi(`/items/${itemId}/valuation`);
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(null); // 'new' or an observation id
  const [voiding, setVoiding] = useState(null);
  const [showVoided, setShowVoided] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState(false);

  const voided = list.data?.filter((o) => o.voidedAt).length ?? 0;
  const rows = list.data?.filter((o) => showVoided || !o.voidedAt) ?? [];
  const sources = [...new Set(list.data?.map((o) => o.source))];

  function saved() {
    setEditing(null);
    setVersion((v) => v + 1);
    list.reload();
    valuation.reload();
    onChange();
  }

  async function voidObservation() {
    setBusy(true);
    const { ok, message } = await apiPost(`/observations/${voiding.id}/void`);
    setBusy(false);
    setVoiding(null);
    if (!ok) return toast(message, 'error');
    toast('Price voided');
    saved();
  }

  const form = (observation) => (
    <ObservationForm
      itemId={itemId}
      observation={observation}
      sources={sources}
      onDone={saved}
      onCancel={() => setEditing(null)}
    />
  );

  return (
    <div className="mt-8 space-y-6">
      <PriceComparison
        costIdr={item.costIdr}
        sold={valuation.data?.soldReference}
        asking={valuation.data?.askingReference}
      />
      <PriceHistory itemId={itemId} version={version} />
      <MarketSearch item={item} />

      <section className={PANEL} aria-labelledby="prices-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading id="prices-heading" title="Market log" className="!mb-0" />
          {editing !== 'new' && (
            <button type="button" className={BUTTON.secondary} onClick={() => setEditing('new')}>
              Record a price
            </button>
          )}
        </div>
        {editing === 'new' && form()}

        {list.error ? (
          <p role="alert" className="mt-3 text-sm">
            {list.error}{' '}
            <button type="button" className="font-semibold underline" onClick={list.reload}>
              Try again
            </button>
          </p>
        ) : !list.data ? (
          <div className="mt-3 h-16 animate-pulse rounded-xl bg-sky" role="status" aria-label="Loading" />
        ) : !rows.length && editing !== 'new' ? (
          <p className="mt-3 ">No prices seen yet. Add one when you spot it.</p>
        ) : (
          <ul>
            {rows.slice(0, shown).map((row) => (
              <li key={row.id} className="border-b border-dashed border-line py-3 last:border-0">
                {editing === row.id ? (
                  form(row)
                ) : (
                  <div className={row.voidedAt ? 'text-muted-ink line-through' : ''}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p>
                          <span
                            className={`mr-2 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                              row.type === 'SALE' ? 'bg-navy text-white' : 'border border-dashed border-line-strong'
                            }`}
                          >
                            {row.type === 'SALE' ? 'Sale' : 'Listing'}
                          </span>
                          <span className="font-semibold">{formatDate(row.observedOn)}</span>
                          {row.voidedAt && <span className="sr-only"> (voided)</span>}
                        </p>
                        <p className="break-words text-sm text-muted-ink">
                          {[
                            row.source,
                            row.type === 'LISTING' && LISTING_STATUS_LABELS[row.status],
                            row.condition !== 'UNSPECIFIED' && CONDITION_LABELS[row.condition],
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <Money value={row} className="shrink-0 text-right" />
                    </div>
                    {row.notes && <p className="mt-1 whitespace-pre-wrap text-sm">{row.notes}</p>}
                    <div className="mt-1 flex flex-wrap gap-4 text-xs font-semibold">
                      {row.listingUrl && (
                        <a href={row.listingUrl} target="_blank" rel="noopener noreferrer" className="text-navy underline">
                          Open link
                        </a>
                      )}
                      {!row.voidedAt && (
                        <>
                          <button type="button" className="text-navy underline" onClick={() => setEditing(row.id)}>
                            Edit
                          </button>
                          <button type="button" className="text-danger-ink underline" onClick={() => setVoiding(row)}>
                            Void
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-2 flex flex-wrap gap-4 text-xs font-semibold">
          {rows.length > shown && (
            <button type="button" className="underline" onClick={() => setShown((n) => n + PAGE)}>
              Show older
            </button>
          )}
          {voided > 0 && (
            <button type="button" className="underline" onClick={() => setShowVoided((v) => !v)}>
              {showVoided ? 'Hide' : 'Show'} {voided} voided
            </button>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(voiding)}
        title="Void this price?"
        confirmLabel="Void price"
        busy={busy}
        onConfirm={voidObservation}
        onClose={() => setVoiding(null)}
      >
        It stays in the log but no longer counts in any figure. This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}

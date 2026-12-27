'use client';

import SectionHeading from '@/components/ui/SectionHeading';
import { useId, useState } from 'react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Money from '@/components/ui/Money';
import { useToast } from '@/components/ui/Toast';
import { useApi } from '@/hooks/useApi';
import { CONDITION_LABELS, formatDate } from '@/lib/format';
import { describeListingLink } from '@/lib/listing-link';
import { BUTTON, PANEL } from '@/lib/styles';
import { apiPost } from '@/services/api';
import MarketSearch from './MarketSearch';
import ObservationForm from './ObservationForm';
import PriceHistory from './PriceHistory';
import { t } from '@/lib/i18n';

const PAGE = 8;

// A listing marked sold stays as history beside its sale, so it is not "Sold" twice.
function badgeOf({ type, status }) {
  if (type === 'SALE') return t('Sold');
  return { ACTIVE: t('On sale'), SOLD: t('Listed'), REMOVED: t('Removed'), UNKNOWN: t('Unknown') }[status];
}

// The note shows on hover and on keyboard focus, and is read out with the button.
function HintButton({ hint, children, ...props }) {
  const id = useId();
  return (
    <span className="group relative inline-block">
      <button type="button" className={BUTTON.secondary} aria-describedby={id} {...props}>
        {children}
      </button>
      <span
        id={id}
        role="tooltip"
        className="invisible absolute bottom-full left-0 z-10 mb-2 w-52 rounded-input border border-line bg-surface px-3 py-2 text-left text-xs font-normal text-ink shadow-card group-focus-within:visible group-hover:visible"
      >
        {hint}
      </span>
    </span>
  );
}

// The marketplace is left out when the line above already names it; a shop name stays.
function ListingLink({ url, source }) {
  const { title, site } = describeListingLink(url);
  const [market, shop] = site.split(' · ');
  const where = market === source ? shop : site;
  return (
    <p className="mt-1 text-sm">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="line-clamp-2 break-words font-semibold text-navy underline"
      >
        {title}
      </a>
      {where && <span className="block break-words text-xs text-muted-ink">{where}</span>}
    </p>
  );
}

export default function MarketSection({ item, onChange }) {
  const itemId = item.id;
  const toast = useToast();
  const list = useApi(`/items/${itemId}/observations`);
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(null); // 'new' or an observation id
  const [selling, setSelling] = useState(null); // the id of a listing being marked sold
  const [voiding, setVoiding] = useState(null);
  const [showVoided, setShowVoided] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState(false);

  const voided = list.data?.filter((o) => o.voidedAt).length ?? 0;
  const rows = list.data?.filter((o) => showVoided || !o.voidedAt) ?? [];
  const sources = [...new Set(list.data?.map((o) => o.source))];

  function saved() {
    setEditing(null);
    setSelling(null);
    setVersion((v) => v + 1);
    list.reload();
    onChange();
  }

  async function setStatus(row, action, done) {
    setBusy(true);
    const { ok, message } = await apiPost(`/observations/${row.id}/${action}`);
    setBusy(false);
    if (!ok) return toast(message, 'error');
    toast(done);
    saved();
  }

  async function voidObservation() {
    setBusy(true);
    const { ok, message } = await apiPost(`/observations/${voiding.id}/void`);
    setBusy(false);
    setVoiding(null);
    if (!ok) return toast(message, 'error');
    toast(t('Price voided'));
    saved();
  }

  const form = (observation, listing) => (
    <ObservationForm
      itemId={itemId}
      observation={observation}
      listing={listing}
      sources={sources}
      onDone={saved}
      onCancel={() => {
        setEditing(null);
        setSelling(null);
      }}
    />
  );

  return (
    <div className="mt-8 space-y-6">
      <PriceHistory itemId={itemId} version={version} />
      <MarketSearch item={item} />

      <section className={PANEL} aria-labelledby="prices-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading id="prices-heading" title={t('Market log')} className="!mb-0" />
          {editing !== 'new' && (
            <button type="button" className={BUTTON.secondary} onClick={() => setEditing('new')}>
              {t('Record a price')}
            </button>
          )}
        </div>
        {editing === 'new' && form()}

        {list.error ? (
          <p role="alert" className="mt-3 text-sm">
            {list.error}{' '}
            <button type="button" className="font-semibold underline" onClick={list.reload}>
              {t('Try again')}
            </button>
          </p>
        ) : !list.data ? (
          <div className="mt-3 h-16 animate-pulse rounded-xl bg-sky" role="status" aria-label={t('Loading')} />
        ) : !rows.length && editing !== 'new' ? (
          <p className="mt-3 ">{t('No prices seen yet. Add one when you spot it.')}</p>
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
                            {badgeOf(row)}
                          </span>
                          <span className="font-semibold">{formatDate(row.observedOn)}</span>
                          {row.voidedAt && <span className="sr-only">{' '}{t('(voided)')}</span>}
                        </p>
                        <p className="break-words text-sm text-muted-ink">
                          {[
                            row.source,
                            row.condition !== 'UNSPECIFIED' && CONDITION_LABELS[row.condition],
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <Money value={row} className="shrink-0 text-right" />
                    </div>
                    {row.listingUrl && <ListingLink url={row.listingUrl} source={row.source} />}
                    {row.notes && <p className="mt-1 whitespace-pre-wrap text-sm">{row.notes}</p>}
                    <div className="mt-1 flex flex-wrap items-center gap-4 text-xs font-semibold">
                      {!row.voidedAt && row.type === 'LISTING' && row.status !== 'SOLD' && (
                        <>
                          <HintButton
                            hint={t('Someone bought it. The sale price counts towards the estimated value.')}
                            onClick={() => setSelling(row.id)}
                          >
                            {t('Sold')}
                          </HintButton>
                          {row.status !== 'REMOVED' && (
                            <HintButton
                              hint={t('Taken down or dead link, and you don\'t know if it sold. It stops counting.')}
                              disabled={busy}
                              onClick={() => setStatus(row, 'removed', t('Marked as removed'))}
                            >
                              {t('Removed')}
                            </HintButton>
                          )}
                        </>
                      )}
                      {!row.voidedAt && (row.type === 'SALE' || ['REMOVED', 'UNKNOWN'].includes(row.status)) && (
                        <HintButton
                          hint={t('It is still for sale after all. It counts as an on-sale price again.')}
                          disabled={busy}
                          onClick={() => setStatus(row, 'relist', t('Back on sale'))}
                        >
                          {t('Back on sale')}
                        </HintButton>
                      )}
                      {!row.voidedAt && (
                        <>
                          <button type="button" className="text-navy underline" onClick={() => setEditing(row.id)}>
                            {t('Edit')}
                          </button>
                          <button type="button" className="text-danger-ink underline" onClick={() => setVoiding(row)}>
                            {t('Void')}
                          </button>
                        </>
                      )}
                    </div>
                    {selling === row.id && form(undefined, row)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-2 flex flex-wrap gap-4 text-xs font-semibold">
          {rows.length > shown && (
            <button type="button" className="underline" onClick={() => setShown((n) => n + PAGE)}>
              {t('Show older')}
            </button>
          )}
          {voided > 0 && (
            <button type="button" className="underline" onClick={() => setShowVoided((v) => !v)}>
              {t(showVoided ? 'Hide {count} voided' : 'Show {count} voided', { count: voided })}
            </button>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(voiding)}
        title={t('Void this price?')}
        confirmLabel={t('Void price')}
        busy={busy}
        onConfirm={voidObservation}
        onClose={() => setVoiding(null)}
      >
        {t('It stays in the log but no longer counts in any figure. This cannot be undone.')}
      </ConfirmDialog>
    </div>
  );
}

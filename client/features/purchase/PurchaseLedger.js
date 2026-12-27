'use client';

import SectionHeading from '@/components/ui/SectionHeading';
import { useState } from 'react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Money from '@/components/ui/Money';
import { useToast } from '@/components/ui/Toast';
import { useApi } from '@/hooks/useApi';
import { formatDate, formatIdr } from '@/lib/format';
import { BUTTON, PANEL } from '@/lib/styles';
import { apiPatch, apiPost } from '@/services/api';
import PurchaseFields, { blankPurchase, purchaseFrom, purchasePayload } from './PurchaseFields';
import { t } from '@/lib/i18n';

const KINDS = { ITEM: 'Item', SHIPPING: 'Shipping', OTHER: 'Other' };

function Editor({ itemId, purchase, onDone, onCancel }) {
  const toast = useToast();
  const [values, setValues] = useState(() => (purchase ? purchaseFrom(purchase) : blankPurchase()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const payload = purchasePayload(values);
    const result = purchase
      ? await apiPatch(`/purchases/${purchase.id}`, payload)
      : await apiPost(`/items/${itemId}/purchases`, payload);
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    toast(purchase ? t('Purchase updated') : t('Purchase recorded'));
    onDone();
  }

  return (
    <form onSubmit={submit} className="mt-3 rounded-xl bg-sky p-4">
      <PurchaseFields value={values} onChange={setValues} />
      <p role="alert" className="mt-3 text-sm font-semibold text-danger-ink">
        {error}
      </p>
      <div className="mt-2 flex gap-3">
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? t('Saving…') : t('Save purchase')}
        </button>
        <button type="button" className={BUTTON.secondary} onClick={onCancel}>
          {t('Cancel')}
        </button>
      </div>
    </form>
  );
}

export default function PurchaseLedger({ itemId, onChange }) {
  const toast = useToast();
  const { data, error, reload } = useApi(`/items/${itemId}/purchases`);
  const [editing, setEditing] = useState(null); // 'new' or a purchase id
  const [voiding, setVoiding] = useState(null);
  const [showVoided, setShowVoided] = useState(false);
  const [busy, setBusy] = useState(false);

  const voided = data?.filter((p) => p.voidedAt).length ?? 0;
  const rows = data?.filter((p) => showVoided || !p.voidedAt) ?? [];
  const recorded = data?.some((p) => !p.voidedAt);

  function saved() {
    setEditing(null);
    reload();
    onChange();
  }

  async function voidPurchase() {
    setBusy(true);
    const { ok, message } = await apiPost(`/purchases/${voiding.id}/void`);
    setBusy(false);
    setVoiding(null);
    if (!ok) return toast(message, 'error');
    toast(t('Purchase voided'));
    saved();
  }

  return (
    <section className={PANEL} aria-labelledby="ledger-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeading id="ledger-heading" title={t('Purchase ledger')} className="!mb-0" />
        {/* Once something is recorded, editing it is the usual next step. */}
        {data && !recorded && editing !== 'new' && (
          <button type="button" className={BUTTON.secondary} onClick={() => setEditing('new')}>
            {t('Record a purchase')}
          </button>
        )}
      </div>

      {editing === 'new' && <Editor itemId={itemId} onDone={saved} onCancel={() => setEditing(null)} />}

      {error ? (
        <p className="mt-3 text-sm" role="alert">
          {error}{' '}
          <button type="button" className="font-semibold underline" onClick={reload}>
            {t('Try again')}
          </button>
        </p>
      ) : !data ? (
        <div className="mt-3 h-16 animate-pulse rounded-xl bg-sky" role="status" aria-label={t('Loading')} />
      ) : !rows.length && editing !== 'new' ? (
        <p className="mt-3 ">{t('Nothing in the ledger yet.')}</p>
      ) : (
        <ul>
          {rows.map((purchase) => (
            <li key={purchase.id} className="border-b border-dashed border-line py-4 last:border-0">
              {editing === purchase.id ? (
                <Editor itemId={itemId} purchase={purchase} onDone={saved} onCancel={() => setEditing(null)} />
              ) : (
                <div className={purchase.voidedAt ? 'text-muted-ink' : ''}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold">
                      {formatDate(purchase.purchasedOn)}
                      {purchase.voidedAt && (
                        <span className="ml-2 rounded border border-danger px-1.5 text-xs font-semibold text-danger-ink">
                          {t('Voided')}
                        </span>
                      )}
                    </p>
                    <p className={`font-display font-semibold ${purchase.voidedAt ? 'line-through' : 'text-navy'}`}>
                      {formatIdr(purchase.totalIdr)}
                    </p>
                  </div>
                  <p className="text-sm text-muted-ink">
                    {[purchase.seller, purchase.platform].filter(Boolean).join(' · ')}
                  </p>
                  <dl className="mt-2 space-y-1 text-sm">
                    {purchase.costs.map((line) => (
                      <div key={line.id} className="flex justify-between gap-3">
                        <dt>
                          {t(KINDS[line.kind])}
                          {line.label && ` · ${line.label}`}
                        </dt>
                        <dd className="text-right">
                          <Money value={line} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {purchase.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{purchase.notes}</p>}
                  {!purchase.voidedAt && (
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold">
                      <button type="button" className={BUTTON.secondary} onClick={() => setEditing(purchase.id)}>
                        {t('Edit')}
                      </button>
                      <button type="button" className="text-danger-ink underline" onClick={() => setVoiding(purchase)}>
                        {t('Void')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {recorded && editing !== 'new' && (
        <button type="button" className="mr-4 mt-2 text-xs font-semibold underline" onClick={() => setEditing('new')}>
          {t('Add another purchase')}
        </button>
      )}
      {voided > 0 && (
        <button type="button" className="mt-2 text-xs font-semibold underline" onClick={() => setShowVoided((v) => !v)}>
          {t(showVoided ? 'Hide {count} voided' : 'Show {count} voided', { count: voided })}
        </button>
      )}

      <ConfirmDialog
        open={Boolean(voiding)}
        title={t('Void this purchase?')}
        confirmLabel={t('Void purchase')}
        busy={busy}
        onConfirm={voidPurchase}
        onClose={() => setVoiding(null)}
      >
        {t('It stays in the ledger but no longer counts towards what you paid. This cannot be undone.')}
      </ConfirmDialog>
    </section>
  );
}

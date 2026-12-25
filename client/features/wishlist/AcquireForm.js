'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import PurchaseFields, { blankPurchase, purchasePayload } from '@/features/purchase/PurchaseFields';
import { useApi } from '@/hooks/useApi';
import { CONDITION_LABELS } from '@/lib/format';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { apiPost } from '@/services/api';

function Form({ wish }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(wish.name);
  const [condition, setCondition] = useState('UNSPECIFIED');
  const [notes, setNotes] = useState(wish.notes ?? '');
  const [paid, setPaid] = useState(true);
  const [purchase, setPurchase] = useState(() => blankPurchase(wish.preferredSeller ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const result = await apiPost(`/wishlist/${wish.id}/acquire`, {
      name,
      condition,
      notes,
      ...(paid && { purchase: purchasePayload(purchase) }),
    });
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    toast('Filed in your archive. Add your own photos with Edit.');
    router.replace(`/items/${result.body.data.id}`);
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6">
      <header>
        <ArchiveLabel>Wish granted</ArchiveLabel>
        <h1 className="font-display text-4xl font-bold tracking-tight text-navy">Move to collection</h1>
      </header>
      <div className={`${PANEL} grid gap-4 sm:grid-cols-2`}>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Item name</span>
          <input className={INPUT} required maxLength={160} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Condition</span>
          <select className={INPUT} value={condition} onChange={(e) => setCondition(e.target.value)}>
            {Object.entries(CONDITION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold">Notes</span>
          <textarea className={INPUT} rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
      </div>

      <div className={PANEL}>
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
          Record what I paid
        </label>
        {paid ? (
          <div className="mt-4">
            <PurchaseFields value={purchase} onChange={setPurchase} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-ink">The cost will show as unknown until you add a purchase.</p>
        )}
      </div>

      <p role="alert" className="text-sm font-semibold text-danger-ink">
        {error}
      </p>
      <div className="flex gap-3">
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? 'Filing…' : 'Move to collection'}
        </button>
        <Link href={`/wishlist/${wish.id}`} className={BUTTON.secondary}>
          Cancel
        </Link>
      </div>
    </form>
  );
}

export default function AcquireForm() {
  const { id } = useParams();
  const { data: wish, error } = useApi(`/wishlist/${id}`);

  if (error || wish?.status === 'ACQUIRED') {
    return (
      <EmptyState title="Nothing to move" line={error || 'This one is already in your collection.'}>
        <Link href="/wishlist" className={BUTTON.secondary}>
          Back to the wishlist
        </Link>
      </EmptyState>
    );
  }
  if (!wish) return <div className="h-96 animate-pulse rounded-card bg-line" role="status" aria-label="Loading" />;
  return <Form wish={wish} />;
}

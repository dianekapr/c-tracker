'use client';

import Select from '@/components/ui/Select';
import PageHeader from '@/components/ui/PageHeader';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import MoneyInput, { BLANK_MONEY, moneyFrom, moneyPayload } from '@/components/ui/MoneyInput';
import { useToast } from '@/components/ui/Toast';
import ActivityPicker from '@/features/item/ActivityPicker';
import GroupFinder from '@/features/item/GroupFinder';
import ImageFields from '@/features/item/ImageFields';
import TaxonomyPicker from '@/features/item/TaxonomyPicker';
import { useTaxonomy } from '@/features/item/useTaxonomy';
import { useApi } from '@/hooks/useApi';
import { WISH_STATUS_LABELS } from '@/lib/format';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { apiDelete, apiPatch, apiPost, apiUpload } from '@/services/api';
import { wishImageUrl } from './WishlistView';

// What the server will do to saved photos when the category changes.
function rolesFor(slug, images) {
  const card = slug === 'photocard';
  const move = card ? { MAIN: 'FRONT' } : { FRONT: 'MAIN', BACK: 'ADDITIONAL' };
  const moved = images.map((image) => ({ ...image, role: move[image.role] ?? image.role }));
  const extra = moved.find((image) => image.role === 'ADDITIONAL');
  if (!card || !extra || moved.some((image) => image.role === 'BACK')) return moved;
  return moved.map((image) => (image === extra ? { ...image, role: 'BACK' } : image));
}

function Form({ wish, categories, initialGroups }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState(() => ({
    name: wish?.name ?? '',
    categoryId: wish?.category.id ?? '',
    groupId: wish?.group.id ?? '',
    memberId: wish?.member?.id ?? '',
    status: wish?.status ?? 'WANTED',
    activity: wish?.activity ?? 'GROUP',
    preferredSeller: wish?.preferredSeller ?? '',
    notes: wish?.notes ?? '',
  }));
  const [target, setTarget] = useState(() => (wish?.target ? moneyFrom(wish.target) : BLANK_MONEY));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Nothing is uploaded or deleted until the form is saved.
  const [added, setAdded] = useState([]); // { role, file, url }
  const [removed, setRemoved] = useState([]);
  const slug = categories.find((c) => c.id === values.categoryId)?.slug;
  const saved = wish?.images ?? [];
  const existing = wish && slug !== wish.category.slug ? rolesFor(slug, saved) : saved;

  // Preview URLs hold memory until revoked.
  const urls = useRef(new Set());
  useEffect(() => {
    const created = urls.current;
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function addPhotos(role, files) {
    const entries = files.map((file) => ({ role, file, url: URL.createObjectURL(file) }));
    entries.forEach((entry) => urls.current.add(entry.url));
    setAdded((list) => [...list, ...entries]);
  }

  // Photos already chosen move to the slot the new category has.
  function changeCategory(categoryId) {
    const next = categories.find((c) => c.id === categoryId)?.slug;
    const move = next === 'photocard' ? { MAIN: 'FRONT' } : { FRONT: 'MAIN', BACK: 'ADDITIONAL' };
    setAdded((list) =>
      list
        .map((e) => ({ ...e, role: move[e.role] ?? e.role }))
        .filter((e) => next !== 'photocard' || e.role !== 'ADDITIONAL'),
    );
    set('categoryId', categoryId);
  }

  // The wish is already saved here, so a failed photo is reported and skipped.
  async function savePhotos(wishId) {
    for (const id of removed) {
      const result = await apiDelete(`/wishlist-images/${id}`);
      if (!result.ok) toast(result.message, 'error');
    }
    for (const { file, role } of added) {
      const result = await apiUpload(`/wishlist/${wishId}/images`, { file, role });
      if (!result.ok) toast(`${file.name}: ${result.message}`, 'error');
    }
  }
  const { groups, group, addGroup, createMember } = useTaxonomy(initialGroups, values, setValues);
  const set = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body = { ...values, target: target.amount ? moneyPayload(target) : null };
    const result = wish ? await apiPatch(`/wishlist/${wish.id}`, body) : await apiPost('/wishlist', body);
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    await savePhotos(result.body.data.id);
    toast(wish ? 'Changes saved' : 'Added to your wishlist');
    router.replace(`/wishlist/${result.body.data.id}`);
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6">
      <PageHeader
        title={wish ? 'Edit wish' : 'Add a wish'}
      />
      <div className={`${PANEL} grid grid-cols-1 gap-4 sm:grid-cols-2`}>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Name</span>
          <input className={INPUT} required maxLength={160} value={values.name} onChange={(e) => set('name', e.target.value)} />
        </label>
        <Select
          label="Category"
          required
          value={values.categoryId}
          onChange={changeCategory}
          options={[['', 'Choose a category'], ...categories.map((c) => [c.id, c.name])]}
        />
        <TaxonomyPicker
          label="Group"
          required
          value={values.groupId}
          options={groups}
          emptyLabel="Choose a group"
          onChange={(groupId) =>
            setValues((v) => ({
              ...v,
              groupId,
              memberId: '',
              activity: groups.find((g) => g.id === groupId)?.isSoloist ? 'SOLO' : 'GROUP',
            }))
          }
          renderAdder={(close) => <GroupFinder onSave={addGroup} onDone={close} />}
        />
        <TaxonomyPicker
          label="Member"
          disabled={!group}
          required={values.activity === 'SOLO' && !group?.isSoloist && Boolean(group?.members.length)}
          value={values.memberId}
          options={group?.members ?? []}
          emptyLabel="No single member (group or unit)"
          onChange={(memberId) => set('memberId', memberId)}
          onCreate={createMember}
        />
        <ActivityPicker className="sm:col-span-2" value={values.activity} onChange={(activity) => set('activity', activity)} />
        <MoneyInput label="Target price (optional)" allowPaid={false} value={target} onChange={setTarget} />
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Preferred seller</span>
          <input className={INPUT} maxLength={160} value={values.preferredSeller} onChange={(e) => set('preferredSeller', e.target.value)} />
        </label>
        <Select
          label="Status"
          value={values.status}
          onChange={(status) => set('status', status)}
          options={Object.entries(WISH_STATUS_LABELS).filter(([value]) => value !== 'ACQUIRED')}
        />
        <fieldset className="sm:col-span-2">
          <legend className="mb-1 text-sm font-semibold">Photos</legend>
          <ImageFields
            slug={slug}
            urlFor={wishImageUrl}
            existing={existing}
            removed={removed}
            added={added}
            onAdd={addPhotos}
            onDrop={(entry) => setAdded((list) => list.filter((e) => e !== entry))}
            onRemoveExisting={(id) => setRemoved((list) => [...list, id])}
          />
        </fieldset>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold">Notes</span>
          <textarea className={INPUT} rows={3} maxLength={4000} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
        </label>
      </div>
      <p role="alert" className="text-sm font-semibold text-danger-ink">
        {error}
      </p>
      <div className="flex gap-3">
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? 'Saving…' : wish ? 'Save changes' : 'Add to wishlist'}
        </button>
        <Link href={wish ? `/wishlist/${wish.id}` : '/wishlist'} className={BUTTON.secondary}>
          Cancel
        </Link>
      </div>
    </form>
  );
}

export default function WishlistForm() {
  const { id } = useParams();
  const categories = useApi('/categories');
  const groups = useApi('/groups');
  // With no id (a new wish) this request is a harmless health check.
  const wish = useApi(id ? `/wishlist/${id}` : '/health/live');
  const error = categories.error || groups.error || wish.error;

  if (error) {
    return (
      <EmptyState title="The form would not open" line={error}>
        <Link href="/wishlist" className={BUTTON.secondary}>
          Back to the wishlist
        </Link>
      </EmptyState>
    );
  }
  if (!categories.data || !groups.data || !wish.data) {
    return <div className="h-96 animate-pulse rounded-card bg-surface" role="status" aria-label="Loading" />;
  }
  return <Form key={id ?? 'new'} wish={id ? wish.data : null} categories={categories.data} initialGroups={groups.data} />;
}

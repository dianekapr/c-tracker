'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import { useToast } from '@/components/ui/Toast';
import { CardImage } from '@/features/collection/SpecimenCard';
import { CONDITION_LABELS } from '@/lib/format';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { apiDelete, apiPatch, apiPost, apiUpload, imageUrl } from '@/services/api';
import ImageFields, { slotsFor } from './ImageFields';
import TaxonomyPicker from './TaxonomyPicker';

const BLANK = {
  name: '', categoryId: '', groupId: '', memberId: '', eraId: '', unitName: '', releaseName: '',
  version: '', itemType: '', condition: 'UNSPECIFIED', notes: '', isFavorite: false, attributes: {},
};

function initialValues(item) {
  if (!item) return BLANK;
  const values = Object.fromEntries(Object.keys(BLANK).map((key) => [key, item[key] ?? BLANK[key]]));
  return {
    ...values,
    categoryId: item.category.id,
    groupId: item.group.id,
    memberId: item.member?.id ?? '',
    eraId: item.era?.id ?? '',
  };
}

function Section({ title, children }) {
  return (
    <fieldset className={PANEL}>
      <legend className="float-left mb-4 w-full font-display text-lg font-semibold text-navy">{title}</legend>
      <div className="clear-both grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export default function ItemForm({ item, categories, initialGroups }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState(() => initialValues(item));
  const [groups, setGroups] = useState(initialGroups);
  const [added, setAdded] = useState([]); // { role, file, url }
  const [removed, setRemoved] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Preview URLs hold memory until revoked.
  const urls = useRef(new Set());
  useEffect(() => {
    const created = urls.current;
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const set = (key, value) => setValues((current) => ({ ...current, [key]: value }));
  const input = (key, label, props = {}) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      <input className={INPUT} value={values[key]} onChange={(e) => set(key, e.target.value)} {...props} />
    </label>
  );

  const category = categories.find((c) => c.id === values.categoryId);
  const group = groups.find((g) => g.id === values.groupId);
  const existing = item?.images ?? [];

  async function create(path, name, apply) {
    const { ok, body, message } = await apiPost(path, { name });
    if (!ok) {
      toast(message, 'error');
      return false;
    }
    apply(body.data);
    return true;
  }
  const createGroup = (name) =>
    create('/groups', name, (made) => {
      setGroups((list) => [...list, { ...made, members: [], eras: [] }]);
      setValues((v) => ({ ...v, groupId: made.id, memberId: '', eraId: '' }));
    });
  const createChild = (kind, field) => (name) =>
    create(`/groups/${values.groupId}/${kind}`, name, (made) => {
      setGroups((list) =>
        list.map((g) => (g.id === values.groupId ? { ...g, [kind]: [...g[kind], made] } : g)),
      );
      set(field, made.id);
    });

  function addImages(role, files) {
    const entries = files.map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return { role, file, url };
    });
    setAdded((list) => [...list, ...entries]);
  }

  // Photos chosen for a side that the new category lacks move to the matching one.
  function changeCategory(categoryId) {
    const slug = categories.find((c) => c.id === categoryId)?.slug;
    const move = slug === 'photocard' ? { MAIN: 'FRONT' } : { FRONT: 'MAIN', BACK: 'ADDITIONAL' };
    setAdded((list) => list.map((e) => ({ ...e, role: move[e.role] ?? e.role })));
    set('categoryId', categoryId);
  }

  async function saveImages(id) {
    const failures = [];
    for (const imageId of removed) {
      const result = await apiDelete(`/images/${imageId}`);
      if (!result.ok) failures.push(result.message);
    }
    for (const entry of added) {
      const result = await apiUpload(`/items/${id}/images`, entry);
      if (!result.ok) failures.push(`${entry.file.name}: ${result.message}`);
    }
    return failures;
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const result = item
      ? await apiPatch(`/items/${item.id}`, values)
      : await apiPost('/items', values);
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }

    const { id } = result.body.data;
    const failures = await saveImages(id);
    if (failures.length) {
      // The item itself is saved, so never create it a second time.
      toast(`Saved, but some photos were not: ${failures.join(' ')}`, 'error');
      router.replace(`/items/${id}`);
    } else {
      toast(item ? 'Changes saved' : 'Filed in your archive');
      router.replace(`/items/${id}`);
    }
  }

  const mainRole = slotsFor(category?.slug)[0][0];
  const preview =
    added.find((entry) => entry.role === mainRole)?.url ??
    existing.filter((i) => i.role === mainRole && !removed.includes(i.id)).map((i) => imageUrl(i.id))[0];
  const back = item ? `/items/${item.id}` : '/collection';

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_14rem]">
      <div className="min-w-0 space-y-6">
        <header>
          <ArchiveLabel>Catalogue card</ArchiveLabel>
          <h1 className="font-display text-4xl font-bold tracking-tight text-navy">
            {item ? 'Edit item' : 'File an item'}
          </h1>
        </header>

        <Section title="What it is">
          {input('name', 'Item name', { required: true, maxLength: 160 })}
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Category</span>
            <select className={INPUT} required value={values.categoryId} onChange={(e) => changeCategory(e.target.value)}>
              <option value="">Choose a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <TaxonomyPicker
            label="Group"
            required
            value={values.groupId}
            options={groups}
            emptyLabel="Choose a group"
            onChange={(groupId) => setValues((v) => ({ ...v, groupId, memberId: '', eraId: '' }))}
            onCreate={createGroup}
          />
          <TaxonomyPicker
            label="Member"
            disabled={!group}
            value={values.memberId}
            options={group?.members ?? []}
            emptyLabel="No single member (group or unit)"
            onChange={(memberId) => set('memberId', memberId)}
            onCreate={createChild('members', 'memberId')}
          />
          {!values.memberId && input('unitName', 'Unit name (optional)', { maxLength: 80 })}
        </Section>

        <Section title="Release">
          <TaxonomyPicker
            label="Era"
            disabled={!group}
            value={values.eraId}
            options={group?.eras ?? []}
            emptyLabel="No era"
            onChange={(eraId) => set('eraId', eraId)}
            onCreate={createChild('eras', 'eraId')}
          />
          {input('releaseName', 'Album or release', { maxLength: 160 })}
          {input('version', 'Version', { maxLength: 80 })}
          {input('itemType', 'Item type', { maxLength: 80, placeholder: 'e.g. Pre-order benefit' })}
        </Section>

        <Section title="Condition and notes">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Condition</span>
            <select className={INPUT} value={values.condition} onChange={(e) => set('condition', e.target.value)}>
              {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 self-end py-2 text-sm font-semibold">
            <input type="checkbox" checked={values.isFavorite} onChange={(e) => set('isFavorite', e.target.checked)} />
            Mark as favourite
          </label>
          {category?.fields.map((field) => (
            <label key={field.key} className="block">
              <span className="mb-1 block text-sm font-semibold">{field.label}</span>
              <input
                className={INPUT}
                type={field.type}
                min={field.type === 'number' ? 0 : undefined}
                step={field.type === 'number' ? 'any' : undefined}
                value={values.attributes[field.key] ?? ''}
                onChange={(e) => set('attributes', { ...values.attributes, [field.key]: e.target.value })}
              />
            </label>
          ))}
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-semibold">Notes</span>
            <textarea className={INPUT} rows={4} maxLength={4000} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
          </label>
        </Section>

        <fieldset className={PANEL}>
          <legend className="float-left mb-1 w-full font-display text-lg font-semibold text-navy">Photos</legend>
          <p className="clear-both mb-4 text-sm text-muted-ink">
            JPEG, PNG or WebP up to 10 MB. Location data is removed.
          </p>
          <ImageFields
            slug={category?.slug}
            existing={existing}
            removed={removed}
            added={added}
            onAdd={addImages}
            onDrop={(entry) => setAdded((list) => list.filter((e) => e !== entry))}
            onRemoveExisting={(id) => setRemoved((list) => [...list, id])}
          />
        </fieldset>

        <div className="sticky bottom-[4.75rem] z-30 flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-card md:bottom-4">
          <button type="submit" className={BUTTON.primary} disabled={busy}>
            {busy ? 'Saving…' : item ? 'Save changes' : 'File item'}
          </button>
          <Link href={back} className={BUTTON.secondary}>
            Cancel
          </Link>
          <p role="alert" className="text-sm font-semibold text-danger-ink">
            {error}
          </p>
        </div>
      </div>

      <aside className="hidden lg:block" aria-hidden="true">
        <div className="sticky top-8 rotate-2 rounded-card border border-line bg-surface p-2.5 shadow-card">
          <CardImage src={preview} alt="" photocard={category?.slug === 'photocard'} />
          <p className="mt-3 truncate font-display font-semibold text-navy">{values.name || 'Untitled'}</p>
          <p className="truncate text-sm text-muted-ink">{group?.name ?? 'No group yet'}</p>
        </div>
      </aside>
    </form>
  );
}

'use client';

import Select from '@/components/ui/Select';
import PageHeader from '@/components/ui/PageHeader';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { CardImage } from '@/features/collection/SpecimenCard';
import { CONDITION_LABELS, catalogLabel } from '@/lib/format';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { apiDelete, apiPatch, apiPost, apiUpload, imageUrl } from '@/services/api';
import ImageFields, { slotsFor } from './ImageFields';
import ActivityPicker from './ActivityPicker';
import GroupFinder from './GroupFinder';
import ReleaseFinder from './ReleaseFinder';
import TaxonomyPicker from './TaxonomyPicker';
import { useTaxonomy } from './useTaxonomy';

const BLANK = {
  name: '', categoryId: '', groupId: '', memberId: '', eraId: '', unitName: '', releaseName: '',
  version: '', itemType: '', activity: 'GROUP', condition: 'UNSPECIFIED', notes: '', isFavorite: false, attributes: {},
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

// A numbered part of the catalogue card.
const SECTION_COLORS = { '01': 'bg-coral', '02': 'bg-sun', '03': 'bg-teal' };

function Section({ number, title, children }) {
  return (
    <fieldset className={PANEL}>
      <legend className="float-left mb-4 flex w-full items-baseline gap-3 border-b border-dashed border-line-strong/40 pb-3 font-display text-lg font-semibold text-navy">
        <span className={`grid size-8 place-items-center self-center rounded-full text-sm text-on-coral ${SECTION_COLORS[number]}`}>
          {number}
        </span>
        {title}
      </legend>
      <div className="clear-both grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export default function ItemForm({ item, categories, initialGroups }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState(() => initialValues(item));
  const { groups, group, addGroup, addEra, link, createMember } = useTaxonomy(initialGroups, values, setValues);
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
  const member = group?.members.find((m) => m.id === values.memberId);
  const solo = values.activity === 'SOLO' && !group?.isSoloist;
  // A member's solo releases are listed apart from the group's.
  const eraOwner = (v) => (v.activity === 'SOLO' && !group?.isSoloist ? v.memberId || null : null);
  const eras = group?.eras.filter((e) => e.memberId === eraOwner(values) || e.id === values.eraId) ?? [];
  const artist = solo
    ? member && { kind: 'member', record: member }
    : values.activity === 'UNIT'
      ? { kind: 'unit', record: { name: values.unitName } }
      : group && { kind: 'group', record: group };

  // Changing the member or activity drops an era that belongs to someone else.
  const setWho = (changes) =>
    setValues((current) => {
      const next = { ...current, ...changes };
      const era = group?.eras.find((e) => e.id === next.eraId);
      return era && era.memberId !== eraOwner(next) ? { ...next, eraId: '' } : next;
    });
  const existing = item?.images ?? [];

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
    const body = { ...values, unitName: values.activity === 'UNIT' ? values.unitName : '' };
    const result = item ? await apiPatch(`/items/${item.id}`, body) : await apiPost('/items', body);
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
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_14rem]">
      <div className="min-w-0 space-y-6">
        <PageHeader
          label="Catalogue card"
          title={item ? 'Edit item' : 'File an item'}
          note={item ? catalogLabel(item.catalogNo) : 'A new entry for the archive.'}
        />

        <Section number="01" title="What it is">
          {input('name', 'Item name', { required: true, maxLength: 160 })}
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
                eraId: '',
                activity: groups.find((g) => g.id === groupId)?.isSoloist ? 'SOLO' : 'GROUP',
              }))
            }
            renderAdder={(close) => <GroupFinder onSave={addGroup} onDone={close} />}
          />
          <TaxonomyPicker
            label="Member"
            disabled={!group}
            required={solo && Boolean(group?.members.length)}
            value={values.memberId}
            options={group?.members ?? []}
            emptyLabel="No single member (group or unit)"
            onChange={(memberId) => setWho({ memberId })}
            onCreate={createMember}
          />
          <ActivityPicker className="sm:col-span-2" value={values.activity} onChange={(activity) => setWho({ activity })} />
          {values.activity === 'UNIT' && input('unitName', 'Unit name', { maxLength: 80 })}
        </Section>

        <Section number="02" title="Release">
          <TaxonomyPicker
            label="Era"
            addLabel="Find album"
            disabled={!group}
            value={values.eraId}
            options={eras}
            emptyLabel="No era"
            onChange={(eraId) => set('eraId', eraId)}
            renderAdder={(close) =>
              artist ? (
                <ReleaseFinder
                  // Starts over when the person it is about changes.
                  key={`${artist.kind}:${artist.record.id ?? ''}`}
                  artist={artist.record}
                  onLink={artist.kind === 'unit' ? undefined : (mbid) => link(artist.kind, artist.record, mbid)}
                  onPick={(title) => addEra(title, solo ? member : null)}
                  onDone={close}
                />
              ) : (
                <p className="mt-2 text-sm">Choose the member first.</p>
              )
            }
          />
          {input('releaseName', 'Album or release', { maxLength: 160 })}
          {input('version', 'Version', { maxLength: 80 })}
          {input('itemType', 'Item type', { maxLength: 80, placeholder: 'e.g. Pre-order benefit' })}
        </Section>

        <Section number="03" title="Condition and notes">
          <Select
            label="Condition"
            value={values.condition}
            onChange={(condition) => set('condition', condition)}
            options={Object.entries(CONDITION_LABELS)}
          />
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
          <legend className="float-left mb-1 flex w-full items-baseline gap-3 font-display text-lg font-semibold text-navy">
            <span className="grid size-8 place-items-center self-center rounded-full bg-ocean text-sm text-white">04</span>
            Photos
          </legend>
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
          <p className="eyebrow mb-2 text-center text-muted-ink">Preview</p>
          <CardImage src={preview} alt="" category={category?.slug} />
          <p className="mt-3 truncate font-display font-semibold text-navy">{values.name || 'Untitled'}</p>
          <p className="truncate text-sm text-muted-ink">{group?.name ?? 'No group yet'}</p>
        </div>
      </aside>
    </form>
  );
}

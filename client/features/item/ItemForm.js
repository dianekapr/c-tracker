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
import UnitPicker from './UnitPicker';
import { useTaxonomy } from './useTaxonomy';
import { t } from '@/lib/i18n';

const BLANK = {
  name: '', categoryId: '', groupId: '', memberId: '', eraId: '', unitId: '', releaseName: '',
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
    unitId: item.unit?.id ?? '',
  };
}

// A titled part of the form.
function Section({ title, children }) {
  return (
    <fieldset className={PANEL}>
      <legend className="float-left mb-4 flex w-full items-baseline gap-3 font-display text-lg font-semibold text-navy">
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
  const { groups, group, addGroup, addUnit, addAsUnit, updateUnit, addEra, link, createMember } = useTaxonomy(initialGroups, values, setValues);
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
  const unit = values.activity === 'UNIT' ? group?.units.find((u) => u.id === values.unitId) : undefined;
  // Solo and unit releases are listed apart from the group's.
  const eraOwner = (v) => ({
    memberId: v.activity === 'SOLO' && !group?.isSoloist ? v.memberId || null : null,
    unitId: v.activity === 'UNIT' ? v.unitId || null : null,
  });
  const belongs = (era, v) => era.memberId === eraOwner(v).memberId && era.unitId === eraOwner(v).unitId;
  const eras = group?.eras.filter((e) => belongs(e, values) || e.id === values.eraId) ?? [];
  const artist = solo
    ? member && { kind: 'member', record: member }
    : values.activity === 'UNIT'
      ? unit && { kind: 'unit', record: unit }
      : group && { kind: 'group', record: group };
  const members = unit?.memberIds.length ? group.members.filter((m) => unit.memberIds.includes(m.id)) : group?.members;

  // Changing the member, unit or activity drops what belongs to someone else.
  const setWho = (changes) =>
    setValues((current) => {
      const next = { ...current, ...changes };
      const listed = next.activity === 'UNIT' && group?.units.find((u) => u.id === next.unitId)?.memberIds;
      if (next.memberId && listed?.length && !listed.includes(next.memberId)) next.memberId = '';
      const era = group?.eras.find((e) => e.id === next.eraId);
      return era && !belongs(era, next) ? { ...next, eraId: '' } : next;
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
    setAdded((list) =>
      list
        .map((e) => ({ ...e, role: move[e.role] ?? e.role }))
        .filter((e) => slug !== 'photocard' || e.role !== 'ADDITIONAL'),
    );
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
    const body = { ...values, unitId: values.activity === 'UNIT' ? values.unitId : '' };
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
      toast(t('Saved, but some photos were not: {failures}', { failures: failures.join(' ') }), 'error');
      router.replace(`/items/${id}`);
    } else {
      toast(item ? t('Changes saved') : t('Filed in your archive'));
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
          title={item ? t('Edit item') : t('Add a collection')}
          note={item && catalogLabel(item.catalogNo)}
        />

        <Section title={t('What it is')}>
          {input('name', t('Item name'), { required: true, maxLength: 160 })}
          <Select
            label={t('Category')}
            required
            value={values.categoryId}
            onChange={changeCategory}
            options={[['', t('Choose a category')], ...categories.map((c) => [c.id, t(c.name)])]}
          />
          <TaxonomyPicker
            label={t('Group')}
            required
            value={values.groupId}
            options={groups}
            emptyLabel={t('Choose a group')}
            onChange={(groupId) =>
              setValues((v) => ({
                ...v,
                groupId,
                memberId: '',
                unitId: '',
                eraId: '',
                activity: groups.find((g) => g.id === groupId)?.isSoloist ? 'SOLO' : 'GROUP',
              }))
            }
            renderAdder={(close) => (
              <GroupFinder
                groups={groups}
                onSave={addGroup}
                onSaveUnit={addAsUnit}
                onPickGroup={(groupId) => setValues((v) => ({ ...v, groupId, memberId: '', unitId: '', eraId: '', activity: 'UNIT' }))}
                onDone={close}
              />
            )}
          />
          <ActivityPicker className="sm:col-span-2" value={values.activity} onChange={(activity) => setWho({ activity })} />
          {values.activity === 'UNIT' && (
            <UnitPicker
              group={group}
              value={values.unitId}
              onChange={(unitId) => setWho({ unitId })}
              onSave={addUnit}
              onUpdate={updateUnit}
            />
          )}
          <TaxonomyPicker
            label={t('Member')}
            disabled={!group}
            required={solo && Boolean(group?.members.length)}
            value={values.memberId}
            options={members ?? []}
            emptyLabel={t('No single member (group or unit)')}
            onChange={(memberId) => setWho({ memberId })}
            onCreate={createMember}
          />
        </Section>

        <Section title={t('Release')}>
          <TaxonomyPicker
            label={t('Era')}
            addLabel={t('Find album')}
            disabled={!group}
            value={values.eraId}
            options={eras}
            emptyLabel={t('No era')}
            onChange={(eraId) => set('eraId', eraId)}
            renderAdder={(close) =>
              artist ? (
                <ReleaseFinder
                  // Starts over when the person it is about changes.
                  key={`${artist.kind}:${artist.record.id ?? ''}`}
                  artist={artist.record}
                  onLink={(mbid) => link(artist.kind, artist.record, mbid)}
                  onPick={(title) => addEra(title, solo ? member : null, unit)}
                  onDone={close}
                />
              ) : (
                <p className="mt-2 text-sm">{values.activity === 'UNIT' ? t('Choose the unit first.') : t('Choose the member first.')}</p>
              )
            }
          />
          {input('releaseName', t('Album or release'), { maxLength: 160 })}
          {input('version', t('Version'), { maxLength: 80 })}
          {input('itemType', t('Item type'), { maxLength: 80, placeholder: t('e.g. Pre-order benefit') })}
        </Section>

        <Section title={t('Condition and notes')}>
          <Select
            label={t('Condition')}
            value={values.condition}
            onChange={(condition) => set('condition', condition)}
            options={Object.entries(CONDITION_LABELS)}
          />
          <label className="flex items-center gap-2 self-end py-2 text-sm font-semibold">
            <input type="checkbox" checked={values.isFavorite} onChange={(e) => set('isFavorite', e.target.checked)} />
            {t('Mark as favourite')}
          </label>
          {category?.fields.map((field) => (
            <label key={field.key} className="block">
              <span className="mb-1 block text-sm font-semibold">{t(field.label)}</span>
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
            <span className="mb-1 block text-sm font-semibold">{t('Notes')}</span>
            <textarea className={INPUT} rows={4} maxLength={4000} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
          </label>
        </Section>

        <fieldset className={PANEL}>
          <legend className="float-left mb-1 flex w-full items-baseline gap-3 font-display text-lg font-semibold text-navy">
            {t('Photos')}
          </legend>
          <p className="clear-both mb-4 text-sm text-muted-ink">
            {t('JPEG, PNG or WebP · max 10 MB')}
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

        <div className="sticky bottom-[4.75rem] z-30 flex flex-wrap items-center gap-3 rounded-card bg-surface/70 p-3 shadow-card backdrop-blur-xl md:bottom-4">
          <button type="submit" className={BUTTON.primary} disabled={busy}>
            {busy ? t('Saving…') : item ? t('Save changes') : t('File item')}
          </button>
          <Link href={back} className={BUTTON.secondary}>
            {t('Cancel')}
          </Link>
          <p role="alert" className="text-sm font-semibold text-danger-ink">
            {error}
          </p>
        </div>
      </div>

      <aside className="hidden lg:block" aria-hidden="true">
        <div className="sticky top-24 rounded-card bg-surface/70 p-2.5">
          <CardImage src={preview} alt="" category={category?.slug} />
          <p className="mt-3 truncate font-extrabold text-navy">{values.name || t('Untitled')}</p>
          <p className="truncate text-sm text-muted-ink">{group?.name ?? t('No group yet')}</p>
        </div>
      </aside>
    </form>
  );
}

'use client';

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { t } from '@/lib/i18n';
import { BUTTON, INPUT } from '@/lib/styles';
import { apiGet } from '@/services/api';
import { onEnter } from './ArtistSearch';
import TaxonomyPicker from './TaxonomyPicker';
import { findMember, nameKey } from './unit-names';

// Tick who is in the unit. The members are the group's own, never copies.
function MemberTicks({ members, chosen, onChange }) {
  if (!members.length) return <p className="mt-2 text-xs">{t('This group has no members on file yet.')}</p>;
  const toggle = (id) => onChange(chosen.includes(id) ? chosen.filter((entry) => entry !== id) : [...chosen, id]);
  return (
    <fieldset className="mt-3">
      <legend className="text-sm font-semibold">{t('Who is in it')}</legend>
      <div className="mt-1 flex max-h-48 flex-wrap gap-x-4 gap-y-1 overflow-y-auto">
        {members.map((member) => (
          <label key={member.id} className="flex items-center gap-1.5 py-1 text-sm">
            <input type="checkbox" checked={chosen.includes(member.id)} onChange={() => toggle(member.id)} />
            {member.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// Sub-units the artist directory lists for this group and not yet on file.
function Suggestions({ group, onChoose, busyId }) {
  const { data } = useApi(`/lookup/artists/${group.mbid}`);
  const missing = (data?.units ?? []).filter(
    (found) => !group.units.some((unit) => unit.mbid === found.id || nameKey(unit.name) === nameKey(found.name)),
  );
  if (!missing.length) return null;
  return (
    <div className="mb-3">
      <p className="mb-1 text-sm font-semibold">{t('Sub-units of {group}', { group: group.name })}</p>
      <div className="flex flex-wrap gap-2">
        {missing.map((found) => (
          <button
            key={found.id}
            type="button"
            disabled={Boolean(busyId)}
            onClick={() => onChoose(found)}
            className="rounded-full border-2 border-ocean/40 px-3 py-1 text-xs font-bold text-ocean-ink hover:bg-sky disabled:opacity-60"
          >
            {busyId === found.id ? t('Fetching members…') : found.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function NewUnit({ group, onSave, onDone }) {
  const [name, setName] = useState('');
  const [mbid, setMbid] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [opening, setOpening] = useState('');
  const [busy, setBusy] = useState(false);

  // A suggestion fills the name and ticks the members the directory names.
  async function fill(found) {
    setName(found.name);
    setMbid(found.id);
    setOpening(found.id);
    const { ok, body } = await apiGet(`/lookup/artists/${found.id}`);
    setOpening('');
    if (!ok) return;
    const current = body.data.members.filter((member) => !member.former);
    setChosen(current.map((member) => findMember(group, member)?.id).filter(Boolean));
  }

  async function save() {
    if (!name.trim() || busy) return;
    setBusy(true);
    const saved = await onSave(name.trim(), chosen, mbid);
    setBusy(false);
    if (saved) onDone();
  }

  return (
    <div className="mt-2 rounded-3xl bg-sky/60 p-3">
      {group.mbid && <Suggestions group={group} onChoose={fill} busyId={opening} />}
      <input
        aria-label={t('Unit name')}
        placeholder={t('Unit name')}
        className={INPUT}
        maxLength={80}
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setMbid(null);
        }}
        onKeyDown={onEnter(save)}
      />
      <MemberTicks members={group.members} chosen={chosen} onChange={setChosen} />
      <button type="button" className={`${BUTTON.primary} mt-3 w-full`} onClick={save} disabled={busy || Boolean(opening) || !name.trim()}>
        {busy ? t('Saving…') : t('Add unit')}
      </button>
    </div>
  );
}

function EditMembers({ group, unit, onUpdate }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(unit.memberIds);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const saved = await onUpdate(unit, chosen);
    setBusy(false);
    if (saved) setOpen(false);
  }

  return (
    <div className="mt-1">
      <button
        type="button"
        className="text-xs font-semibold text-navy underline"
        onClick={() => {
          setChosen(unit.memberIds);
          setOpen((value) => !value);
        }}
      >
        {open ? t('Cancel') : t('Change who is in it')}
      </button>
      {open && (
        <div className="mt-2 rounded-3xl bg-sky/60 p-3">
          <MemberTicks members={group.members} chosen={chosen} onChange={setChosen} />
          <button type="button" className={`${BUTTON.secondary} mt-3`} onClick={save} disabled={busy}>
            {busy ? t('Saving…') : t('Save changes')}
          </button>
        </div>
      )}
    </div>
  );
}

export default function UnitPicker({ group, value, onChange, onSave, onUpdate }) {
  const unit = group?.units.find((entry) => entry.id === value);
  return (
    <div>
      <TaxonomyPicker
        label={t('Unit')}
        addLabel={t('New unit')}
        disabled={!group}
        value={value}
        options={group?.units ?? []}
        emptyLabel={t('No unit chosen')}
        onChange={onChange}
        renderAdder={(close) => <NewUnit key={group.id} group={group} onSave={onSave} onDone={close} />}
      />
      {unit?.canEdit && <EditMembers key={unit.id} group={group} unit={unit} onUpdate={onUpdate} />}
    </div>
  );
}

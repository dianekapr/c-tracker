'use client';

import { useState } from 'react';
import { BackIcon } from '@/components/ui/Icons';
import { BUTTON, INPUT } from '@/lib/styles';
import { apiGet } from '@/services/api';
import ArtistSearch, { FAILED, onEnter } from './ArtistSearch';
import { t } from '@/lib/i18n';

// The members found for a chosen artist, to tick and rename before saving.
function Review({ artist, busy, onSave, onBack }) {
  const [name, setName] = useState(artist.latinName);
  const [members, setMembers] = useState(() =>
    artist.members.map((member) => ({ ...member, chosen: !member.former, as: member.latinName })),
  );
  const chosen = members.filter((member) => member.chosen && member.as.trim());
  const edit = (id, changes) =>
    setMembers((list) => list.map((m) => (m.id === id ? { ...m, ...changes } : m)));
  const save = () => {
    if (!name.trim() || busy) return;
    onSave(
      name.trim(),
      chosen.map((member) => ({ name: member.as.trim(), mbid: member.id })),
      { mbid: artist.id, isSoloist: artist.type === 'Person' },
    );
  };

  return (
    <div>
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs font-semibold text-ocean-ink underline">
        <BackIcon className="size-3.5" />
        {t('Back to results')}
      </button>
      <label className="mt-2 block">
        <span className="mb-1 block text-sm font-semibold">{t('Save the group as')}</span>
        <input className={INPUT} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={onEnter(save)} />
      </label>

      {members.length ? (
        <fieldset className="mt-3">
          <legend className="text-sm font-semibold">{t('Members')}</legend>
          <p className="text-xs text-muted-ink">{t('Untick any you do not want, and correct the spelling. Former members start unticked.')}</p>
          <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto pr-1">
            {members.map((member) => (
              <li key={member.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  aria-label={t('Include {name}', { name: member.name })}
                  checked={member.chosen}
                  onChange={(e) => edit(member.id, { chosen: e.target.checked })}
                />
                <input
                  aria-label={t('Name for {name}', { name: member.name })}
                  className={INPUT}
                  maxLength={80}
                  value={member.as}
                  onChange={(e) => edit(member.id, { as: e.target.value })}
                  onKeyDown={onEnter()}
                />
                <span className="w-20 shrink-0 text-xs text-muted-ink">
                  {member.as === member.name ? '' : member.name}
                  {member.former && <span className="block font-semibold">{t('former')}</span>}
                </span>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : (
        <p className="mt-3 text-sm">{t('No members are listed for this one. Soloists have none; for a group, add them one by one afterwards.')}</p>
      )}

      <button type="button" className={`${BUTTON.primary} mt-3 w-full`} onClick={save} disabled={busy || !name.trim()}>
        {busy ? t('Saving…') : chosen.length ? t(chosen.length === 1 ? 'Add with {count} member' : 'Add with {count} members', { count: chosen.length }) : t('Add without members')}
      </button>
    </div>
  );
}

// "New group": type a name, pick a suggestion, or keep exactly what was typed.
export default function GroupFinder({ onSave, onDone }) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState(null); // the artist being reviewed
  const [opening, setOpening] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const query = text.trim();

  async function save(name, members, about) {
    setBusy(true);
    const saved = await onSave(name, members, about);
    setBusy(false);
    if (saved) onDone();
  }

  async function open(id) {
    setOpening(id);
    setProblem('');
    const { ok, body } = await apiGet(`/lookup/artists/${id}`);
    setOpening('');
    if (ok) setPicked(body.data);
    else setProblem(FAILED);
  }

  return (
    <div className="mt-2 rounded-3xl bg-sky/60 p-3">
      {picked ? (
        <Review artist={picked} busy={busy} onSave={save} onBack={() => setPicked(null)} />
      ) : (
        <>
          <ArtistSearch
            label={t('New group name')}
            text={text}
            onText={(value) => {
              setText(value);
              setProblem('');
            }}
            onEnterText={save}
            onChoose={(artist) => open(artist.id)}
            busyId={opening}
            problem={problem}
            emptyHint={t('Add it as typed.')}
          >
            <button type="button" className={BUTTON.secondary} onClick={() => save(query)} disabled={busy || !query}>
              {t('Add as typed')}
            </button>
          </ArtistSearch>
          <p className="mt-1 text-[11px] text-muted-ink">
            {t('Suggestions from MusicBrainz. What you type here is sent to it.')}
          </p>
        </>
      )}
    </div>
  );
}

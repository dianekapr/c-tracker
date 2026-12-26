'use client';

import { useEffect, useState } from 'react';
import { BackIcon, SearchIcon } from '@/components/ui/Icons';
import { BUTTON, INPUT } from '@/lib/styles';
import { apiGet } from '@/services/api';

const FAILED = 'The artist directory is not answering. You can still add the name yourself.';

// Enter acts on this box instead of submitting the whole form.
const onEnter = (act) => (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  act?.();
};

// Suggestions for the typed name, a moment after typing stops.
function useSuggestions(text) {
  const [result, setResult] = useState({ text: '', data: [], error: '' });

  useEffect(() => {
    if (text.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      apiGet(`/lookup/artists?q=${encodeURIComponent(text)}`, { signal: controller.signal })
        .then(({ ok, body }) => setResult({ text, data: ok ? body.data : [], error: ok ? '' : FAILED }))
        .catch(() => {}); // aborted
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  const current = result.text === text;
  return { ...result, loading: text.length >= 2 && !current, current };
}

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
    if (name.trim() && !busy) onSave(name.trim(), chosen.map((member) => member.as.trim()));
  };

  return (
    <div>
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs font-semibold text-ocean-ink underline">
        <BackIcon className="size-3.5" />
        Back to results
      </button>
      <label className="mt-2 block">
        <span className="mb-1 block text-sm font-semibold">Save the group as</span>
        <input className={INPUT} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={onEnter(save)} />
      </label>

      {members.length ? (
        <fieldset className="mt-3">
          <legend className="text-sm font-semibold">Members</legend>
          <p className="text-xs text-muted-ink">Untick any you do not want, and correct the spelling. Former members start unticked.</p>
          <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto pr-1">
            {members.map((member) => (
              <li key={member.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  aria-label={`Include ${member.name}`}
                  checked={member.chosen}
                  onChange={(e) => edit(member.id, { chosen: e.target.checked })}
                />
                <input
                  aria-label={`Name for ${member.name}`}
                  className={INPUT}
                  maxLength={80}
                  value={member.as}
                  onChange={(e) => edit(member.id, { as: e.target.value })}
                  onKeyDown={onEnter()}
                />
                <span className="w-20 shrink-0 text-xs text-muted-ink">
                  {member.as === member.name ? '' : member.name}
                  {member.former && <span className="block font-semibold">former</span>}
                </span>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : (
        <p className="mt-3 text-sm">No members are listed for this one. Soloists have none; for a group, add them one by one afterwards.</p>
      )}

      <button type="button" className={`${BUTTON.primary} mt-3 w-full`} onClick={save} disabled={busy || !name.trim()}>
        {busy ? 'Saving…' : chosen.length ? `Add with ${chosen.length} ${chosen.length === 1 ? 'member' : 'members'}` : 'Add without members'}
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
  const { data, error, loading, current } = useSuggestions(query);

  async function save(name, members = []) {
    setBusy(true);
    const saved = await onSave(name, members);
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
    <div className="mt-2 rounded-input border-2 border-ocean/40 bg-surface p-3">
      {picked ? (
        <Review artist={picked} busy={busy} onSave={save} onBack={() => setPicked(null)} />
      ) : (
        <>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ocean-ink" />
              <input
                autoFocus
                aria-label="New group name"
                placeholder="Type a group or artist"
                className={`${INPUT} !pl-10`}
                maxLength={80}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setProblem('');
                }}
                onKeyDown={onEnter(() => query && save(query))}
              />
            </div>
            <button type="button" className={BUTTON.secondary} onClick={() => save(query)} disabled={busy || !query}>
              Add as typed
            </button>
          </div>

          <p role="status" className="mt-2 text-xs text-muted-ink">
            {problem || (current && error) || (loading ? 'Searching…' : query.length >= 2 && current && !data.length ? 'Nothing found. Add it as typed.' : '')}
          </p>
          {current && data.length > 0 && (
            <ul className="max-h-60 overflow-y-auto">
              {data.map((artist) => (
                <li key={artist.id}>
                  <button
                    type="button"
                    disabled={Boolean(opening)}
                    onClick={() => open(artist.id)}
                    className="w-full rounded-md px-2 py-1.5 text-left hover:bg-sky disabled:opacity-60"
                  >
                    <span className="text-sm font-semibold">{artist.latinName}</span>
                    {artist.latinName !== artist.name && <span className="ml-1.5 text-sm">{artist.name}</span>}
                    <span className="block text-xs text-muted-ink">
                      {opening === artist.id ? 'Fetching members…' : [artist.type, artist.country, artist.note].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-[11px] text-muted-ink">
            Suggestions from MusicBrainz. What you type here is sent to it.
          </p>
        </>
      )}
    </div>
  );
}

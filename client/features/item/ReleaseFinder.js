'use client';

import { useState } from 'react';
import { BUTTON, INPUT } from '@/lib/styles';
import { useApi } from '@/hooks/useApi';
import ArtistSearch, { FAILED, onEnter } from './ArtistSearch';
import { t } from '@/lib/i18n';

function Releases({ artistId, busy, onPick }) {
  const { data, error, reload } = useApi(`/lookup/artists/${artistId}/releases`);
  const [filter, setFilter] = useState('');

  if (error) {
    return (
      <p role="alert" className="text-xs">
        {FAILED}{' '}
        <button type="button" className="font-semibold underline" onClick={reload}>
          {t('Try again')}
        </button>
      </p>
    );
  }
  if (!data) return <p role="status" className="text-xs text-muted-ink">{t('Fetching releases…')}</p>;
  if (!data.length) return <p className="text-xs">{t('No releases are listed. Type the name below instead.')}</p>;

  const shown = data.filter((release) => release.title.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <>
      <input
        aria-label={t('Filter releases')}
        placeholder={t('Filter releases')}
        className={INPUT}
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        onKeyDown={onEnter()}
      />
      <ul className="mt-1 max-h-60 overflow-y-auto">
        {shown.map((release) => (
          <li key={release.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onPick(release.title)}
              className="w-full rounded-md px-2 py-1.5 text-left hover:bg-sky disabled:opacity-60"
            >
              <span className="text-sm font-semibold">{release.title}</span>
              <span className="block text-xs text-muted-ink">
                {[release.type, release.date?.slice(0, 4)].filter(Boolean).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// Eras and albums of one artist: the group, a member working solo, or a unit.
// `artist` is { name, mbid }; with no mbid yet, the user says who is meant.
export default function ReleaseFinder({ artist, onLink, onPick, onDone }) {
  const [artistId, setArtistId] = useState(artist.mbid ?? '');
  const [search, setSearch] = useState(artist.name);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(name) {
    if (!name || busy) return;
    setBusy(true);
    const saved = await onPick(name.slice(0, 80));
    setBusy(false);
    if (saved) onDone();
  }

  return (
    <div className="mt-2 rounded-3xl bg-sky/60 p-3">
      {artistId ? (
        <>
          <Releases artistId={artistId} busy={busy} onPick={save} />
          <button type="button" className="mt-2 text-xs font-semibold text-ocean-ink underline" onClick={() => setArtistId('')}>
            {t('Wrong artist? Search again')}
          </button>
        </>
      ) : (
        <>
          <p className="mb-2 text-sm font-semibold">{t('Whose releases?')}</p>
          <ArtistSearch
            label={t('Artist to fetch releases from')}
            text={search}
            onText={setSearch}
            emptyHint={t('Type the release name below.')}
            onChoose={(chosen) => {
              setArtistId(chosen.id);
              onLink?.(chosen.id);
            }}
          />
        </>
      )}

      <div className="mt-3 flex gap-2 border-t-2 border-dotted border-line pt-3">
        <input
          aria-label={t('New era or album name')}
          placeholder={t('Or type the name')}
          className={INPUT}
          maxLength={80}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={onEnter(() => save(typed.trim()))}
        />
        <button type="button" className={BUTTON.secondary} disabled={busy || !typed.trim()} onClick={() => save(typed.trim())}>
          {t('Add')}
        </button>
      </div>
      <p className="mt-1 text-[11px] text-muted-ink">{t('Releases from MusicBrainz.')}</p>
    </div>
  );
}

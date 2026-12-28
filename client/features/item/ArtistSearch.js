'use client';

import { useEffect, useState } from 'react';
import { SearchIcon } from '@/components/ui/Icons';
import { INPUT } from '@/lib/styles';
import { apiGet } from '@/services/api';
import { t } from '@/lib/i18n';

export const FAILED = 'The artist directory is not answering. You can still add the name yourself.';

// Where the artist is from. The server knows which countries each one covers.
const REGIONS = [
  ['', 'All'],
  ['kr', 'K-pop'],
  ['cn', 'C-pop'],
  ['th', 'T-pop'],
  ['jp', 'J-pop'],
];

// Enter acts on this box instead of submitting the whole form.
export const onEnter = (act) => (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  act?.();
};

// Suggestions for the typed name, a moment after typing stops.
function useSuggestions(text, region) {
  const [result, setResult] = useState({ key: '', data: [], error: '' });
  const key = `${region}:${text}`;

  useEffect(() => {
    if (text.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: text, ...(region && { region }) });
      apiGet(`/lookup/artists?${params}`, { signal: controller.signal })
        .then(({ ok, body }) => setResult({ key, data: ok ? body.data : [], error: ok ? '' : t(FAILED) }))
        .catch(() => {}); // aborted
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, region, key]);

  const current = result.key === key;
  return { ...result, loading: text.length >= 2 && !current, current };
}

// A search box over the artist directory. `children` sits beside the box and
// receives nothing: it is for actions on the typed text.
export default function ArtistSearch({ label, text, onText, onEnterText, onChoose, busyId, problem, emptyHint, isUnit, children }) {
  const [region, setRegion] = useState('');
  const query = text.trim();
  const { data, error, loading, current } = useSuggestions(query, region);
  const [showUnits, setShowUnits] = useState(false);
  const hidden = isUnit ? data.filter((artist) => isUnit(artist, data)) : [];
  const listed = showUnits ? data : data.filter((artist) => !hidden.includes(artist));
  const nothing = `${region ? t('Nothing found here. Try All.') : t('Nothing found.')} ${emptyHint}`;

  return (
    <>
      <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label={t('Where the artist is from')}>
        {REGIONS.map(([value, name]) => (
          <button
            key={value}
            type="button"
            aria-pressed={region === value}
            onClick={() => setRegion(value)}
            className="rounded-full border-2 border-ocean/40 px-3 py-1 text-xs font-bold text-ocean-ink hover:bg-sky aria-pressed:border-sun aria-pressed:bg-sun aria-pressed:text-on-sun"
          >
            {t(name)}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ocean-ink" />
          <input
            autoFocus
            aria-label={label}
            placeholder={t('Type a group or artist')}
            className={`${INPUT} !pl-10`}
            maxLength={80}
            value={text}
            onChange={(e) => onText(e.target.value)}
            onKeyDown={onEnter(() => query && onEnterText?.(query))}
          />
        </div>
        {children}
      </div>

      <p role="status" className="mt-2 text-xs text-muted-ink">
        {problem || (current && error) || (loading ? t('Searching…') : query.length >= 2 && current && !data.length ? nothing : '')}
      </p>
      {current && listed.length > 0 && (
        <ul className="max-h-60 overflow-y-auto">
          {listed.map((artist) => (
            <li key={artist.id}>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => onChoose(artist)}
                className="w-full rounded-md px-2 py-1.5 text-left hover:bg-sky disabled:opacity-60"
              >
                <span className="text-sm font-semibold">{artist.latinName}</span>
                {artist.latinName !== artist.name && <span className="ml-1.5 text-sm">{artist.name}</span>}
                <span className="block text-xs text-muted-ink">
                  {busyId === artist.id ? t('Fetching members…') : [artist.type, artist.country, artist.note].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {current && hidden.length > 0 && (
        <button type="button" className="mt-1 text-xs font-semibold text-ocean-ink underline" onClick={() => setShowUnits((v) => !v)}>
          {showUnits ? t('Hide sub-units') : t('Show sub-units ({count})', { count: hidden.length })}
        </button>
      )}
    </>
  );
}

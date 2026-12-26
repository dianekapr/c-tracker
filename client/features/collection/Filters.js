'use client';

import { useEffect, useRef, useState } from 'react';
import { CloseIcon, SearchIcon, SlidersIcon } from '@/components/ui/Icons';
import Select from '@/components/ui/Select';
import { ACTIVITY_LABELS, CONDITION_LABELS } from '@/lib/format';
import { INPUT } from '@/lib/styles';

const SORTS = [
  ['added:desc', 'Newest filed'],
  ['added:asc', 'Oldest filed'],
  ['acquired:desc', 'Latest purchase'],
  ['acquired:asc', 'Earliest purchase'],
  ['name:asc', 'Name A to Z'],
  ['name:desc', 'Name Z to A'],
  ['cost:desc', 'Highest cost'],
  ['cost:asc', 'Lowest cost'],
  ['value:desc', 'Highest value'],
  ['value:asc', 'Lowest value'],
];

const RANGES = [
  ['acquiredFrom', 'Bought from', 'date'],
  ['acquiredTo', 'Bought until', 'date'],
  ['priceMin', 'Minimum (IDR)', 'number'],
  ['priceMax', 'Maximum (IDR)', 'number'],
];
const ADVANCED = ['condition', 'favorite', ...RANGES.map(([key]) => key)];

export default function Filters({ params, groups, onChange }) {
  const get = (key) => params.get(key) ?? '';
  const group = groups.find((entry) => entry.id === get('group'));
  const names = (label, list = []) => [['', label], ...list.map((e) => [e.id, e.name])];
  const search = useRef(null);
  const timer = useRef(null);
  const q = get('q');

  // Follow the URL (back button, "clear filters") unless the box is in use.
  useEffect(() => {
    if (document.activeElement !== search.current) search.current.value = q;
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function typed(value) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange({ q: value.trim() }), 300);
  }

  const advanced = ADVANCED.filter((key) => get(key)).length;
  const [open, setOpen] = useState(advanced > 0);
  const name = (list = [], id) => list.find((entry) => entry.id === id)?.name;

  // What is narrowing the view, each removable on its own.
  const chips = [
    get('q') && ['q', `“${get('q')}”`, { q: '' }],
    group && ['group', group.name, { group: '', member: '', era: '' }],
    get('activity') && ['activity', `${ACTIVITY_LABELS[get('activity')]} activity`, { activity: '' }],
    get('member') && ['member', name(group?.members, get('member')), { member: '' }],
    get('era') && ['era', name(group?.eras, get('era')), { era: '' }],
    get('condition') && ['condition', CONDITION_LABELS[get('condition')], { condition: '' }],
    ...RANGES.map(([key, label]) => get(key) && [key, `${label}: ${get(key)}`, { [key]: '' }]),
    get('favorite') === 'true' && ['favorite', 'Favourites only', { favorite: '' }],
  ].filter(Boolean);

  function clear(changes) {
    if ('q' in changes) {
      clearTimeout(timer.current);
      search.current.value = '';
    }
    onChange(changes);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative block flex-1">
          <span className="sr-only">Search the archive</span>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ocean-ink" />
          <input
            ref={search}
            type="search"
            defaultValue={q}
            maxLength={100}
            onChange={(e) => typed(e.target.value)}
            placeholder="Search name, release, group or member"
            className={`${INPUT} !pl-10`}
          />
        </label>
        <Select
          label="Sort by"
          hideLabel
          className="sm:w-52"
          value={`${get('sort') || 'added'}:${get('order') || 'desc'}`}
          onChange={(value) => {
            const [sort, order] = value.split(':');
            onChange({ sort, order });
          }}
          options={SORTS}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
        <Select
          label="Group"
          hideLabel
          value={get('group')}
          onChange={(value) => onChange({ group: value, member: '', era: '' })}
          options={names('All groups', groups)}
        />
        <Select
          label="Activity"
          hideLabel
          value={get('activity')}
          onChange={(activity) => onChange({ activity })}
          options={[['', 'All activities'], ...Object.entries(ACTIVITY_LABELS).map(([value, text]) => [value, `${text} activity`])]}
        />
        <Select
          label="Member"
          hideLabel
          value={get('member')}
          disabled={!group}
          onChange={(member) => onChange({ member })}
          options={names('All members', group?.members)}
        />
        <Select
          label="Era"
          hideLabel
          value={get('era')}
          disabled={!group}
          onChange={(era) => onChange({ era })}
          options={names('All eras', group?.eras)}
        />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="more-filters"
          onClick={() => setOpen((v) => !v)}
          className="col-span-2 flex min-h-11 items-center justify-center lg:col-span-1 gap-2 rounded-input border-2 border-ocean px-4 text-sm font-semibold text-ocean-ink transition-colors hover:bg-sky aria-expanded:bg-ocean aria-expanded:text-white"
        >
          <SlidersIcon className="size-4" />
          More filters
          {advanced > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-coral font-display text-xs font-bold text-on-coral">{advanced}</span>
          )}
        </button>
      </div>

      <div id="more-filters" hidden={!open} className="rounded-xl bg-sky p-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Select
            label="Condition"
            value={get('condition')}
            onChange={(condition) => onChange({ condition })}
            options={[['', 'Any'], ...Object.entries(CONDITION_LABELS)]}
          />
          <Select
            label="Price means"
            value={get('priceBasis') || 'cost'}
            onChange={(priceBasis) => onChange({ priceBasis })}
            options={[['cost', 'What I paid'], ['value', 'Estimated value']]}
          />
          {RANGES.map(([key, label, type]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-sm font-semibold">{label}</span>
              <input
                type={type}
                min={type === 'number' ? 0 : undefined}
                className={INPUT}
                value={get(key)}
                onChange={(e) => onChange({ [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={get('favorite') === 'true'}
            onChange={(e) => onChange({ favorite: e.target.checked ? 'true' : '' })}
          />
          Favourites only
        </label>
      </div>

      {chips.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {chips.map(([key, text, changes]) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => clear(changes)}
                className="flex items-center gap-1.5 rounded-full bg-sun py-1 pl-3 pr-2 text-xs font-bold hover:bg-coral hover:text-on-coral"
              >
                <span className="sr-only">Remove filter </span>
                {text}
                <CloseIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { CloseIcon, SearchIcon, SlidersIcon } from '@/components/ui/Icons';
import Select from '@/components/ui/Select';
import { ACTIVITY_LABELS, CONDITION_LABELS } from '@/lib/format';
import { INPUT } from '@/lib/styles';
import { t } from '@/lib/i18n';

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
  const unit = group?.units.find((entry) => entry.id === get('unit'));
  const members = unit?.memberIds.length ? group.members.filter((m) => unit.memberIds.includes(m.id)) : group?.members;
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
    group && ['group', group.name, { group: '', unit: '', member: '', era: '' }],
    unit && ['unit', unit.name, { unit: '', member: '' }],
    get('activity') && ['activity', t('{activity} activity', { activity: ACTIVITY_LABELS[get('activity')] }), { activity: '' }],
    get('member') && ['member', name(group?.members, get('member')), { member: '' }],
    get('era') && ['era', name(group?.eras, get('era')), { era: '' }],
    get('condition') && ['condition', CONDITION_LABELS[get('condition')], { condition: '' }],
    ...RANGES.map(([key, label]) => get(key) && [key, `${t(label)}: ${get(key)}`, { [key]: '' }]),
    get('favorite') === 'true' && ['favorite', t('Favourites only'), { favorite: '' }],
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
          <span className="sr-only">{t('Search the archive')}</span>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ocean-ink" />
          <input
            ref={search}
            type="search"
            defaultValue={q}
            maxLength={100}
            onChange={(e) => typed(e.target.value)}
            placeholder={t('Search name, release, group or member')}
            className={`${INPUT} !pl-10`}
          />
        </label>
        <Select
          label={t('Sort by')}
          hideLabel
          className="sm:w-52"
          value={`${get('sort') || 'added'}:${get('order') || 'desc'}`}
          onChange={(value) => {
            const [sort, order] = value.split(':');
            onChange({ sort, order });
          }}
          options={SORTS.map(([value, text]) => [value, t(text)])}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-[repeat(5,1fr)_auto]">
        <Select
          label={t('Group')}
          hideLabel
          value={get('group')}
          onChange={(value) => onChange({ group: value, unit: '', member: '', era: '' })}
          options={names(t('All groups'), groups)}
        />
        <Select
          label={t('Activity')}
          hideLabel
          value={get('activity')}
          onChange={(activity) => onChange({ activity })}
          options={[['', t('All activities')], ...Object.entries(ACTIVITY_LABELS).map(([value, text]) => [value, t('{activity} activity', { activity: text })])]}
        />
        <Select
          label={t('Unit')}
          hideLabel
          value={get('unit')}
          disabled={!group?.units.length}
          onChange={(value) => onChange({ unit: value, member: '' })}
          options={names(t('Any unit'), group?.units)}
        />
        <Select
          label={t('Member')}
          hideLabel
          value={get('member')}
          disabled={!group}
          onChange={(member) => onChange({ member })}
          options={names(t('All members'), members)}
        />
        <Select
          label={t('Era')}
          hideLabel
          value={get('era')}
          disabled={!group}
          onChange={(era) => onChange({ era })}
          options={names(t('All eras'), group?.eras)}
        />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="more-filters"
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 items-center justify-center gap-2 rounded-input border-2 border-ocean px-4 text-sm font-semibold text-ocean-ink transition-colors hover:bg-sky aria-expanded:bg-ocean aria-expanded:text-on-ocean"
        >
          <SlidersIcon className="size-4" />
          {t('More filters')}
          {advanced > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-coral font-display text-xs font-bold text-on-coral">{advanced}</span>
          )}
        </button>
      </div>

      <div id="more-filters" hidden={!open} className="rounded-xl bg-sky p-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Select
            label={t('Condition')}
            value={get('condition')}
            onChange={(condition) => onChange({ condition })}
            options={[['', t('Any')], ...Object.entries(CONDITION_LABELS)]}
          />
          <Select
            label={t('Price means')}
            value={get('priceBasis') || 'cost'}
            onChange={(priceBasis) => onChange({ priceBasis })}
            options={[['cost', t('What I paid')], ['value', t('Estimated value')]]}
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
          {t('Favourites only')}
        </label>
      </div>

      {chips.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2" aria-label={t('Active filters')}>
          {chips.map(([key, text, changes]) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => clear(changes)}
                className="flex items-center gap-1.5 rounded-full bg-sun text-on-sun py-1 pl-3 pr-2 text-xs font-bold hover:bg-coral hover:text-on-coral"
              >
                <span className="sr-only">{t('Remove filter')}{' '}</span>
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

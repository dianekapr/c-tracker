'use client';

import { useEffect, useRef } from 'react';
import { CONDITION_LABELS } from '@/lib/format';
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

function Select({ label, value, onChange, options, ...props }) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select className={INPUT} value={value} onChange={(e) => onChange(e.target.value)} {...props}>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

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

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="sr-only">Search the archive</span>
        <input
          ref={search}
          type="search"
          defaultValue={q}
          maxLength={100}
          onChange={(e) => typed(e.target.value)}
          placeholder="Search name, release, group or member"
          className={INPUT}
        />
      </label>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Select
          label="Group"
          value={get('group')}
          onChange={(value) => onChange({ group: value, member: '', era: '' })}
          options={names('All groups', groups)}
        />
        <Select
          label="Member"
          value={get('member')}
          disabled={!group}
          onChange={(member) => onChange({ member })}
          options={names('All members', group?.members)}
        />
        <Select
          label="Era"
          value={get('era')}
          disabled={!group}
          onChange={(era) => onChange({ era })}
          options={names('All eras', group?.eras)}
        />
        <Select
          label="Condition"
          value={get('condition')}
          onChange={(condition) => onChange({ condition })}
          options={[['', 'Any condition'], ...Object.entries(CONDITION_LABELS)]}
        />
        <Select
          label="Sort by"
          value={`${get('sort') || 'added'}:${get('order') || 'desc'}`}
          onChange={(value) => {
            const [sort, order] = value.split(':');
            onChange({ sort, order });
          }}
          options={SORTS}
        />
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-navy">Dates, price and favourites</summary>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            ['acquiredFrom', 'Bought from', 'date'],
            ['acquiredTo', 'Bought until', 'date'],
            ['priceMin', 'Minimum (IDR)', 'number'],
            ['priceMax', 'Maximum (IDR)', 'number'],
          ].map(([key, label, type]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-muted-ink">{label}</span>
              <input
                type={type}
                min={type === 'number' ? 0 : undefined}
                className={INPUT}
                value={get(key)}
                onChange={(e) => onChange({ [key]: e.target.value })}
              />
            </label>
          ))}
          <label className="block">
            <span className="mb-1 block text-muted-ink">Price means</span>
            <Select
              label="Price means"
              value={get('priceBasis') || 'cost'}
              onChange={(priceBasis) => onChange({ priceBasis })}
              options={[['cost', 'What I paid'], ['value', 'Estimated value']]}
            />
          </label>
        </div>
        <label className="mt-3 flex items-center gap-2">
          <input
            type="checkbox"
            checked={get('favorite') === 'true'}
            onChange={(e) => onChange({ favorite: e.target.checked ? 'true' : '' })}
          />
          Favourites only
        </label>
      </details>
    </div>
  );
}

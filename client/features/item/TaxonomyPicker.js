'use client';

import { useState } from 'react';
import { BUTTON, INPUT } from '@/lib/styles';

// A select with an inline "new" box, so filing never means leaving the form.
export default function TaxonomyPicker({ label, value, options, emptyLabel, onChange, onCreate, disabled, required }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!name.trim()) return;
    setBusy(true);
    const created = await onCreate(name.trim());
    setBusy(false);
    if (created) {
      setName('');
      setAdding(false);
    }
  }

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <label htmlFor={`pick-${label}`} className="text-sm font-semibold">
          {label}
        </label>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setAdding((open) => !open)}
          className="text-xs font-semibold text-navy underline disabled:opacity-50"
        >
          {adding ? 'Cancel' : `New ${label.toLowerCase()}`}
        </button>
      </div>
      <select
        id={`pick-${label}`}
        className={INPUT}
        value={value}
        disabled={disabled}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{emptyLabel}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      {adding && (
        <div className="mt-2 flex gap-2">
          <input
            autoFocus
            aria-label={`New ${label.toLowerCase()} name`}
            className={INPUT}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              // Enter adds the name instead of submitting the whole form.
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          <button type="button" className={BUTTON.secondary} onClick={add} disabled={busy}>
            Add
          </button>
        </div>
      )}
    </div>
  );
}

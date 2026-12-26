'use client';

import Select from '@/components/ui/Select';
import { useState } from 'react';
import { BUTTON, INPUT } from '@/lib/styles';

// A dropdown with an inline "new" box, so filing never means leaving the form.
export default function TaxonomyPicker({ label, value, options, emptyLabel, onChange, onCreate, renderAdder, addLabel, disabled, required }) {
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
      <div className="relative">
        <Select
          id={`pick-${label}`}
          label={label}
          value={value}
          disabled={disabled}
          required={required}
          onChange={onChange}
          options={[['', emptyLabel], ...options.map((option) => [option.id, option.name])]}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setAdding((open) => !open)}
          className="absolute right-0 top-0 text-xs font-semibold leading-5 text-navy underline disabled:opacity-50"
        >
          {adding ? 'Cancel' : (addLabel ?? `New ${label.toLowerCase()}`)}
        </button>
      </div>
      {adding && renderAdder?.(() => setAdding(false))}
      {adding && !renderAdder && (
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

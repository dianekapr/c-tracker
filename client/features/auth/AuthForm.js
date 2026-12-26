'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import EyeIcon from '@/components/ui/EyeIcon';
import { apiPost } from '@/services/api';

const EMAIL = { name: 'email', label: 'Email', type: 'email', autoComplete: 'username' };
const PASSWORD = { name: 'password', label: 'Password', type: 'password' };

const MODES = {
  login: {
    path: '/auth/login',
    submit: 'Open the archive',
    busy: 'Opening…',
    fields: [EMAIL, { ...PASSWORD, autoComplete: 'current-password' }],
  },
  register: {
    path: '/auth/register',
    submit: 'Create account',
    busy: 'Creating…',
    fields: [
      EMAIL,
      { ...PASSWORD, label: 'Password (7+ characters: A-Z, a-z, 0-9)', autoComplete: 'new-password', minLength: 7 },
      { ...PASSWORD, name: 'confirm', label: 'Repeat password', autoComplete: 'new-password' },
    ],
  },
};

function Field({ name, label, type, ...input }) {
  const [shown, setShown] = useState(false);
  const secret = type === 'password';
  return (
    <div>
      <label htmlFor={name} className="text-sm font-semibold">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          {...input}
          id={name}
          name={name}
          type={secret && shown ? 'text' : type}
          required
          // A shown password must not be capitalised or "corrected" by the keyboard.
          autoCapitalize="none"
          spellCheck={false}
          className={`w-full rounded-input border border-line-strong bg-surface px-3.5 py-2.5 ${secret ? 'pr-12' : ''}`}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={`${shown ? 'Hide' : 'Show'} ${name === 'confirm' ? 'repeated password' : 'password'}`}
            className="absolute inset-y-0 right-0 rounded-input px-3.5 text-muted-ink hover:text-ink"
          >
            <EyeIcon off={shown} className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function AuthForm({ mode }) {
  const { path, submit, busy: busyLabel, fields } = MODES[mode];
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const { confirm, ...form } = Object.fromEntries(new FormData(event.currentTarget));
    if (confirm !== undefined && confirm !== form.password) return setError('Passwords do not match');
    setBusy(true);
    setError('');
    const { ok, message } = await apiPost(path, form);
    if (ok) return router.replace('/');
    setError(message);
    setBusy(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {fields.map((field) => (
        <Field key={field.name} {...field} />
      ))}
      <p role="alert" className="min-h-5 text-sm font-semibold text-danger-ink">
        {error}
      </p>
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-button bg-navy px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-px hover:shadow-card active:translate-y-0 disabled:opacity-60"
      >
        {busy ? busyLabel : submit}
      </button>
    </form>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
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
      {fields.map(({ name, label, ...input }) => (
        <label key={name} className="block">
          <span className="text-sm font-semibold">{label}</span>
          <input
            {...input}
            name={name}
            required
            className="mt-1.5 w-full rounded-input border border-line-strong bg-surface px-3.5 py-2.5"
          />
        </label>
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

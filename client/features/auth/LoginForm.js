'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPost } from '@/services/api';

const FIELDS = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'username' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

export default function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const form = Object.fromEntries(new FormData(event.currentTarget));
      const { ok, status, body } = await apiPost('/auth/login', form);
      if (ok) return router.replace('/');
      setError(
        status < 500 && body?.error?.message
          ? body.error.message
          : 'The archive is not responding. Try again shortly.',
      );
    } catch {
      setError('The archive is not responding. Try again shortly.');
    }
    setBusy(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {FIELDS.map(({ name, label, ...input }) => (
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
        {busy ? 'Opening…' : 'Open the archive'}
      </button>
    </form>
  );
}

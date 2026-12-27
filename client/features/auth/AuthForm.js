'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import EyeIcon from '@/components/ui/EyeIcon';
import { BUTTON, INPUT } from '@/lib/styles';
import { apiPost } from '@/services/api';
import { t } from '@/lib/i18n';

const EMAIL = { name: 'email', label: 'Email', type: 'email', autoComplete: 'username' };
// Sign-in also takes a username.
const IDENTIFIER = { name: 'email', label: 'Email or username', type: 'text', autoComplete: 'username', autoCapitalize: 'none' };
const PASSWORD = { name: 'password', label: 'Password', type: 'password' };

const MODES = {
  login: {
    path: '/auth/login',
    submit: 'Open the archive',
    busy: 'Opening…',
    fields: [IDENTIFIER, { ...PASSWORD, autoComplete: 'current-password' }],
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

export function Field({ name, label, type, ...input }) {
  const [shown, setShown] = useState(false);
  const secret = type === 'password';
  return (
    <div>
      <label htmlFor={name} className="text-sm font-semibold">
        {t(label)}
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
          className={`${INPUT} !text-base ${secret ? '!pr-12' : ''}`}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={
              name === 'confirm'
                ? shown ? t('Hide repeated password') : t('Show repeated password')
                : shown ? t('Hide password') : t('Show password')
            }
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
    if (confirm !== undefined && confirm !== form.password) return setError(t('Passwords do not match'));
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
      <button type="submit" disabled={busy} className={`${BUTTON.primary} w-full`}>
        {t(busy ? busyLabel : submit)}
      </button>
    </form>
  );
}

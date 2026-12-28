'use client';

import { useState } from 'react';
import { Field } from '@/features/auth/AuthForm';
import Avatar from '@/components/ui/Avatar';
import PageHeader from '@/components/ui/PageHeader';
import SectionHeading from '@/components/ui/SectionHeading';
import ThemePicker from '@/components/ui/ThemePicker';
import { useToast } from '@/components/ui/Toast';
import { useApi } from '@/hooks/useApi';
import { t } from '@/lib/i18n';
import { BUTTON, INPUT, PANEL } from '@/lib/styles';
import { apiDelete, apiPatch, apiPost, apiUpload } from '@/services/api';

// Tells the menu to read the name and photo again.
export const ACCOUNT_CHANGED = 'account-changed';

export default function AccountView() {
  const { data, error, reload } = useApi('/account');

  function changed() {
    reload();
    window.dispatchEvent(new Event(ACCOUNT_CHANGED));
  }

  return (
    <>
      <PageHeader title={t('Account')} />
      {error ? (
        <p role="alert">
          {error}{' '}
          <button type="button" className="font-semibold underline" onClick={reload}>
            {t('Try again')}
          </button>
        </p>
      ) : !data ? (
        <div className="h-64 animate-pulse rounded-card bg-surface" role="status" aria-label={t('Loading')} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Photo user={data} onChange={changed} />
            <Profile user={data} onChange={changed} />
          </div>
          <div className="space-y-6">
            <section className={PANEL} aria-labelledby="theme-heading">
              <SectionHeading id="theme-heading" title={t('Theme')} />
              <ThemePicker />
              <p className="mt-3 text-xs text-muted-ink">{t('Saved in this browser.')}</p>
            </section>
            <Password user={data} onChange={changed} />
          </div>
        </div>
      )}
    </>
  );
}

function Photo({ user, onChange }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function send(request, done) {
    setBusy(true);
    const { ok, message } = await request;
    setBusy(false);
    if (!ok) return toast(message, 'error');
    toast(done);
    onChange();
  }

  function picked(event) {
    const [file] = event.target.files;
    event.target.value = '';
    if (file) send(apiUpload('/account/avatar', { file }), t('Photo saved'));
  }

  return (
    <section className={PANEL} aria-labelledby="photo-heading">
      <SectionHeading id="photo-heading" title={t('Profile photo')} />
      <div className="flex flex-wrap items-center gap-4">
        <Avatar user={user} size="card" className="size-24 text-4xl" />
        <div className="flex flex-wrap gap-3">
          <label className={`${BUTTON.primary} cursor-pointer focus-within:outline-2 focus-within:outline-navy`}>
            {busy ? t('Saving…') : user.avatar ? t('Change photo') : t('Upload photo')}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={picked} />
          </label>
          {user.avatar && (
            <button type="button" className={BUTTON.secondary} disabled={busy} onClick={() => send(apiDelete('/account/avatar'), t('Photo removed'))}>
              {t('Remove')}
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-ink">{t('JPEG, PNG or WebP · max 10 MB')}</p>
    </section>
  );
}

function Profile({ user, onChange }) {
  const toast = useToast();
  const [values, setValues] = useState({ displayName: user.displayName ?? '', username: user.username ?? '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const { ok, message, body } = await apiPatch('/account', values);
    setBusy(false);
    if (!ok) return setError(message);
    // Shown as it was stored: trimmed, and the username in lowercase.
    setValues({ displayName: body.data.displayName ?? '', username: body.data.username ?? '' });
    toast(t('Changes saved'));
    onChange();
  }

  const input = (key, label, hint, props) => (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      <input className={INPUT} value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} {...props} />
      {hint && <span className="mt-1 block text-xs text-muted-ink">{hint}</span>}
    </label>
  );

  return (
    <section className={PANEL} aria-labelledby="profile-heading">
      <SectionHeading id="profile-heading" title={t('Profile')} />
      <form onSubmit={submit} className="space-y-4">
        {input('displayName', t('Name'), '', { maxLength: 50, autoComplete: 'name' })}
        {input('username', t('Username'), t('3 to 20 letters, numbers, dots or underscores. You can sign in with it.'), {
          maxLength: 20,
          autoComplete: 'username',
          autoCapitalize: 'none',
          spellCheck: false,
        })}
        <p className="text-sm">
          <span className="block font-semibold">{t('Email')}</span>
          <span className="break-words text-muted-ink">{user.email}</span>
        </p>
        <p role="alert" className="min-h-5 text-sm font-semibold text-danger-ink">
          {error}
        </p>
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? t('Saving…') : t('Save changes')}
        </button>
      </form>
    </section>
  );
}

function Password({ user, onChange }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { confirm, ...body } = Object.fromEntries(new FormData(form));
    if (confirm !== body.newPassword) return setError(t('Passwords do not match'));
    setBusy(true);
    setError('');
    const { ok, message } = await apiPost('/account/password', body);
    setBusy(false);
    if (!ok) return setError(message);
    form.reset();
    toast(t('Password saved. Other devices are signed out.'));
    onChange();
  }

  return (
    <section className={PANEL} aria-labelledby="password-heading">
      <SectionHeading id="password-heading" title={user.hasPassword ? t('Change password') : t('Set a password')} />
      <form onSubmit={submit} className="space-y-4">
        {user.hasPassword && (
          <Field name="currentPassword" label="Current password" type="password" autoComplete="current-password" required />
        )}
        <Field name="newPassword" label="New password (7+ characters: A-Z, a-z, 0-9)" type="password" autoComplete="new-password" minLength={7} required />
        <Field name="confirm" label="Repeat password" type="password" autoComplete="new-password" required />
        <p role="alert" className="min-h-5 text-sm font-semibold text-danger-ink">
          {error}
        </p>
        <button type="submit" className={BUTTON.primary} disabled={busy}>
          {busy ? t('Saving…') : t('Save password')}
        </button>
      </form>
    </section>
  );
}

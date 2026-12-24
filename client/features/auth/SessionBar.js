'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/services/api';

// Shows who is signed in, and sends visitors without a session to /login.
// The API enforces access; this redirect is only for convenience.
export default function SessionBar() {
  const router = useRouter();
  const [email, setEmail] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    apiGet('/auth/me', { signal: controller.signal })
      .then(({ ok, status, body }) => {
        if (status === 401) router.replace('/login');
        else if (ok) setEmail(body.data.email);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [router]);

  async function signOut() {
    const { ok } = await apiPost('/auth/logout');
    if (ok) router.replace('/login');
  }

  if (!email) return <div className="h-9" />;

  return (
    <div className="flex flex-wrap items-center justify-end gap-3 text-sm">
      <span className="text-muted-ink">Filed under {email}</span>
      <button
        type="button"
        onClick={signOut}
        className="rounded-button border border-dusty px-4 py-2 font-semibold text-navy transition hover:bg-dusty/10"
      >
        Sign out
      </button>
    </div>
  );
}

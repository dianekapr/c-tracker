'use client';

import { useEffect, useState } from 'react';
import { BUTTON } from '@/lib/styles';
import { apiGet } from '@/services/api';
import { t } from '@/lib/i18n';

// Shown only when the server has Google credentials.
export default function GoogleButton() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    apiGet('/auth/providers').then(({ body }) => setEnabled(Boolean(body?.data?.google)));
  }, []);

  if (!enabled) return null;
  return (
    <>
      <p className="my-4 flex items-center gap-3 text-xs text-muted-ink before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        {t('or')}
      </p>
      {/* A plain link: the browser itself has to travel to Google. */}
      <a href="/api/v1/auth/google" className={`${BUTTON.secondary} w-full`}>
        {t('Continue with Google')}
      </a>
    </>
  );
}

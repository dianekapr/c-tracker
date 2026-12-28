'use client';

import { LANGUAGES, LANGUAGE_COOKIE, getLanguage, t } from '@/lib/i18n';

function choose(lang) {
  document.cookie = `${LANGUAGE_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  // A reload on purpose: every label and date is read again.
  window.location.reload();
}

export default function LanguageSwitch({ className = '' }) {
  const current = getLanguage();
  return (
    <div role="group" aria-label={t('Language')} className={`inline-flex gap-1 rounded-full bg-sky p-1 ${className}`}>
      {LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={current === lang}
          onClick={() => choose(lang)}
          className="rounded-full px-2.5 py-1 text-xs font-bold uppercase md:text-sm text-navy aria-pressed:bg-sun aria-pressed:text-on-sun"
        >
          {lang}
        </button>
      ))}
    </div>
  );
}

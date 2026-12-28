'use client';

import { useState } from 'react';
import { t } from '@/lib/i18n';
import { THEMES, THEME_COOKIE, asTheme } from '@/lib/theme';

function apply(theme) {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.dataset.theme = theme;
}

export default function ThemePicker() {
  // Only rendered in the browser, after the account has loaded.
  const [current, setCurrent] = useState(() => asTheme(document.documentElement.dataset.theme));

  function choose(theme) {
    apply(theme);
    setCurrent(theme);
  }

  return (
    <div role="group" aria-label={t('Theme')} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {THEMES.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={current === id}
          onClick={() => choose(id)}
          className="rounded-input border-2 border-line p-2 text-left text-sm font-bold aria-pressed:border-navy"
        >
          {/* The preview wears the theme it offers. */}
          <span data-theme={id} className="flex items-center gap-1.5 rounded-xl bg-sky p-3" aria-hidden="true">
            <span className="size-6 rounded-full bg-surface" />
            <span className="size-6 rounded-full bg-coral" />
            <span className="size-6 rounded-full bg-ocean" />
            <span className="size-6 rounded-full bg-sun" />
          </span>
          <span className="mt-1.5 block px-1">{name}</span>
        </button>
      ))}
    </div>
  );
}

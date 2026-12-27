'use client';

import { setLanguage } from '@/lib/i18n';

// Set before the children render, so the server and the browser agree.
export default function LanguageProvider({ lang, children }) {
  setLanguage(lang);
  return children;
}

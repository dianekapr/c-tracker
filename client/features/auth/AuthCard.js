'use client';

import Link from 'next/link';
import AuthForm from './AuthForm';
import GoogleButton from './GoogleButton';
import { t } from '@/lib/i18n';
import LanguageSwitch from '@/components/ui/LanguageSwitch';

export default function AuthCard({ mode, title, question, link, notice }) {
  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-card bg-surface/80 shadow-lift backdrop-blur-xl md:grid-cols-[1fr_1.1fr]">
        <div className="relative flex items-end overflow-hidden bg-ocean p-8 text-on-ocean">
          <span className="absolute -right-10 -top-10 size-40 rounded-full bg-coral" aria-hidden="true" />
          <span className="absolute left-8 top-10 size-12 rounded-full bg-sun" aria-hidden="true" />
          <span className="absolute left-24 top-32 size-6 rounded-full bg-teal" aria-hidden="true" />
          <p className="relative font-display text-4xl leading-tight">
            Collection
            <br />
            Archive
          </p>
        </div>
        <div className="p-8">
          <div className="mb-4 flex justify-end">
            <LanguageSwitch />
          </div>
          <h1 className="mb-6 font-display text-3xl text-navy">{t(title)}</h1>
          {notice && (
            <p role="alert" className="mb-5 rounded-input bg-sky px-3.5 py-2.5 text-sm font-semibold text-navy">
              {t(notice)}
            </p>
          )}
          <AuthForm mode={mode} />
          <GoogleButton />
          <p className="mt-5 text-center text-sm">
            {t(question)}{' '}
            <Link href={link.href} className="font-semibold underline">
              {t(link.label)}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import Avatar from '@/components/ui/Avatar';
import { ACCOUNT_CHANGED } from '@/features/account/AccountView';
import { usePathname, useRouter } from 'next/navigation';
import { BinderIcon, ChartIcon, HeartIcon, HomeIcon, SignOutIcon } from '@/components/ui/Icons';
import { useApi } from '@/hooks/useApi';
import { apiPost } from '@/services/api';
import { t } from '@/lib/i18n';
import LanguageSwitch from '@/components/ui/LanguageSwitch';

// Only destinations that exist are listed. Filing an item is an action on the
// Dashboard and Collection pages, not a destination of its own.
// `short` is used in the bottom bar on phones.
const LINKS = [
  { href: '/dashboard', tint: 'bg-sun text-ink', label: 'Dashboard', short: 'Home', icon: HomeIcon, match: (path) => path === '/dashboard' },
  {
    href: '/collection',
    tint: 'bg-coral text-on-coral',
    label: 'Collection',
    short: 'Items',
    icon: BinderIcon,
    match: (path) => path === '/collection' || path.startsWith('/items/'),
  },
  { href: '/wishlist', tint: 'bg-blush text-coral-ink', label: 'Wishlist', short: 'Wishes', icon: HeartIcon, match: (path) => path.startsWith('/wishlist') },
  { href: '/reports', tint: 'bg-teal text-on-coral', label: 'Reports', short: 'Reports', icon: ChartIcon, match: (path) => path === '/reports' },
];

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user, error, reload } = useApi('/auth/me');

  useEffect(() => {
    window.addEventListener(ACCOUNT_CHANGED, reload);
    return () => window.removeEventListener(ACCOUNT_CHANGED, reload);
  }, [reload]);

  async function signOut() {
    const { ok } = await apiPost('/auth/logout');
    if (ok) router.replace('/login');
  }

  if (!user) {
    return (
      <p className="p-10 text-center" role="status">
        {error || t('Opening the archive…')}{' '}
        {error && (
          <button type="button" onClick={reload} className="font-body font-semibold underline">
            {t('Try again')}
          </button>
        )}
      </p>
    );
  }

  return (
    <div className="min-h-screen md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-y-auto bg-surface/55 py-6 backdrop-blur-xl md:flex">
        <Link href="/dashboard" className="mx-6 mb-8 block font-display text-[1.7rem] leading-tight text-navy">
          Collection
          <br />
          Archive
        </Link>

        <nav aria-label={t('Main')} className="flex flex-col gap-1.5 px-3">
          {LINKS.map(({ href, label, icon: Icon, tint, match }) => {
            const current = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-full p-1.5 pr-4 text-sm font-bold transition-colors ${
                  current ? 'bg-surface text-navy shadow-card' : 'text-navy hover:bg-surface/70'
                }`}
              >
                <span className={`grid size-9 place-items-center rounded-full ${tint}`}>
                  <Icon className="size-5" />
                </span>
                {t(label)}
              </Link>
            );
          })}
        </nav>

        <LanguageSwitch className="mx-4 mb-3 mt-auto self-start" />
        <div className="flex items-center gap-2 px-4">
          <Link
            href="/account"
            aria-current={pathname === '/account' ? 'page' : undefined}
            aria-label={t('Account')}
            title={user.email}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-full p-1 hover:bg-surface aria-[current=page]:bg-surface"
          >
            <Avatar user={user} />
            <span className="min-w-0 truncate text-xs font-semibold">{user.displayName ?? user.username ?? user.email}</span>
          </Link>
          <button type="button" onClick={signOut} className="rounded-full p-2 text-navy hover:bg-surface" aria-label={t('Sign out')} title={t('Sign out')}>
            <SignOutIcon className="size-4" />
          </button>
        </div>
      </aside>

      <header className="flex items-center justify-between bg-surface/55 px-4 py-3 text-navy backdrop-blur-xl md:hidden">
        <span className="font-display text-lg">
          Collection Archive
        </span>
        <div className="flex items-center gap-2">
          <LanguageSwitch />
          <Link href="/account" aria-label={t('Account')} className="rounded-full">
            <Avatar user={user} className="size-8" />
          </Link>
          <button type="button" onClick={signOut} className="rounded-button p-2" aria-label={t('Sign out')}>
            <SignOutIcon />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-8 md:pb-16 md:pt-10">{children}</main>

      <nav
        aria-label={t('Main')}
        className="fixed inset-x-0 bottom-0 z-40 flex gap-1 bg-surface/70 backdrop-blur-xl px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      >
        {LINKS.map(({ href, short, icon: Icon, match }) => {
          const current = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-button py-1.5 text-[11px] font-semibold text-navy ${
                current ? 'bg-sun' : ''
              }`}
            >
              <Icon className="size-5" />
              {t(short)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

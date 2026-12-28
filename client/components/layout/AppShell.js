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
  { href: '/dashboard', tint: 'bg-sun text-on-sun', label: 'Dashboard', short: 'Home', icon: HomeIcon, match: (path) => path === '/dashboard' },
  {
    href: '/collection',
    tint: 'bg-coral text-on-coral',
    label: 'Collection',
    short: 'Items',
    icon: BinderIcon,
    match: (path) => path === '/collection' || path.startsWith('/items/'),
  },
  { href: '/wishlist', tint: 'bg-blush text-coral-ink', label: 'Wishlist', short: 'Wishes', icon: HeartIcon, match: (path) => path.startsWith('/wishlist') },
  { href: '/reports', tint: 'bg-teal text-on-teal', label: 'Reports', short: 'Reports', icon: ChartIcon, match: (path) => path === '/reports' },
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
    <div className="min-h-screen">
      {/* One bar for every size; on phones the destinations move to the bottom. */}
      <header className="bg-surface/70 text-navy backdrop-blur-xl md:sticky md:top-0 md:z-40">
        {/* The menu shares out the room between the name and the account, so nothing bunches up. */}
        <div className="mx-auto flex max-w-[100rem] items-center gap-3 px-4 py-3 sm:px-8 lg:px-12">
          <Link href="/dashboard" className="whitespace-nowrap font-display text-lg leading-tight lg:text-2xl">
            Collection Archive
          </Link>

          <nav aria-label={t('Main')} className="hidden flex-1 justify-evenly gap-1 md:flex">
            {LINKS.map(({ href, label, icon: Icon, tint, match }) => {
              const current = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={current ? 'page' : undefined}
                  className={`flex items-center gap-2 rounded-full p-1 text-base font-bold transition-colors lg:pr-4 ${
                    current ? 'bg-surface shadow-card' : 'hover:bg-surface/70'
                  }`}
                >
                  <span className={`grid size-10 place-items-center rounded-full ${tint}`}>
                    <Icon className="size-5" />
                  </span>
                  {/* Icons alone on narrow windows; the name is still read out. */}
                  <span className="sr-only lg:not-sr-only">{t(label)}</span>
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitch />
            <Link
              href="/account"
              aria-current={pathname === '/account' ? 'page' : undefined}
              aria-label={t('Account')}
              title={user.email}
              className="flex items-center gap-2 rounded-full p-0.5 hover:bg-surface aria-[current=page]:bg-surface xl:pr-3"
            >
              <Avatar user={user} className="size-8 md:size-10" />
              <span className="hidden max-w-40 truncate text-sm font-semibold xl:block">
                {user.displayName ?? user.username ?? user.email}
              </span>
            </Link>
            <button type="button" onClick={signOut} className="rounded-full p-2 hover:bg-surface" aria-label={t('Sign out')} title={t('Sign out')}>
              <SignOutIcon className="size-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[100rem] px-4 pb-28 pt-6 sm:px-8 md:pb-16 md:pt-10 lg:px-12">{children}</main>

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
                current ? 'bg-sun !text-on-sun' : ''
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

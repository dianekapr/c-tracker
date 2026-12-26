'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BinderIcon, ChartIcon, HeartIcon, HomeIcon, SignOutIcon } from '@/components/ui/Icons';
import StarMark from '@/components/ui/StarMark';
import { useApi } from '@/hooks/useApi';
import { apiPost } from '@/services/api';

// Only destinations that exist are listed. Filing an item is an action on the
// Dashboard and Collection pages, not a destination of its own.
// `short` is used in the bottom bar on phones.
const LINKS = [
  { href: '/dashboard', tint: 'text-sun', label: 'Dashboard', short: 'Home', icon: HomeIcon, match: (path) => path === '/dashboard' },
  {
    href: '/collection',
    tint: 'text-coral',
    label: 'Collection',
    short: 'Items',
    icon: BinderIcon,
    match: (path) => path === '/collection' || path.startsWith('/items/'),
  },
  { href: '/wishlist', tint: 'text-blush', label: 'Wishlist', short: 'Wishes', icon: HeartIcon, match: (path) => path.startsWith('/wishlist') },
  { href: '/reports', tint: 'text-teal', label: 'Reports', short: 'Reports', icon: ChartIcon, match: (path) => path === '/reports' },
];

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user, error, reload } = useApi('/auth/me');

  async function signOut() {
    const { ok } = await apiPost('/auth/logout');
    if (ok) router.replace('/login');
  }

  if (!user) {
    return (
      <p className="p-10 text-center font-accent italic" role="status">
        {error || 'Opening the archive…'}{' '}
        {error && (
          <button type="button" onClick={reload} className="font-body font-semibold underline">
            Try again
          </button>
        )}
      </p>
    );
  }

  return (
    <div className="min-h-screen md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-y-auto bg-navy py-6 text-white md:flex">
        <Link href="/dashboard" className="mx-5 block">
          <span className="block font-display text-[1.7rem] font-bold leading-[1.02] tracking-tight">
            Collection
            <br />
            Archive <StarMark className="inline size-3.5 align-top text-sun" />
          </span>
          <span className="mt-2 block font-accent text-sm italic text-white/75">a collector&rsquo;s journal</span>
        </Link>
        <div className="mx-5 mb-6 mt-5 flex h-2 overflow-hidden rounded-full" aria-hidden="true">
          {['bg-coral', 'bg-sun', 'bg-teal', 'bg-blush', 'bg-ocean'].map((color) => (
            <span key={color} className={`flex-1 ${color}`} />
          ))}
        </div>

        <p className="eyebrow mx-5 mb-2 text-sun">Index</p>
        <nav aria-label="Main" className="flex flex-col gap-1.5 pl-3">
          {LINKS.map(({ href, label, icon: Icon, tint, match }, index) => {
            const current = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                // The open section is a sky tab running into the page.
                className={`group flex items-center gap-3 rounded-l-full py-2.5 pl-4 pr-4 text-sm font-semibold transition-colors focus-visible:outline-sun aria-[current=page]:focus-visible:outline-navy ${
                  current ? 'bg-sky text-navy' : 'mr-3 rounded-r-full text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`size-5 ${current ? 'text-coral-ink' : tint}`} />
                {label}
                <span className={`ml-auto font-display text-[11px] tabular-nums ${current ? 'bg-sun text-ink' : 'text-white/60'} rounded-full px-1.5`} aria-hidden="true">
                  0{index + 1}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="mx-4 mt-auto rounded-card bg-ocean p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sun font-display font-bold uppercase text-ink ring-2 ring-white" aria-hidden="true">
              {user.email[0]}
            </span>
            <div className="min-w-0">
              <p className="font-accent text-xs italic text-white">Archive of</p>
              <p className="truncate text-xs font-semibold" title={user.email}>
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-button bg-surface py-2 text-xs font-bold text-navy transition-colors hover:bg-sun focus-visible:outline-sun"
          >
            <SignOutIcon className="size-4" />
            Sign out
          </button>
        </div>
      </aside>

      <header className="flex items-center justify-between border-b-4 border-coral bg-navy shadow-[0_8px_0_var(--color-sun)] px-4 py-3 text-white md:hidden">
        <span className="font-display text-lg font-bold tracking-tight">
          Collection Archive <StarMark className="inline size-3 align-top text-sun" />
        </span>
        <button type="button" onClick={signOut} className="rounded-button p-2 focus-visible:outline-sun" aria-label="Sign out">
          <SignOutIcon />
        </button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-8 md:pb-16 md:pt-10">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex gap-1 border-t-4 border-coral bg-navy px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      >
        {LINKS.map(({ href, short, icon: Icon, match }) => {
          const current = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-button py-1.5 text-[11px] font-semibold focus-visible:outline-sun ${
                current ? 'bg-sky text-navy' : 'text-white/80'
              }`}
            >
              <Icon className={`size-5 ${current ? 'text-coral-ink' : ''}`} />
              {short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

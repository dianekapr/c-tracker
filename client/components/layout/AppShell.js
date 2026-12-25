'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import StarMark from '@/components/ui/StarMark';
import { useApi } from '@/hooks/useApi';
import { apiPost } from '@/services/api';

// Only destinations that exist are listed. Later phases add theirs here.
// `short` is used in the bottom bar on phones.
const LINKS = [
  { href: '/dashboard', label: 'Dashboard', short: 'Home', match: (path) => path === '/dashboard' },
  {
    href: '/collection',
    label: 'Collection',
    short: 'Items',
    match: (path) => path === '/collection' || (path.startsWith('/items/') && path !== '/items/new'),
  },
  { href: '/wishlist', label: 'Wishlist', short: 'Wishes', match: (path) => path.startsWith('/wishlist') },
  { href: '/reports', label: 'Reports', short: 'Reports', match: (path) => path === '/reports' },
  { href: '/items/new', label: 'File an item', short: '+ File', match: (path) => path === '/items/new' },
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

  const link = ({ href, label, match }, extra, text = label) => (
    <Link
      key={href}
      href={href}
      aria-current={match(pathname) ? 'page' : undefined}
      className={`rounded-button px-4 py-2.5 text-sm font-semibold transition ${extra} ${
        match(pathname) ? 'bg-butter text-ink' : 'text-white/85 hover:bg-white/10'
      }`}
    >
      {text}
    </Link>
  );

  return (
    <div className="min-h-screen md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col bg-navy p-5 text-white md:flex">
        <Link href="/dashboard" className="block font-display text-2xl font-bold leading-tight">
          Collection
          <br />
          Archive <StarMark className="inline size-4 text-butter" />
        </Link>
        <div className="mb-8 mt-4 h-1 w-12 rounded bg-coral" />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {LINKS.map((item) => link(item, ''))}
        </nav>
        <div className="mt-auto border-t border-white/20 pt-4 text-xs">
          <p className="break-all text-white/75">{user.email}</p>
          <button type="button" onClick={signOut} className="mt-2 font-semibold underline">
            Sign out
          </button>
        </div>
      </aside>

      <header className="flex items-center justify-between bg-navy px-4 py-3 text-white md:hidden">
        <span className="font-display text-lg font-bold">Collection Archive</span>
        <button type="button" onClick={signOut} className="text-sm font-semibold underline">
          Sign out
        </button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-8 md:pb-16 md:pt-10">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex gap-1 bg-navy p-3 md:hidden"
      >
        {LINKS.map((item) => link(item, 'flex-1 !px-1 text-center', item.short))}
      </nav>
    </div>
  );
}

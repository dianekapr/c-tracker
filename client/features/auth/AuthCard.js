import Link from 'next/link';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import StarMark from '@/components/ui/StarMark';
import AuthForm from './AuthForm';
import GoogleButton from './GoogleButton';

export default function AuthCard({ mode, label, title, question, link, notice }) {
  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-card border border-line bg-surface shadow-card md:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col justify-between gap-10 bg-ocean p-8 text-white">
          <StarMark className="size-12 rotate-12 text-sun" />
          <div>
            <p className="font-display text-4xl font-bold leading-[1.05] tracking-tight">
              Collection
              <br />
              Archive
            </p>
            <p className="mt-4 font-accent text-lg italic">Every card has a story. Yours are in here.</p>
            <div className="mt-6 flex gap-2" aria-hidden="true">
              <span className="h-3 w-12 rounded-full bg-coral" />
              <span className="h-3 w-8 rounded-full bg-sun" />
              <span className="h-3 w-5 rounded-full bg-teal" />
              <span className="h-3 w-3 rounded-full bg-blush" />
            </div>
          </div>
        </div>
        <div className="p-8">
          <ArchiveLabel>{label}</ArchiveLabel>
          <h1 className="mb-6 mt-2 font-display text-2xl font-semibold text-navy">{title}</h1>
          {notice && (
            <p role="alert" className="mb-5 rounded-input bg-sky px-3.5 py-2.5 text-sm font-semibold text-navy">
              {notice}
            </p>
          )}
          <AuthForm mode={mode} />
          <GoogleButton />
          <p className="mt-5 text-center text-sm">
            {question}{' '}
            <Link href={link.href} className="font-semibold underline">
              {link.label}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

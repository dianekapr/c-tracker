import Link from 'next/link';
import StarMark from '@/components/ui/StarMark';
import AuthForm from './AuthForm';
import GoogleButton from './GoogleButton';

export default function AuthCard({ mode, title, question, link, notice }) {
  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-card bg-surface/70 shadow-card backdrop-blur-xl md:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col justify-between gap-10 bg-ocean p-8 text-white">
          <StarMark className="size-12 rotate-12 text-sun" />
          <p className="font-display text-4xl leading-tight">
            Collection
            <br />
            Archive
          </p>
        </div>
        <div className="p-8">
          <h1 className="mb-6 font-display text-3xl text-navy">{title}</h1>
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

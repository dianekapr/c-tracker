import LoginForm from '@/features/auth/LoginForm';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import StarMark from '@/components/ui/StarMark';

export const metadata = { title: 'Sign in · Collection Archive' };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-card border border-line bg-surface shadow-card md:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col justify-between gap-10 bg-navy p-8 text-white">
          <StarMark className="size-7 text-butter" />
          <div>
            <p className="font-display text-4xl font-bold leading-[1.05] tracking-tight">
              Collection
              <br />
              Archive
            </p>
            <p className="mt-4 font-accent text-lg italic">Every card has a story. Yours are in here.</p>
            <div className="mt-6 h-1 w-16 rounded bg-coral" />
          </div>
        </div>
        <div className="p-8">
          <ArchiveLabel>Members only: one member, you</ArchiveLabel>
          <h1 className="mb-6 mt-2 font-display text-2xl font-semibold text-navy">Sign in</h1>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}

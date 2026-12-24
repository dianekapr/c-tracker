import SessionBar from '@/features/auth/SessionBar';
import ServiceStatus from '@/components/status/ServiceStatus';
import ArchiveLabel from '@/components/ui/ArchiveLabel';
import StarMark from '@/components/ui/StarMark';

export default function Home() {
  return (
    <main className="mx-auto grid max-w-5xl gap-12 px-6 py-8 md:grid-cols-[1.2fr_1fr] md:py-12">
      <div className="md:col-span-2">
        <SessionBar />
      </div>
      <header>
        <ArchiveLabel>Personal collector&rsquo;s archive</ArchiveLabel>
        <h1 className="mt-4 font-display text-5xl font-bold leading-[1.02] tracking-tight text-navy sm:text-7xl">
          Collection
          <br />
          Archive
          <StarMark className="ml-3 inline size-8 align-top text-butter" />
        </h1>
        <p className="mt-6 max-w-sm font-accent text-xl italic leading-relaxed">
          The drawer is labelled and locked. Filing starts next.
        </p>
        <div className="mt-8 h-1 w-24 rounded bg-coral" />
      </header>

      <section
        aria-labelledby="status-heading"
        className="self-start rounded-card border border-line bg-surface p-6 shadow-card sm:p-8"
      >
        <ArchiveLabel className="rounded bg-butter/25 px-2 py-1 !text-ink">Phase 2</ArchiveLabel>
        <h2 id="status-heading" className="mb-2 mt-3 font-display text-2xl font-semibold text-navy">
          Shelf check
        </h2>
        <ServiceStatus />
      </section>
    </main>
  );
}

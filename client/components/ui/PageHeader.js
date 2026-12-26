import ArchiveLabel from './ArchiveLabel';
import StarMark from './StarMark';

// The masthead of every page: archive label, title, a note in Fraunces, actions.
export default function PageHeader({ label, title, note, children, className = '' }) {
  return (
    <header className={`mb-7 ${className}`}>
      <div className="flex items-center gap-3">
        <ArchiveLabel className="rounded-full bg-sun px-3 py-1 !text-ink">{label}</ArchiveLabel>
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2 rounded-full bg-coral" />
          <span className="size-2 rounded-full bg-teal" />
          <span className="size-2 rounded-full bg-ocean" />
        </span>
        <span className="flex-1 border-t-2 border-dotted border-ocean/40" aria-hidden="true" />
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-full">
          <h1 className="break-words font-display text-4xl font-bold leading-[1.05] tracking-[-0.035em] text-navy sm:text-6xl">
            {title}
            <StarMark className="ml-2 inline size-5 rotate-12 align-top text-coral sm:size-8" />
          </h1>
          {note && <p className="mt-1.5 font-accent text-lg italic text-coral-ink sm:text-xl">{note}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-3 pb-1">{children}</div>}
      </div>
    </header>
  );
}

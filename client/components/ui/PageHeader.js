import ArchiveLabel from './ArchiveLabel';
import StarMark from './StarMark';

// The masthead of every page: archive label, title, a note in Fraunces, actions.
export default function PageHeader({ label, title, note, children, className = '' }) {
  return (
    <header className={`mb-7 ${className}`}>
      <div className="flex items-center gap-3">
        <span className="h-0.5 w-8 bg-coral" aria-hidden="true" />
        <ArchiveLabel>{label}</ArchiveLabel>
        <span className="flex-1 border-t border-dashed border-line-strong/40" aria-hidden="true" />
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-full">
          <h1 className="break-words font-display text-4xl font-bold leading-[1.05] tracking-[-0.035em] text-navy sm:text-6xl">
            {title}
            <StarMark className="ml-2 inline size-3.5 align-top text-coral sm:size-5" />
          </h1>
          {note && <p className="mt-1.5 font-accent text-lg italic text-dusty-ink">{note}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-3 pb-1">{children}</div>}
      </div>
    </header>
  );
}

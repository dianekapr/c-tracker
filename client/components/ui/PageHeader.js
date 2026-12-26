import StarMark from './StarMark';

// The masthead of every page: title, an optional count, actions.
export default function PageHeader({ title, note, children, className = '' }) {
  return (
    <header className={`mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 ${className}`}>
      <div className="min-w-0 max-w-full">
        <h1 className="break-words font-display text-4xl leading-tight text-navy sm:text-5xl">
          {title}
          <StarMark className="ml-2 inline size-5 rotate-12 align-top text-coral sm:size-7" />
        </h1>
        {note && <p className="text-sm text-muted-ink">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3 pb-1">{children}</div>}
    </header>
  );
}

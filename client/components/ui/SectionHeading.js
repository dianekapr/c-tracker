// A titled divider inside a page or panel, with an optional editorial aside.
export default function SectionHeading({ id, title, note, children, className = '' }) {
  return (
    <div className={`mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${className}`}>
      <div className="min-w-0 border-l-[6px] border-coral pl-3">
        {note && <p className="font-accent text-sm italic text-coral-ink">{note}</p>}
        <h2 id={id} className="font-display text-xl font-semibold tracking-tight text-navy">
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

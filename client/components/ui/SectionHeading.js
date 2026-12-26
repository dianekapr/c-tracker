// A titled divider inside a page or panel.
export default function SectionHeading({ id, title, children, className = '' }) {
  return (
    <div className={`mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${className}`}>
      <div className="min-w-0">
        <h2 id={id} className="font-display text-xl text-navy">
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

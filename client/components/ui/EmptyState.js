import StarMark from './StarMark';

// An empty card sleeve with a short line of text.
export default function EmptyState({ title, line, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div aria-hidden="true" className="h-36 w-24 -rotate-6 rounded-xl border-2 border-dashed border-dusty p-2">
        <div className="grid size-full rotate-12 place-items-center rounded-lg border border-line bg-surface shadow-card">
          <StarMark className="size-5 text-coral" />
        </div>
      </div>
      <h2 className="mt-6 font-display text-xl font-semibold text-navy">{title}</h2>
      <p className="mt-1 max-w-sm font-accent italic">{line}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

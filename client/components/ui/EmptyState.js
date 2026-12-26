import StarMark from './StarMark';

// An empty card sleeve with a short line of text.
export default function EmptyState({ title, line, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div aria-hidden="true" className="grid size-20 place-items-center rounded-full bg-surface/80">
        <StarMark className="size-8 text-coral" />
      </div>
      <h2 className="mt-6 font-display text-xl font-semibold text-navy">{title}</h2>
      <p className="mt-1 max-w-sm text-sm">{line}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

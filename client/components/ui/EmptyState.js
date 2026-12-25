// An empty card sleeve with a short line of text.
export default function EmptyState({ title, line, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div aria-hidden="true" className="h-36 w-24 -rotate-6 rounded-xl border-2 border-dashed border-line-strong p-2">
        <div className="size-full rounded-lg border border-line bg-surface" />
      </div>
      <h2 className="mt-6 font-display text-xl font-semibold text-navy">{title}</h2>
      <p className="mt-1 max-w-sm font-accent italic">{line}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

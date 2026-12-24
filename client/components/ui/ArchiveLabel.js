export default function ArchiveLabel({ children, className = '' }) {
  return (
    <span
      className={`inline-block text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-ink ${className}`}
    >
      {children}
    </span>
  );
}

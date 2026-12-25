import Link from 'next/link';

// Short linked rows used by the dashboard and reports.
export default function ItemList({ title, rows, empty }) {
  return (
    <div>
      <h2 className="mb-2 font-display text-xl font-semibold text-navy">{title}</h2>
      {rows.length ? (
        <ul>
          {rows.map((row) => (
            <li key={row.key} className="border-b border-dashed border-line last:border-0">
              <Link href={`/items/${row.itemId}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-cream">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{row.name}</span>
                  <span className="block truncate text-xs text-muted-ink">{row.note}</span>
                </span>
                <span className="shrink-0 text-right text-sm">{row.figure}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-accent text-sm italic">{empty}</p>
      )}
    </div>
  );
}

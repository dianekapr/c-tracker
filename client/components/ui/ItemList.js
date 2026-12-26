import SectionHeading from './SectionHeading';
import Link from 'next/link';

// Short linked rows used by the dashboard and reports.
export default function ItemList({ title, note, rows, empty }) {
  return (
    <div>
      <SectionHeading title={title} note={note} className="!mb-2" />
      {rows.length ? (
        <ul>
          {rows.map((row) => (
            <li key={row.key} className="border-b border-dashed border-line last:border-0">
              <Link href={`/items/${row.itemId}`} className="group flex items-center gap-3 rounded-lg px-1 py-2.5 transition-colors hover:bg-cream">
                <span className="size-1.5 shrink-0 rotate-45 bg-dusty group-hover:bg-coral" aria-hidden="true" />
                <span className="min-w-0 flex-1">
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

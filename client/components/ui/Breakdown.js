import { formatIdr } from '@/lib/format';

// Item counts as bars of one hue; money figures as text beside them.
export default function Breakdown({ title, rows }) {
  const most = Math.max(1, ...rows.map((row) => row.items));
  return (
    <div>
      <h2 className="mb-3 font-display text-xl font-semibold text-navy">{title}</h2>
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.name}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold">{row.name}</span>
              <span className="shrink-0 font-display">
                {row.items} {row.items === 1 ? 'piece' : 'pieces'}
              </span>
            </div>
            <div className="mt-1 h-2 rounded bg-cream" aria-hidden="true">
              <div className="h-2 rounded bg-navy" style={{ width: `${(row.items / most) * 100}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted-ink">
              Paid {formatIdr(row.costIdr) ?? 'unknown'} · Value{' '}
              {row.valueIdr ? `${formatIdr(row.valueIdr)} (${row.valued} of ${row.items})` : 'unknown'}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

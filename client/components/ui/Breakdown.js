import { BAR_COLORS, categoryColor } from '@/lib/palette';
import SectionHeading from './SectionHeading';
import { formatIdr } from '@/lib/format';

// Item counts as bars of one hue; money figures as text beside them.
// `slugs` maps a row name to its category, so bars match the category tags.
export default function Breakdown({ title, note, rows, slugs = {} }) {
  const most = Math.max(1, ...rows.map((row) => row.items));
  return (
    <div>
      <SectionHeading title={title} note={note} />
      <ul className="space-y-3">
        {rows.map((row, index) => (
          <li key={row.name}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold">{row.name}</span>
              <span className="shrink-0 font-display">
                {row.items} {row.items === 1 ? 'piece' : 'pieces'}
              </span>
            </div>
            <div className="mt-1 h-3 rounded-full bg-sky" aria-hidden="true">
              <div
                className={`h-3 rounded-full ${slugs[row.name] ? categoryColor(slugs[row.name]).dot : BAR_COLORS[index % BAR_COLORS.length]}`}
                style={{ width: `${(row.items / most) * 100}%` }} />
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
